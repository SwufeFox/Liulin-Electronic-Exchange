import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Badge } from "@appica/ui-react/badge";
import { buttonVariants } from "@appica/ui-react/button";
import { Card, CardDescription, CardMedia } from "@appica/ui-react/card";
import { Separator } from "@appica/ui-react/separator";
import { cn } from "@/lib/cn";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth";
import { formatBytes, formatCount, formatDateTime, formatPostNo, formatPrice } from "@/lib/format";
import {
  GOODS_CONDITION_LABEL,
  LICENSE_META,
  POST_KIND_META,
  RESOURCE_TYPE_LABEL,
  TRADE_METHOD_LABEL,
  type GoodsCondition,
  type License,
  type PostKind,
  type ResourceType,
  type TradeMethod,
  isStaff as isStaffRole,
} from "@/lib/domain";
import { makerTier } from "@/lib/market";
import { decodeParam } from "@/lib/slug";
import { MARKET_PATH, postHref } from "@/lib/post-links";
import { toSearchString } from "@/lib/market-query";
import { getCommentThread, getPostBySlug, getRelatedPosts } from "@/server/posts";
import { canAccessPostResource } from "@/server/orders";
import { Markdown } from "./markdown";
import { PostCard } from "./post-card";
import { UserAvatar } from "./user-avatar";
import { ViewTracker } from "./view-tracker";
import { CommentSection } from "./comment-section";
import { ReportDialog } from "./report-dialog";
import { FavoriteButton, LikeButton } from "./action-buttons";
import { TradeCta } from "./trade-cta";
import { ArrowRightIcon, ExternalLinkIcon, MessageCircleIcon } from "@appica/icons-react";

/** 所有类型的挂牌共用同一个详情视图，canonical 由 /post/[slug] 的路由决定。 */
export async function loadPostForDetail(rawSlug: string) {
  return getPostBySlug(decodeParam(rawSlug));
}

const KIND_BADGE: Record<PostKind, "primary" | "success" | "warning" | "info"> = {
  RESOURCE: "primary",
  GOODS: "success",
  WANTED: "warning",
  EXPERIENCE: "info",
};

