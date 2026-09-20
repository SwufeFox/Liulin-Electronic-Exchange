import Link from "next/link";
import type { PostCardData } from "@/server/selects";
import {
  GOODS_CONDITION_LABEL,
  RESOURCE_TYPE_LABEL,
  type GoodsCondition,
  type PostKind,
  type ResourceType,
} from "@/lib/domain";
import { postHref } from "@/lib/post-links";
import { formatPrice, formatRelativeTime } from "@/lib/format";
import {
  SUBSTITUTE_KIND,
  SUB_SIDE_META,
  findSubstituteSlot,
  formatSubstitutePrice,
} from "@/lib/substitute";
import { UserAvatar } from "./user-avatar";
import { CreditBadge } from "./credit-badge";

const KIND_META: Record<PostKind, { label: string; variant: string }> = {
  RESOURCE: { label: "资料", variant: "text-primary bg-primary-subtle border-primary/25" },
  GOODS: { label: "闲置", variant: "text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40" },
  WANTED: { label: "需求", variant: "text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40" },
  EXPERIENCE: { label: "经验", variant: "text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/40" },
};

function chineseDate(value: string | null) {
  if (!value) return "";
  const [, month, day] = value.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

export function PostCard({
  post,
  className = "",
  personal = false,
}: {
  post: PostCardData;
  className?: string;
  personal?: boolean;
}) {
  const kind = (post.kind as PostKind) ?? "RESOURCE";
  const isSubstitute = post.kind === SUBSTITUTE_KIND;
  const substituteSlot = isSubstitute ? findSubstituteSlot(post.subSlotId) : null;
  const substituteSide = post.subSide === "TAKE" ? "TAKE" : "SEEK";
  const kindInfo = isSubstitute
    ? { label: "代课", variant: "text-teal-700 bg-teal-50 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/40" }
    : (KIND_META[kind] ?? KIND_META.RESOURCE);
  const soldOut = (kind === "GOODS" || isSubstitute) && post.stock <= 0;

  const subjectTag = isSubstitute
    ? personal
      ? `${SUB_SIDE_META[substituteSide].label} · 共 ${substituteSlot?.periods ?? 0} 节`
      : [post.subDate, substituteSlot?.label].filter(Boolean).join(" · ")
    : kind === "GOODS"
      ? [post.goodsCondition ? GOODS_CONDITION_LABEL[post.goodsCondition as GoodsCondition] : null, post.category?.name].filter(Boolean).join(" · ")
      : [post.course?.name, kind === "RESOURCE" && post.resourceType ? (RESOURCE_TYPE_LABEL[post.resourceType as ResourceType] ?? post.resourceType) : null].filter(Boolean).join(" · ");

  const title = personal && isSubstitute && substituteSlot
    ? `${chineseDate(post.subDate)} · ${substituteSlot.sessionLabel}第 ${substituteSlot.start}-${substituteSlot.end} 节`
    : post.title;

  const isFree = post.priceCents === 0;
  const tradeCount = post.salesCount > 0 ? post.salesCount : (post.downloadCount > 0 ? post.downloadCount : 1);

  const isWanted = kind === "WANTED";
  const cardStyle = isWanted
    ? "border-amber-400/40 bg-[#fffdf7] dark:bg-amber-950/20 hover:border-amber-500/70 shadow-[0_1px_3px_rgba(217,119,6,0.04)]"
    : soldOut
      ? "border-border/60 bg-background-muted/40 opacity-75"
      : post.pinned
        ? "border-primary/50 bg-primary/[0.03] hover:border-primary/70"
        : "border-border/80 bg-background-subtle hover:border-primary/40 hover:bg-background-subtle shadow-[0_1px_3px_rgba(0,0,0,0.02)]";

  return (
    <article
      className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-150 hover:shadow-[0_4px_16px_rgba(11,143,131,0.06)] ${cardStyle} ${className}`}
    >
      <div>
        {/* 顶部行情行：分类标与标价状态 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            {isWanted ? (
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium border text-[11px] leading-none shrink-0 text-amber-800 bg-amber-100/70 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                <span className="size-1.5 rounded-full bg-amber-500" />
                <span>求购</span>
              </span>
            ) : (
              <span className={`inline-flex items-center rounded px-1.5 py-0.5 font-medium border text-[11px] leading-none shrink-0 ${kindInfo.variant}`}>
                {kindInfo.label}
              </span>
            )}
            {subjectTag ? (
              <span className="truncate text-xs text-foreground-subtle font-medium">
                {subjectTag}
              </span>
            ) : null}
            {post.pinned ? (
              <span className="font-semibold text-warning text-[11px] shrink-0">
                置顶
              </span>
            ) : null}
          </div>

          {/* 核心价格与交易状态 */}
          <div className="relative z-10 shrink-0 text-right">
            {isSubstitute ? (
              <div className="flex items-baseline gap-0.5 justify-end">
                <span className="font-mono text-base font-bold text-primary">
                  {formatSubstitutePrice(post.priceCents)}
                </span>
                <span className="text-[11px] text-foreground-subtle">/节</span>
              </div>
            ) : kind === "EXPERIENCE" ? (
              <span className="font-mono text-xs text-foreground-subtle">
                {post.likeCount > 0 ? `${post.likeCount} 赞同` : "经验共享"}
              </span>
            ) : isWanted ? (
              <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-300/80 dark:border-amber-800/40">
                {post.priceCents > 0 ? `悬赏 ${formatPrice(post.priceCents)}` : "急求中"}
              </span>
            ) : soldOut ? (
              <span className="rounded bg-background-muted px-2 py-0.5 font-mono text-xs text-foreground-subtle border border-border">
                已成交
              </span>
            ) : isFree ? (
              <span className="font-mono text-xs font-semibold text-primary bg-primary-subtle px-2 py-0.5 rounded border border-primary/20">
                免费流通
              </span>
            ) : (
              <span className="font-mono text-base font-bold text-foreground-intense group-hover:text-primary transition-colors">
                {formatPrice(post.priceCents)}
              </span>
            )}
          </div>
        </div>

        {/* 标题 */}
        <h3 className="mt-2.5 text-[15px] font-semibold leading-snug tracking-tight text-foreground-intense transition-colors group-hover:text-primary">
          <Link
            href={postHref(post)}
            className="focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:z-0"
          >
            {title}
          </Link>
        </h3>

        {/* 描述摘要 */}
        {post.summary ? (
          <p className="mt-1.5 line-clamp-2 text-xs text-foreground-muted leading-relaxed">
            {post.summary}
          </p>
        ) : null}
      </div>

      {/* 底部信任底栏：信用标识、作者与时间 */}
      <div className="relative z-10 mt-4 flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-foreground-subtle">
        <div className="flex min-w-0 items-center gap-2">
          <UserAvatar user={post.author} size="xs" />
          <Link
            href={`/u/${post.author.username}`}
            className="truncate text-xs font-medium text-foreground-strong transition-colors hover:text-primary"
          >
            {post.author.displayName}
          </Link>
          {tradeCount > 1 ? (
            <span className="text-[11px] font-mono text-foreground-subtle/70">
              · {tradeCount}次履约
            </span>
          ) : null}
        </div>

        <span className="shrink-0 font-mono text-[11px] tabular text-foreground-subtle/80">
          {formatRelativeTime(post.createdAt)}
        </span>
      </div>
    </article>
  );
}

