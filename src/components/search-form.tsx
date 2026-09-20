import { SearchIcon } from "@appica/icons-react";
import { Button } from "@appica/ui-react/button";
import { Input } from "@appica/ui-react/input";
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
      className={`flex w-full items-center gap-2 ${className}`}
    >
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      <Input
        inputProps={{ name: "q", defaultValue, autoComplete: "off" }}
        placeholder={placeholder}
        inputSize={size}
        startSlot={<SearchIcon />}
        clearable
        className="h-11 min-w-0 flex-1 rounded-lg bg-background-subtle"
        aria-label="搜索市场"
      />
      <Button type="submit" size={size === "lg" ? "lg" : "md"} className="h-11 shrink-0 rounded-lg px-6">
        搜索
      </Button>
    </form>
  );
}