export async function PostDetailView({ slug: rawSlug }: { slug: string }) {
  const slug = decodeParam(rawSlug);
  const post = await loadPostForDetail(slug);
  const viewer = await getCurrentUser();

  const canView =
    post &&
    (post.status === "PUBLISHED" ||
      viewer?.id === post.author.id ||
      isStaffRole(viewer?.role));

  if (!post || !canView) notFound();

  let liked = false;
  let favorited = false;
  if (viewer) {
    const [likeRecord, favoriteRecord] = await Promise.all([
      prisma.like.findUnique({
        where: { postId_userId: { postId: post.id, userId: viewer.id } },
        select: { id: true },
      }),
      prisma.favorite.findUnique({
        where: { postId_userId: { postId: post.id, userId: viewer.id } },
        select: { id: true },
      }),
    ]);
    liked = Boolean(likeRecord);
    favorited = Boolean(favoriteRecord);
  }

  const [comments, related] = await Promise.all([
    getCommentThread(post.id),
    getRelatedPosts(post, 4),
  ]);

  const kindMeta = POST_KIND_META[post.kind as PostKind] ?? POST_KIND_META.RESOURCE;
  const licenseMeta = LICENSE_META[post.license as License] ?? LICENSE_META.UNKNOWN;
  const typeLabel = post.resourceType
    ? (RESOURCE_TYPE_LABEL[post.resourceType as ResourceType] ?? post.resourceType)
    : null;
  const asset = post.assets[0] ?? null;
  const detailHref = postHref(post);
  const loginHref = `/login?next=${encodeURIComponent(detailHref)}`;
  const tier = makerTier(post.author.contribution);
  const isFree = post.priceCents <= 0;
  // 外链同样受挂牌可见性约束：未授权的访客不应拿到下载地址。
  const canShowExternalLink = Boolean(
    post.externalUrl &&
      !asset &&
      (await canAccessPostResource(
        { id: post.id, authorId: post.author.id, priceCents: post.priceCents },
        viewer,
      )),
  );
  const isGoods = post.kind === "GOODS";
  const marketKindHref = `${MARKET_PATH}${toSearchString({ kind: post.kind })}`;

  const goodsSpecs = isGoods
    ? [
        {
          label: "成色",
          value: post.goodsCondition
            ? GOODS_CONDITION_LABEL[post.goodsCondition as GoodsCondition]
            : "未填写",
        },
        {
          label: "交易方式",
          value: post.tradeMethod
            ? TRADE_METHOD_LABEL[post.tradeMethod as TradeMethod]
            : "未填写",
        },
        { label: "地点", value: post.location ?? "未填写" },
        { label: "库存", value: `${formatCount(post.stock)} 件` },
        {
          label: "运费",
          value: post.shippingFeeCents > 0 ? formatPrice(post.shippingFeeCents) : "包邮 / 自提",
        },
      ]
    : [];

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": isGoods ? "Product" : "LearningResource",
    name: post.title,
    description: post.summary,
    dateCreated: post.createdAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    ...(isGoods
      ? {
          itemCondition: post.goodsCondition
            ? `https://schema.org/${post.goodsCondition === "NEW" ? "NewCondition" : "UsedCondition"}`
            : undefined,
          offers: {
            "@type": "Offer",
            price: (post.priceCents / 100).toFixed(2),
            priceCurrency: "CNY",
            availability:
              post.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            areaServed: post.location ?? "西南财经大学柳林校区",
          },
        }
      : {
          learningResourceType: typeLabel ?? kindMeta.label,
          educationalLevel: "西南财经大学",
          about: post.course?.name,
        }),
    keywords: post.tags.map(({ tag }) => tag.name),
    author: {
      "@type": "Person",
      name: post.author.displayName,
      url: `${env.siteUrl}/u/${post.author.username}`,
    },
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/DownloadAction",
        userInteractionCount: post.downloadCount,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: post.likeCount,
      },
    ],
    license: post.license,
    isAccessibleForFree: isFree,
  }).replace(/</g, "\\u003c");

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <ViewTracker postId={post.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

      {post.status !== "PUBLISHED" ? (
        <Alert variant="warning" layout="inline" className="mb-5 p-3">
          <AlertDescription className="text-xs text-warning-emphasis">
            这条内容当前状态为 {post.status}，仅作者与管理员可见。
            {post.moderationNote ? ` 处理备注：${post.moderationNote}` : ""}
          </AlertDescription>
        </Alert>
      ) : null}

      <nav className="mb-7 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
        <Link href={MARKET_PATH} prefetch={false} className="hover:text-primary transition-colors">
          市集
        </Link>
        <span className="text-neutral-300 dark:text-neutral-700">/</span>
        <Link href={marketKindHref} prefetch={false} className="hover:text-primary transition-colors">
          {kindMeta.label}
        </Link>
        {post.course ? (
          <>
            <span className="text-neutral-300 dark:text-neutral-700">/</span>
            <span className="text-neutral-500 dark:text-neutral-400">{post.course.name}</span>
          </>
        ) : null}
        <span className="text-neutral-300 dark:text-neutral-700">/</span>
        <span className="truncate font-sans font-medium text-neutral-800 dark:text-neutral-200">{post.title}</span>
      </nav>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="min-w-0 rounded-xl border border-slate-200/80 bg-background-subtle p-5 dark:border-white/[0.08] sm:p-8">
          {post.coverImageUrl ? (
            <Card className="mb-5" inset={false}>
              <CardMedia>
                {/* 封面是用户填的任意外链，next/image 需要预先白名单 remotePatterns，这里保持原生 img。 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.coverImageUrl} alt="" className="aspect-16/9 w-full object-cover" />
              </CardMedia>
            </Card>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={KIND_BADGE[post.kind as PostKind] ?? "primary"}
              className="border border-primary/30 dark:border-blue-400/40 font-medium"
            >
              {kindMeta.label}
            </Badge>
            {post.category ? (
              <Badge
                variant="outline"
                size="sm"
                className="border-slate-300 bg-slate-50/80 text-foreground-strong dark:border-slate-700 dark:bg-slate-800/80 dark:text-neutral-100 font-medium"
                render={
                  <Link
                    href={`${MARKET_PATH}${toSearchString({ category: post.category.slug })}`}
                    prefetch={false}
                  />
                }
              >
                {post.category.icon ? `${post.category.icon} ` : ""}
                {post.category.name}
              </Badge>
            ) : null}
            {typeLabel ? (
              <Badge
                variant="soft"
                size="sm"
                className="border border-slate-200/90 text-foreground-strong dark:border-slate-700 dark:bg-slate-800/70 dark:text-neutral-200"
              >
                {typeLabel}
              </Badge>
            ) : null}
            {isGoods && post.stock <= 0 ? (
              <Badge variant="error" size="sm" className="border border-red-300 dark:border-red-800/60 font-medium">
                已售罄
              </Badge>
            ) : null}
            {post.pinned ? (
              <Badge variant="warning" size="sm" className="border border-amber-300 dark:border-amber-800/60 font-medium">
                置顶
              </Badge>
            ) : null}
          </div>

          <h1 className="mt-4 text-3xl font-black leading-tight tracking-[-0.04em] text-foreground-intense sm:text-4xl">
            {post.title}
          </h1>
          <p className="mt-4 text-sm leading-7 text-foreground-muted">{post.summary}</p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 border-y border-border/80 py-4">
            <Link href={`/u/${post.author.username}`} prefetch={false} className="group flex items-center gap-2.5">
              <UserAvatar user={post.author} size="md" />
              <span>
                <span className="block text-xs font-medium text-foreground-strong group-hover:text-primary">
                  {post.author.displayName}
                </span>
                <span className="block text-xs text-foreground-subtle">
                  {tier.label}
                  {post.author.college ? ` / ${post.author.college}` : ""}
                </span>
              </span>
            </Link>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-subtle">
              <span className="tabular">编号 {formatPostNo(post.seq)}</span>
              <span>发布于 {formatDateTime(post.createdAt)}</span>
              {post.course ? (
                <span>课程：{post.course.name}</span>
              ) : null}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <LikeButton postId={post.id} liked={liked} count={post.likeCount} returnTo={detailHref} />
            <FavoriteButton
              postId={post.id}
              favorited={favorited}
              count={post.favoriteCount}
              returnTo={detailHref}
            />
            <a
              href="#comments"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <MessageCircleIcon className="size-3.5" />
              评论 {formatCount(post.commentCount)}
            </a>
          </div>

          {isGoods ? (
            <Card className="mt-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {goodsSpecs.map((spec) => (
                  <div key={spec.label}>
                    <p className="text-xs text-foreground-subtle">{spec.label}</p>
                    <p className="mt-1 text-xs font-medium text-foreground-strong">{spec.value}</p>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          <div className="mt-8">
            {post.body ? (
              <Markdown content={post.body} />
            ) : (
              <p className="text-sm leading-6 text-foreground-muted">{post.summary}</p>
            )}
          </div>

          {post.tags.length > 0 ? (
            <div className="mt-8 flex flex-wrap gap-1.5">
              {post.tags.map(({ tag }) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  size="sm"
                  className="border-slate-300 bg-slate-50/70 text-foreground-muted hover:border-primary/50 hover:text-primary dark:border-slate-700 dark:bg-slate-800/80 dark:text-neutral-200 dark:hover:border-primary transition-colors"
                  render={<Link href={`${MARKET_PATH}${toSearchString({ tag: tag.slug })}`} prefetch={false} />}
                >
                  #{tag.name}
                </Badge>
              ))}
            </div>
          ) : null}

          {isGoods ? null : (
            <Card className="mt-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-foreground-subtle">授权声明</p>
                  <p className="mt-1 text-xs font-medium text-foreground-strong">
                    {licenseMeta.label}
                  </p>
                  <p className="mt-1 text-xs leading-4 text-foreground-subtle">
                    {licenseMeta.hint}
                  </p>
                </div>
                <Badge variant="success" size="sm">
                  作者已声明授权状态
                </Badge>
              </div>
              {post.license === "UNKNOWN" ? (
                <>
                  <Separator className="mt-3" />
                  <p className="mt-3 text-xs leading-4 text-warning-emphasis">
                    这份内容未确认授权状态。如你认为侵权，请使用页面底部的举报入口。
                  </p>
                </>
              ) : null}
            </Card>
          )}

          {related.length > 0 ? (
            <section className="mt-10">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-foreground-intense">相关挂牌</h2>
                <Link
                  href={marketKindHref}
                  prefetch={false}
                  className="inline-flex items-center gap-1 text-xs text-foreground-subtle hover:text-primary"
                >
                  查看更多
                  <ArrowRightIcon className="size-3.5" />
                </Link>
              </div>
              <div className="mt-4 divide-y divide-border border-y border-border">
                {related.map((item) => (
                  <PostCard key={item.id} post={item} />
                ))}
              </div>
            </section>
          ) : null}

          <div className="mt-10">
            <Separator className="mb-8" />
            <CommentSection
              postId={post.id}
              loginHref={loginHref}
              isLoggedIn={Boolean(viewer)}
              comments={comments}
            />
          </div>

          <div className="mt-8">
            <Separator className="mb-6" />
            <div className="flex justify-center">
              <ReportDialog targetId={post.id} postId={post.id} />
            </div>
          </div>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          {/* 挂牌卡：价格是主角，数据退成纯文本，按钮是唯一行动点。 */}
          <Card className="[--card-radius:var(--radius-xl)]" contentProps={{ className: "gap-0 p-4" }}>
            <div className="rounded-2xl bg-primary-subtle px-4 py-6 text-center">
              {isFree ? (
                <p className="text-4xl font-black tracking-[-0.04em] text-success-emphasis">免费</p>
              ) : (
                <p className="text-4xl font-black tracking-[-0.04em] tabular text-foreground-intense">
                  {formatPrice(post.priceCents)}
                </p>
              )}
              <p className="mt-2 text-xs font-medium text-foreground-muted">
                {kindMeta.label}
                {post.category ? ` · ${post.category.name}` : ""}
              </p>
            </div>

            <Separator className="mt-4" />

            <div className="mt-3.5 space-y-1 text-xs">
              <p className="text-foreground-muted">
                <span className="font-mono font-semibold text-foreground-strong">{formatCount(post.viewCount)}</span> 次浏览
                {isGoods ? (
                  <> · <span className="font-mono font-semibold text-foreground-strong">{formatCount(post.salesCount)}</span> 次成交</>
                ) : (
                  <> · <span className="font-mono font-semibold text-foreground-strong">{formatCount(post.downloadCount)}</span> 次下载</>
                )}
              </p>
              <p className="text-foreground-muted">
                <span className="font-mono font-semibold text-foreground-strong">{formatCount(post.favoriteCount)}</span> 收藏 · <span className="font-mono font-semibold text-foreground-strong">{formatCount(post.likeCount)}</span> 点赞
              </p>
            </div>

            <div className="mt-4">
              <TradeCta
                postId={post.id}
                slug={post.slug}
                kind={post.kind}
                priceCents={post.priceCents}
                hasExternal={Boolean(post.externalUrl)}
                hasAsset={Boolean(asset)}
                isOwner={Boolean(viewer && viewer.id === post.author.id)}
                contact={post.contact}
                isLoggedIn={Boolean(viewer)}
                inStock={post.stock > 0}
                href={detailHref}
              />
            </div>

            {asset ? (
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-border/80 dark:bg-background-muted/60">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary font-mono text-[11px] font-bold uppercase border border-primary/20">
                  {asset.fileName.split(".").pop() || "FILE"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground-intense">
                    {asset.fileName}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-foreground-muted">
                    <span className="font-medium text-foreground-strong">{formatBytes(asset.sizeBytes)}</span>
                    <span className="mx-1.5 text-slate-300 dark:text-border">·</span>
                    <span>已下载 <strong className="font-semibold text-foreground-strong">{formatCount(asset.downloadCount)}</strong> 次</span>
                  </p>
                </div>
              </div>
            ) : null}

            {canShowExternalLink && post.externalUrl ? (
              <a
                href={post.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center gap-2 rounded-lg bg-background-muted px-3 py-2.5 text-xs text-foreground-muted hover:text-primary"
              >
                <ExternalLinkIcon className="size-4 text-primary" />
                <span className="truncate">{post.externalUrl}</span>
              </a>
            ) : null}
          </Card>

          <Card className="[--card-radius:var(--radius-xl)]" contentProps={{ className: "gap-0 p-4" }}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground-strong">发布者</p>
            </div>
            <Link href={`/u/${post.author.username}`} prefetch={false} className="group mt-3 flex items-center gap-3">
              <UserAvatar user={post.author} size="lg" />
              <span className="min-w-0">
                <span className="truncate text-sm font-bold text-foreground-strong transition-colors group-hover:text-primary">
                  {post.author.displayName}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs text-foreground-subtle">
                  <span className="rounded border border-primary/20 bg-primary-subtle px-1.5 py-0.5 text-[10px] font-medium text-primary-strong">
                    经验值 {formatCount(post.author.contribution)}
                  </span>
                  <span>在校同学</span>
                </span>
              </span>
            </Link>
            {post.author.bio ? (
              <CardDescription className="mt-3 text-xs leading-relaxed text-foreground-muted">{post.author.bio}</CardDescription>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-foreground-subtle">
              {post.author.college ? (
                <span className="rounded border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] text-foreground-muted dark:border-border dark:bg-background-muted">
                  {post.author.college}
                </span>
              ) : null}
              {post.author.major ? (
                <span className="rounded border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] text-foreground-muted dark:border-border dark:bg-background-muted">
                  {post.author.major}
                </span>
              ) : null}
              {post.author.grade ? (
                <span className="rounded border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] text-foreground-muted dark:border-border dark:bg-background-muted">
                  {post.author.grade}
                </span>
              ) : null}
            </div>
            <Link
              href={`/u/${post.author.username}`}
              prefetch={false}
              className="mt-4 inline-flex text-xs font-medium text-primary hover:text-primary-strong transition-colors"
            >
              查看主页 →
            </Link>
          </Card>

          <Card className="[--card-radius:var(--radius-xl)]" contentProps={{ className: "gap-0 p-4" }}>
            <p className="text-sm font-semibold text-foreground-strong">交易与权益</p>
            <p className="mt-3 text-xs leading-5 text-foreground-subtle">
              {isGoods
                ? "LLeeX 只登记意向挂牌与交易进度，不经手款项：建议优先校内线下自提面交，当面核实成色。"
                : "LLeeX 倡导课程笔记与真题互通，请勿上传未授权收费课程或侵权材料。"}
            </p>
            <p className="mt-2 text-xs leading-4 text-foreground-subtle">
              同类型挂牌：
              <Link href={marketKindHref} prefetch={false} className="ms-1 text-primary hover:text-primary-strong">
                {kindMeta.label}
              </Link>
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
