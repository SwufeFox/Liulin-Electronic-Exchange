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
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* 极简 Hero 搜索 */}
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
          柳林电子交易所
        </h1>
        <p className="mt-1.5 text-sm text-foreground-muted">
          西南财经大学校园资料、闲置与代课交换平台
        </p>

        <div className="mt-6 max-w-2xl">
          <SearchForm size="lg" placeholder="搜索你需要的课程资料、代课服务、校园闲置..." />
        </div>
      </section>

      {/* 四大板块入口 */}
      <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SECTORS.map((sector) => (
          <Link
            key={sector.title}
            href={sector.href}
            className="group rounded-lg border border-border bg-background-subtle p-3.5 transition-colors hover:border-border-emphasis hover:bg-background-muted/40"
          >
            <div className="flex items-center gap-2">
              <span className="text-base">{sector.icon}</span>
              <span className="text-sm font-semibold text-foreground-intense group-hover:text-primary transition-colors">
                {sector.title}
              </span>
            </div>
            <p className="mt-1 text-xs text-foreground-subtle line-clamp-1">
              {sector.desc}
            </p>
          </Link>
        ))}
      </section>

      {/* 最新挂牌 */}
      <section className="mt-10">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <h2 className="text-base font-bold text-foreground-intense">最新挂牌</h2>
          <Link href="/market" className="text-xs font-medium text-primary hover:underline">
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
