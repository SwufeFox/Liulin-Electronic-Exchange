import { prisma } from "@/lib/db";
import { orderAttentionFor } from "@/lib/order-attention";

export type HeaderAttention = {
  /** 需要当前用户动手的订单：确认、完成、评价，或轮到回复对方。 */
  orders: number;
  /** 代课待办：已匹配的委派记录，以及需要当前用户动手的代课订单。 */
  substitutes: number;
  /** 待处理举报（仅工作人员）。 */
  moderation: number;
};

/**
 * 汇总当前用户真正可以处理的事项。
 * 对方正在等待的状态不计入，避免出现永远消不掉的提示点。
 */
export async function getHeaderAttention(userId: string, staff: boolean): Promise<HeaderAttention> {
  const [orders, substitutes, moderation] = await Promise.all([
    prisma.order.findMany({
      where: {
        OR: [{ buyerId: userId }, { sellerId: userId }],
        status: { in: ["PENDING", "ACCEPTED", "COMPLETED"] },
      },
      select: {
        buyerId: true,
        sellerId: true,
        status: true,
        kind: true,
        review: { select: { id: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true } },
      },
    }),
    prisma.substituteOrder.count({
      where: {
        status: "MATCHED",
        OR: [{ publisherId: userId }, { takerId: userId }],
      },
    }),
    staff ? prisma.report.count({ where: { status: "OPEN" } }) : Promise.resolve(0),
  ]);

  const needsAttention = (order: (typeof orders)[number]) => {
    const { needsAction, awaitingReply } = orderAttentionFor(
      {
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        status: order.status,
        hasReview: Boolean(order.review),
        lastMessageSenderId: order.messages[0]?.senderId ?? null,
      },
      userId,
    );
    return needsAction || awaitingReply;
  };
  const ordersNeedingAttention = orders.filter(needsAttention).length;
  const substituteOrders = orders.filter((order) => order.kind === "SUBSTITUTE" && needsAttention(order)).length;

  return { orders: ordersNeedingAttention, substitutes: substitutes + substituteOrders, moderation };
}
