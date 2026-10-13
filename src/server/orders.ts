import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/db";
import { shortId } from "../lib/slug";
import { isDeliveryType, isStaff } from "../lib/domain";
import type { DeliveryType } from "../lib/domain";
import { notifyCounterparty } from "./notices";

/**
 * 交易服务层（MVP：只做订单处理，不做支付）。
 *
 * 订单只负责三件事：
 * 1. 把买家、卖家、挂牌和下单时的标题/价格快照固定下来；
 * 2. 记录交易走到哪一步（待确认 → 交易中 → 已完成 / 已取消）；
 * 3. 给双方一个站内留言与评价的地方。
 *
 * 资金结算由双方线下自行完成，平台不经手任何款项。
 */

const partySelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  college: true,
  reputation: true,
} satisfies Prisma.UserSelect;

const orderInclude = {
  buyer: { select: partySelect },
  seller: { select: partySelect },
  post: {
    select: {
      id: true,
      slug: true,
      kind: true,
      title: true,
      externalUrl: true,
      assets: { select: { id: true, fileName: true } },
    },
  },
  messages: {
    orderBy: { createdAt: "asc" as const },
    include: {
      sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    },
  },
  review: true,
} satisfies Prisma.OrderInclude;

export type OrderDetail = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export type TradeResult =
  | { ok: true; orderId?: string; orderNo?: string }
  | { ok: false; error: string };

function makeOrderNo() {
  return `LEE${Date.now().toString(36).toUpperCase()}${shortId(4).toUpperCase()}`;
}

export async function getOrderById(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: orderInclude,
  });
}

