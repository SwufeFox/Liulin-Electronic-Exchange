import Link from "next/link";
import { Badge } from "@appica/ui-react/badge";
import type { PostCardData } from "@/server/selects";
import {
  GOODS_CONDITION_LABEL,
  RESOURCE_TYPE_LABEL,
  type GoodsCondition,
  type PostKind,
  type ResourceType,
} from "@/lib/domain";
import { postHref } from "@/lib/post-links";
import { formatPrice, formatRelativeTime, formatPostNo } from "@/lib/format";
import {
  SUBSTITUTE_KIND,
  SUB_SIDE_META,
  findSubstituteSlot,
  formatSubstitutePrice,
} from "@/lib/substitute";
import { UserAvatar } from "./user-avatar";
import { VerificationBadge } from "./verification-badge";

const KIND_META: Record<PostKind, { label: string; icon: string; variant: "primary" | "success" | "warning" | "info" }> = {
  RESOURCE: { label: "资料", icon: "📚", variant: "primary" },
  GOODS: { label: "闲置", icon: "🎒", variant: "success" },
  WANTED: { label: "求购", icon: "🔍", variant: "warning" },
  EXPERIENCE: { label: "经验", icon: "💡", variant: "info" },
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
  const kindInfo = isSubstitute ? { label: "代课", icon: "📝", variant: "info" as const } : (KIND_META[kind] ?? KIND_META.RESOURCE);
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
  const isMaker = (post.author.contribution ?? 0) >= 30;
  const tradeCount = post.salesCount > 0 ? post.salesCount : (post.downloadCount > 0 ? post.downloadCount : 1);

  // 信用等级计算：>=30 贡献为 V++，>=10 贡献为 V+，其余为 V
  const creditTier = (post.author.contribution ?? 0) >= 30 ? "V++" : (post.author.contribution ?? 0) >= 10 ? "V+" : "V";

  return (
    <article
      className={`group relative flex flex-col justify-between rounded-lg border border-border bg-background-subtle p-4 transition-colors hover:border-border-emphasis hover:bg-background-muted/20 ${
        post.pinned ? "border-primary/40 bg-primary/5" : ""
      } ${className}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-semibold text-primary">
                [{kindInfo.label}]
              </span>
              {subjectTag ? (
                <span className="max-w-[220px] truncate text-xs text-foreground-subtle">
                  {subjectTag}
                </span>
              ) : null}
              {post.pinned ? (
                <span className="text-[11px] font-semibold text-warning">
                  置顶
                </span>
              ) : null}
            </div>

            <h3 className="mt-1.5 text-sm font-semibold tracking-tight text-foreground-intense transition-colors group-hover:text-primary">
              <Link href={postHref(post)} className="focus-visible:outline-none">
                {title}
              </Link>
            </h3>

            {post.summary ? (
              <p className="mt-1 line-clamp-1 text-xs text-foreground-muted">
                {post.summary}
              </p>
            ) : null}
          </div>

          {/* 资产定价与交易状态 */}
          <div className="shrink-0 text-right">
            {isSubstitute ? (
              <div className="flex items-baseline gap-0.5 justify-end">
                <span className="font-mono text-base font-bold text-primary">
                  {formatSubstitutePrice(post.priceCents)}
                </span>
                <span className="text-[10px] text-foreground-subtle">/节</span>
              </div>
            ) : kind === "EXPERIENCE" ? (
              <span className="text-xs font-medium text-foreground-subtle">
                经验分享
              </span>
            ) : kind === "WANTED" ? (
              <span className="font-mono text-sm font-semibold text-warning">
                {post.priceCents > 0 ? `求购 ${formatPrice(post.priceCents)}` : "求购中"}
              </span>
            ) : soldOut ? (
              <span className="font-mono text-xs text-foreground-subtle">
                已成交
              </span>
            ) : isFree ? (
              <span className="text-xs font-bold text-primary">
                免费可取
              </span>
            ) : (
              <span className="font-mono text-base font-bold text-foreground-intense">
                {formatPrice(post.priceCents)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 底部信用与发布时间 */}
      <div className="mt-3.5 flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-foreground-subtle">
        <div className="flex min-w-0 items-center gap-1.5">
          <UserAvatar user={post.author} size="xs" />
          <Link
            href={`/u/${post.author.username}`}
            className="truncate font-medium text-foreground-strong transition-colors hover:text-primary"
          >
            {post.author.displayName}
          </Link>
          <VerificationBadge tier={creditTier} />
          <span className="hidden text-[11px] text-foreground-subtle sm:inline">
            · {tradeCount}次履约
          </span>
        </div>

        <span className="shrink-0 font-mono text-[11px] tabular text-foreground-subtle">
          {formatRelativeTime(post.createdAt)}
        </span>
      </div>
    </article>
  );
}

