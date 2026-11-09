import { Skeleton } from "@appica/ui-react/skeleton";

/**
 * 市集骨架屏。
 *
 * 形状对齐真实市集：标题 + 搜索框 + 筛选行 + 双列卡片网格，
 * 这样内容到达时不会发生布局跳动。
 */
export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6">
      <div className="flex flex-col gap-3 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="hidden h-4 w-40 sm:block" />
        </div>
        <Skeleton className="h-10 w-full rounded-lg sm:w-80 md:w-96" />
      </div>

      <div className="border-y border-border py-2">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-7 w-16 rounded-full" />
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-border bg-background-subtle p-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-10 rounded-full" />
            </div>
            <Skeleton className="mt-3 h-5 w-4/5" />
            <Skeleton className="mt-2 h-3.5 w-full" />
            <Skeleton className="mt-1.5 h-3.5 w-3/5" />
            <div className="mt-4 flex items-center justify-between border-t border-border-muted pt-3">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
