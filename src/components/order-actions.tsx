"use client";

import { useActionState, useState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Field, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Rating } from "@appica/ui-react/rating";
import { Textarea } from "@appica/ui-react/textarea";
import { orderAction, type TradeState } from "@/app/actions/trade";
import { PAYMENT_DISABLED_NOTE, ORDER_STATUS_META, type OrderStatus } from "@/lib/domain";

const RATING_LABEL: Record<number, string> = {
  1: "1 星 · 不推荐",
  2: "2 星 · 有待改进",
  3: "3 星 · 一般",
  4: "4 星 · 不错",
  5: "5 星 · 非常顺利",
};

/**
 * 订单操作区（不做支付）。
 *
 * 状态流转：待卖家确认 → 交易中 → 买卖双方分别确认后完成；待确认阶段双方都可以取消。
 */
export function OrderActions({
  orderId,
  status,
  isBuyer,
  isSeller,
  hasReview,
  buyerCompleted,
  sellerCompleted,
}: {
  orderId: string;
  status: string;
  isBuyer: boolean;
  isSeller: boolean;
  hasReview: boolean;
  buyerCompleted: boolean;
  sellerCompleted: boolean;
}) {
  const [state, formAction, pending] = useActionState<TradeState, FormData>(orderAction, {});
  const [rating, setRating] = useState(5);

  const hasConfirmedCompletion = isBuyer ? buyerCompleted : sellerCompleted;
  const otherPartyConfirmed = isBuyer ? sellerCompleted : buyerCompleted;
  const canAccept = isSeller && status === "PENDING";
  const canCancel = status === "PENDING";
  const canComplete = status === "ACCEPTED" && !hasConfirmedCompletion;
  const canReview = isBuyer && status === "COMPLETED" && !hasReview;
  const statusMeta = ORDER_STATUS_META[status as OrderStatus];
  const completionHint =
    status !== "ACCEPTED"
      ? null
      : hasConfirmedCompletion
        ? "你已确认交易完成，等待对方确认。"
        : otherPartyConfirmed
          ? "对方已确认交易完成；请核对交付与线下结算后再确认。"
          : "交付与线下结算完成后，请双方分别确认；双方都确认后订单才会完成。";

  return (
    <div className="space-y-4">
      <Alert variant="info" layout="inline" className="p-3">
        <AlertDescription className="text-xs leading-5 text-foreground-muted">
          {statusMeta?.hint ?? "订单状态已更新。"} {PAYMENT_DISABLED_NOTE}
          {completionHint ? <span className="mt-2 block">{completionHint}</span> : null}
        </AlertDescription>
      </Alert>

      {state.message ? (
        <Alert variant="success" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.message}</AlertDescription>
        </Alert>
      ) : null}

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      {canAccept || canCancel || canComplete ? (
        <div className="flex flex-wrap gap-2">
          {canAccept ? (
            <form action={formAction}>
              <input type="hidden" name="intent" value="accept" />
              <input type="hidden" name="orderId" value={orderId} />
              <Button type="submit" disabled={pending}>
                {pending ? "处理中……" : "确认接单"}
              </Button>
            </form>
          ) : null}

          {canComplete ? (
            <form action={formAction}>
              <input type="hidden" name="intent" value="complete" />
              <input type="hidden" name="orderId" value={orderId} />
              <Button type="submit" disabled={pending}>
                {pending ? "确认中……" : "确认已完成交付与结算"}
              </Button>
            </form>
          ) : null}

          {canCancel ? (
            <form action={formAction}>
              <input type="hidden" name="intent" value="cancel" />
              <input type="hidden" name="orderId" value={orderId} />
              <Button type="submit" variant="outline" disabled={pending}>
                {isSeller ? "拒绝这笔订单" : "取消订单"}
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}

      {canReview ? (
        <Card contentProps={{ className: "gap-3" }}>
          <Form action={formAction} className="space-y-3">
            <input type="hidden" name="intent" value="review" />
            <input type="hidden" name="orderId" value={orderId} />
            <p className="text-sm font-semibold text-foreground-intense">评价这笔交易</p>

            <div>
              <span
                id="review-rating-label"
                className="mb-1 block text-sm font-medium text-foreground-intense select-none"
              >
                评分
              </span>
              <Rating
                className="text-warning-emphasis"
                name="rating"
                value={rating}
                onValueChange={setRating}
                size={22}
                aria-labelledby="review-rating-label"
              />
              <p className="mt-1 text-xs text-foreground-subtle">{RATING_LABEL[rating]}</p>
            </div>

            <Field name="body">
              <FieldLabel>评价内容（可选）</FieldLabel>
              <Textarea name="body" rows={2} placeholder="交易顺利吗？给对方一点反馈。" />
            </Field>

            <Button type="submit" size="sm" disabled={pending}>
              提交评价
            </Button>
          </Form>
        </Card>
      ) : null}

      {status !== "CANCELLED" ? (
        <Card contentProps={{ className: "gap-3" }}>
          <Form action={formAction} className="space-y-3">
            <input type="hidden" name="intent" value="message" />
            <input type="hidden" name="orderId" value={orderId} />
            <Field name="body" validate={(value) => (String(value).trim() ? null : "留言不能为空")}>
              <FieldLabel>站内留言</FieldLabel>
              <Textarea name="body" rows={2} placeholder="和对方约定时间、地点或其他细节" />
              <FieldError />
            </Field>
            <Button type="submit" size="sm" variant="outline" disabled={pending}>
              发送留言
            </Button>
          </Form>
        </Card>
      ) : null}
    </div>
  );
}
