import { SearchIcon, CommandIcon } from "@appica/icons-react";
import { Button } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";

export function SearchForm({
  defaultValue = "",
  placeholder = "搜索资料、实物、课程、标签或作者……",
  scope,
  action = MARKET_PATH,
  size = "md",
  className = "",
}: {
  defaultValue?: string;
  placeholder?: string;
  scope?: string;
  action?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <form
      action={action}
      method="get"
      role="search"
      className={`group relative flex w-full items-center rounded-xl border border-border bg-background-subtle shadow-xs transition-all duration-200 focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/15 hover:border-border-emphasis ${className}`}
    >
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      <div className="flex h-12 w-full items-center gap-3 px-3.5 sm:px-4">
        <SearchIcon className="size-5 shrink-0 text-foreground-subtle transition-colors group-focus-within:text-primary" />
        <input
          name="q"
          defaultValue={defaultValue}
          autoComplete="off"
          placeholder={placeholder}
          aria-label="搜索市场"
          className="w-full bg-transparent text-sm font-medium text-foreground-intense placeholder:text-foreground-subtle/70 focus:outline-none"
        />
        <div className="hidden items-center gap-1 sm:flex">
          <kbd className="inline-flex h-5 items-center rounded border border-border bg-background-muted px-1.5 font-mono text-[10px] font-semibold text-foreground-subtle">
            /
          </kbd>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="h-8.5 shrink-0 rounded-lg px-4 font-semibold shadow-xs"
        >
          搜索
        </Button>
      </div>
    </form>
  );
}