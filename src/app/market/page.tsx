import Link from "next/link";
import type { Metadata } from "next";
import { listPosts } from "@/server/posts";
import { getCategoriesWithCounts } from "@/server/market";
import { MARKET_PATH, postHref } from "@/lib/post-links";
import { marketSearchParams, parseMarketQuery, toSearchString } from "@/lib/market-query";
import { rawSearchParams } from "@/lib/search-params";
import { SearchForm } from "@/components/search-form";
import { MarketFilters } from "@/components/market-filters";
import { ActiveFilters, MarketPagination } from "@/components/market-parts";
import { BROWSE_ACTIONS, EmptyState } from "@/components/empty-state";
import { PostCard } from "@/components/post-card";

export const dynamic = "force-dynamic";

const KIND_METADATA: Record<string, { title: string; description: string }> = {
  RESOURCE: {
    title: "西财课程资料与学习笔记",
    description: "查找西南财经大学课程笔记、期末复习资料、历年题和学习资源。",
  },
  GOODS: {
    title: "西财校园二手与闲置",
    description: "浏览西南财经大学柳林校区教材、数码和生活用品闲置挂牌。",
  },
  WANTED: {
    title: "西财资料与闲置需求",
    description: "查看西南财经大学学生发布的资料求购和校园闲置需求。",
  },
  EXPERIENCE: {
    title: "西财学习与校园经验",
    description: "浏览西南财经大学学生分享的课程学习、考研、实习与校园经验。",
  },
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const query = parseMarketQuery(rawSearchParams(await searchParams));
  const kindMeta = query.kind ? KIND_METADATA[query.kind] : undefined;
  const hasNonKindFilter = Boolean(
    query.q || query.category || query.course || query.tag || query.page > 1,
  );
  const canonical = query.kind ? `/market?kind=${query.kind}` : MARKET_PATH;

  return {
    title: kindMeta?.title ?? "市集大厅",
    description:
      kindMeta?.description ??
      "浏览西南财经大学学生发布的课程资料、学习经验、校园闲置和求购需求。",
    alternates: { canonical },
    robots: hasNonKindFilter
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}
const PAGE_SIZE = 20;

function filterHref(query: ReturnType<typeof parseMarketQuery>, overrides: Record<string, string | undefined>) {
  return `${MARKET_PATH}${toSearchString(marketSearchParams(query, { ...overrides, page: 1 }))}`;
}

export default async function MarketPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const rawParams = await searchParams;
  const query = parseMarketQuery(rawSearchParams(rawParams));
  const listQuery = marketSearchParams(query);
  const params = Object.fromEntries(
    Object.entries(listQuery).filter(([key]) => key !== "page"),
  ) as Record<string, string>;
  const [result, categories] = await Promise.all([
    listPosts({ q: query.q, kind: query.kind, category: query.category, course: query.course, tag: query.tag, sort: query.sort, page: query.page, pageSize: PAGE_SIZE }),
    // 分类条只在学习资料视图渲染，其他视图不必承担计数查询。
    query.kind === "RESOURCE" ? getCategoriesWithCounts() : Promise.resolve([]),
  ]);
  const hasQuery = Boolean(query.q || query.kind || query.category || query.course || query.tag);
  const categoryName = categories.find((category) => category.slug === query.category)?.name
    ?? result.posts.find((post) => post.category?.slug === query.category)?.category?.name;
  const pinnedPost = result.posts.find((p) => p.pinned);
  const regularPosts = result.posts
    .filter((p) => !p.pinned)
    .sort((a, b) => {
      const aSold = (a.kind === "GOODS" || a.kind === "SUBSTITUTE") && a.stock <= 0;
      const bSold = (b.kind === "GOODS" || b.kind === "SUBSTITUTE") && b.stock <= 0;
      if (aSold !== bSold) return aSold ? 1 : -1;
      return 0;
    });

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6">
      {/* 紧凑标题与搜索栏：桌面端同行，第一屏迅速呈现内容 */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3.5">
        <div className="flex items-baseline gap-2">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground-intense">
            校园集市
          </h1>
          <span className="hidden sm:inline text-xs text-foreground-subtle">
            西财同学课业资料与闲置交换
          </span>
        </div>

        <div className="w-full sm:w-80 md:w-96">
          <SearchForm
            action={MARKET_PATH}
            defaultValue={query.q}
            hiddenParams={params}
            placeholder="搜索资料、闲置、需求"
            minimal
          />
        </div>
      </header>

      {/* 紧凑分类与排序工具栏 */}
      <section className="border-y border-border py-2" aria-label="搜索与筛选">
        <MarketFilters query={query} total={result.total} basePath={MARKET_PATH} />
        {result.searchWindow ? (
          <p className="mt-2 text-xs text-foreground-subtle">
            仅搜索最新 {result.searchWindow} 条已发布市集挂牌，结果数量仅对应该范围。支持中文短词、标签和课程匹配。
          </p>
        ) : null}

        {/* 仅在学习资料板块展示二级分类 */}
        {query.kind === "RESOURCE" ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/50 text-xs">
            <span className="me-1 font-medium text-foreground-subtle">类别:</span>
            {[{ slug: "", name: "全部" }, ...categories.map((category) => ({ slug: category.slug, name: category.name }))].map((item) => {
              const active = (query.category ?? "") === item.slug;
              return (
                <Link
                  key={item.slug}
                  href={filterHref(query, { category: item.slug || undefined })}
                  prefetch={false}
                  className={`rounded-md px-2.5 py-0.5 text-xs transition-colors ${
                    active
                      ? "bg-foreground-intense text-background-subtle font-medium"
                      : "text-foreground-muted hover:bg-background-muted hover:text-foreground-intense"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* 活跃过滤条件（如果有） */}
      {hasQuery ? (
        <div className="pt-2.5">
          <ActiveFilters query={query} categoryName={categoryName} basePath={MARKET_PATH} />
        </div>
      ) : null}

      {/* 市场列表：置顶公告条 + 紧凑挂牌流 */}
      <section className="mt-3">
        {pinnedPost ? (
          <div className="mb-3 flex items-center justify-between rounded-lg border border-border/70 bg-background-subtle px-3.5 py-2 text-xs text-foreground-muted">
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                公告
              </span>
              <Link
                href={postHref(pinnedPost)}
                className="truncate font-medium text-foreground-intense hover:text-primary transition-colors"
                prefetch={false}
              >
                {pinnedPost.title}
              </Link>
              {pinnedPost.summary ? (
                <span className="hidden sm:inline truncate text-foreground-subtle">
                  — {pinnedPost.summary}
                </span>
              ) : null}
            </div>
            <Link
              href={postHref(pinnedPost)}
              className="shrink-0 font-medium text-primary hover:underline ms-2 text-[11px]"
              prefetch={false}
            >
              查看 →
            </Link>
          </div>
        ) : null}

        {regularPosts.length === 0 && !pinnedPost ? (
          <div className="py-12">
            <EmptyState
              title={hasQuery ? "未找到匹配结果" : "暂无内容"}
              description={hasQuery ? "建议缩减关键词，或尝试搜索课程名（如 计量经济学、高等数学）。也可以直接清除筛选。" : "成为第一个在此发布的同学。"}
              actions={
                hasQuery
                  ? [
                      { href: MARKET_PATH, label: "清除筛选", variant: "primary" as const },
                      { href: "/publish", label: "发布" },
                    ]
                  : BROWSE_ACTIONS
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {regularPosts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}

        <div className="mt-8">
          <MarketPagination page={result.page} pageCount={result.pageCount} basePath={MARKET_PATH} params={params} />
        </div>
      </section>
    </main>
  );
}
