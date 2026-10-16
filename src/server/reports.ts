import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma, runAtomicSqlBatch } from "../lib/db";

export type OpenReportInput = {
  targetType: string;
  targetId: string;
  targetLabel?: string | null;
  postId?: string | null;
  reporterId: string;
  reason: string;
  detail?: string | null;
  contact?: string | null;
};

export type ReportModerationAction = "DISMISS" | "HIDE" | "REMOVE";


export async function createOpenReport(input: OpenReportInput): Promise<boolean> {
  try {
    await prisma.report.create({
      data: {
        ...input,
        openKey: createHash("sha256")
          .update(JSON.stringify([input.reporterId, input.targetType, input.targetId]))
          .digest("hex"),
      },
    });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return false;
    }
    throw error;
  }
}

export async function moderateOpenReport(
  reportId: string,
  action: ReportModerationAction,
  staffId: string,
): Promise<null | { post: { id: string; slug: string } | null; assetStorageKeys: string[] }> {
  const report = await prisma.report.findFirst({
    where: { id: reportId, status: "OPEN" },
    select: {
      id: true,
      targetType: true,
      targetId: true,
      postId: true,
      post: {
        select: {
          id: true,
          slug: true,
          assets: { select: { storageKey: true } },
        },
      },
    },
  });
  if (!report) return null;
  const reportPost =
    report.targetType.toUpperCase() === "POST" && report.postId === report.targetId
      ? report.post
      : null;

  const handledAt = new Date().toISOString();
  const postUpdate =
    reportPost && action !== "DISMISS"
      ? {
          sql: `UPDATE "Post" SET "status" = ?, "hiddenAt" = ?, "moderationNote" = ?, "updatedAt" = ?
                WHERE "id" = ? AND "status" ${action === "HIDE" ? "= 'PUBLISHED'" : "IN ('PUBLISHED', 'HIDDEN')"}
                  AND EXISTS (SELECT 1 FROM "Report" WHERE "id" = ? AND "status" = 'OPEN')`,
          params: [
            action === "HIDE" ? "HIDDEN" : "REMOVED",
            handledAt,
            action === "HIDE"
              ? "管理员根据举报核查后隐藏"
              : "管理员根据举报核查后删除",
            handledAt,
            reportPost.id,
            report.id,
          ],
        }
      : null;
  const updateReport = {
    sql: `UPDATE "Report" SET
            "status" = ?, "openKey" = NULL, "handledById" = ?, "handledAt" = ?, "handleNote" = ?
          WHERE "id" = ? AND "status" = 'OPEN'${postUpdate ? " AND changes() = 1" : ""}`,
    params: [
      action === "DISMISS" ? "REJECTED" : "RESOLVED",
      staffId,
      handledAt,
      action === "DISMISS"
        ? "核查后未发现违规"
        : action === "HIDE"
          ? "已隐藏内容"
          : "已删除内容",
      report.id,
    ],
  };
  const statements = postUpdate ? [postUpdate, updateReport] : [updateReport];
  const results = await runAtomicSqlBatch(statements);
  const claimed = results[results.length - 1] === 1;

  if (!claimed) return null;
  return {
    post: reportPost ? { id: reportPost.id, slug: reportPost.slug } : null,
    assetStorageKeys:
      action === "REMOVE" ? reportPost?.assets.map((asset) => asset.storageKey) ?? [] : [],
  };
}
