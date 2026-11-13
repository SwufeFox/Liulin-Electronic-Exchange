"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  acceptOrderForSeller,
  cancelOrder,
  completeOrder,
  createOrderForUser,
  sendOrderMessage,
  submitReview,
} from "@/server/orders";
import { isDeliveryType } from "@/lib/domain";

export type TradeState = {
  ok?: true;
  error?: string;
  message?: string;
  orderId?: string;
};

async function currentUserId() {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

function revalidateTrade(orderId?: string) {
  revalidatePath("/");
  revalidatePath("/orders");
  if (orderId) revalidatePath(`/orders/${orderId}`);
}

export async function createOrderAction(
  _previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  const userId = await currentUserId();
  if (!userId) return { error: "请先登录后再下单。" };

  const postId = String(formData.get("postId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  const rawDeliveryType = String(formData.get("deliveryType") ?? "MEETUP");
  if (!isDeliveryType(rawDeliveryType)) {
    return { error: "请选择有效的交付方式。" };
  }
  const deliveryType = rawDeliveryType;
  const contact = String(formData.get("contact") ?? "");
  const address = String(formData.get("address") ?? "");
  const remark = String(formData.get("remark") ?? "");

  const result = await createOrderForUser({
    postId,
    buyerId: userId,
    quantity,
    deliveryType,
    contact,
    address,
    remark,
  });

  if (!result.ok) return { error: result.error };
  revalidateTrade(result.orderId);
  return { ok: true, orderId: result.orderId };
}

async function orderIntent(
  formData: FormData,
  run: (orderId: string, userId: string) => Promise<{
    ok: true;
    orderId?: string;
    message?: string;
  } | { ok: false; error: string }>,
): Promise<TradeState> {
  const userId = await currentUserId();
  if (!userId) return { error: "请先登录。" };

  const orderId = String(formData.get("orderId") ?? "");
  const result = await run(orderId, userId);
  if (!result.ok) return { error: result.error };

  revalidateTrade(orderId);
  return { ok: true, orderId, message: result.message };
}

export async function acceptOrderAction(
  _previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  return orderIntent(formData, acceptOrderForSeller);
}

export async function completeOrderAction(
  _previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  return orderIntent(formData, completeOrder);
}

export async function cancelOrderAction(
  _previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  const reason = String(formData.get("reason") ?? "");
  return orderIntent(formData, (orderId, userId) => cancelOrder(orderId, userId, reason));
}

export async function sendOrderMessageAction(
  _previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  const body = String(formData.get("body") ?? "");
  return orderIntent(formData, (orderId, userId) => sendOrderMessage(orderId, userId, body));
}

export async function submitReviewAction(
  _previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  const rating = Number(formData.get("rating") ?? 5);
  const body = String(formData.get("body") ?? "");
  return orderIntent(formData, (orderId, userId) =>
    submitReview(orderId, userId, rating, body),
  );
}

/** 单一入口：客户端表单用 intent 选择具体动作。 */
export async function orderAction(
  previous: TradeState,
  formData: FormData,
): Promise<TradeState> {
  switch (String(formData.get("intent") ?? "")) {
    case "accept":
      return acceptOrderAction(previous, formData);
    case "complete":
      return completeOrderAction(previous, formData);
    case "cancel":
      return cancelOrderAction(previous, formData);
    case "message":
      return sendOrderMessageAction(previous, formData);
    case "review":
      return submitReviewAction(previous, formData);
    default:
      return { error: "未知操作。" };
  }
}
