import { Skeleton } from "@appica/ui-react/skeleton";

/**
 * 市集骨架屏。
 *
 * 形状对齐真实内容：标题行 + 搜索框 + 筛选行 + 信息流行，
 * 这样内容到达时不会发生布局跳动。
 */
export default function Loading() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <div className="pt-8 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-4 w-16" />
        </div>
        <Skeleton className="mt-3 h-5 w-64" />
      </div>

      <Skeleton className="h-11 w-full rounded-lg" />

      <div className="mt-4 space-y-3">
        <Skeleton className="h-5 w-72" />
        <Skeleton className="h-5 w-96" />
      </div>

      <div className="mt-6 border-b border-border pb-2">
        <Skeleton className="h-5 w-32" />
      </div>

      <div className="divide-y divide-border-muted border-b border-border-muted">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex items-baseline gap-3 py-4">
            <Skeleton className="h-4 w-8 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="h-5 w-12 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
