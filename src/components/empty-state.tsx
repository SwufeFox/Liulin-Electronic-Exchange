import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";

export type EmptyStateAction = {
  href: string;
  label: string;
  variant?: "primary" | "outline";
};

export function EmptyState({
  title,
  description,
  actions = [],
}: {
  title: string;
  description?: string;
  actions?: EmptyStateAction[];
}) {
  return (
    <div className="relative overflow-hidden flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background-subtle/50 px-6 py-16 text-center dark:border-white/[0.08] dark:bg-white/[0.02]">
      {/* 环形放射状微光背景 */}
      <div className="pointer-events-none absolute size-44 rounded-full bg-primary/10 blur-2xl select-none dark:bg-primary/15" />

      {/* 极简几何雷达与坐标十字星插图 */}
      <div className="relative mb-4 flex size-14 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-xs backdrop-blur-xs animate-pulse-subtle dark:border-primary/30 dark:bg-primary/15">
        <svg className="size-6 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" strokeDasharray="2 3" opacity="0.4" />
          <circle cx="12" cy="12" r="5" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
        </svg>
      </div>
      <h3 className="relative z-10 text-[17px] font-bold tracking-tight text-foreground-intense">{title}</h3>
      {description ? (
        <p className="relative z-10 mt-2 max-w-md text-xs sm:text-[13px] leading-relaxed text-foreground-muted">
          {description}
        </p>
      ) : null}
      {actions.length > 0 ? (
        <div className="relative z-10 mt-6 flex flex-wrap justify-center gap-2.5">
          {actions.map((action) => (
            <Link
              key={`${action.href}-${action.label}`}
              href={action.href}
              prefetch={false}
              className={buttonVariants({ variant: action.variant ?? "outline", size: "sm" })}
            >
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export const BROWSE_ACTIONS: EmptyStateAction[] = [
  { href: "/publish", label: "发布", variant: "primary" },
  { href: MARKET_PATH, label: "浏览全部挂牌" },
];
