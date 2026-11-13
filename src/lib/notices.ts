/**
 * 提示文案。纯函数，不碰数据库：谁该收到、标题和正文是什么。
 * 红点仍由订单状态现算；这里只描述一次离散事件。
 */

export const NOTICE_KINDS = [
  "SUBSTITUTE_TAKEN",
  "ORDER_PLACED",
  "ORDER_ACCEPTED",
  "ORDER_COMPLETION_CONFIRMED",
  "ORDER_CANCELLED",
  "ORDER_MESSAGE",
  "ORDER_REVIEW",
] as const;

export type NoticeKind = (typeof NOTICE_KINDS)[number];

export type NoticeEvent =
  | "placed"
  | "accepted"
  | "completion-confirmed"
  | "cancelled"
  | "message"
  | "review";

export type NoticeDraft = {
  userId: string;
  kind: NoticeKind;
  title: string;
  body: string;
  href: string;
};

export type CounterpartyNoticeInput = {
  recipientId: string;
  actorId: string;
  actorName: string;
  orderId: string;
  title: string;
  listingKind: string;
  event: NoticeEvent;
  reason?: string;
  snippet?: string;
  rating?: number;
};

function clip(text: string, max = 80): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max)}…`;
}

/** 对方应收到的一条提示。自己操作自己的单子不发。 */
export function draftCounterpartyNotice(input: CounterpartyNoticeInput): NoticeDraft | null {
  if (!input.recipientId || input.recipientId === input.actorId) return null;

  const title = clip(input.title, 40) || "一笔订单";
  const actor = clip(input.actorName, 24) || "对方";
  const href = `/orders/${input.orderId}`;

  switch (input.event) {
    case "placed": {
      const substitute = input.listingKind === "SUBSTITUTE";
      return {
        userId: input.recipientId,
        kind: substitute ? "SUBSTITUTE_TAKEN" : "ORDER_PLACED",
        title: substitute ? "代课被接单" : "有新订单",
        body: substitute
          ? `${actor} 接下了你的代课「${title}」，等你确认。`
          : `${actor} 对「${title}」下了单，等你确认。`,
        href,
      };
    }
    case "accepted":
      return {
        userId: input.recipientId,
        kind: "ORDER_ACCEPTED",
        title: "对方已确认",
        body: `${actor} 确认了「${title}」，可以按约定交付了。`,
        href,
      };
    case "completion-confirmed":
      return {
        userId: input.recipientId,
        kind: "ORDER_COMPLETION_CONFIRMED",
        title: "对方确认了交易完成",
        body: `${actor} 已确认「${title}」交易完成，请查看订单页的双方确认状态。`,
        href,
      };
    case "cancelled": {
      const reason = input.reason?.trim();
      return {
        userId: input.recipientId,
        kind: "ORDER_CANCELLED",
        title: "订单已取消",
        body: reason
          ? `${actor} 取消了「${title}」：${clip(reason, 40)}`
          : `${actor} 取消了「${title}」。`,
        href,
      };
    }
    case "message":
      return {
        userId: input.recipientId,
        kind: "ORDER_MESSAGE",
        title: "对方回应了",
        body: input.snippet?.trim()
          ? `${actor} 在「${title}」留言：${clip(input.snippet, 60)}`
          : `${actor} 在「${title}」留了言。`,
        href,
      };
    case "review":
      return {
        userId: input.recipientId,
        kind: "ORDER_REVIEW",
        title: "收到评价",
        body: `${actor} 给「${title}」打了 ${Math.max(1, Math.min(5, Math.round(input.rating ?? 5)))} 分。`,
        href,
      };
    default:
      return null;
  }
}
