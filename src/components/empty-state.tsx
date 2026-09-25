import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";
import { SearchIcon } from "@appica/icons-react";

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
    <div className="relative overflow-hidden flex flex-col items-center justify-center rounded-[6px] border border-dashed border-slate-200/90 bg-slate-50/40 px-6 py-14 text-center dark:border-white/[0.08] dark:bg-white/[0.02]">
      {/* 极简几何雷达与坐标十字星插图 */}
      <div className="relative mb-4 flex size-14 items-center justify-center rounded-[6px] border border-primary/20 bg-primary/5 text-primary dark:border-blue-400/20 dark:bg-blue-500/10">
        <svg className="size-6 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" strokeDasharray="2 3" opacity="0.4" />
          <circle cx="12" cy="12" r="5" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
        </svg>
      </div>
      <h3 className="text-[16px] font-bold tracking-tight text-foreground-intense">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-foreground-muted">
          {description}
        </p>
      ) : null}
      {actions.length > 0 ? (
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          {actions.map((action) => (
            <Link
              key={`${action.href}-${action.label}`}
              href={action.href}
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
