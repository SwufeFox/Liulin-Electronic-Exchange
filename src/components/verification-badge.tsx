export function VerificationBadge({
  className = "",
}: {
  className?: string;
  tier?: string;
  size?: "xs" | "sm";
}) {
  return (
    <span
      title="西财学生实名认证"
      className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[10.5px] font-semibold leading-none text-primary bg-primary/10 border border-primary/20 shrink-0 ${className}`}
    >
      <span className="size-1.5 rounded-full bg-primary inline-block" />
      <span>V</span>
    </span>
  );
}

export function EscrowBadge({
  amount = "10U",
  className = "",
}: {
  amount?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded bg-background-muted px-1.5 py-0.5 text-xs text-foreground-subtle ${className}`}
    >
      <span>🛡️</span>
      <span>担保 {amount}</span>
    </span>
  );
}
