/**
 * 订单待办判定。
 *
 * 只标记轮到当前用户动手的确认、留言或评价；已确认完成的一方等待对方时不算待办。
 */
export type OrderAttentionInput = {
  buyerId: string;
  sellerId: string;
  status: string;
  buyerCompleted: boolean;
  sellerCompleted: boolean;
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
  const needsCompletionConfirmation =
    order.status === "ACCEPTED" &&
    ((isBuyer && !order.buyerCompleted) || (isSeller && !order.sellerCompleted));
  const needsAction =
    (isSeller && order.status === "PENDING") ||
    needsCompletionConfirmation ||
    (isBuyer && order.status === "COMPLETED" && !order.hasReview);
  const inProgress = order.status === "PENDING" || order.status === "ACCEPTED";
  const awaitingReply =
    inProgress && order.lastMessageSenderId !== null && order.lastMessageSenderId !== userId;

  return { needsAction, awaitingReply };
}