export async function listOrdersForUser(userId: string, role: "buyer" | "seller" = "buyer") {
  return prisma.order.findMany({
    where: role === "buyer" ? { buyerId: userId } : { sellerId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: orderInclude,
  });
}

export async function getOrderStats(userId: string) {
  const orders = await prisma.order.findMany({
    where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
    select: { status: true, buyerId: true, sellerId: true },
  });

  return {
    bought: orders.filter((order) => order.buyerId === userId).length,
    sold: orders.filter((order) => order.sellerId === userId).length,
    pending: orders.filter((order) => ["PENDING", "ACCEPTED"].includes(order.status)).length,
    completed: orders.filter((order) => order.status === "COMPLETED").length,
  };
}

/** 该买家在这条挂牌上是否有卖家已确认的订单（用于解锁付费资料下载）。 */
export async function hasAcceptedOrderForPost(userId: string, postId: string) {
  const order = await prisma.order.findFirst({
    where: { buyerId: userId, postId, status: { in: ["ACCEPTED", "COMPLETED"] } },
    select: { id: true },
  });
  return Boolean(order);
}

/** Shared authorization for paid resource bytes and external destinations. */
export async function canAccessPostResource(
  post: { id: string; authorId: string; priceCents: number },
  viewer: { id: string; role: string } | null,
) {
  if (post.priceCents <= 0) return true;
  if (!viewer) return false;
  if (viewer.id === post.authorId || isStaff(viewer.role)) return true;
  return hasAcceptedOrderForPost(viewer.id, post.id);
}

export type CreateOrderInput = {
  postId: string;
  buyerId: string;
  quantity?: number;
  deliveryType?: DeliveryType;
  contact?: string;
  address?: string;
  remark?: string;
};

export async function createOrderForUser(input: CreateOrderInput): Promise<TradeResult> {
  const post = await prisma.post.findUnique({
    where: { id: input.postId },
    select: {
      id: true,
      kind: true,
      title: true,
      priceCents: true,
      shippingFeeCents: true,
      tradeMethod: true,
      stock: true,
      status: true,
      authorId: true,
    },
  });

  if (!post || post.status !== "PUBLISHED") {
    return { ok: false, error: "这条挂牌已下架或不存在。" };
  }
  if (post.authorId === input.buyerId) {
    return { ok: false, error: "不能对自己的挂牌下单。" };
  }

  const isGoods = post.kind === "GOODS";
  // 代课的「库存」是剩余名额，与实物共用同一套占用 / 回补机制。
  const isSubstitute = post.kind === "SUBSTITUTE";
  const isStocked = isGoods || isSubstitute;
  if (isStocked && input.deliveryType !== undefined && !isDeliveryType(input.deliveryType)) {
    return { ok: false, error: "请选择有效的交付方式。" };
  }
  if (isStocked && post.stock <= 0) {
    return {
      ok: false,
      error: isSubstitute ? "这个时段的名额已经满了。" : "这件实物已经售罄，暂时不能下单。",
    };
  }

  const quantity = isStocked ? Math.max(1, Math.min(input.quantity ?? 1, 99)) : 1;
  const defaultDeliveryType: DeliveryType =
    isGoods && post.tradeMethod === "EXPRESS" ? "EXPRESS" : "MEETUP";
  const deliveryType: DeliveryType = isStocked
    ? input.deliveryType ?? defaultDeliveryType
    : "DOWNLOAD";

  if (isGoods) {
    const method = post.tradeMethod ?? "MEETUP";
    const deliveryAllowed = method === "BOTH"
      ? deliveryType === "MEETUP" || deliveryType === "EXPRESS"
      : deliveryType === method;
    if (!deliveryAllowed) {
      return { ok: false, error: "卖家不支持所选交付方式，请刷新页面后重试。" };
    }
  }
  if (isSubstitute && deliveryType !== "MEETUP") {
    return { ok: false, error: "代课订单仅支持校内面交，请刷新页面后重试。" };
  }

  const shippingFeeCents = isGoods && deliveryType === "EXPRESS" ? post.shippingFeeCents : 0;
  const totalCents = post.priceCents * quantity + shippingFeeCents;

  try {
    const orderId = await prisma.$transaction(async (tx) => {
      if (isStocked) {
        const updated = await tx.post.updateMany({
          where: { id: post.id, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (updated.count === 0) throw new Error("OUT_OF_STOCK");
      }

      const order = await tx.order.create({
        data: {
          orderNo: makeOrderNo(),
          buyerId: input.buyerId,
          sellerId: post.authorId,
          postId: post.id,
          title: post.title,
          kind: post.kind,
          unitPriceCents: post.priceCents,
          quantity,
          shippingFeeCents,
          totalCents,
          status: "PENDING",
          deliveryType,
          contact: input.contact?.trim() || null,
          address: isGoods ? input.address?.trim() || null : null,
          remark: input.remark?.trim() || null,
        },
        select: { id: true },
      });

      return order.id;
    });

    await notifyCounterparty({
      recipientId: post.authorId,
      actorId: input.buyerId,
      orderId,
      title: post.title,
      listingKind: post.kind,
      event: "placed",
    });
    return { ok: true, orderId };
  } catch (error) {
    if (error instanceof Error && error.message === "OUT_OF_STOCK") {
      return { ok: false, error: "库存不足，请降低数量后重试。" };
    }
    console.error("[createOrderForUser]", error);
    return { ok: false, error: "下单失败，请稍后再试。" };
  }
}

/** 卖家确认接单：待确认 → 交易中。 */
export async function acceptOrderForSeller(
  orderId: string,
  sellerId: string,
): Promise<TradeResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNo: true, buyerId: true, sellerId: true, status: true, title: true, kind: true },
  });

  if (!order || order.sellerId !== sellerId) {
    return { ok: false, error: "订单不存在或无权操作。" };
  }
  if (order.status !== "PENDING") {
    return { ok: false, error: "订单当前不是待确认状态。" };
  }

  const updated = await prisma.order.updateMany({
    where: { id: order.id, sellerId, status: "PENDING" },
    data: { status: "ACCEPTED", acceptedAt: new Date() },
  });
  if (updated.count === 0) {
    return { ok: false, error: "订单状态已变化，请刷新后重试。" };
  }

  await notifyCounterparty({
    recipientId: order.buyerId,
    actorId: sellerId,
    orderId: order.id,
    title: order.title,
    listingKind: order.kind,
    event: "accepted",
  });
  return { ok: true, orderId: order.id, orderNo: order.orderNo };
}

/** 完成交易：交易中的订单，买卖双方都可以标记完成。 */
export async function completeOrder(orderId: string, userId: string): Promise<TradeResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNo: true,
      buyerId: true,
      sellerId: true,
      postId: true,
      status: true,
      title: true,
      kind: true,
    },
  });

  if (!order || (order.buyerId !== userId && order.sellerId !== userId)) {
    return { ok: false, error: "订单不存在或无权操作。" };
  }
  if (order.status !== "ACCEPTED") {
    return { ok: false, error: "只有交易中的订单可以标记完成。" };
  }

  const completed = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        status: "ACCEPTED",
        OR: [{ buyerId: userId }, { sellerId: userId }],
      },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    if (updated.count === 0) return false;
    if (order.postId) {
      await tx.post.update({
        where: { id: order.postId },
        data: { salesCount: { increment: 1 } },
      });
    }
    return true;
  });
  if (!completed) {
    return { ok: false, error: "订单状态已变化，请刷新后重试。" };
  }

  const recipientId = order.buyerId === userId ? order.sellerId : order.buyerId;
  await notifyCounterparty({
    recipientId,
    actorId: userId,
    orderId: order.id,
    title: order.title,
    listingKind: order.kind,
    event: "completed",
  });
  return { ok: true, orderId: order.id, orderNo: order.orderNo };
}

