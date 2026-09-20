import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { PlusIcon, ReceiptIcon, ShieldExclamationIcon } from "@appica/icons-react";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/domain";
import { Brand } from "./brand";
import { SiteNav } from "./site-nav";
import { UserAvatar } from "./user-avatar";
import { CreditBadge } from "./credit-badge";
import { ThemeToggle } from "./theme-toggle";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md transition-[background-color,border-color]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-8">
          <Brand compact />
          <div className="hidden md:block"><SiteNav /></div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isStaff(user?.role) ? (
            <Link href="/admin" className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="管理台">
              <ShieldExclamationIcon className="size-[18px]" />
            </Link>
          ) : null}
          <Link href="/publish" className={buttonVariants({ variant: "primary", size: "sm" })}>
            <PlusIcon className="size-[18px]" />
            <span>发布</span>
          </Link>
          {user ? (
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-background-muted focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden" aria-label="账户菜单">
                <UserAvatar user={user} size="xs" />
                <span className="hidden max-w-28 truncate text-sm font-medium text-foreground-strong sm:inline">{user.displayName}</span>
              </summary>
              <div className="absolute right-0 top-[calc(100%+8px)] w-48 rounded-lg border border-border bg-background-subtle p-1.5 shadow-lg">
                <div className="px-3 py-1.5 border-b border-border/60 mb-1">
                  <div className="text-xs font-semibold text-foreground-intense">{user.displayName}</div>
                  <div className="mt-0.5 flex items-center gap-1 text-[11px] text-primary font-medium">
                    <span className="size-1.5 rounded-full bg-primary" />
                    <span>西财在校认证 · 信用 V</span>
                  </div>
                </div>
                <Link href={`/u/${user.username}`} className="block rounded-md px-3 py-2 text-sm hover:bg-background-muted">个人主页</Link>
                <Link href="/orders" className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-background-muted">
                  <ReceiptIcon className="size-[18px]" />我的订单
                </Link>
                <Link href="/about#credit" className="block rounded-md px-3 py-2 text-xs text-primary hover:bg-primary-subtle">
                  信用体系与声誉规则
                </Link>
                <form action={logoutAction} className="border-t border-border pt-1.5 mt-1.5">
                  <button type="submit" className="w-full rounded-md px-3 py-2 text-left text-sm text-foreground-muted hover:bg-background-muted hover:text-foreground-intense">退出登录</button>
                </form>
              </div>
            </details>
          ) : (
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>登录</Link>
          )}
          <ThemeToggle />
        </div>
      </div>
      <div className="border-t border-border-muted md:hidden"><SiteNav mobile /></div>
    </header>
  );
}
