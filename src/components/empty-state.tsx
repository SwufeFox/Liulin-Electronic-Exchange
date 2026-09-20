import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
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
    <Card
      className="[--card-radius:var(--radius-xl)] border-dashed"
      contentProps={{ className: "items-center justify-center px-4 py-14 text-center" }}
    >
      <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-primary-subtle text-primary">
        <SearchIcon className="size-6" />
      </div>
      <p className="text-base font-bold text-foreground-intense">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-foreground-subtle">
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
    </Card>
  );
}

export const BROWSE_ACTIONS: EmptyStateAction[] = [
  { href: "/publish", label: "发布", variant: "primary" },
  { href: MARKET_PATH, label: "浏览全部挂牌" },
];