/** 取消订单：待确认状态下，买家可以取消、卖家可以拒绝。 */
export async function cancelOrder(
  orderId: string,
  userId: string,
  reason?: string,
): Promise<TradeResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNo: true,
      buyerId: true,
      sellerId: true,
      status: true,
      kind: true,
      postId: true,
      quantity: true,
      title: true,
    },
  });

  if (!order || (order.buyerId !== userId && order.sellerId !== userId)) {
    return { ok: false, error: "订单不存在或无权操作。" };
  }
  if (order.status !== "PENDING") {
    return { ok: false, error: "只有待确认的订单可以取消。" };
  }

  const fallback = order.sellerId === userId ? "卖家取消" : "买家取消";

  const cancelled = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        status: "PENDING",
        OR: [{ buyerId: userId }, { sellerId: userId }],
      },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: reason?.trim() || fallback,
      },
    });
    if (updated.count === 0) return false;

    if (["GOODS", "SUBSTITUTE"].includes(order.kind) && order.postId) {
      await tx.post.update({
        where: { id: order.postId },
        data: { stock: { increment: order.quantity } },
      });
    }
    return true;
  });
  if (!cancelled) {
    return { ok: false, error: "订单状态已变化，请刷新后重试。" };
  }

  const recipientId = order.buyerId === userId ? order.sellerId : order.buyerId;
  await notifyCounterparty({
    recipientId,
    actorId: userId,
    orderId: order.id,
    title: order.title,
    listingKind: order.kind,
    event: "cancelled",
    reason: reason?.trim() || fallback,
  });
  return { ok: true, orderId: order.id, orderNo: order.orderNo };
}

export async function sendOrderMessage(
  orderId: string,
  senderId: string,
  body: string,
): Promise<TradeResult> {
  const trimmed = body.trim();
  if (!trimmed) return { ok: false, error: "留言不能为空。" };

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, buyerId: true, sellerId: true, title: true, kind: true },
  });
  if (!order || (order.buyerId !== senderId && order.sellerId !== senderId)) {
    return { ok: false, error: "订单不存在或无权留言。" };
  }

  await prisma.orderMessage.create({
    data: { orderId: order.id, senderId, body: trimmed.slice(0, 1000) },
  });
  const recipientId = order.buyerId === senderId ? order.sellerId : order.buyerId;
  await notifyCounterparty({
    recipientId,
    actorId: senderId,
    orderId: order.id,
    title: order.title,
    listingKind: order.kind,
    event: "message",
    snippet: trimmed,
  });
  return { ok: true, orderId: order.id };
}

export async function submitReview(
  orderId: string,
  authorId: string,
  rating: number,
  body?: string,
): Promise<TradeResult> {
  const safeRating = Math.max(1, Math.min(5, Math.round(rating)));
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNo: true,
      buyerId: true,
      sellerId: true,
      postId: true,
      status: true,
      title: true,
      kind: true,
      review: { select: { id: true } },
    },
  });

  if (!order || order.buyerId !== authorId) {
    return { ok: false, error: "只有买家可以评价这笔交易。" };
  }
  if (order.status !== "COMPLETED") {
    return { ok: false, error: "订单完成后才能评价。" };
  }
  if (order.review) {
    return { ok: false, error: "这笔订单已经评价过了。" };
  }

  await prisma.review.create({
    data: {
      orderId: order.id,
      postId: order.postId,
      authorId,
      targetUserId: order.sellerId,
      rating: safeRating,
      body: body?.trim().slice(0, 500) || null,
    },
  });
  await prisma.user.update({
    where: { id: order.sellerId },
    data: { reputation: { increment: safeRating } },
  });

  await notifyCounterparty({
    recipientId: order.sellerId,
    actorId: authorId,
    orderId: order.id,
    title: order.title,
    listingKind: order.kind,
    event: "review",
    rating: safeRating,
  });
  return { ok: true, orderId: order.id, orderNo: order.orderNo };
}
