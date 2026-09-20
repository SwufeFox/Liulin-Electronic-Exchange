export function WillowLine({
  count,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={`relative my-3 flex flex-col items-center justify-center select-none ${className}`}
      aria-hidden="true"
    >
      <div className="relative flex w-full max-w-lg items-center justify-center">
        <svg
          className="h-3 w-full text-primary/40"
          viewBox="0 0 600 12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0 6 C 180 6, 240 10.5, 300 10.5 C 360 10.5, 420 1.5, 600 1.5"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <circle cx="300" cy="10.5" r="2.5" className="fill-primary animate-pulse" />
          <circle cx="300" cy="10.5" r="5" className="stroke-primary/25" strokeWidth="1" />
        </svg>
      </div>
      {typeof count === "number" ? (
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-mono tracking-wider text-foreground-subtle/80 uppercase">
          <span>市场流动网络</span>
          <span className="text-border-strong">·</span>
          <span className="text-primary font-semibold">{count} 标的在线交割</span>
        </div>
      ) : null}
    </div>
  );
}

