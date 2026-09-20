const TIER_TITLE: Record<string, string> = {
  V: "西财认证 · 已实名",
  "V+": "西财认证 · 多次履约良好",
  "V++": "西财认证 · 长期深度贡献",
};

export function VerificationBadge({
  tier = "V",
  className = "",
}: {
  className?: string;
  tier?: "V" | "V+" | "V++" | string;
  size?: "xs" | "sm";
}) {
  const isVPlus = tier === "V+";
  const isVDoublePlus = tier === "V++";

  return (
    <span
      title={TIER_TITLE[tier] ?? `西财认证 · 等级 ${tier}`}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold leading-none shrink-0 ${
        isVDoublePlus
          ? "border border-primary/40 bg-primary/20 text-primary-strong"
          : isVPlus
            ? "border border-primary/30 bg-primary/15 text-primary"
            : "border border-primary/20 bg-primary/10 text-primary"
      } ${className}`}
    >
      <span className="size-1.5 rounded-full bg-primary inline-block" />
      <span>{tier}</span>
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
