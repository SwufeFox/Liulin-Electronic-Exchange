import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MARKET_PATH } from "@/lib/post-links";

export const PAGE_WIDTH = { wide: "max-w-7xl", medium: "max-w-4xl", narrow: "max-w-3xl" } as const;
export type PageWidth = keyof typeof PAGE_WIDTH;

export function PageShell({ width = "wide", className = "", children }: { width?: PageWidth; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-h-dvh", className)}>
      <div className={cn("mx-auto px-4 pb-16 sm:px-6 lg:px-8", PAGE_WIDTH[width])}>
        {children}
      </div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions, breadcrumb, className = "" }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode; breadcrumb?: ReactNode; className?: string }) {
  return (
    <header className={cn("pb-6 pt-8", className)}>
      {breadcrumb ? <div className="mb-4 text-xs">{breadcrumb}</div> : null}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0 max-w-3xl">
          {eyebrow ? <p className="mb-2 text-xs font-semibold text-primary">{eyebrow}</p> : null}
          <h1 className="text-[28px] font-semibold leading-tight text-foreground-intense">{title}</h1>
          {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function BackToMarket() { return <nav aria-label="面包屑" className="text-xs font-medium text-foreground-subtle"><a href={MARKET_PATH} className="transition-colors hover:text-primary">市集 / 返回浏览</a></nav>; }

export function PageSection({ title, description, actions, className = "", children }: { title?: string; description?: string; actions?: ReactNode; className?: string; children: ReactNode }) {
  return <section className={cn("mt-10", className)}>{title ? <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-border/70 pb-4"><div><h2 className="text-lg font-bold tracking-tight text-foreground-strong">{title}</h2>{description ? <p className="mt-1 text-xs leading-5 text-foreground-subtle">{description}</p> : null}</div>{actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}</div> : null}{children}</section>;
}
