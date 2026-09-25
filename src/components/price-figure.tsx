/**
 * 挂牌价格微雕：货币符号收细、数字用等宽中黑，免费与预算有独立徽标语义。
 * 列表与详情共用，建立严谨的价格状态视觉规范。
 */
export function PriceFigure({
  cents,
  suffix,
  note,
  freeLabel = "免费",
  size = "card",
  className = "",
}: {
  cents: number;
  suffix?: string;
  note?: string;
  freeLabel?: string;
  size?: "card" | "detail";
  className?: string;
}) {
  if (!Number.isFinite(cents) || cents <= 0) {
    return (
      <span
        className={`inline-flex items-center rounded px-2 py-0.5 font-medium border leading-none ${
          size === "detail" ? "text-xs px-2.5 py-1" : "text-[11px]"
        } ${
          freeLabel === "人情"
            ? "border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300"
            : "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300"
        } ${className}`}
      >
        {freeLabel}
      </span>
    );
  }

  const yuan = cents / 100;
  const amount = Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2);

  return (
    <span className={`inline-flex items-baseline justify-end leading-none ${className}`}>
      <span
        className={`font-normal text-neutral-400 dark:text-neutral-500 ${
          size === "detail" ? "me-0.5 text-sm" : "me-0.5 text-xs"
        }`}
      >
        ¥
      </span>
      <span
        className={`font-mono font-bold tracking-tight text-neutral-900 dark:text-neutral-100 ${
          size === "detail" ? "text-3xl" : "text-[17px]"
        }`}
      >
        {amount}
      </span>
      {suffix ? (
        <span className="ms-0.5 font-mono text-[11px] font-normal text-neutral-500 dark:text-neutral-400">
          {suffix}
        </span>
      ) : null}
      {note ? (
        <span className="ms-1 rounded border border-sky-200/70 bg-sky-50 px-1 py-0.5 text-[10px] font-medium text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300">
          {note}
        </span>
      ) : null}
    </span>
  );
}

