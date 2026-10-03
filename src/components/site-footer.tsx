export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border/70 py-6">
      <div className="mx-auto flex max-w-5xl items-center justify-center px-4 text-xs text-foreground-subtle sm:px-6">
        <span className="font-mono text-[11px]">
          LLeeX 柳林电子交易所 © {new Date().getFullYear()}
        </span>
      </div>
    </footer>
  );
}
