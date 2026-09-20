import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 text-xs text-foreground-subtle sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p className="font-mono">© {new Date().getFullYear()} LLeeX · 柳林电子交易所</p>
        <nav aria-label="页脚导航" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/market" className="hover:text-primary transition-colors">市集</Link>
          <Link href="/substitute" className="hover:text-primary transition-colors">代课</Link>
          <Link href="/publish" className="hover:text-primary transition-colors">发布</Link>
          <Link href="/guidelines" className="hover:text-primary transition-colors">协议与免责</Link>
          <Link href="/about" className="hover:text-primary transition-colors">关于</Link>
        </nav>
      </div>
    </footer>
  );
}
