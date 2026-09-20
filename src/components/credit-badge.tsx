export function CreditBadge({
  trades,
  className = "",
}: {
  trades?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary bg-primary-subtle/80 ring-1 ring-primary/25 ${className}`}
      title="西财在籍身份核验 · 守信履约"
    >
      <svg
        className="size-2.5 shrink-0 text-primary"
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM11.03 6.47a.75.75 0 0 0-1.06-1.06L7 8.38 5.53 6.91a.75.75 0 0 0-1.06 1.06l2 2a.75.75 0 0 0 1.06 0l3.5-3.5Z"
          clipRule="evenodd"
        />
      </svg>
      <span>信用 V</span>
      {trades && trades > 1 ? (
        <span className="font-normal opacity-85">· {trades}次</span>
      ) : null}
    </span>
  );
}
