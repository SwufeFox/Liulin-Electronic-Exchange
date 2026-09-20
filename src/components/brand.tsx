import Link from "next/link";

const LOGO_SRC: string | null = null;

function LeeMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-foreground-intense text-background-subtle ring-1 ring-primary/25 shadow-xs ${className}`}
      aria-hidden="true"
    >
      <span className="font-mono text-[11px] font-bold tracking-tight">
        <span className="text-primary">LL</span>ee<span className="text-primary">X</span>
      </span>
    </span>
  );
}

function LogoMark({ className = "" }: { className?: string }) {
  if (!LOGO_SRC) return <LeeMark className={className} />;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_SRC}
      alt="LLeeX Logo"
      width={32}
      className={`size-8 shrink-0 object-contain ${className}`}
    />
  );
}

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
      <LogoMark />
      <span className="min-w-0 leading-tight">
        <span className="flex items-center gap-1.5">
          <span className="block truncate text-base font-bold tracking-tight text-foreground-intense transition-colors group-hover:text-primary">
            柳林电子交易所
          </span>
          <span className="rounded bg-primary/10 px-1 py-0.2 font-mono text-[10px] font-bold text-primary ring-1 ring-primary/20">
            LLeeX
          </span>
        </span>
        <span className="block truncate font-mono text-[9px] font-medium tracking-widest text-foreground-subtle">
          SWUFE CAMPUS EXCHANGE
        </span>
      </span>
    </Link>
  );
}
