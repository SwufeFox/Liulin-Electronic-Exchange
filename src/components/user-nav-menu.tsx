"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  UserIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  LogoutIcon,
} from "@appica/icons-react";
import { UserAvatar } from "./user-avatar";

export function UserNavMenu({
  user,
  logoutAction,
}: {
  user: {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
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
        aria-label="账户菜单"
      >
        <UserAvatar user={user} size="xs" />
        <span className="hidden max-w-28 truncate text-sm font-medium text-foreground-strong sm:inline">
          {user.displayName}
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-48 rounded-[6px] border border-border/80 bg-background-subtle p-1.5 shadow-xl animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="px-3 py-1.5 border-b border-border/60 mb-1">
            <div className="text-xs font-semibold text-foreground-intense">{user.displayName}</div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-primary font-medium">
              <span className="size-1.5 rounded-full bg-primary" />
              <span>西财在校认证 · 信用 V</span>
            </div>
          </div>

          <Link
            href={`/u/${user.username}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <UserIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>个人主页</span>
          </Link>

          <Link
            href="/orders"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-foreground-muted hover:bg-background-muted hover:text-foreground-intense transition-colors"
          >
            <ReceiptIcon className="size-4 shrink-0 text-foreground-subtle" />
            <span>我的订单</span>
          </Link>

          <Link
            href="/about#credit"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-primary hover:bg-primary-subtle transition-colors"
          >
            <ShieldCheckIcon className="size-4 shrink-0 text-primary" />
            <span>信用体系与声誉规则</span>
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
