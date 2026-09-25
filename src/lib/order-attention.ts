/**
 * 订单待办判定。
 *
 * 只标记「轮到当前用户动手」的状态：卖家待确认、交易中可完成、买家待评价，
 * 以及对方发了最后一条留言、等你回复的情况。对方正在等待时不算待办。
 */
export type OrderAttentionInput = {
  buyerId: string;
  sellerId: string;
  status: string;
  hasReview: boolean;
  /** 最后一条留言的发送者；没有留言时为 null。 */
  lastMessageSenderId: string | null;
};

export function orderAttentionFor(
  order: OrderAttentionInput,
  userId: string,
): { needsAction: boolean; awaitingReply: boolean } {
  const isBuyer = order.buyerId === userId;
  const isSeller = order.sellerId === userId;
  const needsAction =
    (isSeller && order.status === "PENDING") ||
    order.status === "ACCEPTED" ||
    (isBuyer && order.status === "COMPLETED" && !order.hasReview);
  const inProgress = order.status === "PENDING" || order.status === "ACCEPTED";
  const awaitingReply =
    inProgress && order.lastMessageSenderId !== null && order.lastMessageSenderId !== userId;

  return { needsAction, awaitingReply };
}
