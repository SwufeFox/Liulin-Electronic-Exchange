import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@appica/ui-react/badge";
import { Card } from "@appica/ui-react/card";
import { Rating } from "@appica/ui-react/rating";
import { getCurrentUser } from "@/lib/auth";
import { getOrderById } from "@/server/orders";
import { formatDateTime, formatPrice } from "@/lib/format";
import {
  DELIVERY_TYPE_LABEL,
  ORDER_STATUS_META,
  PAYMENT_DISABLED_NOTE,
  type DeliveryType,
  type OrderStatus,
} from "@/lib/domain";
import { UserAvatar } from "@/components/user-avatar";
import { OrderActions } from "@/components/order-actions";
import { postHref } from "@/lib/post-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "订单详情",
  robots: { index: false },
};

const TONE: Record<string, "warning" | "info" | "success" | "soft" | "error"> = {
  warning: "warning",
  info: "info",
  success: "success",
  muted: "soft",
  error: "error",
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    const { id } = await params;
    redirect(`/login?next=${encodeURIComponent(`/orders/${id}`)}`);
  }

  const { id } = await params;
  const order = await getOrderById(id);
  if (!order || (order.buyerId !== user.id && order.sellerId !== user.id)) {
    notFound();
  }

  const status = ORDER_STATUS_META[order.status as OrderStatus] ?? ORDER_STATUS_META.PENDING;
  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const deliveryLabel = order.deliveryType
    ? DELIVERY_TYPE_LABEL[order.deliveryType as DeliveryType] ?? order.deliveryType
    : "待确认";

  const facts = [
    { label: "买家", value: order.buyer.displayName, href: `/u/${order.buyer.username}` },
    { label: "卖家", value: order.seller.displayName, href: `/u/${order.seller.username}` },
    { label: "联系方式", value: order.contact ?? "未填写" },
    {
      label: "地址 / 交付信息（仅交易双方可见）",
      value: order.address ?? (order.deliveryType === "EXPRESS"
        ? order.status === "CANCELLED"
          ? "未提供收货地址；订单已取消"
          : "收货地址待约定，请通过订单留言补充后再约定发货"
        : "待约定"),
    },
    { label: "下单时间", value: formatDateTime(order.createdAt) },
    { label: "备注", value: order.remark ?? "无" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-primary">{order.orderNo}</p>
          <h1 className="mt-2 text-xl font-semibold text-foreground-intense">订单详情</h1>
        </div>
        <Badge variant={TONE[status.tone] ?? "soft"} size="lg">
          {status.label}
        </Badge>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <Card>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                {order.post ? (
                  <Link
                    href={postHref(order.post)}
                    prefetch={false}
                    className="text-base font-semibold text-foreground-intense hover:text-primary"
                  >
                    {order.title}
                  </Link>
                ) : (
                  <p className="text-base font-semibold text-foreground-intense">{order.title}</p>
                )}
                <p className="mt-1 text-xs text-foreground-subtle">
                  数量 {order.quantity} · {deliveryLabel}
                </p>
              </div>
            </div>
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2 text-foreground-muted">
                <dt>下单时挂牌单价 × 数量</dt>
                <dd className="tabular">{formatPrice(order.unitPriceCents)} × {order.quantity}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-foreground-muted">
                <dt>运费</dt>
                <dd className="tabular">{formatPrice(order.shippingFeeCents)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-2 font-semibold text-foreground-intense">
                <dt>{order.totalCents === 0 ? "参考合计（免费）" : "挂牌参考合计"}</dt>
                <dd className="tabular text-primary">{formatPrice(order.totalCents)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs leading-5 text-foreground-muted">{order.totalCents === 0
              ? order.status === "CANCELLED"
                ? "这是免费挂牌的领取意向，订单已取消。平台不代收款或担保交易。"
                : "这是免费挂牌的领取意向；请通过订单留言确认交付。平台不代收款或担保交易。"
              : PAYMENT_DISABLED_NOTE}</p>

            <div className="mt-4 grid gap-3 border-t border-border pt-4 text-xs sm:grid-cols-2">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <p className="text-xs text-foreground-subtle">{fact.label}</p>
                  {fact.href ? (
                    <Link href={fact.href} prefetch={false} className="mt-1 block text-foreground-strong hover:text-primary">
                      {fact.value}
                    </Link>
                  ) : (
                    <p className="mt-1 text-foreground-muted">{fact.value}</p>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <OrderActions
            orderId={order.id}
            title={order.title}
            status={order.status}
            isBuyer={isBuyer}
            isSeller={isSeller}
            hasReview={Boolean(order.review)}
            buyerCompleted={Boolean(order.buyerCompletedAt)}
            sellerCompleted={Boolean(order.sellerCompletedAt)}
          />

          <Card>
            <h2 className="text-sm font-semibold text-foreground-intense">交易留言</h2>
            {order.messages.length === 0 ? (
              <p className="mt-3 text-xs text-foreground-subtle">
                {order.status === "CANCELLED"
                  ? "这笔订单没有留言。订单已取消，留言区仅供查看，不能新增留言。"
                  : "还没有留言，可以在这里协商最终金额，并约定面交或交付细节。"}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {order.messages.map((message) => (
                  <div key={message.id} className="flex items-start gap-3">
                    <UserAvatar user={message.sender} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-foreground-strong">
                          {message.sender.displayName}
                        </span>
                        <span className="text-xs text-foreground-subtle">
                          {formatDateTime(message.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-foreground-muted">
                        {message.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <p className="text-xs text-foreground-subtle">交易状态</p>
            <p className="mt-2 text-sm font-medium text-foreground-strong">{status.label}</p>
            <ul className="mt-3 space-y-1.5 text-xs leading-4 text-foreground-subtle">
              <li>下单：{formatDateTime(order.createdAt)}</li>
              {order.status === "ACCEPTED" || order.buyerCompletedAt || order.sellerCompletedAt ? (
                <>
                  <li>买家确认完成：{order.buyerCompletedAt ? formatDateTime(order.buyerCompletedAt) : "待确认"}</li>
                  <li>卖家确认完成：{order.sellerCompletedAt ? formatDateTime(order.sellerCompletedAt) : "待确认"}</li>
                </>
              ) : null}
              {order.completedAt ? <li>完成：{formatDateTime(order.completedAt)}</li> : null}
              {order.cancelledAt ? <li>取消：{formatDateTime(order.cancelledAt)}</li> : null}
            </ul>
            {order.cancelReason ? (
              <p className="mt-3 border-t border-border pt-2 text-xs leading-4 text-foreground-subtle">
                取消原因：{order.cancelReason}
              </p>
            ) : null}
          </Card>

          {order.review ? (
            <Card>
              <p className="text-xs text-foreground-subtle">买家评价</p>
              <Rating
                className="mt-2 text-warning-emphasis"
                value={order.review.rating}
                size={18}
                readOnly
                aria-label={`买家评分 ${order.review.rating} 分，共 5 分`}
              />
              {order.review.body ? (
                <p className="mt-2 text-xs leading-5 text-foreground-muted">{order.review.body}</p>
              ) : null}
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
