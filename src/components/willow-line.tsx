export function WillowLine({
  count,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={`relative my-4 flex flex-col items-center justify-center select-none ${className}`}
      aria-hidden="true"
    >
      {/* 供需两极与流动网络指示 */}
      <div className="flex w-full max-w-lg items-center justify-between px-1 text-[11px] font-mono text-foreground-subtle">
        <span className="flex items-center gap-1.5 font-medium text-foreground-strong">
          <span className="size-1.5 rounded-full bg-primary" />
          <span>校园供给</span>
        </span>
        <span className="text-primary font-semibold text-[10px] tracking-wide uppercase">
          {count ? `${count} 标的在线交割` : "实时流动中"}
        </span>
        <span className="flex items-center gap-1.5 font-medium text-warning-strong dark:text-warning">
          <span>互助需求</span>
          <span className="size-1.5 rounded-full bg-warning" />
        </span>
      </div>

      <div className="relative mt-1.5 flex w-full max-w-lg items-center justify-center">
        <svg
          className="h-3.5 w-full text-primary/45"
          viewBox="0 0 600 14"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0 7 C 180 7, 240 12, 300 12 C 360 12, 420 2, 600 2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="300" cy="12" r="3" className="fill-primary animate-pulse" />
          <circle cx="300" cy="12" r="6" className="stroke-primary/30" strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
}

