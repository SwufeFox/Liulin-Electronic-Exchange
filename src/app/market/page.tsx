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
      {/* 顶部 Hero：LLeeX 品牌微环境与高质感检索 */}
      <header className="relative mt-4 overflow-hidden rounded-2xl border border-border/80 bg-background-subtle p-6 shadow-xs sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 size-72 rounded-full bg-primary/8 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-60" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary ring-1 ring-primary/25">
                  LLeeX MARKET
                </span>
                <span className="font-mono text-xs text-foreground-subtle">
                  西南财经大学 · 柳林校区
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
                挂牌市集
              </h1>
              <p className="mt-1 text-xs text-foreground-muted sm:text-sm">
                真实认证学长学姐，课程资料、技能服务与校园闲置即时交换
              </p>
            </div>

            <div className="hidden sm:flex items-center gap-3 rounded-lg border border-border/70 bg-background/60 px-3.5 py-2 backdrop-blur-xs">
              <div className="text-right">
                <div className="font-mono text-xs font-semibold text-foreground-intense">
                  100% 实名
                </div>
                <div className="text-[10px] text-foreground-subtle">全站认证护航</div>
              </div>
              <div className="h-6 w-px bg-border" />
              <div className="text-right">
                <div className="font-mono text-xs font-semibold text-primary">
                  零手续费
                </div>
                <div className="text-[10px] text-foreground-subtle">西财同学互助</div>
              </div>
            </div>
          </div>

          <div className="mt-6 max-w-3xl">
            <SearchForm
              action={MARKET_PATH}
              defaultValue={query.q}
              placeholder="按课程名、关键词或资料类型检索..."
              size="lg"
            />

            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-foreground-subtle">🔥 热门探索</span>
              {HOT_NEEDS.map((item) => (
                <Link
                  key={item.label}
                  href={`${MARKET_PATH}?${new URLSearchParams({ q: item.query }).toString()}`}
                  className="rounded-md border border-border/80 bg-background/80 px-2 py-1 text-xs text-foreground-muted transition-all duration-150 hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* 交易入口与板块筛选 */}
      <section className="mt-6 rounded-xl border border-border/80 bg-background-subtle p-4 shadow-xs" aria-label="搜索与筛选">
        <MarketFilters query={query} basePath={MARKET_PATH} />

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3">
          <span className="me-1 text-xs font-semibold text-foreground-subtle">分类</span>
          {[{ slug: "", name: "全部" }, ...categories.map((category) => ({ slug: category.slug, name: category.name }))].map((item) => {
            const active = (query.category ?? "") === item.slug;
            return (
              <Link
                key={item.slug}
                href={filterHref(query, { category: item.slug || undefined })}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                    : "bg-background-muted/60 text-foreground-muted hover:bg-background-muted hover:text-foreground-intense"
                }`}
              >
                {item.name}
              </Link>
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
