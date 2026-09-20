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
    tag: "资料",
  },
  {
    title: "校园闲置",
    desc: "二手教材 · 数码配件 · 生活好物",
    href: "/market?kind=GOODS",
    tag: "闲置",
  },
  {
    title: "代课服务",
    desc: "空堂课表匹配 · 互助行情盘",
    href: "/substitute",
    tag: "行情",
  },
  {
    title: "求购大厅",
    desc: "急求资料 · 悬赏征集 · 需求发布",
    href: "/market?kind=WANTED",
    tag: "求购",
  },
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
              柳林电子交易所
            </h1>
            <p className="mt-1.5 text-sm text-foreground-muted">
              让校园里的知识、物品和时间重新流通 · 西财学生自己的交换网络
            </p>
          </div>

          {/* 今日市场运行看板 */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-border bg-background-subtle px-4 py-3 sm:flex sm:items-center sm:gap-6">
            <div>
              <div className="text-[11px] text-foreground-subtle">当前有效挂牌</div>
              <div className="font-mono text-lg font-bold text-foreground-intense">
                {formatCount(snapshot.totalPosts)}
              </div>
            </div>
            <div className="sm:border-l sm:border-border sm:pl-6">
              <div className="text-[11px] text-foreground-subtle">活跃求购需求</div>
              <div className="font-mono text-lg font-bold text-foreground-intense">
                {formatCount(snapshot.totalWanted)}
              </div>
            </div>
            <div className="sm:border-l sm:border-border sm:pl-6">
              <div className="text-[11px] text-foreground-subtle">24h 交互成交</div>
              <div className="font-mono text-lg font-bold text-primary">
                {formatCount(snapshot.downloads24h)}
              </div>
            </div>
            <div className="sm:border-l sm:border-border sm:pl-6">
              <div className="text-[11px] text-foreground-subtle">实名认证率</div>
              <div className="font-mono text-lg font-bold text-foreground-intense">
                100%
              </div>
            </div>
          </div>
        </div>

        {/* 第二层：核心搜索（页面的中央锚点） */}
        <div className="mt-8 max-w-2xl">
          <SearchForm
            size="lg"
            placeholder="搜索课程资料、代课需求、校园闲置..."
          />
        </div>
      </section>

      {/* 第三层：四维紧凑业务入口 */}
      <section className="mt-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SECTORS.map((sector) => (
            <Link
              key={sector.title}
              href={sector.href}
              className="group rounded-lg border border-border bg-background-subtle p-3.5 transition-colors hover:border-border-emphasis hover:bg-background-muted/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground-intense group-hover:text-primary transition-colors">
                  {sector.title}
                </span>
                <span className="rounded bg-background-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground-subtle">
                  {sector.tag}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-foreground-subtle line-clamp-1">
                {sector.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 第四层：实时挂牌大厅 */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-bold text-foreground-intense">实时市场挂牌</h2>
            <span className="text-xs font-mono text-foreground-subtle">
              最新发布资产
            </span>
          </div>
          <Link
            href="/market"
            className="text-xs font-medium text-foreground-muted hover:text-primary transition-colors"
          >
            全部挂牌大厅 →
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
