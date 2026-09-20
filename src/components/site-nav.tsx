"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";

function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const kind = searchParams?.get("kind");

  const items = [
    {
      href: "/market",
      label: "市集",
      active: pathname === "/market" && kind !== "WANTED",
    },
    {
      href: "/market?kind=WANTED",
      label: "需求",
      active: pathname === "/market" && kind === "WANTED",
    },
    {
      href: "/substitute",
      label: "代课",
      active: pathname === "/substitute" || pathname.startsWith("/substitute/"),
    },
    {
      href: "/orders",
      label: "订单",
      active: pathname === "/orders" || pathname.startsWith("/orders/"),
    },
  ];

  return (
    <div className={cn("flex items-center", mobile ? "h-11 gap-6 px-4" : "h-16 gap-7")}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "relative flex h-full shrink-0 items-center px-1 text-sm transition-colors focus-visible:outline-none",
            item.active
              ? "font-semibold text-foreground-intense after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-primary"
              : "text-foreground-muted hover:text-foreground-intense",
          )}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

export function SiteNav({ mobile = false }: { mobile?: boolean }) {
  return (
    <nav aria-label={mobile ? "移动端导航" : "主导航"} className={cn(mobile && "overflow-x-auto scrollbar-none")}>
      <Suspense fallback={null}>
        <NavLinks mobile={mobile} />
      </Suspense>
    </nav>
  );
}
