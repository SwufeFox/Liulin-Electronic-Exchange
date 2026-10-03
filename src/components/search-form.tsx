"use client";

import { useEffect, useRef } from "react";
import { SearchIcon } from "@appica/icons-react";

export function SearchForm({
  defaultValue = "",
  placeholder = "搜索资料、闲置、需求",
  scope,
  action = "/search",
  size = "md",
  minimal = false,
  inverted = false,
  className = "",
}: {
  defaultValue?: string;
  placeholder?: string;
  scope?: string;
  action?: string;
  size?: "sm" | "md" | "lg";
  minimal?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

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
          ? "border-blue-600/25 bg-white/85 shadow-sm hover:shadow-md backdrop-blur-md focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/30 focus-within:shadow-lg focus-within:shadow-primary/10 dark:border-white/15 dark:bg-white/[0.08] dark:hover:border-white/25 dark:focus-within:border-primary dark:focus-within:bg-white/[0.12] dark:focus-within:ring-2 dark:focus-within:ring-primary/40 dark:focus-within:shadow-lg dark:focus-within:shadow-primary/20"
          : "border-slate-200/90 bg-white shadow-2xs hover:shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 focus-within:shadow-sm dark:border-white/[0.1] dark:bg-background-subtle dark:focus-within:border-primary dark:focus-within:ring-primary/30"
      } ${className}`}
    >
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      <div className={`flex w-full items-center gap-2.5 ${heightClass}`}>
        <SearchIcon
          className={`size-4 shrink-0 transition-colors ${
            inverted
              ? "text-blue-500 group-focus-within:text-primary dark:text-blue-300 dark:group-focus-within:text-primary"
              : "text-foreground-subtle/60 group-focus-within:text-primary"
          }`}
        />
        <input
          ref={inputRef}
          name="q"
          defaultValue={defaultValue}
          autoComplete="off"
          placeholder={placeholder}
          aria-label="统一搜索"
          className={`w-full bg-transparent text-sm focus:outline-none ${
            inverted
              ? "text-slate-900 placeholder:text-slate-400 dark:text-white dark:placeholder:text-blue-100/50"
              : "text-foreground-intense placeholder:text-foreground-subtle/60"
          }`}
        />
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
            className={`hidden sm:inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-mono transition-colors cursor-pointer select-none ${
              inverted
                ? "border-blue-600/20 bg-blue-600/[0.06] text-blue-700 hover:border-blue-500 hover:text-blue-800 dark:border-white/15 dark:bg-white/10 dark:text-blue-200 dark:hover:border-white/30 dark:hover:text-white"
                : "border-border/80 bg-background-muted text-foreground-subtle hover:border-primary/50 hover:text-primary"
            }`}
            title="打开指令终端 (⌘K / Ctrl+K)"
          >
            ⌘K
          </button>
          <button
            type="submit"
            aria-label="搜索"
            className={`flex h-7 items-center justify-center rounded-lg px-3.5 font-mono text-xs font-semibold shadow-2xs transition-all duration-150 active:scale-[0.98] cursor-pointer ${
              inverted
                ? "bg-primary text-primary-foreground hover:bg-primary-strong hover:shadow-xs"
                : "bg-primary text-primary-foreground hover:bg-primary-strong hover:shadow-xs"
            }`}
          >
            搜索
          </button>
        </div>
      </div>
    </form>
  );
}