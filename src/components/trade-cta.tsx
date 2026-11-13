import Link from "next/link";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { buttonVariants } from "@appica/ui-react/button";
import { cn } from "@/lib/cn";
import { postHref } from "@/lib/post-links";
import { formatPrice } from "@/lib/format";
import { DownloadIcon, ExternalLinkIcon, TagIcon } from "@appica/icons-react";

const CTA_PRIMARY_CLASS =
  "w-full font-semibold shadow-xs transition-all hover:brightness-105 active:scale-[0.99] dark:shadow-[0_0_24px_-4px_rgba(59,130,246,0.45)] dark:border dark:border-blue-400/35";

export function TradeCta({
  postId,
  slug,
  kind,
  priceCents,
  hasAsset,
  hasExternal,
  isOwner,
  isLoggedIn,
  contact,
  inStock = true,
  href,
  quoteBookHref = "/substitute",
}: {
  postId: string;
  slug: string;
  kind: string;
  priceCents: number;
  hasAsset: boolean;
  hasExternal: boolean;
  isOwner: boolean;
  isLoggedIn: boolean;
  contact: string | null;
  inStock?: boolean;
  href?: string;
  quoteBookHref?: string;
}) {
  const detailHref = href ?? postHref({ slug });

  if (isOwner) {
    return (
      <Alert variant="default" layout="inline" className="p-3">
        <AlertDescription className="text-xs leading-5 text-foreground-subtle">
          {kind === "SUBSTITUTE"
            ? "这是你发布的代课报价，可在挂单面板管理。"
            : kind === "WANTED"
              ? "这是你发布的需求，可以在评论区与同学沟通。"
              : kind === "EXPERIENCE"
                ? "这是你发布的经验帖。"
                : "这是你发布的挂牌，不能购买自己的商品。"}
        </AlertDescription>
      </Alert>
    );
  }

  if (kind === "WANTED") {
    return (
      <a
        href="#comments"
        className={cn(buttonVariants({ variant: "primary", size: "lg" }), CTA_PRIMARY_CLASS)}
      >
        在评论区回应
      </a>
    );
  }

  if (kind === "EXPERIENCE") {
    return (
      <Alert variant="default" layout="inline" className="p-3">
        <AlertDescription className="text-xs leading-5 text-foreground-subtle">
          这是一篇经验帖，直接阅读正文即可。
        </AlertDescription>
      </Alert>
    );
  }

  if (kind === "SUBSTITUTE") {
    if (!inStock) {
      return (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">
            这个时段的名额已经满了，可以留言问问对方是否加开。
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <div className="space-y-3 rounded-xl border border-primary/15 bg-primary-subtle/30 p-3">
        <Link
          href={`/orders/new?postId=${postId}`}
          prefetch={false}
          className={cn(buttonVariants({ variant: "primary", size: "lg" }), CTA_PRIMARY_CLASS)}
        >
          <TagIcon className="size-4" />
          {priceCents > 0 ? `登记代课意向 · ${formatPrice(priceCents)}/节` : "登记代课意向"}
        </Link>
        <p className="text-xs leading-4 text-foreground-subtle">
          站内只登记代课意向，双方确认后自行约定到课与结算。
        </p>
        <Link
          href={quoteBookHref}
          prefetch={false}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
        >
          返回代课市场
        </Link>
      </div>
    );
  }

  if (kind === "GOODS") {
    if (!inStock) {
      return (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">
            这件物品暂时没有库存，可以留言问问卖家是否补货。
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <div className="space-y-3 rounded-xl border border-primary/15 bg-primary-subtle/30 p-3">
        <Link
          href={`/orders/new?postId=${postId}`}
          prefetch={false}
          className={cn(buttonVariants({ variant: "primary", size: "lg" }), CTA_PRIMARY_CLASS)}
        >
          <TagIcon className="size-4" />
          {priceCents > 0 ? `我要买 ${formatPrice(priceCents)}` : "免费领取"}
        </Link>
        <p className="text-xs leading-4 text-foreground-subtle">
          站内只登记订单，卖家确认后双方自行约定交付与结算。
        </p>
      </div>
    );
  }

  // RESOURCE
  if (priceCents > 0) {
    return (
      <div className="space-y-3 rounded-xl border border-primary/15 bg-primary-subtle/30 p-3">
        <Link
          href={`/orders/new?postId=${postId}`}
          prefetch={false}
          className={cn(buttonVariants({ variant: "primary", size: "lg" }), CTA_PRIMARY_CLASS)}
        >
          <DownloadIcon className="size-4" />
          向作者申请获取
        </Link>
        <p className="text-xs leading-4 text-foreground-subtle">
          作者确认订单后即可下载文件；站内不收款，请双方线下结算。
        </p>
        {isLoggedIn && contact ? (
          <div className="rounded-lg border border-border bg-background-subtle/70 p-3">
            <p className="text-[11px] font-semibold text-foreground-strong">卖家联系方式</p>
            <p className="mt-1 break-all text-xs leading-5 text-foreground-muted">{contact}</p>
            <p className="mt-1 text-[11px] leading-4 text-foreground-subtle">
              仅登录用户可见；建议先在订单留言中确认交付细节。
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  if (hasAsset || hasExternal) {
    return (
      <Link
        href={`/go/${postId}`}
        prefetch={false}
        className={cn(buttonVariants({ variant: "primary", size: "lg" }), CTA_PRIMARY_CLASS)}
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

  if (!isLoggedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(detailHref)}`}
        prefetch={false}
        className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
      >
        登录后查看
      </Link>
    );
  }

  return (
    <Alert variant="default" layout="inline" className="p-3">
      <AlertDescription className="text-xs text-foreground-subtle">
        暂时没有可用的下载文件，请等待发布者补充。
      </AlertDescription>
    </Alert>
  );
}