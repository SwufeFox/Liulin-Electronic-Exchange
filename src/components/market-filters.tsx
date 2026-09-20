"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@appica/ui-react/select";
import { Button } from "@appica/ui-react/button";
import { SORT_LABEL, SORT_OPTIONS, type SortOption } from "@/lib/domain";
import { toSearchString, type MarketQuery } from "@/lib/market-query";
import { cn } from "@/lib/cn";
import { ArrowsSortIcon } from "@appica/icons-react";

const KIND_TABS: Array<{ value: string; label: string }> = [
  { value: "ALL", label: "全部挂牌" },
  { value: "RESOURCE", label: "学习资料" },
  { value: "GOODS", label: "校园闲置" },
  { value: "WANTED", label: "求购大厅" },
  { value: "EXPERIENCE", label: "经验分享" },
];

const SORT_ITEMS: Record<string, string> = Object.fromEntries(
  SORT_OPTIONS.map((value) => [value, SORT_LABEL[value]]),
);

export function MarketFilters({
  query,
  basePath = "/market",
}: {
  query: MarketQuery;
  basePath?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const go = (overrides: Partial<MarketQuery>) => {
    startTransition(() => {
      router.push(`${basePath}${toSearchString(marketParams({ ...query, ...overrides }))}`);
    });
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* 紧凑胶囊底座 Segmented Tabs */}
      <div className="flex w-full items-center overflow-x-auto rounded-lg border border-border bg-background-muted/70 p-1 scrollbar-none sm:w-auto">
        {KIND_TABS.map((tab) => {
          const active = (query.kind ?? "ALL") === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              disabled={pending}
              onClick={() =>
                go({ kind: tab.value === "ALL" ? undefined : (tab.value as never) })
              }
              className={cn(
                "relative shrink-0 rounded-md px-3 py-1 text-xs font-semibold transition-all duration-150",
                active
                  ? "bg-background-subtle text-primary shadow-xs ring-1 ring-border/80"
                  : "text-foreground-muted hover:text-foreground-intense"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 排序方式下拉 */}
      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1 text-xs text-foreground-subtle sm:inline-flex">
          <ArrowsSortIcon className="size-3.5" />
          排序
        </span>
        <Select
          items={SORT_ITEMS}
          value={query.sort}
          disabled={pending}
          onValueChange={(value) => go({ sort: String(value) as SortOption })}
        >
          <SelectTrigger
            aria-label="排序方式"
            className="h-9"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((value) => (
              <SelectItem key={value} value={value}>
                {SORT_LABEL[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function marketParams(query: MarketQuery): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.q) params.q = query.q;
  if (query.kind) params.kind = query.kind;
  if (query.sort && query.sort !== "latest") params.sort = query.sort;
  if (query.category) params.category = query.category;
  if (query.course) params.course = query.course;
  if (query.tag) params.tag = query.tag;
  return params;
}
