import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, formatCount } from "@/lib/format";
import { MARKET_PATH } from "@/lib/post-links";
import { PostCard } from "@/components/post-card";
import { UserAvatar } from "@/components/user-avatar";
import { EditProfileDialog } from "@/components/edit-profile-dialog";
import { PostOwnerControls } from "@/components/post-owner-controls";
import { UserFinancialReportDialog } from "@/components/user-financial-report-dialog";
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
    getUserPosts(user.id, 30, isOwner),
    isOwner ? getUserFavorites(user.id, 30) : Promise.resolve([]),
    isOwner ? getUserDownloads(user.id, 30) : Promise.resolve([]),
    isOwner ? getLikedPosts(user.id, 30) : Promise.resolve([]),
  ]);
  const listed = allowedTab === "favorites" ? favorites : allowedTab === "downloads" ? downloads : allowedTab === "likes" ? likes : posts;
  const tabs = [
    { key: "posts", label: isOwner ? "我的发布" : "TA 的发布", count: stats.postCount },
    ...(isOwner
      ? [
          { key: "favorites", label: "收藏", count: favorites.length },
          { key: "downloads", label: "下载", count: downloads.length },
          { key: "likes", label: "点赞", count: likes.length },
        ]
      : []),
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      {/* 个人档案头卡：自然排版，去大外框 */}
      <header className="border-b border-border pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          {/* 左侧身份 */}
          <div className="flex items-start gap-3.5">
            <UserAvatar user={user} size={48} showBadge={false} />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold text-foreground-intense">{user.displayName}</h1>
                <span className="font-mono text-xs text-foreground-subtle">@{user.username}</span>
                {isOwner ? <EditProfileDialog user={user} /> : null}
              </div>
              <p className="mt-1 text-xs text-foreground-subtle">
                {user.school ?? "西南财经大学"}
                {user.college ? ` · ${user.college}` : ""}
                {user.major ? ` · ${user.major}` : ""}
                {user.grade ? ` · ${user.grade}` : ""}
                {" · "}加入于 {formatDate(user.createdAt)}
              </p>
              {user.bio ? (
                <p className="mt-2 text-xs text-foreground-muted max-w-xl leading-relaxed">
                  {user.bio}
                </p>
              ) : null}
            </div>
          </div>

          {/* 右侧统计：普通文字与等宽数字 + 做市财报导出 */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-foreground-subtle pt-1 sm:pt-0">
            <div>
              <span className="text-foreground-subtle">挂牌 </span>
              <strong className="font-mono text-sm font-semibold text-foreground-intense">{formatCount(stats.postCount)}</strong>
            </div>
            <span>·</span>
            <div>
              <span className="text-foreground-subtle">交割 </span>
              <strong className="font-mono text-sm font-semibold text-foreground-intense">{formatCount(stats.downloads)}</strong>
            </div>
            <span>·</span>
            <div>
              <span className="text-foreground-subtle">获赞 </span>
              <strong className="font-mono text-sm font-semibold text-foreground-intense">{formatCount(stats.likes)}</strong>
            </div>
            <div className="ms-1">
              <UserFinancialReportDialog user={user} stats={stats} />
            </div>
          </div>
        </div>
      </header>

      {/* 下半部分：紧凑 Tab 切换 */}
      <section className="mt-6">
        <div className="flex items-center gap-1 border-b border-border pb-px">
          {tabs.map((item) => {
            const active = allowedTab === item.key;
            return (
              <Link
                key={item.key}
                href={item.key === "posts" ? `/u/${user.username}` : `/u/${user.username}?tab=${item.key}`}
                prefetch={false}
                className={cn(
                  "relative flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors",
                  active
                    ? "text-foreground-intense after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary"
                    : "text-foreground-subtle hover:text-foreground-intense"
                )}
              >
                {item.label}
                <span className="font-mono text-[10px] text-foreground-subtle">{item.count}</span>
              </Link>
            );
          })}
        </div>

        {/* 内容网格或紧凑 EmptyState */}
        <div className="pt-5">
          {listed.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm font-medium text-foreground-muted">
                {allowedTab === "posts" ? "暂无挂牌记录" : "暂无相关内容"}
              </p>
              <p className="mt-1 text-xs text-foreground-subtle">
                {isOwner
                  ? "发布你的第一份课程复习资料或校园闲置，开始积累校园信用。"
                  : "该用户尚未在此板块发布公开资产。"}
              </p>
              {isOwner ? (
                <div className="mt-4 flex justify-center gap-3">
                  <Link
                    href="/publish"
                    prefetch={false}
                    className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-strong"
                  >
                    发布挂牌
                  </Link>
                  <Link
                    href={MARKET_PATH}
                    prefetch={false}
                    className="rounded-md border border-border bg-background-subtle px-4 py-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground-intense"
                  >
                    逛逛市集
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {listed.map((post) => (
                <PostCard key={post.id} post={post} personal={isOwner && allowedTab === "posts"}>
                  {isOwner && allowedTab === "posts" ? (
                    <PostOwnerControls postId={post.id} postSlug={post.slug} status={post.status} />
                  ) : null}
                </PostCard>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
