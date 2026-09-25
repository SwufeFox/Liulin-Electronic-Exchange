import Link from "next/link";
import type { PostCardData } from "@/server/selects";
import {
  GOODS_CONDITION_LABEL,
  RESOURCE_TYPE_LABEL,
  getCourseTicker,
  type GoodsCondition,
  type PostKind,
  type ResourceType,
} from "@/lib/domain";
import { postHref } from "@/lib/post-links";
import { formatPostNo, formatPrice, formatRelativeTime } from "@/lib/format";
import {
  SUBSTITUTE_KIND,
  SUB_SIDE_META,
  findSubstituteSlot,
  formatSubstitutePrice,
} from "@/lib/substitute";
import { UserAvatar } from "./user-avatar";

const KIND_META: Record<PostKind, { label: string; textClass: string }> = {
  RESOURCE: { label: "资料", textClass: "text-foreground-strong font-medium" },
  GOODS: { label: "闲置", textClass: "text-emerald-700 dark:text-emerald-400 font-medium" },
  WANTED: { label: "需求", textClass: "text-amber-700 dark:text-amber-400 font-medium" },
  EXPERIENCE: { label: "经验", textClass: "text-foreground-strong font-medium" },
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
  children,
}: {
  post: PostCardData;
  className?: string;
  personal?: boolean;
  children?: React.ReactNode;
}) {
  const kind = (post.kind as PostKind) ?? "RESOURCE";
  const isSubstitute = post.kind === SUBSTITUTE_KIND;
  const isGoods = post.kind === "GOODS";
  const isWanted = kind === "WANTED";
  const isResource = kind === "RESOURCE";
  const isExperience = kind === "EXPERIENCE";
  const substituteSlot = isSubstitute ? findSubstituteSlot(post.subSlotId) : null;
  const substituteSide = post.subSide === "TAKE" ? "TAKE" : "SEEK";

  const directionLabel =
    post.direction === "BUY"
      ? "求购"
      : post.direction === "WANT"
        ? "需求"
        : post.direction === "OFFER"
          ? "提供"
          : "出售";

  const soldOut = (isGoods || isSubstitute) && post.stock <= 0;

  const courseTicker = getCourseTicker(post.course?.name);
  const courseDisplay = post.course?.name
    ? courseTicker
      ? `${courseTicker} · ${post.course.name}`
      : post.course.name
    : null;

  // 类别与学科标签（归入元信息）
  const subjectTag = isSubstitute
    ? personal
      ? `${SUB_SIDE_META[substituteSide].label} · 共 ${substituteSlot?.periods ?? 0} 节`
      : [post.subDate, substituteSlot?.label].filter(Boolean).join(" · ")
    : isGoods
      ? [post.goodsCondition ? GOODS_CONDITION_LABEL[post.goodsCondition as GoodsCondition] : null, post.category?.name].filter(Boolean).join(" · ")
      : [courseDisplay, isResource && post.resourceType ? (RESOURCE_TYPE_LABEL[post.resourceType as ResourceType] ?? post.resourceType) : null].filter(Boolean).join(" · ");

  const kindLabel = isSubstitute
    ? "代课"
    : isWanted
      ? directionLabel
      : isGoods
        ? "闲置"
        : isResource
          ? "资料"
          : "经验";

  const metaTag = [kindLabel, subjectTag].filter(Boolean).join(" · ");

  const title = personal && isSubstitute && substituteSlot
    ? `${chineseDate(post.subDate)} · ${substituteSlot.sessionLabel}第 ${substituteSlot.start}-${substituteSlot.end} 节`
    : post.title;

  const isFree = post.priceCents === 0;

  // 1. 实物闲置卡片（支持封面图）
  if (isGoods && post.coverImageUrl) {
    return (
      <article
        className={`group relative flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 transition-colors hover:border-slate-300 hover:bg-slate-50/40 dark:border-border/70 dark:bg-background-subtle dark:hover:border-border-emphasis dark:hover:bg-background-muted/30 ${
          soldOut ? "opacity-60 bg-slate-50/50" : ""
        } ${className}`}
      >
        <div className="flex gap-4">
          <div className="relative size-20 sm:size-24 shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-slate-200/60 dark:bg-background-muted dark:border-border/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.coverImageUrl}
              alt={post.title}
              className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
            {soldOut ? (
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-[11px] font-medium text-white">
                已结束
              </span>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0 truncate text-foreground-subtle font-mono text-[11px]">
                  <span className="font-semibold tracking-wider text-foreground-subtle/80">
                    № {formatPostNo(post.seq).replace("#", "")}
                  </span>
                  <span className="text-slate-300 dark:text-border">·</span>
                  <span className="font-sans text-[12px] truncate">{metaTag}</span>
                </div>
                <span className="shrink-0 font-mono text-[17px] font-bold text-foreground-intense">
                  {formatPrice(post.priceCents)}
                </span>
              </div>

              <h3 className="line-clamp-2 text-[17px] sm:text-[18px] font-semibold leading-snug tracking-tight text-foreground-intense group-hover:text-primary transition-colors">
                <Link
                  href={postHref(post)}
                  className="focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl"
                >
                  {title}
                </Link>
              </h3>
              {post.summary ? (
                <p className="mt-1.5 line-clamp-2 text-[14px] leading-[1.65] text-foreground-muted">
                  {post.summary}
                </p>
              ) : null}
            </div>

            <div className="mt-3 flex items-center justify-between text-[12px] sm:text-[13px] text-foreground-subtle pt-2 border-t border-slate-100 dark:border-border/40">
              {!personal ? (
                <div className="flex min-w-0 items-center gap-2">
                  <UserAvatar user={post.author} size="sm" />
                  <span className="truncate font-medium text-foreground-muted">
                    {post.author.displayName}
                  </span>
                </div>
              ) : (
                <span className="font-mono text-xs">{formatPostNo(post.seq)}</span>
              )}
              <span className="shrink-0 font-mono text-[12px]">{formatRelativeTime(post.createdAt)}</span>
            </div>
          </div>
        </div>
        {children}
      </article>
    );
  }

  // 2. 标准卡片（资料、需求、经验、普通闲置等）
  return (
    <article
      className={`group relative flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 transition-colors hover:border-slate-300 hover:bg-slate-50/40 dark:border-border/70 dark:bg-background-subtle dark:hover:border-border-emphasis dark:hover:bg-background-muted/30 ${
        soldOut ? "opacity-60 bg-slate-50/50" : ""
      } ${className}`}
    >
      <div>
        {/* 第 1 层：交易所凭证号 + 类别学科 + 右侧计价 */}
        <div className="flex items-center justify-between gap-3 text-xs mb-2">
          <div className="flex items-center gap-1.5 min-w-0 truncate text-foreground-subtle font-mono text-[11px]">
            <span className="font-semibold tracking-wider text-foreground-subtle/80">
              № {formatPostNo(post.seq).replace("#", "")}
            </span>
            <span className="text-slate-300 dark:text-border">·</span>
            <span className="font-sans text-[12px] text-foreground-subtle truncate">
              {metaTag}
            </span>
          </div>

          {/* 右侧固定价格位置 */}
          <div className="relative z-10 shrink-0 text-right">
            {soldOut ? (
              <span className="text-xs text-foreground-subtle">已结束</span>
            ) : isExperience ? (
              /* 经验帖没有交易价格就不显示“免费” */
              null
            ) : isSubstitute ? (
              <div className="flex items-baseline gap-0.5 justify-end">
                <span className="font-mono text-[17px] font-bold text-foreground-intense">
                  {formatSubstitutePrice(post.priceCents)}
                </span>
                <span className="text-[11px] text-foreground-subtle">/节</span>
              </div>
            ) : isWanted ? (
              <div className="flex items-baseline gap-1 justify-end">
                {post.priceCents > 0 ? (
                  <>
                    <span className="font-mono text-[17px] font-bold text-foreground-intense">
                      {formatPrice(post.priceCents)}
                    </span>
                    <span className="text-[10px] text-foreground-subtle">预算</span>
                  </>
                ) : (
                  <span className="text-xs text-foreground-subtle">预算面议</span>
                )}
              </div>
            ) : isFree ? (
              <span className="text-xs text-foreground-subtle font-normal">
                免费
              </span>
            ) : (
              <span className="font-mono text-[17px] font-bold text-foreground-intense">
                {formatPrice(post.priceCents)}
              </span>
            )}
          </div>
        </div>

        {/* 第 2 层：标题（17-18px, 600 字重） */}
        <h3 className="text-[17px] sm:text-[18px] font-semibold leading-snug tracking-tight text-foreground-intense group-hover:text-primary transition-colors">
          <Link
            href={postHref(post)}
            className="focus-visible:outline-none after:absolute after:inset-0 after:rounded-lg"
          >
            {title}
          </Link>
        </h3>

        {/* 第 3 层：摘要（14px / 1.65，最多两行） */}
        {post.summary ? (
          <p className="mt-2 line-clamp-2 text-[14px] leading-[1.65] text-foreground-muted">
            {post.summary}
          </p>
        ) : null}
      </div>

      {/* 第 4 层：单字印章头像 + 作者 + 时间，严格共线 */}
      <div className="relative z-10 mt-4 flex items-center justify-between text-[12px] sm:text-[13px] text-foreground-subtle pt-3 border-t border-slate-100 dark:border-border/40">
        <div className="flex min-w-0 items-center gap-2">
          {!personal ? (
            <>
              <UserAvatar user={post.author} size="sm" />
              <Link
                href={`/u/${post.author.username}`}
                className="truncate font-medium text-foreground-muted transition-colors hover:text-foreground-intense"
              >
                {post.author.displayName}
              </Link>
            </>
          ) : (
            <span className="font-mono text-xs text-foreground-subtle">
              {formatPostNo(post.seq)}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 font-normal text-[12px] text-foreground-subtle">
          {isWanted ? <span>等待回应 ·</span> : null}
          <span className="font-mono text-[12px]">{formatRelativeTime(post.createdAt)}</span>
        </div>
      </div>
      {children}
    </article>
  );
}

