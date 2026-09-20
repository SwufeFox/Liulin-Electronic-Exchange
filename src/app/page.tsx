import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { PostCard } from "@/components/post-card";
import { listPosts } from "@/server/posts";
import { getMarketSnapshot } from "@/server/market";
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
    title: "代课服务",
    desc: "空堂课表匹配 · 互助行情盘",
    href: "/substitute",
  },
  {
    title: "求购大厅",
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
  const [latest, snapshot] = await Promise.all([
    listPosts({ sort: "latest", pageSize: 8 }),
    getMarketSnapshot(),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      {/* 第一层：市场状态与定位（无装饰、稳重、可信） */}
      <section className="border-b border-border pb-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-baseline">
          <h1 className="text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
            柳林电子交易所
          </h1>

          {/* 实时市场概况 */}
          <div className="flex items-center gap-4 text-xs text-foreground-subtle">
            <span>
              有效挂牌{" "}
              <strong className="font-mono font-medium text-foreground-intense">
                {formatCount(snapshot.totalPosts)}
              </strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              求购需求{" "}
              <strong className="font-mono font-medium text-foreground-intense">
                {formatCount(snapshot.totalWanted)}
              </strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              24h 成交{" "}
              <strong className="font-mono font-medium text-primary">
                {formatCount(snapshot.downloads24h)}
              </strong>
            </span>
          </div>
        </div>

        {/* 第二层：核心搜索（页面的中央锚点） */}
        <div className="mt-8 max-w-2xl">
          <SearchForm
            size="lg"
            placeholder="搜索课程资料、代课需求、校园闲置..."
          />
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            {QUICK_COURSES.map((item) => (
              <Link
                key={item.label}
                href={`/market?${new URLSearchParams({ q: item.q }).toString()}`}
                className="rounded-full border border-border/70 bg-background-subtle px-2.5 py-0.5 text-xs text-foreground-muted transition-colors hover:border-border-emphasis hover:text-foreground-intense"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 第三层：服务入口 */}
      <section className="mt-8">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SECTORS.map((sector) => (
            <Link
              key={sector.title}
              href={sector.href}
              className="group rounded-xl p-3 sm:p-3.5 transition-colors hover:bg-background-muted/70"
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

      {/* 第四层：实时挂牌大厅 */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <h2 className="text-base font-bold text-foreground-intense">最新发布</h2>
          <Link
            href="/market"
            className="text-xs font-medium text-foreground-muted hover:text-primary transition-colors"
          >
            查看全部 →
          </Link>
        </div>

        {latest.posts.length === 0 ? (
          <p className="py-12 text-center text-sm text-foreground-subtle">
            市场暂无挂牌。
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {latest.posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
