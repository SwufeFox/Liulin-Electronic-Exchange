import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { PostCard } from "@/components/post-card";
import { listPosts } from "@/server/posts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "柳林电子交易所",
  description: "西南财经大学校园资料、闲置与代课交换平台。",
};

const SECTORS = [
  {
    title: "学习资料",
    desc: "期末真题 · 课程笔记 · 课件代码",
    href: "/market?kind=RESOURCE",
    icon: "📚",
  },
  {
    title: "校园闲置",
    desc: "二手教材 · 数码配件 · 生活好物",
    href: "/market?kind=GOODS",
    icon: "🎒",
  },
  {
    title: "代课服务",
    desc: "空堂课表匹配 · 互助行情",
    href: "/substitute",
    icon: "📝",
  },
  {
    title: "求购大厅",
    desc: "急求资料 · 悬赏征集 · 需求发布",
    href: "/market?kind=WANTED",
    icon: "🔍",
  },
];

export default async function HomePage() {
  const latest = await listPosts({ sort: "latest", pageSize: 8 });

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* 品牌 Hero：终端微网格 + 光斑 + 搜索 */}
      <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-background-subtle p-6 shadow-xs sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-primary/8 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-60" />

        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-2">
            <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary ring-1 ring-primary/25">
              LLeeX PROTOCOL
            </span>
            <span className="font-mono text-xs text-foreground-subtle">
              SWUFE · 柳林电子交易所
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground-intense sm:text-4xl">
            西财人的数字化<span className="text-primary">资料与闲置</span>交换所
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-foreground-muted sm:text-base">
            学长笔记、期末复习、教材闲置与空课互助 · 真实身份保障 · 纯净无杂质
          </p>

          <div className="mt-7 max-w-2xl">
            <SearchForm size="lg" placeholder="搜索你需要的课程资料、代课服务、校园闲置..." />
          </div>
        </div>
      </section>

      {/* 四大板块入口：精密工具卡片 */}
      <section className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {SECTORS.map((sector) => (
          <Link
            key={sector.title}
            href={sector.href}
            className="group lee-card p-4 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">{sector.icon}</span>
              <span className="font-mono text-[11px] font-bold text-foreground-subtle/50 group-hover:text-primary transition-colors">
                ↗
              </span>
            </div>
            <div className="mt-3">
              <span className="block text-sm font-bold text-foreground-intense group-hover:text-primary transition-colors">
                {sector.title}
              </span>
              <p className="mt-1 text-xs text-foreground-subtle line-clamp-1">
                {sector.desc}
              </p>
            </div>
          </Link>
        ))}
      </section>

      {/* 最新挂牌 */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between border-b border-border/70 pb-3">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-foreground-intense">实时市场挂牌</h2>
          </div>
          <Link href="/market" className="text-xs font-semibold text-primary hover:underline">
            进入市集大厅 →
          </Link>
        </div>

        {latest.posts.length === 0 ? (
          <p className="py-12 text-center text-sm text-foreground-subtle">暂无挂牌内容。</p>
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
