import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, formatCount } from "@/lib/format";
import { MARKET_PATH } from "@/lib/post-links";
import { PostCard } from "@/components/post-card";
import { EmptyState } from "@/components/empty-state";
import { UserAvatar } from "@/components/user-avatar";
import { VerificationBadge, EscrowBadge } from "@/components/verification-badge";
import { cn } from "@/lib/cn";
import {
  getUserByUsername,
  getUserDownloads,
  getUserFavorites,
  getUserPosts,
  getUserProfileStats,
  getLikedPosts,
} from "@/server/users";

export const dynamic = "force-dynamic";

async function loadUser(username: string) {
  return getUserByUsername(username);
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const user = await loadUser(username);
  if (!user) return { title: "用户不存在" };
  return {
    title: `${user.displayName} (@${user.username})`,
    description: user.bio ?? `${user.displayName} 在柳林电子交易所发布的内容。`,
    alternates: { canonical: `/u/${user.username}` },
  };
}

export default async function UserPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { username } = await params;
  const query = await searchParams;
  const tab = typeof query.tab === "string" ? query.tab : "posts";
  const user = await loadUser(username);
  if (!user) notFound();

  const viewer = await getCurrentUser();
  const isOwner = viewer?.id === user.id;
  const allowedTab = isOwner && ["favorites", "downloads", "likes"].includes(tab) ? tab : "posts";
  const [stats, posts, favorites, downloads, likes] = await Promise.all([
    getUserProfileStats(user.id),
    getUserPosts(user.id, 30),
    isOwner ? getUserFavorites(user.id, 30) : Promise.resolve([]),
    isOwner ? getUserDownloads(user.id, 30) : Promise.resolve([]),
    isOwner ? getLikedPosts(user.id, 30) : Promise.resolve([]),
  ]);
  const listed = allowedTab === "favorites" ? favorites : allowedTab === "downloads" ? downloads : allowedTab === "likes" ? likes : posts;
  const tabs = [
    { key: "posts", label: "我的发布", count: stats.postCount },
    ...(isOwner
      ? [
          { key: "favorites", label: "收藏", count: favorites.length },
          { key: "downloads", label: "下载", count: downloads.length },
          { key: "likes", label: "点赞", count: likes.length },
        ]
      : []),
  ];

  const isMaker = (user.contribution ?? 0) >= 30 || user.role === "ADMIN" || user.role === "MODERATOR";

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <section className="border-b border-border py-6">
        <div className="flex min-w-0 items-start gap-4">
          <UserAvatar user={user} size={64} showBadge />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold text-foreground-intense">{user.displayName}</h1>
              <VerificationBadge />
              <EscrowBadge amount="10U" />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-foreground-subtle">
              <span>@{user.username}</span>
              <span>{user.school ?? "西南财经大学"}</span>
              <span>加入于 {formatDate(user.createdAt)}</span>
              <span className="text-primary font-medium">⭐ 100% 履约率</span>
            </div>
            {user.bio ? <p className="mt-2 max-w-2xl text-sm text-foreground-muted">{user.bio}</p> : null}
            <p className="mt-3 text-sm text-foreground-muted">
              <span className="tabular font-semibold text-foreground-strong">{formatCount(stats.postCount)}</span> 条发布
              <span className="mx-2 text-border-strong">·</span>
              <span className="tabular font-semibold text-foreground-strong">{formatCount(stats.downloads)}</span> 次交付
              <span className="mx-2 text-border-strong">·</span>
              <span className="tabular font-semibold text-foreground-strong">{formatCount(stats.likes)}</span> 次获赞
            </p>
          </div>
        </div>
      </section>

      <nav aria-label="个人内容" className="flex h-12 gap-7 overflow-x-auto border-b border-border scrollbar-none">
        {tabs.map((item) => {
          const active = allowedTab === item.key;
          return (
            <Link
              key={item.key}
              href={item.key === "posts" ? `/u/${user.username}` : `/u/${user.username}?tab=${item.key}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-full shrink-0 items-center gap-1.5 text-sm font-medium text-foreground-muted",
                active && "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary",
              )}
            >
              {item.label}<span className="text-xs tabular text-foreground-subtle">{item.count}</span>
            </Link>
          );
        })}
      </nav>

      <section className="pt-5">
        {listed.length === 0 ? (
          <EmptyState
            title={allowedTab === "posts" ? "还没有发布记录" : "暂无内容"}
            description={isOwner ? "发布或收藏后会显示在这里。" : "这位同学还没有公开发布。"}
            actions={isOwner ? [{ href: "/publish", label: "发布", variant: "primary" }] : [{ href: MARKET_PATH, label: "浏览市集", variant: "primary" }]}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {listed.map((post) => <PostCard key={post.id} post={post} personal={allowedTab === "posts"} />)}
          </div>
        )}
      </section>
    </main>
  );
}
