"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@appica/ui-react/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <h1 className="mt-2 text-2xl font-semibold text-foreground-intense">操作没有完成</h1>
      <p className="mt-2 text-sm leading-6 text-foreground-muted">
        页面加载或提交时发生了错误。你可以直接重试；如果问题持续存在，请稍后再试。
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-foreground-subtle">错误编号：{error.digest}</p>
      ) : null}
      <div className="mt-6 flex gap-3">
        <Button type="button" onClick={reset}>
          重试
        </Button>
        <Link href="/" prefetch={false} className={buttonVariants({ variant: "outline" })}>
          返回首页
        </Link>
      </div>
    </div>
  );
}