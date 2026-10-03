import type { Metadata } from "next";
import Link from "next/link";
import { PostCard } from "@/components/post-card";
import { UserAvatar } from "@/components/user-avatar";
import { SearchForm } from "@/components/search-form";
import { EmptyState } from "@/components/empty-state";
import { SUB_SIDE_META, todaySubstituteDate } from "@/lib/substitute";
import { PriceFigure } from "@/components/price-figure";
import { LiulinIndexTicker } from "@/components/ll-index-ticker";
import { listPosts } from "@/server/posts";
import { getSubstituteBook, type SubstituteQuote } from "@/server/substitute";
import { cn } from "@/lib/cn";
import { ArrowRightIcon } from "@appica/icons-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "LLeeX 柳林电子交易所 — 西财校园二手与代课互助社区",
  description: "探索西南财经大学柳林校区闲置物品、学习教材、考研笔记与代课互助。",
};

const HOT_TAGS = [
  { label: "计量经济学", href: "/market?q=计量经济学" },
  { label: "高等数学", href: "/market?q=高等数学" },
  { label: "四六级", href: "/market?q=四六级" },
  { label: "期末复习", href: "/market?q=期末" },
  { label: "考研396", href: "/market?q=考研" },
  { label: "校园闲置", href: "/market?kind=GOODS" },
  { label: "代课互助", href: "/substitute" },
];

const FEED_TABS = [
  { key: "all", label: "全部动态", href: "/" },
  { key: "goods", label: "闲置出清", href: "/?tab=goods" },
  { key: "resource", label: "学习资料", href: "/?tab=resource" },
  { key: "substitute", label: "代课互助", href: "/?tab=substitute" },
];

