"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/market", label: "市集" },
  { href: "/substitute", label: "代课" },
  { href: "/about", label: "关于" },
] as const;

export function SiteNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label={mobile ? "移动端导航" : "主导航"} className={cn(mobile && "overflow-x-auto scrollbar-none")}>
      <div className={cn("flex items-center", mobile ? "h-11 gap-6 px-4" : "h-16 gap-7")}>
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-full shrink-0 items-center text-sm font-medium text-foreground-muted transition-colors hover:text-foreground-intense focus-visible:rounded-sm",
                active && "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
