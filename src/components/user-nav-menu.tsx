"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  UserIcon,
  ReceiptIcon,
  CalendarEventIcon,
  ShieldCheckIcon,
  BellIcon,
  LogoutIcon,
} from "@appica/icons-react";
import { UserAvatar } from "./user-avatar";

export function UserNavMenu({
  user,
  hasAccountAttention,
  attention,
  logoutAction,
}: {
  user: {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  hasAccountAttention: boolean;
  attention?: {
    orders?: number;
    substitutes?: number;
  } | null;
  logoutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-background-muted focus-visible:outline-2 focus-visible:outline-primary select-none"
        aria-label={hasAccountAttention ? "账户菜单，有待处理事项" : "账户菜单"}
      >
        <span className="relative">
          <UserAvatar user={user} size="xs" />
          {hasAccountAttention ? (
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-error ring-2 ring-background-subtle" />
          ) : null}
        </span>
        <span className="hidden max-w-28 truncate text-sm font-medium text-foreground-strong sm:inline">
          {user.displayName}
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-48 rounded-[6px] border border-border/80 bg-background-subtle p-1.5 shadow-xl animate-in fade-in zoom-in-95 duration-100"
        >
          <Link
            href={`/u/${user.username}`}
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <UserIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>个人主页</span>
          </Link>

          <Link
            href="/orders"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <ReceiptIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>我的订单</span>
            {attention?.orders ? (
              <span
                className="ms-auto size-1.5 rounded-full bg-error"
                aria-label={`${attention.orders} 项待处理`}
              />
            ) : null}
          </Link>

          <Link
            href="/substitute?mine=1"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <CalendarEventIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>代课安排</span>
            {attention?.substitutes ? (
              <span
                className="ms-auto size-1.5 rounded-full bg-error"
                aria-label={`${attention.substitutes} 项待处理`}
              />
            ) : null}
          </Link>

          <Link
            href="/settings/notices"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <BellIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>提示</span>
          </Link>

          <Link
            href="/settings/security"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <ShieldCheckIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>账户安全</span>
          </Link>

          <form action={logoutAction} className="mt-1 border-t border-border/70 pt-1">
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 transition-colors dark:text-rose-400 dark:hover:text-rose-300"
            >
              <LogoutIcon className="size-4 shrink-0" />
              <span>退出登录</span>
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
