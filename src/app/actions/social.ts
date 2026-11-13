"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma, runAtomicSqlBatch } from "@/lib/db";
import { contributionDelta } from "@/lib/social-contribution";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { postHref, MARKET_PATH } from "@/lib/post-links";
import { REPORT_REASONS, type ReportReason } from "@/lib/domain";
import { createOpenReport } from "@/server/reports";

function internalPath(value: FormDataEntryValue | null, fallback: string): string {
  const path = String(value ?? "").trim();
  if (!path.startsWith("/") || path.startsWith("//")) return fallback;
  return safeNextPath(path);
}

/** 互动后只需要刷新市集列表和这条详情页。 */
function revalidatePost(post: { slug: string }) {
  revalidatePath(postHref(post));
  revalidatePath(MARKET_PATH);
}

export async function toggleLikeAction(formData: FormData) {
  const user = await getCurrentUser();
  const postId = String(formData.get("postId") ?? "");
  const returnTo = internalPath(formData.get("returnTo"), MARKET_PATH);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  if (!postId) return;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, slug: true, status: true },
  });
  if (!post || post.status !== "PUBLISHED") return;

  const now = new Date().toISOString();
  await runAtomicSqlBatch([
    {
      sql: `DELETE FROM "Like"
            WHERE "postId" = ? AND "userId" = ?
              AND EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED')`,
      params: [postId, user.id, postId],
    },
    {
      sql: `INSERT INTO "Like" ("id", "postId", "userId", "createdAt")
            SELECT ?, ?, ?, ?
            WHERE changes() = 0
              AND EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED')`,
      params: [crypto.randomUUID(), postId, user.id, now, postId],
    },
    {
      sql: `UPDATE "Post"
            SET "likeCount" = MAX(0, "likeCount" + CASE
                  WHEN EXISTS (SELECT 1 FROM "Like" WHERE "postId" = ? AND "userId" = ?) THEN 1 ELSE -1
                END), "updatedAt" = ?
            WHERE "id" = ? AND "status" = 'PUBLISHED'`,
      params: [postId, user.id, now, postId],
    },
    {
      sql: `UPDATE "User"
            SET "contribution" = "contribution" + CASE
                  WHEN EXISTS (SELECT 1 FROM "Like" WHERE "postId" = ? AND "userId" = ?) THEN ? ELSE ?
                END, "updatedAt" = ?
            WHERE "id" = ? AND changes() = 1`,
      params: [
        postId,
        user.id,
        contributionDelta("like", true),
        contributionDelta("like", false),
        now,
        user.id,
      ],
    },
  ]);

  revalidatePost(post);
  redirect(returnTo);
}

export async function toggleFavoriteAction(formData: FormData) {
  const user = await getCurrentUser();
  const postId = String(formData.get("postId") ?? "");
  const returnTo = internalPath(formData.get("returnTo"), MARKET_PATH);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  if (!postId) return;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, slug: true, status: true },
  });
  if (!post || post.status !== "PUBLISHED") return;

  const now = new Date().toISOString();
  await runAtomicSqlBatch([
    {
      sql: `DELETE FROM "Favorite"
            WHERE "postId" = ? AND "userId" = ?
              AND EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED')`,
      params: [postId, user.id, postId],
    },
    {
      sql: `INSERT INTO "Favorite" ("id", "postId", "userId", "createdAt")
            SELECT ?, ?, ?, ?
            WHERE changes() = 0
              AND EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED')`,
      params: [crypto.randomUUID(), postId, user.id, now, postId],
    },
    {
      sql: `UPDATE "Post"
            SET "favoriteCount" = MAX(0, "favoriteCount" + CASE
                  WHEN EXISTS (SELECT 1 FROM "Favorite" WHERE "postId" = ? AND "userId" = ?) THEN 1 ELSE -1
                END), "updatedAt" = ?
            WHERE "id" = ? AND "status" = 'PUBLISHED'`,
      params: [postId, user.id, now, postId],
    },
    {
      sql: `UPDATE "User"
            SET "contribution" = "contribution" + CASE
                  WHEN EXISTS (SELECT 1 FROM "Favorite" WHERE "postId" = ? AND "userId" = ?) THEN ? ELSE ?
                END, "updatedAt" = ?
            WHERE "id" = ? AND changes() = 1`,
      params: [
        postId,
        user.id,
        contributionDelta("favorite", true),
        contributionDelta("favorite", false),
        now,
        user.id,
      ],
    },
  ]);

  revalidatePost(post);
  redirect(returnTo);
}

