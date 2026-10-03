import Link from "next/link";
import { SearchIcon } from "@appica/icons-react";
import { buttonVariants } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-background-muted text-foreground-subtle">
        <SearchIcon className="size-5" />
      </span>
      <h1 className="mt-2 text-2xl font-semibold text-foreground-intense">这个挂牌不存在</h1>
      <p className="mt-2 text-sm leading-6 text-foreground-muted">
        它可能已被作者删除、被平台下架，或者链接输错了。
      </p>
      <div className="mt-6 flex gap-3">
        <Link href={MARKET_PATH} prefetch={false} className={buttonVariants({ variant: "primary" })}>
          回到市集
        </Link>
        <Link href="/publish" prefetch={false} className={buttonVariants({ variant: "outline" })}>
          发布
        </Link>
      </div>
    </div>
  );
}
