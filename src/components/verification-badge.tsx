const TIER_DESCRIPTION: Record<string, string> = {
  V: "信用等级 V",
  "V+": "信用等级 V+",
  "V++": "信用等级 V++",
};

export function VerificationBadge({
  tier = "V",
  size = "sm",
  className = "",
}: {
  className?: string;
  tier?: "V" | "V+" | "V++" | string;
  size?: "xs" | "sm";
}) {
  const isVPlus = tier === "V+";
  const isVDoublePlus = tier === "V++";
  const description = TIER_DESCRIPTION[tier] ?? `信用等级 ${tier}`;
  const sizeClass = size === "xs" ? "text-[10px]" : "text-[10.5px]";

  return (
    <span
      title={`${description}。依据站内记录展示，不代表身份核验或交易担保。`}
      aria-label={`${description}。依据站内记录展示，不代表身份核验或交易担保。`}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono ${sizeClass} font-bold leading-none shrink-0 ${
        isVDoublePlus
          ? "border border-primary/40 bg-primary/20 text-primary-strong"
          : isVPlus
            ? "border border-primary/30 bg-primary/15 text-primary"
            : "border border-primary/20 bg-primary/10 text-primary"
      } ${className}`}
    >
      <span className="size-1.5 rounded-full bg-primary inline-block" />
      <span>信用 {tier}</span>
    </span>
  );
}

export function EscrowBadge({
  amount = "100",
  className = "",
}: {
  amount?: string;
  className?: string;
}) {
  return (
    <span
      title="部分高级服务已托管信誉互助金"
      className={`inline-flex items-center gap-1 rounded border border-border bg-background-muted/70 px-1.5 py-0.5 font-mono text-[11px] text-foreground-subtle ${className}`}
    >
      <span className="text-[10px]">🛡️</span>
      <span>互助金 ¥{amount}</span>
    </span>
  );
}
