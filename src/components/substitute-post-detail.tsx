import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Badge } from "@appica/ui-react/badge";
import { buttonVariants } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { safeNextPath, type SessionUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatPostNo, formatPrice } from "@/lib/format";
import { postHref } from "@/lib/post-links";
import {
  findSubstituteSlot,
  isValidSubstituteDate,
  SUBSTITUTE_KIND,
  SUB_SIDE_META,
  substituteTotalCents,
} from "@/lib/substitute";
import { substituteHref } from "@/lib/substitute-query";
import { getCommentThread, getViewerPostState } from "@/server/posts";
import type { PostDetailData } from "@/server/selects";
import { FavoriteButton, LikeButton } from "./action-buttons";
import { CommentSection } from "./comment-section";
import { Markdown } from "./markdown";
import { PriceFigure } from "./price-figure";
import { ReportDialog } from "./report-dialog";
import { TradeCta } from "./trade-cta";
import { UserAvatar } from "./user-avatar";
import { ViewTracker } from "./view-tracker";

/** 代课共用挂牌地址，但履约条件、计价和操作独立展示。 */
export async function SubstitutePostDetail({
  post,
  viewer,
  returnTo,
}: {
  post: PostDetailData;
  viewer: SessionUser | null;
  returnTo?: string;
}) {
  const slot = findSubstituteSlot(post.subSlotId);
  const side = post.subSide;
  if (!slot || !post.subDate || !isValidSubstituteDate(post.subDate) || (side !== "SEEK" && side !== "TAKE")) {
    notFound();
  }

  const sideMeta = SUB_SIDE_META[side];
  const quoteQuery = { date: post.subDate, side, slot: slot.id };
  const requestedReturn = safeNextPath(returnTo);
  const bookHref = new URL(requestedReturn, "https://lleex.invalid").pathname === "/substitute"
    ? requestedReturn
    : substituteHref(quoteQuery);
  const manageHref = substituteHref(quoteQuery, { view: "order" });
  const detailHref = `${postHref(post)}?${new URLSearchParams({ next: bookHref })}`;
  const loginHref = `/login?next=${encodeURIComponent(detailHref)}`;
  const isOwner = viewer?.id === post.author.id;
  const totalCents = substituteTotalCents(post.priceCents, slot.periods);
  const [{ liked, favorited }, comments] = await Promise.all([
    viewer ? getViewerPostState(post.id, viewer.id) : Promise.resolve({ liked: false, favorited: false }),
    getCommentThread(post.id),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <ViewTracker postId={post.id} />
      <nav aria-label="当前位置" className="mb-5 flex min-w-0 items-center gap-2 text-xs text-foreground-subtle">
        <Link href={bookHref} prefetch={false} className="shrink-0 hover:text-primary">代课行情</Link>
        <span aria-hidden="true">/</span>
        <span className="truncate">{sideMeta.label}报价</span>
      </nav>

      {post.status !== "PUBLISHED" ? (
        <Alert variant="warning" layout="inline" className="mb-5">
          <AlertDescription>
            这条代课报价已下架，仅发布者和管理人员可见。
            {post.moderationNote ? ` 处理备注：${post.moderationNote}` : ""}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <article className="min-w-0 space-y-6">
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={sideMeta.tone}>{sideMeta.label}</Badge>
              <span className="font-mono text-xs text-foreground-subtle">{formatPostNo(post.seq)}</span>
              {post.stock <= 0 ? <Badge variant="outline">名额已满</Badge> : null}
            </div>
            <h1 className="text-balance break-words text-2xl font-bold leading-tight text-foreground-intense sm:text-3xl">
              {post.title}
            </h1>
            <p className="text-sm leading-6 text-foreground-muted">{post.summary}</p>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-lg bg-background-muted p-4 text-sm">
              <div>
                <dt className="text-xs text-foreground-subtle">上课日期</dt>
                <dd className="mt-1 font-medium"><time dateTime={post.subDate}>{post.subDate}</time></dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-subtle">连续时段</dt>
                <dd className="mt-1 font-medium">{slot.label} · {slot.periods} 节</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-subtle">报价方向</dt>
                <dd className="mt-1 font-medium">{sideMeta.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-subtle">剩余名额</dt>
                <dd className="mt-1 font-medium">{formatCount(post.stock)} 个</dd>
              </div>
            </dl>
            <p className="text-xs leading-5 text-foreground-subtle">{sideMeta.description}</p>

            <div className="flex flex-wrap items-end justify-between gap-4 border-y border-border py-4">
              <div>
                <p className="mb-1 text-xs text-foreground-subtle">每节参考报酬</p>
                <PriceFigure cents={post.priceCents} size="detail" freeLabel="人情代课" suffix="/节" />
              </div>
              <div className="text-right">
                <p className="text-xs text-foreground-subtle">{slot.periods} 节参考总报酬</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground-intense">{formatPrice(totalCents)}</p>
              </div>
            </div>

            {post.status === "PUBLISHED" ? (
              <TradeCta
                postId={post.id}
                slug={post.slug}
                kind={SUBSTITUTE_KIND}
                priceCents={post.priceCents}
                hasAsset={false}
                hasExternal={false}
                isOwner={isOwner}
                isLoggedIn={Boolean(viewer)}
                contact={post.contact}
                inStock={post.stock > 0}
                href={detailHref}
                quoteBookHref={bookHref}
              />
            ) : null}
            {isOwner ? (
              <Link href={manageHref} prefetch={false} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                管理我的报价
              </Link>
            ) : null}
          </Card>

          {post.body ? (
            <Card>
              <h2 className="text-base font-semibold">补充说明</h2>
              <Markdown content={post.body} />
            </Card>
          ) : null}

          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <LikeButton postId={post.id} liked={liked} count={post.likeCount} returnTo={detailHref} />
              <FavoriteButton postId={post.id} favorited={favorited} count={post.favoriteCount} returnTo={detailHref} />
              <span className="text-xs text-foreground-subtle">{formatCount(post.viewCount)} 次浏览</span>
            </div>
            <CommentSection postId={post.id} comments={comments} isLoggedIn={Boolean(viewer)} loginHref={loginHref} />
            <div className="border-t border-border pt-4"><ReportDialog targetId={post.id} postId={post.id} /></div>
          </Card>
        </article>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <Card>
            <h2 className="text-sm font-semibold">报价发布者</h2>
            <Link href={`/u/${post.author.username}`} prefetch={false} className="flex min-w-0 items-center gap-3 hover:text-primary">
              <UserAvatar user={post.author} size="md" />
              <span className="min-w-0 truncate text-sm font-medium">{post.author.displayName}</span>
            </Link>
            <p className="text-xs text-foreground-subtle">发布于 {formatDateTime(post.createdAt)}</p>
            <div className="border-t border-border pt-3">
              <p className="mb-1 text-xs text-foreground-subtle">联系方式</p>
              {post.contact ? (
                viewer ? <p className="break-words text-sm leading-6">{post.contact}</p> : (
                  <Link href={loginHref} prefetch={false} className="text-sm text-primary hover:underline">登录后查看联系方式</Link>
                )
              ) : <p className="text-xs leading-5 text-foreground-muted">可在下方评论区沟通具体要求。</p>}
            </div>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">代课意向与约定</h2>
            <p className="text-xs leading-6 text-foreground-muted">
              登记前请确认日期、连续时段、名额与具体要求。平台只记录意向和双方确认状态，不代收款项，也不核验到课或付款。
            </p>
            <Link href={bookHref} prefetch={false} className="text-sm font-medium text-primary hover:underline">返回所选行情</Link>
          </Card>
        </aside>
      </div>
    </main>
  );
}
