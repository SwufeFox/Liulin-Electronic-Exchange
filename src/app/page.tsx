import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { PostCard } from "@/components/post-card";
import { WillowLine } from "@/components/willow-line";
import { listPosts } from "@/server/posts";
import { getMarketSnapshot, getHotCourses, getRecentMarketEvents } from "@/server/market";
import { formatCount } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "柳林市场 LLeeX · LIULIN CAMPUS EXCHANGE",
  description: "西南财经大学校园知识资料、闲置与代课流动网络。",
};

export default async function HomePage() {
  const [latest, snapshot, hotCourses, events] = await Promise.all([
    listPosts({ sort: "latest", pageSize: 8 }),
    getMarketSnapshot(),
    getHotCourses(5),
    getRecentMarketEvents(4),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-5 sm:px-6">
      {/* 市场实时流动事件流（Event Stream 跑马灯） */}
      {events.length > 0 ? (
        <div className="mb-5 flex items-center gap-2.5 overflow-x-auto scrollbar-none rounded-lg border border-border/80 bg-background-subtle px-3 py-1.5 text-xs text-foreground-muted">
          <span className="inline-flex items-center gap-1 rounded bg-primary-subtle px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-primary shrink-0">
            <span className="size-1.5 rounded-full bg-primary animate-pulse" />
            <span>市场脉搏</span>
          </span>
          <div className="flex items-center gap-4 text-[11px] font-mono shrink-0">
            {events.map((e) => (
              <span key={e.id} className="inline-flex items-center gap-1.5">
                <span className="text-foreground-subtle/80">{e.time}</span>
                <span
                  className={
                    e.type === "demand"
                      ? "font-semibold text-amber-600 dark:text-amber-400"
                      : e.type === "trade"
                        ? "font-semibold text-primary"
                        : "font-medium text-foreground-strong"
                  }
                >
                  {e.action}
                </span>
                <span className="max-w-[180px] truncate text-foreground-subtle">
                  {e.title}
                </span>
                <span className="text-border-strong">·</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* 市场运行盘（Trading Network / Order Book Hub） */}
      <section className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
              柳林市场
            </h1>
            <span className="font-mono text-xs font-semibold tracking-wider text-primary">
              LIULIN CAMPUS EXCHANGE
            </span>
          </div>
          <p className="mt-1.5 text-xs text-foreground-muted">
            今天校园里：<strong className="font-medium text-foreground-strong">{formatCount(snapshot.totalPosts)}</strong> 个标的正在流动 · <strong className="font-medium text-foreground-strong">{formatCount(snapshot.downloads24h)}</strong> 次交换完成 · <strong className="font-medium text-amber-600 dark:text-amber-400">{formatCount(snapshot.totalWanted)}</strong> 个需求等待响应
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
            <div className="font-mono text-2xl font-bold text-foreground-intense tabular">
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
          placeholder="在柳林市场快速检索课程资料、空堂代课、急需悬赏、二手好物..."
        />

        {/* 正在发生 / 热门流向 */}
        {hotCourses.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-mono uppercase tracking-wider text-foreground-subtle shrink-0 flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-primary animate-pulse" />
              <span>正在发生：</span>
            </span>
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
                    <span>↑ {course.wantedCount} 人正在寻找</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-primary">
                    <span className="size-1.5 rounded-full bg-primary" />
                    <span>{course.repositoryCount} 活跃挂牌</span>
                  </span>
                )}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {/* 柳叶流动线（校园供给与需求的流动指示） */}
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

      {/* 市场板块总览（动态流动状态） */}
      <section className="mt-12 border-t border-border pt-8">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-xs font-semibold tracking-wider text-foreground-subtle uppercase font-mono">
            LIVE SECTORS · 正在流动的领域
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link
            href="/market?kind=RESOURCE"
            className="group rounded-xl border border-border/70 bg-background-subtle p-4 transition-all hover:border-primary/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-cyan-800 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800/50">
                知识资料
              </span>
              <span className="font-mono text-xs font-semibold text-primary">
                今日新增 {snapshot.newPosts24h}
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-primary transition-colors">
              学习资料
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              期末真题 · 课程笔记 · 上机代码
            </p>
            <div className="mt-3 text-[11px] font-medium text-primary group-hover:underline">
              进入流转盘 ({formatCount(snapshot.totalResources)} 份在线) →
            </div>
          </Link>

          <Link
            href="/market?kind=WANTED"
            className="group rounded-xl border border-amber-400/40 bg-[#fffdf7] dark:bg-amber-950/20 p-4 transition-all hover:border-amber-500/70 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-amber-800 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800/50">
                急求悬赏
              </span>
              <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                {formatCount(snapshot.totalWanted)} 需求响应中
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-amber-600 transition-colors">
              需求大厅
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              急求真题 · 悬赏答疑 · 需求征集
            </p>
            <div className="mt-3 text-[11px] font-medium text-amber-700 dark:text-amber-400 group-hover:underline">
              立即接单响应 →
            </div>
          </Link>

          <Link
            href="/substitute"
            className="group rounded-xl border border-border/70 bg-background-subtle p-4 transition-all hover:border-primary/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-teal-800 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded border border-teal-200 dark:border-teal-800/50">
                空堂匹配
              </span>
              <span className="font-mono text-xs font-semibold text-primary">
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
              查看撮合盘 →
            </div>
          </Link>

          <Link
            href="/market?kind=GOODS"
            className="group rounded-xl border border-border/70 bg-background-subtle p-4 transition-all hover:border-primary/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/50">
                实物交换
              </span>
              <span className="font-mono text-xs font-semibold text-foreground-subtle">
                {formatCount(snapshot.totalGoods)} 件在线
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-foreground-intense group-hover:text-primary transition-colors">
              校园闲置
            </h3>
            <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
              二手教材 · 数码配件 · 生活好物
            </p>
            <div className="mt-3 text-[11px] font-medium text-primary group-hover:underline">
              挑选交换好物 →
            </div>
          </Link>
        </div>
      </section>
    </main>
  );
}
