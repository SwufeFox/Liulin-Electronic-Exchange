"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { substituteHref, type SubstituteQuery } from "@/lib/substitute-query";
import { postHref } from "@/lib/post-links";
import { cn } from "@/lib/cn";
import { ArrowRightIcon, ChevronLeftIcon } from "@appica/icons-react";

export function SubstituteViewSwitcher({
  matrix,
  orderPanel,
  myQuotesCount,
  selectedSlotLabel,
}: {
  matrix: React.ReactNode;
  orderPanel: React.ReactNode;
  myQuotesCount: number;
  selectedSlotLabel?: string;
}) {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("view") === "order" ? "order" : "matrix";
  function setActiveTab(view: "matrix" | "order") {
    if (view === activeTab) return;
    window.history.pushState(null, "", substituteHref(Object.fromEntries(searchParams), {
      view: view === "order" ? "order" : undefined,
    }));
  }

  return (
    <div>
      {/* 移动端视图分段切换器（仅在窄屏下显示） */}
      <div className="mb-4 lg:hidden">
        <div className="grid grid-cols-2 rounded-xl border border-border/80 bg-background-muted p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={cn(
              "flex h-9.5 items-center justify-center rounded-lg text-xs font-semibold transition-all",
              activeTab === "matrix"
                ? "bg-background-subtle text-foreground-intense shadow-xs"
                : "text-foreground-muted hover:text-foreground-strong"
            )}
          >
            📊 时段行情盘
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("order")}
            className={cn(
              "relative flex h-9.5 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all",
              activeTab === "order"
                ? "bg-background-subtle text-foreground-intense shadow-xs"
                : "text-foreground-muted hover:text-foreground-strong"
            )}
          >
            <span>📝 挂单面板</span>
            {myQuotesCount > 0 ? (
              <span className="rounded-full bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                {myQuotesCount}
              </span>
            ) : null}
          </button>
        </div>

        {/* 选定时段提示（在行情盘视图下引导去挂单） */}
        {selectedSlotLabel && activeTab === "matrix" ? (
          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-primary/25 bg-primary-subtle/40 px-3 py-2 text-xs">
            <span className="text-primary-strong">
              已选时段：<strong>{selectedSlotLabel}</strong>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("order")}
              className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
            >
              <span>去挂单</span>
              <ArrowRightIcon className="size-3" />
            </button>
          </div>
        ) : null}

        {/* 挂单视图下的快速返回提示 */}
        {activeTab === "order" ? (
          <div className="mt-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab("matrix")}
              className="inline-flex items-center gap-1 text-xs font-medium text-foreground-subtle hover:text-foreground-intense"
            >
              <ChevronLeftIcon className="size-3.5" />
              <span>返回行情盘</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* 主栅格：桌面端左右双列；移动端根据选中的 Tab 决定展示哪部分 */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className={cn("min-w-0", activeTab === "matrix" ? "block" : "hidden lg:block")}>
          {matrix}
        </div>

        <aside
          className={cn(
            "min-w-0 lg:sticky lg:top-20 lg:self-start",
            activeTab === "order" ? "block" : "hidden lg:block"
          )}
        >
          {orderPanel}
        </aside>
      </div>
    </div>
  );
}

/** 从当前浏览器 URL 合并，保留原生 history 切换后的面板状态。 */
export function SubstituteQueryLink({
  query,
  patch,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "prefetch"> & {
  query: SubstituteQuery;
  patch: Partial<SubstituteQuery>;
}) {
  const searchParams = useSearchParams();
  const currentQuery = { ...query, ...Object.fromEntries(searchParams), view: searchParams.get("view") ?? undefined };
  return <Link {...props} href={substituteHref(currentQuery, patch)} prefetch={false} />;
}

export function SubstitutePostLink({
  slug,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "prefetch"> & { slug: string }) {
  const searchParams = useSearchParams();
  const returnTo = substituteHref(Object.fromEntries(searchParams));
  return <Link {...props} href={`${postHref({ slug })}?${new URLSearchParams({ next: returnTo })}`} prefetch={false} />;
}
