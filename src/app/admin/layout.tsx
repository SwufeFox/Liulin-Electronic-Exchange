import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "管理台", template: "%s · 管理台" },
  robots: { index: false, follow: false, noarchive: true },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const staff = await requireStaff("/admin");

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border py-6">
        <div>
          <p className="text-xs font-medium text-foreground-subtle">仅限工作人员</p>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight text-foreground-intense">管理台</h1>
        </div>
        <p className="text-xs text-foreground-subtle">{staff.displayName} · {staff.role}</p>
      </header>
      <nav aria-label="管理导航" className="flex h-12 gap-7 overflow-x-auto border-b border-border scrollbar-none">
        <Link href="/admin" prefetch={false} className="flex h-full items-center text-sm font-medium text-foreground-muted hover:text-primary">总览</Link>
        <Link href="/admin/posts" prefetch={false} className="flex h-full items-center text-sm font-medium text-foreground-muted hover:text-primary">内容管理</Link>
        <Link href="/admin/reports" prefetch={false} className="flex h-full items-center text-sm font-medium text-foreground-muted hover:text-primary">举报审核</Link>
        {staff.role === "ADMIN" ? (
          <>
            <Link href="/admin/users" prefetch={false} className="flex h-full items-center text-sm font-medium text-foreground-muted hover:text-primary">用户管理</Link>
            <Link href="/admin/audit" prefetch={false} className="flex h-full items-center text-sm font-medium text-foreground-muted hover:text-primary">审计日志</Link>
          </>
        ) : null}
      </nav>
      {children}
    </main>
  );
}