export type CommentState = {
  ok?: true;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const commentSchema = z.object({
  postId: z.string().min(1),
  body: z.string().trim().min(2, "评论至少 2 个字").max(1000, "评论最多 1000 个字"),
});

export async function createCommentAction(
  _previous: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const user = await getCurrentUser();
  const parsed = commentSchema.safeParse({
    postId: formData.get("postId"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return {
      fieldErrors: {
        body: parsed.error.issues[0]?.message ?? "评论格式不正确",
      },
    };
  }

  const post = await prisma.post.findUnique({
    where: { id: parsed.data.postId },
    select: { id: true, slug: true, status: true },
  });
  if (!post || post.status !== "PUBLISHED") {
    return { error: "这篇帖子暂时无法评论。" };
  }

  if (!user) {
    return { error: "请先登录后再发表评论。" };
  }

  const commentId = crypto.randomUUID();
  const now = new Date().toISOString();
  const results = await runAtomicSqlBatch([
    { sql: 'INSERT INTO "Comment" ("id", "postId", "authorId", "body", "status", "createdAt", "updatedAt") SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = ?)', params: [commentId, post.id, user.id, parsed.data.body, "VISIBLE", now, now, post.id, "PUBLISHED"] },
    { sql: 'UPDATE "Post" SET "commentCount" = "commentCount" + 1, "updatedAt" = ? WHERE "id" = ? AND "status" = ? AND changes() = 1 AND EXISTS (SELECT 1 FROM "Comment" WHERE "id" = ?)', params: [now, post.id, "PUBLISHED", commentId] },
    { sql: 'UPDATE "User" SET "contribution" = "contribution" + 1, "updatedAt" = ? WHERE "id" = ? AND changes() = 1 AND EXISTS (SELECT 1 FROM "Comment" WHERE "id" = ?)', params: [now, user.id, commentId] },
  ]);

  // 帖子在查询与写入之间被下架时，条件插入会写 0 行；此时不能回报成功。
  if (results[0] !== 1) {
    return { error: "这篇帖子暂时无法评论。" };
  }

  revalidatePost(post);
  return { ok: true };
}

export type ReportState = {
  error?: string;
  success?: boolean;
};

const reportSchema = z.object({
  targetType: z.enum(["POST", "COMMENT", "USER"]),
  targetId: z.string().min(1),
  postId: z.string().optional(),
  reason: z.enum(REPORT_REASONS),
  detail: z.string().trim().max(500).optional(),
  contact: z.string().trim().max(200).optional(),
});

export async function submitReportAction(
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "请先登录后再提交举报，我们才能向你同步处理结果。" };
  }

  const parsed = reportSchema.safeParse({
    targetType: formData.get("targetType") ?? "POST",
    targetId: formData.get("targetId"),
    postId: formData.get("postId") || undefined,
    reason: formData.get("reason"),
    detail: formData.get("detail") ?? "",
    contact: formData.get("contact") ?? "",
  });

  if (!parsed.success) {
    return { error: "请选择举报理由后再提交。" };
  }

  const data = parsed.data;
  const post = data.postId
    ? await prisma.post.findUnique({
        where: { id: data.postId },
        select: { id: true, title: true, slug: true },
      })
    : null;

  // 举报目标是客户端传的；POST 必须就是所附挂牌，COMMENT 必须属于该挂牌，
  // 否则审核页会显示与目标不一致的内容。
  if (data.targetType === "POST" && (!post || post.id !== data.targetId)) {
    return { error: "举报目标无效，请刷新页面后重试。" };
  }
  if (data.targetType === "COMMENT") {
    const comment = await prisma.comment.findUnique({
      where: { id: data.targetId },
      select: { postId: true },
    });
    if (!comment || (post && comment.postId !== post.id)) {
      return { error: "举报目标无效，请刷新页面后重试。" };
    }
  }

  const created = await createOpenReport({
    targetType: data.targetType,
    targetId: data.targetId,
    targetLabel: post?.title?.slice(0, 120) ?? null,
    postId: post?.id ?? null,
    reporterId: user.id,
    reason: data.reason as ReportReason,
    detail: data.detail || null,
    contact: data.contact || null,
  });
  if (!created) {
    return { error: "你已经提交过举报，我们正在处理，无需重复提交。" };
  }

  if (post) revalidatePost(post);

  return { success: true };
}
