"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";

function NavLinks({
  mobile = false,
  substituteAttention = false,
}: {
  mobile?: boolean;
  substituteAttention?: boolean;
}) {
  const pathname = usePathname();

  const items = [
    {
      href: "/market",
      label: "市集",
      active: pathname === "/market" || pathname.startsWith("/market/"),
      attention: false,
    },
    {
      href: "/substitute",
      label: "代课",
      active: pathname === "/substitute" || pathname.startsWith("/substitute/"),
      attention: substituteAttention,
    },
  ];

  if (mobile) {
    return (
      <div className="grid w-full grid-cols-2 h-11 items-center text-center">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "relative flex h-full w-full items-center justify-center text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]",
              item.active
                ? "font-semibold text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-primary"
                : "text-foreground-muted hover:text-foreground-intense",
            )}
          >
            <span>{item.label}</span>
            {item.attention ? (
              <span
                className="ms-1 size-1.5 rounded-full bg-error"
                aria-label="有待处理事项"
              />
            ) : null}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center h-full gap-7">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          prefetch={false}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "relative flex h-full shrink-0 items-center px-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]",
            item.active
              ? "font-semibold text-primary after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-primary"
              : "text-foreground-muted hover:text-foreground-intense",
          )}
        >
          <span>{item.label}</span>
          {item.attention ? (
            <span
              className="ms-1.5 size-1.5 rounded-full bg-error"
              aria-label="有待处理事项"
            />
          ) : null}
        </Link>
      ))}
    </div>
  );
}

export function SiteNav({
  mobile = false,
  substituteAttention = false,
}: {
  mobile?: boolean;
  substituteAttention?: boolean;
}) {
  return (
    <nav
      aria-label={mobile ? "移动端导航" : "主导航"}
      className={cn(mobile ? "w-full" : "h-full overflow-x-auto scrollbar-none")}
    >
      <Suspense fallback={null}>
        <NavLinks mobile={mobile} substituteAttention={substituteAttention} />
      </Suspense>
    </nav>
  );
}