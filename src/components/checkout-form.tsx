"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Form } from "@appica/ui-react/form";
import { Field, FieldDescription, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@appica/ui-react/select";
import { Textarea } from "@appica/ui-react/textarea";
import { createOrderAction, type TradeState } from "@/app/actions/trade";
import { PAYMENT_DISABLED_NOTE, TRADE_METHOD_LABEL } from "@/lib/domain";
import { formatPrice } from "@/lib/format";

export function CheckoutForm({
  postId,
  kind,
  title,
  priceCents,
  shippingFeeCents,
  tradeMethod,
  stock,
}: {
  postId: string;
  kind: string;
  title: string;
  priceCents: number;
  shippingFeeCents: number;
  tradeMethod: string | null;
  stock: number;
}) {
  const router = useRouter();
  const isGoods = kind === "GOODS";
  // 代课的名额与实物共用同一套库存机制：售罄后不能继续下单。
  const isSubstitute = kind === "SUBSTITUTE";
  const isStocked = isGoods || isSubstitute;
  const soldOut = isStocked && stock <= 0;

  // 交付选项严格跟随卖家挂牌设置。
  const methodItems: Record<string, string> =
    tradeMethod === "EXPRESS"
      ? { EXPRESS: TRADE_METHOD_LABEL.EXPRESS }
      : tradeMethod === "BOTH"
        ? {
            MEETUP: TRADE_METHOD_LABEL.MEETUP,
            EXPRESS: TRADE_METHOD_LABEL.EXPRESS,
          }
        : { MEETUP: TRADE_METHOD_LABEL.MEETUP };
  const defaultMethod = tradeMethod === "EXPRESS" ? "EXPRESS" : "MEETUP";

  const [deliveryType, setDeliveryType] = useState(defaultMethod);
  const [quantity, setQuantity] = useState("1");
  const [address, setAddress] = useState("");
  const [state, formAction] = useActionState<TradeState, FormData>(createOrderAction, {});

  useEffect(() => {
    if (state.ok && state.orderId) {
      router.push(`/orders/${state.orderId}`);
    }
  }, [state.ok, state.orderId, router]);

  const qty = Math.max(1, Math.min(Number(quantity) || 1, Math.max(1, stock)));
  const total =
    priceCents * (isStocked ? qty : 1) +
    (isGoods && deliveryType === "EXPRESS" ? shippingFeeCents : 0);

  const submitLabel = soldOut
    ? "已售罄"
    : isSubstitute
      ? "登记代课意向"
      : isGoods
        ? priceCents === 0
          ? "提交领取意向"
          : "提交购买意向"
        : "向作者申请获取";

  return (
    <Form action={formAction} className="space-y-5">
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="deliveryType" value={deliveryType} />

      <Card contentProps={{ className: "gap-4" }}>
        <div>
          <p className="text-xs font-semibold text-primary">订单摘要</p>
          <h2 className="mt-1 text-base font-semibold text-foreground-intense">{title}</h2>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-foreground-muted">
            <span>挂牌参考单价 × 数量</span>
            <span className="tabular">{formatPrice(priceCents)} × {isStocked ? qty : 1}</span>
          </div>
          {isGoods ? (
            <div className="flex justify-between text-foreground-muted">
              <span>运费</span>
              <span className="tabular">
                {deliveryType === "EXPRESS"
                  ? shippingFeeCents > 0
                    ? formatPrice(shippingFeeCents)
                    : "卖家包邮"
                  : "校内自提，无运费"}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground-intense">
            <span>{total === 0 ? "金额（免费）" : "挂牌参考合计"}</span>
            <span className="tabular text-primary">{formatPrice(total)}</span>
          </div>
        </div>
        {isGoods && deliveryType === "EXPRESS" ? (
          <p className="text-xs leading-5 text-foreground-muted" aria-live="polite">
            {address.trim()
              ? "已填写收货地址，提交后挂牌方可立即查看；地址仅交易双方可见。"
              : "收货地址待约定：可以先提交意向，之后通过订单留言补充地址，再约定发货；地址与留言仅交易双方可见。"}
          </p>
        ) : null}

        <p className="text-xs leading-4 text-foreground-subtle">
          {total === 0
            ? "这是免费挂牌；请通过订单留言确认交付。平台不代收款或担保交易。"
            : PAYMENT_DISABLED_NOTE}
        </p>
      </Card>

      {isStocked ? (
        <Card contentProps={{ className: "gap-4" }}>
          <Field name="quantity">
            <FieldLabel>
              {isSubstitute ? `名额（剩余 ${stock}）` : `数量（库存 ${stock} 件）`}
            </FieldLabel>
            <Input
              name="quantity"
              type="number"
              min={1}
              max={Math.max(1, stock)}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </Field>

          {isGoods ? (
            <Field name="deliveryTypeControl">
              <FieldLabel>交付方式</FieldLabel>
              <Select
                items={methodItems}
                value={deliveryType}
                onValueChange={(value) => setDeliveryType(String(value))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(methodItems).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          <Field name="contact">
            <FieldLabel>联系方式</FieldLabel>
            <Input name="contact" placeholder="手机号 / 微信号，仅交易双方可见" />
          </Field>

          {isGoods && deliveryType === "EXPRESS" ? (
            <Field name="address">
              <FieldLabel>收货地址（可稍后约定）</FieldLabel>
              <Textarea
                name="address"
                rows={2}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="可留空，下单后通过订单留言补充"
              />
              <FieldDescription>
                地址可稍后通过订单留言补充。填写并提交后，挂牌方可立即在订单详情中看到此地址；地址与留言仅交易双方可见。
              </FieldDescription>
            </Field>
          ) : null}
        </Card>
      ) : null}

      <Field name="remark">
        <FieldLabel>订单备注（可选）</FieldLabel>
        <Textarea name="remark" rows={2} placeholder="给卖家留言，例如自提时间、特殊要求等" />
      </Field>

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={soldOut}>
        {submitLabel}
      </Button>
    </Form>
  );
}
