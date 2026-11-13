import Link from "next/link";
import { Chip } from "@appica/ui-react/chip";
import {
  Pagination,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationList,
} from "@appica/ui-react/pagination";
import { MARKET_PATH } from "@/lib/post-links";
import { ChevronLeftIcon, ChevronRightIcon } from "@appica/icons-react";

type SearchParams = Record<string, string | undefined>;

function pageHref(basePath: string, params: SearchParams, page: number) {
  const next: SearchParams = { ...params };
  if (page <= 1) delete next.page;
  else next.page = String(page);
  const search = new URLSearchParams(
    Object.entries(next).filter(([, value]) => Boolean(value)) as [string, string][],
  ).toString();
  return search ? `${basePath}?${search}` : basePath;
}

const KIND_DISPLAY_NAMES: Record<string, string> = {
  RESOURCE: "资料",
  GOODS: "闲置",
  WANTED: "需求",
  EXPERIENCE: "经验",
  SUBSTITUTE: "代课",
};

/** 当前生效的筛选条件，用一个可否决的 Badge 展示。 */
export function ActiveFilters({
  query,
  categoryName,
  basePath = MARKET_PATH,
  ignoreKind = true,
}: {
  query: { q?: string; kind?: string; category?: string; course?: string; tag?: string };
  categoryName?: string;
  basePath?: string;
  ignoreKind?: boolean;
}) {
  const items: Array<{ label: string; href: string }> = [];
  const without = (key: string) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (k !== key && k !== "page" && v) params.set(k, String(v));
    }
    const search = params.toString();
    return search ? `${basePath}?${search}` : basePath;
  };

  if (query.q) items.push({ label: `搜索：${query.q}`, href: without("q") });
  if (!ignoreKind && query.kind) items.push({ label: `类型：${KIND_DISPLAY_NAMES[query.kind] ?? query.kind}`, href: without("kind") });
  if (query.category) items.push({ label: `分类：${categoryName ?? "已选分类"}`, href: without("category") });
  if (query.course) items.push({ label: `课程：${query.course}`, href: without("course") });
  if (query.tag) items.push({ label: `标签：${query.tag}`, href: without("tag") });

  if (items.length === 0) return null;

  const resetHref = ignoreKind && query.kind ? `${basePath}?kind=${query.kind}` : basePath;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => (
        <Chip
          key={item.label}
          size="sm"
          variant="soft"
          dismissible
          closeLabel={`移除筛选 ${item.label}`}
          render={<Link href={item.href} prefetch={false} />}
        >
          {item.label}
        </Chip>
      ))}
      <Link href={resetHref} prefetch={false} className="ms-1 text-xs text-foreground-subtle hover:text-primary">
        清除全部
      </Link>
    </div>
  );
}

/** 分页：直接用 Appica 的 Pagination 语义组件 + 路由链接。 */
export function MarketPagination({
  page,
  pageCount,
  basePath = MARKET_PATH,
  params,
}: {
  page: number;
  pageCount: number;
  basePath?: string;
  params: SearchParams;
}) {
  if (pageCount <= 1) return null;

  const pages = new Set<number>([1, pageCount, page]);
  if (page - 1 >= 1) pages.add(page - 1);
  if (page + 1 <= pageCount) pages.add(page + 1);
  const sorted = [...pages].sort((a, b) => a - b);

  return (
    <Pagination variant="outline" size="sm" className="mt-8 justify-center">
      <PaginationList>
        <PaginationItem>
          <PaginationLink
            aria-label="上一页"
            className="px-0"
            disabled={page <= 1}
            render={<Link href={pageHref(basePath, params, Math.max(1, page - 1))} prefetch={false} />}
          >
            <ChevronLeftIcon className="size-4" />
          </PaginationLink>
        </PaginationItem>

        {sorted.map((item, index) => (
          <PaginationItem key={item}>
            {index > 0 && item - sorted[index - 1]! > 1 ? <PaginationEllipsis /> : null}
            {item === page ? (
              <PaginationLink active aria-label={`第 ${item} 页`}>
                {item}
              </PaginationLink>
            ) : (
              <PaginationLink
                aria-label={`第 ${item} 页`}
                render={<Link href={pageHref(basePath, params, item)} prefetch={false} />}
              >
                {item}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}

        <PaginationItem>
          <PaginationLink
            aria-label="下一页"
            className="px-0"
            disabled={page >= pageCount}
            render={<Link href={pageHref(basePath, params, Math.min(pageCount, page + 1))} prefetch={false} />}
          >
            <ChevronRightIcon className="size-4" />
          </PaginationLink>
        </PaginationItem>
      </PaginationList>
    </Pagination>
  );
}
