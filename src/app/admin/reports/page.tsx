import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@appica/ui-react/button";
import { Badge } from "@appica/ui-react/badge";
import { Card } from "@appica/ui-react/card";
import { postHref } from "@/lib/post-links";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { moderateReportAction } from "@/app/actions/moderation";
import { REPORT_REASON_META, type ReportReason } from "@/lib/domain";
import { requireStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "举报审核",
};

export default async function AdminReportsPage() {
  await requireStaff("/admin/reports");

  const reports = await prisma.report.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" },
    take: 50,
    include: {
      reporter: { select: { username: true, displayName: true } },
      post: {
        select: {
          id: true,
          slug: true,
          kind: true,
          title: true,
          status: true,
          author: { select: { username: true, displayName: true } },
        },
      },
    },
  });

  return (
    <section className="py-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground-intense">待处理举报 · {reports.length}</h2>
          <p className="mt-1 text-xs leading-5 text-foreground-muted">
            先核查内容和附件；隐藏保留记录，删除会移除关联本地文件。
          </p>
        </div>
      </div>

      {reports.length === 0 ? (
        <p className="border-b border-border py-8 text-center text-sm text-foreground-subtle">
          当前没有待处理举报。
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {reports.map((report) => {
            const reason = REPORT_REASON_META[report.reason as ReportReason];
            return (
              <Card key={report.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning" size="xs">
                        {reason?.label ?? report.reason}
                      </Badge>
                      <span className="text-xs text-foreground-subtle">
                        {formatDateTime(report.createdAt)}
                      </span>
                    </div>
                    {report.post ? (
                      <Link
                        href={postHref(report.post)}
                        prefetch={false}
                        className="mt-2 block text-sm font-medium text-foreground-strong hover:text-primary"
                      >
                        {report.post.title}
                      </Link>
                    ) : (
                      <p className="mt-2 text-sm text-foreground-muted">
                        举报对象：{report.targetType} / {report.targetId}
                      </p>
                    )}
                    {report.post ? (
                      <p className="mt-1 text-xs text-foreground-subtle">
                        作者 {report.post.author.displayName} · 帖子状态 {report.post.status}
                      </p>
                    ) : null}
                    {report.detail ? (
                      <p className="mt-2 text-xs leading-5 text-foreground-muted">{report.detail}</p>
                    ) : null}
                    <p className="mt-1 text-xs text-foreground-subtle">
                      举报人 {report.reporter?.displayName ?? "匿名"} · 联系方式 {report.contact ?? "未填写"}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <form action={moderateReportAction}>
                      <input type="hidden" name="reportId" value={report.id} />
                      <input type="hidden" name="action" value="DISMISS" />
                      <Button type="submit" variant="outline" size="sm">
                        驳回
                      </Button>
                    </form>
                    <form action={moderateReportAction}>
                      <input type="hidden" name="reportId" value={report.id} />
                      <input type="hidden" name="action" value="HIDE" />
                      <Button type="submit" variant="secondary" size="sm">
                        隐藏内容
                      </Button>
                    </form>
                    <form action={moderateReportAction}>
                      <input type="hidden" name="reportId" value={report.id} />
                      <input type="hidden" name="action" value="REMOVE" />
                      <Button type="submit" variant="destructive" size="sm">
                        删除内容
                      </Button>
                    </form>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}