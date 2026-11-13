"use client";

import { useEffect, useRef } from "react";
import { SearchIcon } from "@appica/icons-react";

export function SearchForm({
  defaultValue = "",
  placeholder = "搜索资料、闲置、需求",
  scope,
  hiddenParams,
  action = "/search",
  size = "md",
  minimal = false,
  inverted = false,
  className = "",
}: {
  defaultValue?: string;
  placeholder?: string;
  scope?: string;
  hiddenParams?: Record<string, string>;
  action?: string;
  size?: "sm" | "md" | "lg";
  minimal?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hiddenInputs = hiddenParams
    ? Object.entries(hiddenParams)
        .filter(([name, value]) => name !== "q" && name !== "page" && name !== "scope" && value)
        .map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)
    : null;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (minimal) {
    return (
      <form
        action={action}
        method="get"
        role="search"
        className={`relative flex w-full items-center rounded-[4px] border border-border bg-background-subtle transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary ${className}`}
      >
        {scope ? <input type="hidden" name="scope" value={scope} /> : null}
        {hiddenInputs}
        <input
          ref={inputRef}
          name="q"
          defaultValue={defaultValue}
          autoComplete="off"
          placeholder={placeholder}
          aria-label="搜索"
          className="h-8.5 w-full bg-transparent px-3 text-sm text-foreground-intense placeholder:text-foreground-subtle/70 focus:outline-none"
        />
        <div className="flex shrink-0 items-center pe-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
            className="hidden sm:inline-flex items-center rounded-[3px] border border-border/80 bg-background-muted px-1.5 py-0.5 text-[10px] font-mono text-foreground-subtle hover:border-primary/50 hover:text-primary transition-colors cursor-pointer select-none"
            title="打开指令终端 (⌘K / Ctrl+K)"
          >
            ⌘K
          </button>
        </div>
      </form>
    );
  }

  const heightClass =
    size === "sm" ? "h-9 px-3" : size === "lg" ? "h-11 px-4" : "h-10 px-3.5";

  return (
    <form
      action={action}
      method="get"
      role="search"
      className={`group relative flex w-full items-center rounded-xl border transition-all duration-200 ${
        inverted
          ? "border-primary/25 bg-background-subtle/85 shadow-sm hover:shadow-md backdrop-blur-md focus-within:border-primary focus-within:bg-background-subtle focus-within:ring-2 focus-within:ring-primary/30 focus-within:shadow-lg focus-within:shadow-primary/10"
          : "border-border bg-background-subtle shadow-2xs hover:shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 focus-within:shadow-sm"
      } ${className}`}
    >
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      {hiddenInputs}
      <div className={`flex w-full items-center gap-2.5 ${heightClass}`}>
        <SearchIcon
          className="size-4 shrink-0 text-foreground-subtle/60 transition-colors group-focus-within:text-primary"
        />
        <input
          ref={inputRef}
          name="q"
          defaultValue={defaultValue}
          autoComplete="off"
          placeholder={placeholder}
          aria-label="统一搜索"
          className="w-full bg-transparent text-sm text-foreground-intense placeholder:text-foreground-subtle/60 focus:outline-none"
        />
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
            className="hidden sm:inline-flex items-center rounded-md border border-border/80 bg-background-muted px-1.5 py-0.5 text-[10px] font-mono text-foreground-subtle transition-colors hover:border-primary/50 hover:text-primary cursor-pointer select-none"
            title="打开指令终端 (⌘K / Ctrl+K)"
          >
            ⌘K
          </button>
          <button
            type="submit"
            aria-label="搜索"
            className="flex h-7 items-center justify-center rounded-lg bg-primary px-3.5 font-mono text-xs font-semibold text-primary-foreground shadow-2xs transition-all duration-150 hover:bg-primary-strong hover:shadow-xs active:scale-[0.98] cursor-pointer"
          >
            搜索
          </button>
        </div>
      </div>
    </form>
  );
}