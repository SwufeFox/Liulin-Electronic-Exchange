import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { PostCard } from "@/components/post-card";
import { WillowLine } from "@/components/willow-line";
import { listPosts } from "@/server/posts";
import { getMarketSnapshot, getHotCourses } from "@/server/market";
import { formatCount } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "柳林电子交易所 LLeeX",
  description: "西南财经大学校园资料、闲置与代课交换平台。",
};

const SECTORS = [
  {
    title: "学习资料",
    desc: "期末真题 · 课程笔记 · 课件代码",
    href: "/market?kind=RESOURCE",
  },
  {
    title: "校园闲置",
    desc: "二手教材 · 数码配件 · 生活好物",
    href: "/market?kind=GOODS",
  },
  {
    title: "代课互助",
    desc: "空堂课表匹配 · 互助行情盘",
    href: "/substitute",
  },
  {
    title: "需求大厅",
    desc: "急求资料 · 悬赏征集 · 需求发布",
    href: "/market?kind=WANTED",
  },
];

const QUICK_COURSES = [
  { label: "高等数学", q: "高等数学" },
  { label: "计量经济学", q: "计量经济学" },
  { label: "微观经济学", q: "微观经济学" },
  { label: "Python兼职", q: "Python" },
  { label: "考研资料", q: "考研" },
];

export default async function HomePage() {
  const [latest, snapshot, hotCourses] = await Promise.all([
    listPosts({ sort: "latest", pageSize: 8 }),
    getMarketSnapshot(),
    getHotCourses(5),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6">
      {/* 市场头部与实时流动三联数字（合并 Hero 与市场看板） */}
      <section className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground-intense sm:text-2xl">
              柳林市场
            </h1>
            <span className="font-mono text-[11px] text-foreground-subtle tracking-wider uppercase">
              Live Exchange
            </span>
          </div>
          <p className="mt-1.5 text-xs text-foreground-muted">
            西南财经大学校内去中心化知识资料、闲置物品与空堂互助盘
          </p>
        </div>

        {/* 核心市场状态三联数字（视觉焦点，带状态色） */}
        <div className="flex items-center gap-6 text-right sm:border-l sm:border-border/70 sm:pl-6">
          <div>
            <div className="font-mono text-2xl font-bold text-primary tabular">
              {formatCount(snapshot.totalPosts)}
            </div>
            <div className="text-[11px] text-foreground-subtle">在售挂牌</div>
          </div>
          <div className="h-8 w-px bg-border/70" />
          <div>
            <div className="font-mono text-2xl font-bold text-teal-800 dark:text-teal-300 tabular">
              {formatCount(snapshot.downloads24h)}
            </div>
            <div className="text-[11px] text-foreground-subtle">今日交换</div>
          </div>
          <div className="h-8 w-px bg-border/70" />
          <div>
            <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular">
              {formatCount(snapshot.totalWanted)}
            </div>
            <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">求购急需</div>
          </div>
        </div>
      </section>

      {/* 核心搜索区 */}
      <section className="mt-6">
        <SearchForm
          size="lg"
          placeholder="搜课程资料、急求需求、空堂代课、闲置好物..."
        />

        {/* 热门流向：带离散暖色状态点 ● 急求 */}
        {hotCourses.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] text-foreground-subtle shrink-0">实时流向：</span>
            {hotCourses.map((course) => (
              <Link
                key={course.id}
                href={`/market?course=${course.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background-subtle px-2.5 py-0.5 text-xs text-foreground-muted transition-colors hover:border-primary hover:text-foreground-intense"
              >
                <span>{course.name}</span>
                {course.wantedCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                    <span>{course.wantedCount}人急求</span>
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-foreground-subtle">
                    {course.repositoryCount}件
                  </span>
                )}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {/* 柳叶流动线（信息流动的克制视觉锚点） */}
      <WillowLine count={snapshot.totalPosts} className="my-6" />

      {/* 核心第一屏：正在流动的挂牌（前置展现，进入即见交易） */}
      <section className="mt-2">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground-intense">
              正在流动的挂牌
            </h2>
            <span className="font-mono text-xs text-foreground-subtle">
              ORDER BOOK
            </span>
          </div>
          <Link
            href="/market"
            className="text-xs font-medium text-foreground-muted hover:text-primary transition-colors"
          >
            查看全部挂牌 →
          </Link>
        </div>

        {latest.posts.length === 0 ? (
          <p className="py-12 text-center text-sm text-foreground-subtle">
            市场暂无挂牌。
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {latest.posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>

      {/* 市场板块总览（带真实活跃数据） */}
      <section className="mt-12 border-t border-border pt-8">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-xs font-semibold tracking-wider text-foreground-subtle uppercase font-mono">
            MARKET SECTORS · 板块总览
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link
            href="/market?kind=RESOURCE"
            className="group rounded-xl border border-border/70 bg-background-subtle p-4 transition-all hover:border-primary/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-cyan-800 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800/50">
                资料市场
              </span>
              <span className="font-mono text-xs font-semibold text-foreground-subtle">
                {formatCount(snapshot.totalResources)} 条
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-primary transition-colors">
              学习资料
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              期末真题 · 课程笔记 · 上机代码
            </p>
            <div className="mt-3 text-[11px] font-medium text-primary group-hover:underline">
              进入市场 →
            </div>
          </Link>

          <Link
            href="/market?kind=WANTED"
            className="group rounded-xl border border-amber-400/40 bg-[#fffdf7] dark:bg-amber-950/20 p-4 transition-all hover:border-amber-500/70 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-amber-800 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800/50">
                悬赏等待
              </span>
              <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                {formatCount(snapshot.totalWanted)} 需求
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-amber-600 transition-colors">
              需求大厅
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              急求真题 · 悬赏答疑 · 需求征集
            </p>
            <div className="mt-3 text-[11px] font-medium text-amber-700 dark:text-amber-400 group-hover:underline">
              立即接单 →
            </div>
          </Link>

          <Link
            href="/substitute"
            className="group rounded-xl border border-border/70 bg-background-subtle p-4 transition-all hover:border-primary/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-teal-800 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded border border-teal-200 dark:border-teal-800/50">
                空堂互助
              </span>
              <span className="font-mono text-xs font-semibold text-foreground-subtle">
                多时段在线
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-primary transition-colors">
              代课互助
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              空堂课表匹配 · 互助行情盘
            </p>
            <div className="mt-3 text-[11px] font-medium text-primary group-hover:underline">
              查看课盘 →
            </div>
          </Link>

          <Link
            href="/market?kind=GOODS"
            className="group rounded-xl border border-border/70 bg-background-subtle p-4 transition-all hover:border-primary/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/50">
                实物转让
              </span>
              <span className="font-mono text-xs font-semibold text-foreground-subtle">
                {formatCount(snapshot.totalGoods)} 件
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-primary transition-colors">
              校园闲置
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              二手教材 · 数码配件 · 生活好物
            </p>
            <div className="mt-3 text-[11px] font-medium text-primary group-hover:underline">
              挑选好物 →
            </div>
          </Link>
        </div>
      </section>
    </main>
  );
}
