"use server";

import { rm } from "node:fs/promises";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { resolveStorageKey } from "@/lib/env";
import { requireStaff } from "@/lib/auth";
import { postHref, MARKET_PATH } from "@/lib/post-links";
import { moderateOpenReport } from "@/server/reports";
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
  const result = await moderateOpenReport(reportId, action, staff.id);
  if (!result) redirect("/admin/reports");

  if (action === "REMOVE") {
    await Promise.all(
      result.assetStorageKeys.map((storageKey) =>
        rm(resolveStorageKey(storageKey), { force: true }).catch(() => undefined),
      ),
    );
  }

  if (result.post) {
    revalidatePath(MARKET_PATH);
    revalidatePath(postHref(result.post));
  }
  revalidatePath("/admin/reports");
  redirect("/admin/reports");
}