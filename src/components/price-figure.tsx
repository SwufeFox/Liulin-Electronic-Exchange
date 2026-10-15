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
            ? "border-warning/30 bg-warning-subtle text-warning-emphasis"
            : "border-success/30 bg-success-subtle text-success-emphasis"
        } ${className}`}
      >
        {freeLabel}
      </span>
    );
  }

  const yuan = cents / 100;
  const amount = Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2);
  const priceTone = note
    ? "text-warning-emphasis dark:text-warning"
    : "text-primary-strong dark:text-primary";

  return (
    <span className={`inline-flex items-baseline justify-end leading-none ${className}`}>
      <span
        className={`font-normal ${priceTone} ${
          size === "detail" ? "me-0.5 text-sm" : "me-0.5 text-xs"
        }`}
      >
        ¥
      </span>
      <span
        className={`font-mono tabular-nums font-bold tracking-tight ${priceTone} ${
          size === "detail" ? "text-3xl" : "text-[17px]"
        }`}
      >
        {amount}
      </span>
      {suffix ? (
        <span className="ms-0.5 font-mono text-[11px] font-normal text-foreground-subtle">
          {suffix}
        </span>
      ) : null}
      {note ? (
        <span className="ms-1 rounded border border-warning/30 bg-warning-subtle px-1 py-0.5 text-[10px] font-medium text-warning-emphasis dark:text-warning">
          {note}
        </span>
      ) : null}
    </span>
  );
}

