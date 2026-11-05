import { prisma } from "@/lib/db";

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
    // 与 orderAttentionFor 的 needsAction || awaitingReply 等价，只返回聚合值。
    prisma.$queryRaw<Array<{ orders: number | bigint; substitutes: number | bigint }>>`
      SELECT COUNT(*) AS orders,
             COALESCE(SUM(CASE WHEN o.kind = 'SUBSTITUTE' THEN 1 ELSE 0 END), 0) AS substitutes
      FROM "Order" o
      WHERE (o."buyerId" = ${userId} OR o."sellerId" = ${userId})
        AND (
          o.status = 'ACCEPTED'
          OR (o.status = 'PENDING' AND o."sellerId" = ${userId})
          OR (o.status = 'COMPLETED' AND o."buyerId" = ${userId}
              AND NOT EXISTS (SELECT 1 FROM "Review" r WHERE r."orderId" = o.id))
          OR (o.status = 'PENDING' AND (
              SELECT m."senderId" FROM "OrderMessage" m WHERE m."orderId" = o.id
              ORDER BY m."createdAt" DESC LIMIT 1
          ) <> ${userId})
        )
    `,
    prisma.substituteOrder.count({
      where: {
        status: "MATCHED",
        OR: [{ publisherId: userId }, { takerId: userId }],
      },
    }),
    staff ? prisma.report.count({ where: { status: "OPEN" } }) : Promise.resolve(0),
  ]);

  return {
    orders: Number(orders[0]?.orders ?? 0),
    substitutes: substitutes + Number(orders[0]?.substitutes ?? 0),
    moderation,
  };
}
