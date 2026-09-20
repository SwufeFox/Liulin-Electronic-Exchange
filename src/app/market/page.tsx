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
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      {/* 顶部市场索引：与全站完全统一的标题与标语位置 */}
      <header className="border-b border-border pb-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold tracking-widest text-primary">
                LLeeX
              </span>
              <span className="text-border-strong">/</span>
              <span className="font-mono text-xs text-foreground-subtle">
                SWUFE CAMPUS EXCHANGE
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
              市集大厅
            </h1>
            <p className="mt-1.5 text-sm text-foreground-muted">
              浏览在校同学发布的各类课程资料、闲置物品与求购需求
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-foreground-subtle">
            <span>实名学生认证 100%</span>
            <span>·</span>
            <span>平台零交易抽成</span>
          </div>
        </div>

        {/* 核心检索 */}
        <div className="mt-6 max-w-2xl">
          <SearchForm
            action={MARKET_PATH}
            defaultValue={query.q}
            placeholder="按课程名、关键词或资料类型检索..."
            size="lg"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-foreground-subtle">热门:</span>
            {HOT_NEEDS.slice(0, 4).map((item) => (
              <Link
                key={item.label}
                href={`${MARKET_PATH}?${new URLSearchParams({ q: item.query }).toString()}`}
                className="text-foreground-muted hover:text-primary transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </header>

      {/* 核心一级分类与排序 */}
      <section className="border-b border-border py-4" aria-label="搜索与筛选">
        <MarketFilters query={query} basePath={MARKET_PATH} />

        {/* 仅在学习资料板块展示二级分类，不喧宾夺主 */}
        {query.kind === "RESOURCE" ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/50 text-xs">
            <span className="me-1 font-medium text-foreground-subtle">类别:</span>
            {[{ slug: "", name: "全部" }, ...categories.map((category) => ({ slug: category.slug, name: category.name }))].map((item) => {
              const active = (query.category ?? "") === item.slug;
              return (
                <Link
                  key={item.slug}
                  href={filterHref(query, { category: item.slug || undefined })}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    active
                      ? "bg-foreground-intense text-background-subtle font-medium"
                      : "text-foreground-muted hover:text-foreground-intense"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>
        ) : null}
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
