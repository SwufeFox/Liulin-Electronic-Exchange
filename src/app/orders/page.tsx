import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@appica/ui-react/badge";
import { buttonVariants } from "@appica/ui-react/button";
import { Card, CardTitle } from "@appica/ui-react/card";
import { getCurrentUser } from "@/lib/auth";
import { listOrdersForUser } from "@/server/orders";
import { formatDateTime, formatPrice } from "@/lib/format";
import { ORDER_STATUS_META, type OrderStatus } from "@/lib/domain";
import { orderAttentionFor } from "@/lib/order-attention";
import { MARKET_PATH, postHref } from "@/lib/post-links";
import { toQuery, type RawSearchParams } from "@/lib/search-params";
import { EmptyState } from "@/components/empty-state";
import { PageHeader, PageShell } from "@/components/page-shell";
import { cn } from "@/lib/cn";
import { UserAvatar } from "@/components/user-avatar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "我的订单",
  robots: { index: false },
};

const TONE: Record<string, "warning" | "info" | "success" | "soft" | "error"> = {
  warning: "warning",
  info: "info",
  success: "success",
  muted: "soft",
  error: "error",
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/orders");

  const query = toQuery(await searchParams);
  const role = query.role === "seller" ? "seller" : "buyer";
  const statusFilter = query.status || "";
  const attentionFilter = query.attention === "1";

  const allOrders = await listOrdersForUser(user.id, role);
  const getAttention = (order: (typeof allOrders)[number]) =>
    orderAttentionFor(
      {
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        status: order.status,
        buyerCompleted: Boolean(order.buyerCompletedAt),
        sellerCompleted: Boolean(order.sellerCompletedAt),
        hasReview: Boolean(order.review),
        lastMessageSenderId: order.messages[0]?.senderId ?? null,
      },
      user.id,
    );

  const orders = allOrders.filter((order) => {
    const matchesStatus =
      statusFilter === "pending"
        ? ["PENDING", "ACCEPTED"].includes(order.status)
        : statusFilter === "completed"
          ? order.status === "COMPLETED"
          : statusFilter === "cancelled"
            ? order.status === "CANCELLED"
            : true;
    if (!matchesStatus) return false;
    if (!attentionFilter) return true;
    const { needsAction, awaitingReply } = getAttention(order);
    return needsAction || awaitingReply;
  });

  return (
    <PageShell width="medium">
      <PageHeader
        title="我的订单"
        description="站内登记订单意向与进度：卖家确认后线下或面交结算，轻量高效。"
      />

      {/* 订单方向分段切换器与状态筛选（摒弃沉重仪表盘，直接聚焦订单流） */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="grid grid-cols-2 w-full sm:w-auto rounded-xl bg-background-muted p-1 border border-border/60">
          {[
            { key: "buyer", label: "我买到的" },
            { key: "seller", label: "我卖出的" },
          ].map((tab) => {
            const active = role === tab.key;
            return (
              <Link
                key={tab.key}
                href={`/orders?role=${tab.key}${statusFilter ? `&status=${statusFilter}` : ""}${attentionFilter ? "&attention=1" : ""}`}
                prefetch={false}
                className={cn(
                  "flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold transition-all",
                  active
                    ? "bg-background-subtle text-primary shadow-xs"
                    : "text-foreground-muted hover:text-foreground-strong hover:bg-background-subtle/50",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1 -my-1 -mx-4 px-4 sm:mx-0 sm:px-0 w-full sm:w-auto text-xs">
          {[
            { key: "attention", label: "待我处理" },
            { key: "", label: "全部" },
            { key: "pending", label: "进行中" },
            { key: "completed", label: "已完成" },
            { key: "cancelled", label: "已取消" },
          ].map((tab) => {
            const active = tab.key === "attention"
              ? attentionFilter
              : !attentionFilter && statusFilter === tab.key;
            const href = tab.key === "attention"
              ? `/orders?role=${role}&attention=1`
              : `/orders?role=${role}${tab.key ? `&status=${tab.key}` : ""}`;
            return (
              <Link
                key={tab.key || "all"}
                href={href}
                prefetch={false}
                className={cn(
                  "shrink-0 flex h-8 items-center rounded-full px-3 text-xs transition-colors",
                  active
                    ? "bg-foreground-intense text-background-subtle font-medium shadow-2xs"
                    : "text-foreground-muted hover:bg-background-muted hover:text-foreground-intense",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={attentionFilter ? "当前没有待处理事项" : role === "buyer" ? "还没有相关的买入订单" : "还没有相关的卖出订单"}
            description={
              attentionFilter
                ? "需要确认订单或回复留言时，会显示在这里。"
                : role === "buyer"
                  ? "去市集大厅逛逛，找到心仪的资料或闲置后即可下单申请。"
                  : "发布一条挂牌，等待同校同学联系或下单。"
            }
            actions={
              attentionFilter
                ? [{ href: `/orders?role=${role}`, label: "查看全部订单", variant: "primary" }]
                : role === "buyer"
                  ? [
                      { href: MARKET_PATH, label: "逛市集", variant: "primary" },
                      { href: "/publish", label: "发布挂牌" },
                    ]
                  : [{ href: "/publish", label: "发布挂牌", variant: "primary" }]
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-3.5">
          {orders.map((order) => {
            const status =
              ORDER_STATUS_META[order.status as OrderStatus] ?? ORDER_STATUS_META.PENDING;
            const counterparty = role === "buyer" ? order.seller : order.buyer;
            const { needsAction, awaitingReply } = getAttention(order);
            const ownConfirmed = role === "buyer"
              ? Boolean(order.buyerCompletedAt)
              : Boolean(order.sellerCompletedAt);
            const otherConfirmed = role === "buyer"
              ? Boolean(order.sellerCompletedAt)
              : Boolean(order.buyerCompletedAt);
            const completionStatus =
              order.status === "ACCEPTED" && (ownConfirmed || otherConfirmed)
                ? ownConfirmed
                  ? "你已确认，等对方确认"
                  : "对方已确认，等你确认"
                : null;
            return (
              <Card
                key={order.id}
                className="p-4 sm:p-5 bg-background-subtle border-border/80 transition-all duration-200 hover:border-primary/40 hover:shadow-xs"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground-subtle">
                        #{order.orderNo}
                      </span>
                      <Badge variant={TONE[status.tone] ?? "soft"} size="xs" className="font-medium">
                        {status.label}
                      </Badge>
                      {completionStatus ? (
                        <span className="text-[11px] text-foreground-subtle">{completionStatus}</span>
                      ) : null}
                      {needsAction || awaitingReply ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-error-emphasis">
                          <span className="size-2 rounded-full bg-error" aria-label="有待处理操作" />
                          {needsAction ? "需要你处理" : "等你回复"}
                        </span>
                      ) : null}
                    </div>

                    <CardTitle className="text-base font-bold">
                      <Link
                        href={`/orders/${order.id}`}
                        prefetch={false}
                        className="hover:text-primary transition-colors"
                      >
                        {order.title}
                      </Link>
                    </CardTitle>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-subtle">
                      <UserAvatar user={counterparty} size="2xs" />
                      <span>
                        {role === "buyer" ? "卖家" : "买家"}：
                        <span className="font-medium text-foreground-strong">
                          {counterparty.displayName}
                        </span>
                      </span>
                      <span>·</span>
                      <span>下单于 {formatDateTime(order.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between border-t border-border-muted pt-3 sm:border-0 sm:pt-0 shrink-0 gap-2">
                    <div className="text-left sm:text-right">
                      <p className="text-lg font-black tabular text-primary">
                        {formatPrice(order.totalCents)}
                      </p>
                      <p className="text-[11px] text-foreground-subtle">数量: {order.quantity}</p>
                    </div>

                    <div className="flex gap-2">
                      {order.post ? (
                        <Link
                          href={postHref(order.post)}
                          prefetch={false}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          看挂牌
                        </Link>
                      ) : null}
                      <Link
                        href={`/orders/${order.id}`}
                        prefetch={false}
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        订单详情
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
