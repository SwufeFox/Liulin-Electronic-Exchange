import Link from "next/link";

const LOGO_SRC: string | null = null;

function LeeMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-foreground-intense text-background-subtle ${className}`}
      aria-hidden="true"
    >
      <span className="font-mono text-xs font-semibold leading-none">
        L<span className="text-primary-muted">/</span>E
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
      alt="LEE Logo"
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
      aria-label="柳林电子交易所首页"
    >
      <LogoMark />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-base font-semibold text-foreground-intense transition-colors group-hover:text-primary">
          柳林电子交易所
        </span>
        <span className="block truncate font-mono text-[9px] text-foreground-subtle tracking-wider">
          LIULIN EXCHANGE
        </span>
      </span>
    </Link>
  );
}
