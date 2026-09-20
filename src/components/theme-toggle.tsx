"use client";

import { useTheme } from "@appica/ui-react/hooks/use-theme";
import { Button } from "@appica/ui-react/button";
import { SunHigh, MoonStars } from "@appica/icons-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolvedTheme, setTheme, mounted } = useTheme();

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="切换明暗主题"
        className={`text-foreground-muted hover:text-primary ${className}`}
      >
        <span className="size-4" />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="切换明暗主题"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`text-foreground-muted hover:text-primary hover:bg-primary-subtle transition-colors ${className}`}
      title={isDark ? "切换为浅色模式" : "切换为深色模式"}
    >
      {isDark ? (
        <SunHigh className="size-4 text-warning" />
      ) : (
        <MoonStars className="size-4 text-primary" />
      )}
    </Button>
  );
}
