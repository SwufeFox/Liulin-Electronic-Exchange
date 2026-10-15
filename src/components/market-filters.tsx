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
import { SORT_LABEL, SORT_OPTIONS, type SortOption } from "@/lib/domain";
import { toSearchString, type MarketQuery } from "@/lib/market-query";
import { cn } from "@/lib/cn";

const KIND_TABS: Array<{ value: string; label: string }> = [
  { value: "ALL", label: "全部" },
  { value: "RESOURCE", label: "学习资料" },
  { value: "GOODS", label: "校园闲置" },
  { value: "WANTED", label: "求购需求" },
  { value: "EXPERIENCE", label: "经验分享" },
];

const SORT_ITEMS: Record<string, string> = Object.fromEntries(
  SORT_OPTIONS.map((value) => [value, SORT_LABEL[value]]),
);

export function MarketFilters({
  query,
  total,
  basePath = "/market",
}: {
  query: MarketQuery;
  total?: number;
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
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      {/* 极简分类标签 */}
      <div className="flex w-full items-center gap-1 overflow-x-auto scrollbar-none sm:w-auto">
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
                "relative shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2",
                active
                  ? "bg-primary-subtle text-primary-strong ring-1 ring-inset ring-primary/20"
                  : "text-foreground-muted hover:bg-background-muted hover:text-foreground-intense",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 结果数与排序方式组合 */}
      <div className="flex shrink-0 items-center justify-between sm:justify-end gap-3 text-xs">
        {total !== undefined ? (
          <span className="font-mono text-xs text-foreground-subtle whitespace-nowrap shrink-0">
            {total} 条
          </span>
        ) : null}
        <Select
          items={SORT_ITEMS}
          value={query.sort}
          disabled={pending}
          onValueChange={(value) => go({ sort: String(value) as SortOption })}
        >
          <SelectTrigger
            aria-label="排序方式"
            className="h-8 border-0 bg-transparent px-2 text-xs text-foreground-muted shadow-none hover:bg-background-muted hover:text-foreground-intense"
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
