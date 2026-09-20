"use server";

import { rm } from "node:fs/promises";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { resolveStorageKey } from "@/lib/env";
import { requireStaff } from "@/lib/auth";
import { postHref, MARKET_PATH } from "@/lib/post-links";
import { z } from "zod";


export async function moderateReportAction(formData: FormData) {
  const staff = await requireStaff("/admin/reports");
  const parsed = z.object({
    reportId: z.string().min(1).max(128),
    action: z.enum(["DISMISS", "HIDE", "REMOVE"]),
  }).safeParse({
    reportId: formData.get("reportId"),
    action: formData.get("action"),
  });
  if (!parsed.success) redirect("/admin/reports");
  const { reportId, action } = parsed.data;

  const report = await prisma.report.findUnique({
    where: { id: reportId, status: "OPEN" },
    include: {
      post: {
        select: { id: true, slug: true, kind: true, assets: { select: { storageKey: true } }, author: { select: { id: true, username: true } } },
      },
    },
  });

  if (!report) redirect("/admin/reports");

  if (action === "DISMISS") {
    await prisma.report.update({
      where: { id: report.id },
      data: {
        status: "REJECTED",
        handledById: staff.id,
        handledAt: new Date(),
        handleNote: "核查后未发现违规",
      },
    });
    revalidatePath("/admin/reports");
    redirect("/admin/reports");
  }

  if (action === "HIDE" || action === "REMOVE") {
    const nextStatus = action === "HIDE" ? "HIDDEN" : "REMOVED";

    await prisma.$transaction(async (tx) => {
      if (report.post) {
        await tx.post.update({
          where: { id: report.post.id },
          data: {
            status: nextStatus,
            hiddenAt: new Date(),
            moderationNote:
              action === "HIDE"
                ? "管理员根据举报核查后隐藏"
                : "管理员根据举报核查后删除",
          },
        });
      }

      await tx.report.update({
        where: { id: report.id },
        data: {
          status: "RESOLVED",
          handledById: staff.id,
          handledAt: new Date(),
          handleNote: action === "HIDE" ? "已隐藏内容" : "已删除内容",
        },
      });
    });

    if (action === "REMOVE" && report.post) {
      await Promise.all(
        report.post.assets.map((asset) =>
          rm(resolveStorageKey(asset.storageKey), { force: true }).catch(
            () => undefined,
          ),
        ),
      );
    }

    if (report.post) {
      revalidatePath(MARKET_PATH);
      revalidatePath(postHref(report.post));
    }
    revalidatePath("/admin/reports");
    redirect("/admin/reports");
  }

  redirect("/admin/reports");
}