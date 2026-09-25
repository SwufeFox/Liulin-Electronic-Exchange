import { SearchIcon } from "@appica/icons-react";
import { MARKET_PATH } from "@/lib/post-links";

export function SearchForm({
  defaultValue = "",
  placeholder = "搜索课程资料、代课、闲置或同学……",
  scope,
  action = MARKET_PATH,
  size: _size = "md",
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
      className={`group relative flex w-full items-center rounded-full border border-border/80 bg-background-subtle shadow-xs transition-all duration-200 hover:border-border-emphasis hover:shadow-sm focus-within:border-transparent focus-within:ring-2 focus-within:ring-primary/25 focus-within:shadow-md ${className}`}
    >
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      <div className="flex h-12 w-full items-center gap-3 px-4 sm:h-13 sm:px-5">
        <SearchIcon className="size-4 shrink-0 text-foreground-subtle/50 transition-colors group-focus-within:text-foreground-muted" />
        <input
          name="q"
          defaultValue={defaultValue}
          autoComplete="off"
          placeholder={placeholder}
          aria-label="搜索市场"
          className="w-full bg-transparent text-sm text-foreground-intense placeholder:text-foreground-subtle/60 focus:outline-none"
        />
        <div className="flex shrink-0 items-center gap-2">
          <kbd className="hidden h-5 items-center rounded border border-border/60 bg-background-muted/60 px-1.5 font-mono text-[10px] text-foreground-subtle/70 sm:inline-flex">
            /
          </kbd>
          <button
            type="submit"
            aria-label="确认搜索"
            className="flex size-7 items-center justify-center rounded-full text-xs font-medium text-foreground-muted transition-colors hover:bg-background-muted hover:text-foreground-intense"
          >
            <span className="font-mono text-xs text-foreground-subtle">↵</span>
          </button>
        </div>
      </div>
    </form>
  );
}