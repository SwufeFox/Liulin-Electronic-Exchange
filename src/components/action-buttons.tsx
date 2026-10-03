import Link from "next/link";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { buttonVariants } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { toggleFavoriteAction, toggleLikeAction } from "@/app/actions/social";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  DownloadIcon,
  ExternalLinkIcon,
  HeartFilledIcon,
  HeartIcon,
  StarFilledIcon,
  StarIcon,
} from "@appica/icons-react";

export function LikeButton({
  postId,
  liked,
  count,
  returnTo,
}: {
  postId: string;
  liked: boolean;
  count: number;
  returnTo: string;
}) {
  return (
    <form action={toggleLikeAction}>
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <Button
        type="submit"
        variant={liked ? "soft" : "outline"}
        size="sm"
        className={cn(
          "gap-1.5 transition-all",
          liked
            ? "border-rose-300/80 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/60 font-semibold shadow-2xs"
            : "text-foreground-muted hover:text-foreground-intense hover:border-slate-300 dark:hover:border-border-emphasis",
        )}
      >
        {liked ? (
          <HeartFilledIcon className="size-3.5 text-rose-600 dark:text-rose-400" />
        ) : (
          <HeartIcon className="size-3.5 text-foreground-subtle" />
        )}
        <span>{liked ? "已点赞" : "点赞"}</span>
        <span className="font-mono tabular text-xs">{formatCount(count)}</span>
      </Button>
    </form>
  );
}

export function FavoriteButton({
  postId,
  favorited,
  count,
  returnTo,
}: {
  postId: string;
  favorited: boolean;
  count: number;
  returnTo: string;
}) {
  return (
    <form action={toggleFavoriteAction}>
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <Button
        type="submit"
        variant={favorited ? "soft" : "outline"}
        size="sm"
        className={cn(
          "gap-1.5 transition-all",
          favorited
            ? "border-amber-300/80 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60 font-semibold shadow-2xs"
            : "text-foreground-muted hover:text-foreground-intense hover:border-slate-300 dark:hover:border-border-emphasis",
        )}
      >
        {favorited ? (
          <StarFilledIcon className="size-3.5 text-amber-500 dark:text-amber-400" />
        ) : (
          <StarIcon className="size-3.5 text-foreground-subtle" />
        )}
        <span>{favorited ? "已收藏" : "收藏"}</span>
        <span className="font-mono tabular text-xs">{formatCount(count)}</span>
      </Button>
    </form>
  );
}

export function DownloadCta({
  postId,
  returnTo,
  free,
  hasExternal,
  hasAsset,
  isWanted,
  contact,
  isLoggedIn,
}: {
  postId: string;
  returnTo: string;
  free: boolean;
  hasExternal: boolean;
  hasAsset: boolean;
  isWanted: boolean;
  contact: string | null;
  isLoggedIn: boolean;
}) {
  if (!free) {
    return (
      <div className="space-y-3">
        <Alert variant="warning" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">
            有偿资料，请联系发布者沟通。平台不参与支付，也不提供交易担保。
          </AlertDescription>
        </Alert>
        {contact ? (
          isLoggedIn ? (
            <Card contentProps={{ className: "gap-1" }}>
              <p className="text-xs font-medium text-foreground-subtle">联系方式</p>
              <p className="break-all text-xs text-foreground-strong">{contact}</p>
            </Card>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(returnTo)}`}
              prefetch={false}
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              登录后查看联系方式
            </Link>
          )
        ) : (
          <p className="text-xs text-foreground-subtle">发布者暂未填写联系方式。</p>
        )}
      </div>
    );
  }

  if (hasAsset || hasExternal) {
    return (
      <Link
        href={`/go/${postId}`}
        prefetch={false}
        className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
      >
        {hasExternal && !hasAsset ? (
          <>
            <ExternalLinkIcon className="size-4" />
            打开外部资料
          </>
        ) : (
          <>
            <DownloadIcon className="size-4" />
            下载资料
          </>
        )}
      </Link>
    );
  }

  if (isWanted) {
    return (
      <a
        href="#comments"
        className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
      >
        在评论区回应
      </a>
    );
  }

  return (
    <Alert variant="default" layout="inline" className="p-3">
      <AlertDescription className="text-xs text-foreground-subtle">
        这是一篇经验帖，直接阅读正文即可。
      </AlertDescription>
    </Alert>
  );
}