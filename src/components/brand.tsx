import Link from "next/link";

export function Brand({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={`group inline-flex min-w-0 items-center gap-2.5 ${className}`}
      aria-label="LLeeX 柳林电子交易所首页"
    >
      <span
        className="inline-flex h-7 px-2 shrink-0 items-center justify-center rounded-[4px] bg-primary text-primary-foreground font-mono text-[11px] font-bold tracking-wider select-none shadow-none border border-primary-strong/40"
        aria-hidden="true"
      >
        LLeeX
      </span>
      <div className="flex flex-col min-w-0">
        <span className="text-[15px] font-bold tracking-tight text-foreground-intense transition-colors group-hover:text-primary leading-tight">
          柳林电子交易所
        </span>
        {compact ? null : (
          <span className="font-mono text-[9px] tracking-widest text-foreground-subtle uppercase leading-none mt-0.5">
            Liulin Electronic Exchange
          </span>
        )}
      </div>
    </Link>
  );
}
