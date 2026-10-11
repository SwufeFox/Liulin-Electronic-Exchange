import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db";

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

  const handledAt = new Date();
  const claimed = await prisma.$transaction(async (tx) => {
    const updated = await tx.report.updateMany({
      where: { id: report.id, status: "OPEN" },
      data: {
        status: action === "DISMISS" ? "REJECTED" : "RESOLVED",
        openKey: null,
        handledById: staffId,
        handledAt,
        handleNote:
          action === "DISMISS"
            ? "核查后未发现违规"
            : action === "HIDE"
              ? "已隐藏内容"
              : "已删除内容",
      },
    });
    if (updated.count !== 1) return false;

    if (action === "HIDE" && reportPost) {
      await tx.post.updateMany({
        where: { id: reportPost.id, status: "PUBLISHED" },
        data: {
          status: "HIDDEN",
          hiddenAt: handledAt,
          moderationNote: "管理员根据举报核查后隐藏",
        },
      });
    }
    if (action === "REMOVE" && reportPost) {
      await tx.post.updateMany({
        where: { id: reportPost.id, status: { in: ["PUBLISHED", "HIDDEN"] } },
        data: {
          status: "REMOVED",
          hiddenAt: handledAt,
          moderationNote: "管理员根据举报核查后删除",
        },
      });
    }
    return true;
  });

  if (!claimed) return null;
  return {
    post: reportPost ? { id: reportPost.id, slug: reportPost.slug } : null,
    assetStorageKeys:
      action === "REMOVE" ? reportPost?.assets.map((asset) => asset.storageKey) ?? [] : [],
  };
}
