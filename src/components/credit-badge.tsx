import { VerificationBadge } from "./verification-badge";

export function CreditBadge({
  trades,
  className = "",
}: {
  trades?: number;
  className?: string;
}) {
  const description = trades && trades > 1 ? `，站内记录 ${trades} 次` : "";

  return (
    <span
      className={`inline-flex items-center gap-1 ${className}`}
      title={`信用等级 V${description}。依据站内记录展示，不代表身份核验或交易担保。`}
    >
      <VerificationBadge size="xs" />
      {trades && trades > 1 ? (
        <span className="text-[10px] font-normal text-foreground-subtle">
          · {trades}次
        </span>
      ) : null}
    </span>
  );
}
