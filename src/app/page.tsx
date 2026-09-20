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
      {/* 核心检索区：直接进入市场 */}
      <section className="text-center pt-2">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground-intense">
          找到校园里正在流动的东西
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-foreground-muted">
          搜课程笔记、期末真题、空堂代课与闲置物品
        </p>

        {/* 核心搜索框 */}
        <div className="mx-auto mt-6 max-w-2xl text-left">
          <SearchForm
            size="lg"
            placeholder="输入课程名、资料需求、代课时段或闲置好物..."
          />
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-xs">
            {QUICK_COURSES.map((item) => (
              <Link
                key={item.label}
                href={`/market?${new URLSearchParams({ q: item.q }).toString()}`}
                className="rounded-full border border-border/80 bg-background-subtle px-2.5 py-0.5 text-xs text-foreground-muted transition-colors hover:border-primary/50 hover:text-foreground-intense"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        {/* 柳叶流动线（信息流动的克制视觉锚点） */}
        <WillowLine className="mx-auto max-w-md my-5" />

        {/* 市场实时流动看板（强调交易感与流动感） */}
        <div className="mx-auto max-w-xl rounded-xl border border-border/80 bg-background-subtle p-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-primary" />
              </span>
              <span className="text-xs font-semibold text-foreground-strong tracking-wide">
                柳林市场实时流动
              </span>
            </div>
            <span className="font-mono text-[11px] text-foreground-subtle">
              SWUFE P2P LIQUIDITY
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 divide-x divide-border/60 text-center">
            <div className="px-2">
              <div className="text-[11px] text-foreground-subtle">有效挂牌</div>
              <div className="mt-0.5 font-mono text-xl sm:text-2xl font-bold text-foreground-intense">
                {formatCount(snapshot.totalPosts)}
              </div>
              <div className="text-[10px] text-foreground-subtle/70">在售挂牌</div>
            </div>
            <div className="px-2">
              <div className="text-[11px] text-foreground-subtle">今日交换</div>
              <div className="mt-0.5 font-mono text-xl sm:text-2xl font-bold text-primary">
                {formatCount(snapshot.downloads24h)}
              </div>
              <div className="text-[10px] text-primary/80">已完成流动</div>
            </div>
            <div className="px-2">
              <div className="text-[11px] text-foreground-subtle">求购需求</div>
              <div className="mt-0.5 font-mono text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-400">
                {formatCount(snapshot.totalWanted)}
              </div>
              <div className="text-[10px] text-foreground-subtle/70">悬赏等待中</div>
            </div>
          </div>
        </div>

        {/* 热门流向 / 正在寻找 */}
        {hotCourses.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-foreground-subtle text-[11px]">热门流向：</span>
            {hotCourses.map((course) => (
              <Link
                key={course.id}
                href={`/market?course=${course.slug}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-background-subtle px-2 py-0.5 text-foreground-muted hover:border-primary/50 hover:text-primary transition-colors text-[11px]"
              >
                <span>{course.name}</span>
                {course.wantedCount > 0 ? (
                  <span className="font-mono font-medium text-amber-600 dark:text-amber-400">
                    ↑ {course.wantedCount}人急求
                  </span>
                ) : (
                  <span className="font-mono text-foreground-subtle">
                    {course.repositoryCount}件挂牌
                  </span>
                )}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {/* 市场服务入口 */}
      <section className="mt-10 border-t border-border/80 pt-8">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {SECTORS.map((sector) => (
            <Link
              key={sector.title}
              href={sector.href}
              className="group rounded-xl border border-border/60 bg-background-subtle p-3.5 transition-all hover:border-primary/40 hover:bg-background-subtle hover:shadow-xs"
            >
              <h2 className="text-sm font-semibold text-foreground-intense transition-colors group-hover:text-primary">
                {sector.title}
              </h2>
              <p className="mt-1 text-xs text-foreground-subtle leading-relaxed">
                {sector.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 实时挂牌大厅 */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground-intense">
              正在流动的挂牌
            </h2>
            <span className="font-mono text-xs text-foreground-subtle">
              MARKET ORDER BOOK
            </span>
          </div>
          <Link
            href="/market"
            className="text-xs font-medium text-foreground-muted hover:text-primary transition-colors"
          >
            全部挂牌 →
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
    </main>
  );
}
