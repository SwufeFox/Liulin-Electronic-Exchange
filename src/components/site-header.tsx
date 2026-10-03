import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { PlusIcon, ShieldExclamationIcon } from "@appica/icons-react";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/domain";
import { cn } from "@/lib/cn";
import { getHeaderAttention } from "@/server/attention";
import { Brand } from "./brand";
import { SiteNav } from "./site-nav";
import { ThemeToggle } from "./theme-toggle";
import { UserNavMenu } from "./user-nav-menu";
import { NoticeWatcher } from "./notice-watcher";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const staff = isStaff(user?.role);
  const attention = user ? await getHeaderAttention(user.id, staff) : null;
  const hasAccountAttention = Boolean(attention && attention.orders + attention.substitutes > 0);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background-subtle">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex h-full min-w-0 items-center gap-10 sm:gap-12">
          <Brand />
          <div className="hidden h-full md:block">
            <SiteNav substituteAttention={Boolean(attention?.substitutes)} />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {staff ? (
            <Link
              href="/admin"
              prefetch={false}
              className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "relative")}
              aria-label={attention?.moderation ? `管理台，有 ${attention.moderation} 项待审核` : "管理台"}
            >
              <ShieldExclamationIcon className="size-[18px]" />
              {attention?.moderation ? <span className="absolute right-1 top-1 size-1.5 rounded-full bg-error ring-2 ring-background-subtle" /> : null}
            </Link>
          ) : null}
          <Link href="/publish" prefetch={false} className={buttonVariants({ variant: "primary", size: "sm" })}>
            <PlusIcon className="size-[18px]" />
            <span>发布</span>
          </Link>
          {user ? (
            <UserNavMenu
              user={user}
              hasAccountAttention={hasAccountAttention}
              attention={attention}
              logoutAction={logoutAction}
            />
          ) : (
            <Link href="/login" prefetch={false} className={buttonVariants({ variant: "ghost", size: "sm" })}>登录</Link>
          )}
          <ThemeToggle />
        </div>
      </div>
      <div className="border-t border-border-muted md:hidden">
        <SiteNav mobile substituteAttention={Boolean(attention?.substitutes)} />
      </div>
      {user?.notifyBrowser ? <NoticeWatcher /> : null}
    </header>
  );
}
