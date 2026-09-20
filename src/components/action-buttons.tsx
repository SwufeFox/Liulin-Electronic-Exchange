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
        className={cn(liked && "text-primary-strong")}
      >
        {liked ? <HeartFilledIcon className="size-3.5" /> : <HeartIcon className="size-3.5" />}
        {liked ? "已点赞" : "点赞"}
        <span className="tabular">{formatCount(count)}</span>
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
        className={cn(favorited && "text-primary-strong")}
      >
        {favorited ? <StarFilledIcon className="size-3.5" /> : <StarIcon className="size-3.5" />}
        {favorited ? "已收藏" : "收藏"}
        <span className="tabular">{formatCount(count)}</span>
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