function SubstituteQuoteCard({ quote }: { quote: SubstituteQuote }) {
  return (
    <article className="group relative flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs hover:shadow-sm hover:border-slate-300 hover:-translate-y-[1px] dark:border-border/70 dark:bg-background-subtle dark:hover:border-border-emphasis dark:hover:bg-background-muted/30 transition-all duration-200 animate-fade-in">
      <div>
        <div className="flex items-start justify-between gap-4">
          <h3 className="min-w-0 flex-1 text-[16px] sm:text-[17px] font-bold leading-[1.35] tracking-tight text-foreground-intense transition-colors group-hover:text-primary">
            <Link
              href={`/post/${quote.slug}`}
              prefetch={false}
              className="focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl"
            >
              {quote.title}
            </Link>
          </h3>
          <div className="shrink-0 pt-0.5 text-right">
            <PriceFigure
              cents={quote.priceCents}
              freeLabel="人情"
              suffix={quote.priceCents > 0 ? "/节" : undefined}
            />
          </div>
        </div>

        {quote.summary ? (
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.7] text-neutral-500 dark:text-neutral-400 font-normal">
            {quote.summary}
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex items-center justify-between text-[12px] text-foreground-subtle pt-3 border-t border-slate-100/90 dark:border-white/[0.06]">
        <div className="flex min-w-0 items-center gap-2">
          <UserAvatar user={quote.author} size="sm" />
          <span className="truncate font-medium text-foreground-muted">{quote.author.displayName}</span>
          <span className="text-slate-300 dark:text-border">·</span>
          <span className="truncate font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
            {SUB_SIDE_META[quote.side].label} · {quote.date} · {quote.slot.sessionLabel}第{quote.slot.ticker}节
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-foreground-muted group-hover:text-primary transition-colors">
          时段挂单 <ArrowRightIcon className="size-3" />
        </span>
      </div>
    </article>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawTab = params.tab;
  const activeTab = Array.isArray(rawTab) ? rawTab[0] : rawTab ?? "all";

  const [postsResult, substituteBook] = await Promise.all([
    activeTab === "substitute"
      ? Promise.resolve({ posts: [], total: 0 })
      : listPosts({
          kind: activeTab === "goods" ? "GOODS" : activeTab === "resource" ? "RESOURCE" : undefined,
          pageSize: activeTab === "all" ? 10 : 16,
          sort: "latest",
        }),
    activeTab === "goods" || activeTab === "resource"
      ? Promise.resolve(null)
      : getSubstituteBook(todaySubstituteDate()),
  ]);

  const substituteQuotes = substituteBook
    ? substituteBook.rows
        .flatMap((r) => [...r.seek.quotes, ...r.take.quotes])
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, activeTab === "substitute" ? 16 : 4)
  : [];

  const posts = postsResult.posts;
  const hasContent = posts.length > 0 || substituteQuotes.length > 0;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6">
      {/* 视觉主锚点：浅色为「图纸蓝」纸面，深色为群青底，共用经纬金融坐标纹理与戏剧性尺度排版 */}
      <section className="relative overflow-hidden rounded-2xl border border-[#d6e3f3] bg-gradient-to-b from-[#f7fafe] via-[#f1f6fd] to-[#ebf3fc] px-6 py-12 text-center shadow-sm sm:py-16 sm:px-10 dark:border-white/[0.08] dark:from-[#090f1e] dark:via-[#070c18] dark:to-[#050812] dark:shadow-2xl">
        {/* 背景 1：微妙的径向中心漫射光源 */}
        <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 size-96 rounded-full bg-blue-500/10 blur-3xl select-none dark:bg-blue-600/15" />

        {/* 背景 2：金融交易所矢量经纬线与斐波那契网格刻度 */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full stroke-blue-600/[0.09] select-none dark:stroke-blue-400/[0.07] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_70%,transparent_100%)]"
        >
          <defs>
            <pattern id="exchange-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 32V0h32" fill="none" strokeWidth="1" strokeDasharray="1 3" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#exchange-grid)" />
          {/* 四角经纬度与几何刻度十字星 */}
          <path d="M16 16h8M20 12v8M780 16h8M784 12v8" stroke="currentColor" strokeWidth="1" />
        </svg>

        {/* 经纬度地理坐标与终端版本（右上角微印章） */}
        <div className="absolute right-4 top-3 hidden font-mono text-[9px] tracking-widest text-blue-700/45 uppercase sm:block select-none dark:text-blue-300/40">
          LAT 30.68° N · LON 103.82° E
        </div>

        <div className="relative z-10 mx-auto max-w-xl">
          {/* 状态徽标 Pill：999px 全圆角，与硬朗 6px 卡片形成有意识的层级对抗 */}
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/25 bg-blue-600/[0.07] px-3.5 py-1 font-mono text-[11px] font-medium tracking-[0.12em] text-blue-700 select-none shadow-2xs backdrop-blur-xs dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-300">
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>LLeeX · 柳林电子交易所</span>
          </div>

          {/* 主标题：戏剧性超大字号 (34-44px) + 紧凑字间距 (-0.035em) */}
          <h1 className="mt-4 text-2xl sm:text-[42px] font-extrabold tracking-[-0.035em] text-[#0b1b33] leading-[1.18] dark:text-white">
            流通学业智慧与校园资产
          </h1>

          {/* 副标题：收细缩紧 (13-14px)，强化排版比例反差与呼吸感 */}
          <p className="mt-3 max-w-lg mx-auto text-xs sm:text-[14px] font-normal leading-relaxed text-slate-500 tracking-wide dark:text-blue-200/70">
            西财学子自营的课程真题、自制笔记、实物闲置与全日双向代课行情。
          </p>

          <div className="mt-7.5 sm:mt-8">
            <SearchForm
              action="/market"
              size="md"
              inverted
              placeholder="按课程代码 (JLJ/FIN)、资料或闲置搜索…"
            />

            <div className="mt-4.5 flex flex-wrap items-center justify-center gap-1.5 overflow-x-auto py-0.5 text-xs no-scrollbar">
              <span className="shrink-0 font-mono text-[11px] text-slate-400 me-1 dark:text-blue-300/60">热门标的:</span>
              {HOT_TAGS.map((tag) => (
                <Link
                  key={tag.label}
                  href={tag.href}
                  prefetch={false}
                  className="shrink-0 rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-1 font-mono text-[11px] text-slate-600 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:text-primary hover:shadow-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-blue-100/75 dark:hover:border-primary/40 dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  {tag.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 动态 Feed 流：轻量分类 Tab 与双列卡片流 */}
      <section className="mt-8" aria-label="校园动态流">
        <div className="flex flex-col gap-3 border-b border-slate-200/80 sm:flex-row sm:items-end sm:justify-between dark:border-white/[0.08]">
          <div className="flex items-end gap-6 overflow-x-auto scrollbar-none">
            {FEED_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  prefetch={false}
                  className={cn(
                    "relative shrink-0 pb-2.5 text-[13px] transition-colors",
                    isActive
                      ? "font-semibold text-primary after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-primary dark:text-primary dark:after:bg-primary"
                      : "font-medium text-neutral-400 hover:text-neutral-900 dark:text-neutral-500 dark:hover:text-neutral-100",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3 pb-2.5">
            <LiulinIndexTicker />
            <Link
              href="/market"
              prefetch={false}
              className="group text-xs font-medium text-foreground-muted hover:text-primary transition-colors inline-flex items-center gap-1"
            >
              <span>进入集市大厅</span>
              <ArrowRightIcon className="size-3 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {!hasContent ? (
          <div className="py-14">
            <EmptyState
              title="今日大盘平静，尚无活跃挂单"
              description="同学们可能正在腾飞楼自习或西门散步，你可以成为今天的首位挂单者。"
              actions={[
                { href: "/publish", label: "发起首次挂牌", variant: "primary" },
                { href: "/substitute", label: "查阅代课大厅", variant: "outline" },
              ]}
            />
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {/* 全部视图下的代课速览 */}
            {activeTab === "all" && substituteQuotes.length > 0 ? (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider uppercase text-foreground-subtle font-mono">
                    代课互助 · 当日挂单
                  </span>
                  <Link
                    href="/substitute"
                    prefetch={false}
                    className="text-xs text-primary hover:underline font-mono"
                  >
                    打开完整时段行情盘 →
                  </Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-4.5">
                  {substituteQuotes.map((quote) => (
                    <SubstituteQuoteCard key={quote.id} quote={quote} />
                  ))}
                </div>
              </div>
            ) : null}

            {/* 帖子与商品流 */}
            {posts.length > 0 ? (
              <div>
                {activeTab === "all" && substituteQuotes.length > 0 ? (
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider uppercase text-foreground-subtle font-mono">
                      最新资料与闲置
                    </span>
                    <Link
                      href="/market"
                      prefetch={false}
                      className="text-xs text-primary hover:underline font-mono"
                    >
                      浏览集市
                    </Link>
                  </div>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-4.5">
                  {posts.map((post) => (
                    <PostCard key={post.id} post={post} />
                  ))}
                </div>
              </div>
            ) : null}

            <div className="pt-6 text-center">
              <Link
                href={activeTab === "substitute" ? "/substitute" : "/market"}
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background-subtle px-5 py-2 text-xs font-medium text-foreground-muted hover:border-primary hover:text-primary transition-all shadow-2xs"
              >
                <span>查看更多精彩内容</span>
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
