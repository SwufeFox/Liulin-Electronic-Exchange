import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge } from "@appica/ui-react/badge";
import { listPosts } from "@/server/posts";
import { getCategoriesWithCounts } from "@/server/market";
import { MARKET_PATH } from "@/lib/post-links";
import { marketSearchParams, parseMarketQuery, toSearchString } from "@/lib/market-query";
import { rawSearchParams } from "@/lib/search-params";
import { getCurrentUser } from "@/lib/auth";
import { SearchForm } from "@/components/search-form";
import { MarketFilters } from "@/components/market-filters";
import { ActiveFilters, MarketPagination } from "@/components/market-parts";
import { BROWSE_ACTIONS, EmptyState } from "@/components/empty-state";
import { PostCard } from "@/components/post-card";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "柳林市场",
  description: "校园里的资料、技能与闲置交换平台 · 西南财经大学",
  robots: { index: false, follow: false },
};
const PAGE_SIZE = 20;
const HOT_NEEDS = [
  { label: "高数二刷资料", query: "高等数学" },
  { label: "计量经济学期末", query: "计量经济学" },
  { label: "Python兼职/代码", query: "Python" },
  { label: "四六级真题", query: "四六级" },
  { label: "396经济类联考", query: "396" },
  { label: "考研专业课笔记", query: "考研" },
];

function filterHref(query: ReturnType<typeof parseMarketQuery>, overrides: Record<string, string | undefined>) {
  return `${MARKET_PATH}${toSearchString(marketSearchParams(query, { ...overrides, page: 1 }))}`;
}

export default async function MarketPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [user, rawParams] = await Promise.all([getCurrentUser(), searchParams]);
  const query = parseMarketQuery(rawSearchParams(rawParams));
  const listQuery = marketSearchParams(query);
  const returnTo = `${MARKET_PATH}${toSearchString(listQuery)}`;
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  const params = Object.fromEntries(Object.entries(listQuery).filter(([key]) => key !== "page")) as Record<string, string>;
  const [result, categories] = await Promise.all([
    listPosts({ q: query.q, kind: query.kind, category: query.category, course: query.course, tag: query.tag, sort: query.sort, page: query.page, pageSize: PAGE_SIZE }),
    getCategoriesWithCounts(),
  ]);
  const hasQuery = Boolean(query.q || query.kind || query.category || query.course || query.tag);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
      {/* 顶部 Hero：克制简洁的市场定位与搜索 */}
      <header className="border-b border-border pb-8 pt-8 sm:pb-10 sm:pt-12">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-foreground-intense">柳林市场</h1>
          <p className="mt-2 text-sm leading-6 text-foreground-muted">
            校园里的资料、技能与闲置交换平台
          </p>
        </div>

        <div className="mt-7 max-w-4xl">
          <SearchForm
            action={MARKET_PATH}
            defaultValue={query.q}
            placeholder="搜索你需要的课程资料、校园闲置、求购需求..."
            size="lg"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-foreground-subtle">🔥 热门需求</span>
            {HOT_NEEDS.map((item) => (
              <Badge
                key={item.label}
                variant="outline"
                size="sm"
                className="cursor-pointer hover:border-primary/50"
                render={<Link href={`${MARKET_PATH}?${new URLSearchParams({ q: item.query }).toString()}`} />}
              >
                {item.label}
              </Badge>
            ))}
          </div>
        </div>
      </header>

      {/* 交易入口与板块筛选 */}
      <section className="border-b border-border py-5" aria-label="搜索与筛选">
        <MarketFilters query={query} basePath={MARKET_PATH} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="me-1 text-xs font-medium text-foreground-subtle">分类</span>
          {[{ slug: "", name: "全部" }, ...categories.map((category) => ({ slug: category.slug, name: category.name }))].map((item) => {
            const active = (query.category ?? "") === item.slug;
            return (
              <Badge
                key={item.slug}
                variant={active ? "primary" : "soft"}
                size="sm"
                className="cursor-pointer"
                render={<Link href={filterHref(query, { category: item.slug || undefined })} />}
              >
                {item.name}
              </Badge>
            );
          })}
        </div>
      </section>

      {/* 市场挂牌列表：高信息密度卡片网格 */}
      <section className="mt-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-lg font-bold text-foreground-intense">
              {hasQuery ? `搜索结果` : "挂牌市场"}
            </h2>
            <span className="font-mono text-xs text-foreground-subtle">
              {hasQuery ? `找到 ${result.total} 条匹配资产` : `共 ${result.total} 条有效挂牌`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ActiveFilters query={query} basePath={MARKET_PATH} />
          </div>
        </div>

        {result.posts.length === 0 ? (
          <div className="py-12">
            <EmptyState
              title={hasQuery ? "未找到匹配的挂牌资产" : "当前板块暂无挂牌"}
              description={hasQuery ? "建议缩减关键词，或尝试搜索课程名（如 计量经济学、高等数学）。" : "成为第一个在此发布挂牌或求购的同学。"}
              actions={BROWSE_ACTIONS}
            />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {result.posts.map((post) => (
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
