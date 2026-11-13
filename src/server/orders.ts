import type { Prisma } from "@prisma/client";
import { prisma, runAtomicSqlBatch } from "../lib/db";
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

/** 列表只需要最后一条留言的发送者，不必把整段对话和附件都读出来。 */
const orderListInclude = {
  buyer: { select: partySelect },
  seller: { select: partySelect },
  post: { select: { id: true, slug: true, kind: true, title: true } },
  messages: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: { senderId: true },
  },
  review: { select: { id: true } },
} satisfies Prisma.OrderInclude;

export type OrderListEntry = Prisma.OrderGetPayload<{ include: typeof orderListInclude }>;

export type TradeResult =
  | { ok: true; orderId?: string; orderNo?: string; message?: string }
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

export async function listOrdersForUser(
  userId: string,
  role: "buyer" | "seller" = "buyer",
): Promise<OrderListEntry[]> {
  return prisma.order.findMany({
    where: role === "buyer" ? { buyerId: userId } : { sellerId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: orderListInclude,
  });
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
    const orderId = globalThis.crypto.randomUUID();
    const orderNo = makeOrderNo();
    const now = new Date().toISOString();
    const insertOrderSql = `
      INSERT INTO "Order" (
        "id", "orderNo", "buyerId", "sellerId", "postId", "title", "kind",
        "unitPriceCents", "quantity", "shippingFeeCents", "totalCents", "status",
        "deliveryType", "contact", "address", "remark", "createdAt", "updatedAt"
      )
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?
      WHERE changes() = 1
    `;
    const orderParams = [
      orderId,
      orderNo,
      input.buyerId,
      post.authorId,
      post.id,
      post.title,
      post.kind,
      post.priceCents,
      quantity,
      shippingFeeCents,
      totalCents,
      deliveryType,
      input.contact?.trim() || null,
      isGoods ? input.address?.trim() || null : null,
      input.remark?.trim() || null,
      now,
      now,
    ];

    if (isStocked) {
      const results = await runAtomicSqlBatch([
        {
          sql: `UPDATE "Post" SET "stock" = "stock" - ?, "updatedAt" = ?
                WHERE "id" = ? AND "status" = 'PUBLISHED' AND "stock" >= ?`,
          params: [quantity, now, post.id, quantity],
        },
        { sql: insertOrderSql, params: orderParams },
      ]);
      if (results[0] === 0 || results[1] === 0) {
        return { ok: false, error: "库存不足，请降低数量后重试。" };
      }
    } else {
      const results = await runAtomicSqlBatch([
        {
          sql: `INSERT INTO "Order" (
            "id", "orderNo", "buyerId", "sellerId", "postId", "title", "kind",
            "unitPriceCents", "quantity", "shippingFeeCents", "totalCents", "status",
            "deliveryType", "contact", "address", "remark", "createdAt", "updatedAt"
          ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?
          WHERE EXISTS (
            SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED'
          )`,
          params: [...orderParams, post.id],
        },
      ]);
      if (results[0] === 0) {
        return { ok: false, error: "这条挂牌已下架或不存在。" };
      }
    }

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

/** 只有买家与卖家都确认后，订单才进入已完成。 */
export async function completeOrder(orderId: string, userId: string): Promise<TradeResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNo: true,
      buyerId: true,
      sellerId: true,
      buyerCompletedAt: true,
      sellerCompletedAt: true,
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
    return { ok: false, error: "只有交易中的订单可以确认完成。" };
  }
  if (
    (order.buyerId === userId && order.buyerCompletedAt) ||
    (order.sellerId === userId && order.sellerCompletedAt)
  ) {
    return { ok: false, error: "你已确认完成，请等待对方确认。" };
  }

  const now = new Date().toISOString();
  const statements = [
    {
      sql: `UPDATE "Order" SET
              "buyerCompletedAt" = CASE WHEN "buyerId" = ? THEN ? ELSE "buyerCompletedAt" END,
              "sellerCompletedAt" = CASE WHEN "sellerId" = ? THEN ? ELSE "sellerCompletedAt" END,
              "status" = CASE
                WHEN ("buyerId" = ? AND "sellerCompletedAt" IS NOT NULL)
                  OR ("sellerId" = ? AND "buyerCompletedAt" IS NOT NULL)
                THEN 'COMPLETED' ELSE "status" END,
              "completedAt" = CASE
                WHEN ("buyerId" = ? AND "sellerCompletedAt" IS NOT NULL)
                  OR ("sellerId" = ? AND "buyerCompletedAt" IS NOT NULL)
                THEN ? ELSE "completedAt" END,
              "updatedAt" = ?
            WHERE "id" = ? AND "status" = 'ACCEPTED'
              AND (("buyerId" = ? AND "buyerCompletedAt" IS NULL)
                OR ("sellerId" = ? AND "sellerCompletedAt" IS NULL))`,
      params: [
        userId, now,
        userId, now,
        userId, userId,
        userId, userId, now,
        now, order.id, userId, userId,
      ],
    },
    ...(order.postId
      ? [{
          sql: `UPDATE "Post" SET "salesCount" = "salesCount" + 1, "updatedAt" = ?
                WHERE "id" = ? AND changes() = 1
                  AND EXISTS (
                    SELECT 1 FROM "Order"
                    WHERE "id" = ? AND "status" = 'COMPLETED' AND "completedAt" = ?
                  )`,
          params: [now, order.postId, order.id, now],
        }]
      : []),
  ];
  const confirmed = (await runAtomicSqlBatch(statements))[0] > 0;
  if (!confirmed) {
    return { ok: false, error: "订单状态已变化或你已确认，请刷新后查看。" };
  }

  const recipientId = order.buyerId === userId ? order.sellerId : order.buyerId;
  await notifyCounterparty({
    recipientId,
    actorId: userId,
    orderId: order.id,
    title: order.title,
    listingKind: order.kind,
    event: "completion-confirmed",
  });
  return {
    ok: true,
    orderId: order.id,
    orderNo: order.orderNo,
    message: "完成确认已登记，订单状态已更新。",
  };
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

  const cancelledAt = new Date().toISOString();
  const statements = [
    {
      sql: `UPDATE "Order" SET "status" = 'CANCELLED', "cancelledAt" = ?,
              "cancelReason" = ?, "updatedAt" = ?
            WHERE "id" = ? AND "status" = 'PENDING'
              AND ("buyerId" = ? OR "sellerId" = ?)` ,
      params: [cancelledAt, reason?.trim() || fallback, cancelledAt, order.id, userId, userId],
    },
    ...( ["GOODS", "SUBSTITUTE"].includes(order.kind) && order.postId
      ? [{
          sql: `UPDATE "Post" SET "stock" = "stock" + ?, "updatedAt" = ?
                WHERE "id" = ? AND changes() = 1`,
          params: [order.quantity, cancelledAt, order.postId],
        }]
      : []),
  ];
  const cancelled = (await runAtomicSqlBatch(statements))[0] > 0;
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
    select: { id: true, buyerId: true, sellerId: true, title: true, kind: true, status: true },
  });
  if (!order || (order.buyerId !== senderId && order.sellerId !== senderId)) {
    return { ok: false, error: "订单不存在或无权留言。" };
  }
  if (order.status === "CANCELLED") {
    return { ok: false, error: "订单已取消，无法继续留言。" };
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

  const now = new Date().toISOString();
  let reviewChanges: number[];
  try {
    reviewChanges = await runAtomicSqlBatch([
      {
        sql: `INSERT INTO "Review" (
                "id", "orderId", "postId", "authorId", "targetUserId", "rating", "body", "createdAt"
              )
              SELECT ?, ?, ?, ?, ?, ?, ?, ?
              WHERE EXISTS (
                SELECT 1 FROM "Order"
                WHERE "id" = ? AND "buyerId" = ? AND "sellerId" = ? AND "status" = 'COMPLETED'
              ) AND NOT EXISTS (
                SELECT 1 FROM "Review" WHERE "orderId" = ?
              )`,
        params: [
          globalThis.crypto.randomUUID(),
          order.id,
          order.postId,
          authorId,
          order.sellerId,
          safeRating,
          body?.trim().slice(0, 500) || null,
          now,
          order.id,
          authorId,
          order.sellerId,
          order.id,
        ],
      },
      {
        sql: 'UPDATE "User" SET "reputation" = "reputation" + ?, "updatedAt" = ? WHERE "id" = ? AND changes() = 1',
        params: [safeRating, now, order.sellerId],
      },
    ]);
  } catch (error) {
    // 并发双击会撞 Review.orderId 唯一约束；单靠 NOT EXISTS 不能覆盖这种竞态。
    console.error("[submitReview]", error);
    return { ok: false, error: "订单状态已变化或已经评价过，请刷新后重试。" };
  }
  if (reviewChanges[0] !== 1) {
    return { ok: false, error: "订单状态已变化或已经评价过，请刷新后重试。" };
  }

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
