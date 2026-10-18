import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { postHref } from "@/lib/post-links";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "总览" };

export default async function AdminPage() {
  await requireStaff("/admin");

  const [users, activeUsers, publishedPosts, hiddenPosts, openReports, orders, recentReports, recentPosts] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.post.count({ where: { status: "PUBLISHED" } }),
    prisma.post.count({ where: { status: { in: ["HIDDEN", "REMOVED"] } } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.order.count(),
    prisma.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
      take: 6,
      select: { id: true, reason: true, targetLabel: true, createdAt: true },
    }),
    prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, slug: true, title: true, status: true, kind: true, createdAt: true },
    }),
  ]);

  const stats = [
    { label: "用户", value: users, note: `${activeUsers} 个正常账号` },
    { label: "公开挂牌", value: publishedPosts, note: `${hiddenPosts} 条已限制` },
    { label: "待审举报", value: openReports, note: openReports > 0 ? "需要处理" : "当前清空" },
    { label: "订单记录", value: orders, note: "不含站内支付" },
  ];

  return (
    <div className="py-6">
      <section aria-label="系统概况" className="grid grid-cols-2 border-y border-border bg-background-subtle lg:grid-cols-4">
        {stats.map((item, index) => (
          <div key={item.label} className={`${index > 0 ? "border-l border-border" : ""} px-4 py-3`}>
            <p className="text-xs text-foreground-subtle">{item.label}</p>
            <p className="mt-1 text-xl font-semibold tabular text-foreground-intense">{item.value}</p>
            <p className="mt-0.5 text-xs text-foreground-subtle">{item.note}</p>
          </div>
        ))}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="text-lg font-semibold text-foreground-intense">待审举报</h2>
            <Link href="/admin/reports" prefetch={false} className="text-sm font-medium text-primary hover:underline">查看全部 →</Link>
          </div>
          {recentReports.length === 0 ? (
            <p className="border-b border-border py-6 text-sm text-foreground-subtle">当前没有待处理举报。</p>
          ) : (
            <div className="divide-y divide-border border-b border-border bg-background-subtle">
              {recentReports.map((report) => (
                <Link key={report.id} href="/admin/reports" prefetch={false} className="flex items-center justify-between gap-4 px-3 py-3 hover:bg-background-muted">
                  <span className="min-w-0 truncate text-sm font-medium text-foreground-strong">{report.targetLabel ?? report.reason}</span>
                  <span className="shrink-0 text-xs tabular text-foreground-subtle">{formatDateTime(report.createdAt)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="border-b border-border pb-3"><h2 className="text-lg font-semibold text-foreground-intense">最近挂牌</h2></div>
          <div className="divide-y divide-border border-b border-border bg-background-subtle">
            {recentPosts.map((post) => (
              <Link key={post.id} href={postHref(post)} prefetch={false} className="grid grid-cols-[minmax(0,1fr)_80px_120px] items-center gap-3 px-3 py-3 hover:bg-background-muted">
                <span className="truncate text-sm font-medium text-foreground-strong">{post.title}</span>
                <span className="text-xs text-foreground-subtle">{post.status}</span>
                <span className="text-right text-xs tabular text-foreground-subtle">{formatDateTime(post.createdAt)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
