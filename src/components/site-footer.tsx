import Link from "next/link";
import { Brand } from "./brand";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border/70 py-6">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-xs text-foreground-subtle sm:flex-row sm:px-6">
        <span className="font-mono text-[11px]">
          LLeeX 柳林电子交易所 © {new Date().getFullYear()}
        </span>
        <nav aria-label="页脚导航" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-foreground-muted">
          <Link href="/market" className="hover:text-primary transition-colors">市集</Link>
          <span className="text-border">·</span>
          <Link href="/substitute" className="hover:text-primary transition-colors">代课</Link>
          <span className="text-border">·</span>
          <Link href="/eura" className="hover:text-primary transition-colors">LLeeX EURA 协议</Link>
          <span className="text-border">·</span>
          <Link href="/help/email" className="hover:text-primary transition-colors">邮箱认证说明</Link>
        </nav>
      </div>
    </footer>
  );
}
