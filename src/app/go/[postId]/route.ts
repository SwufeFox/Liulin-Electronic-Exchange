import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma, runAtomicSqlBatch } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { MARKET_PATH, postHref } from "@/lib/post-links";
import { getVisitorIdentity, isPrefetch } from "@/lib/visitor";
import { canAccessPostResource } from "@/server/orders";

const SIX_HOURS = 6 * 60 * 60 * 1000;

async function recordDownload(input: {
  postId: string;
  externalUrl: string;
  userId: string | null;
  visitorHash: string;
  ipHash: string;
}) {
  const now = new Date().toISOString();
  const id = randomUUID();
  const dedupeColumn = input.userId ? '"userId"' : '"visitorHash"';
  const dedupeValue = input.userId ?? input.visitorHash;
  await runAtomicSqlBatch([
    {
      sql: `INSERT INTO "Download" (
              "id", "postId", "assetId", "userId", "visitorHash", "ipHash", "createdAt"
            )
            SELECT ?, ?, NULL, ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED' AND "externalUrl" = ?
            ) AND NOT EXISTS (
              SELECT 1 FROM "Download"
              WHERE "postId" = ? AND ${dedupeColumn} = ? AND "createdAt" >= ?
            )`,
      params: [
        id, input.postId, input.userId, input.userId ? null : input.visitorHash, input.ipHash, now,
        input.postId, input.externalUrl, input.postId, dedupeValue,
        new Date(Date.now() - SIX_HOURS).toISOString(),
      ],
    },
    {
      sql: 'UPDATE "Post" SET "downloadCount" = "downloadCount" + 1, "updatedAt" = ? WHERE "id" = ? AND EXISTS (SELECT 1 FROM "Download" WHERE "id" = ?)',
      params: [now, input.postId, id],
    },
    ...(input.userId
      ? [{
          sql: 'UPDATE "User" SET "contribution" = "contribution" + 3, "updatedAt" = ? WHERE "id" = ? AND EXISTS (SELECT 1 FROM "Download" WHERE "id" = ?)',
          params: [now, input.userId, id],
        }]
      : []),
  ]);
}

function validExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function privateRedirect(destination: string | URL) {
  return NextResponse.redirect(destination, { headers: { "Cache-Control": "private, no-store" } });
}

async function redirectToResource(
  request: Request,
  context: { params: Promise<{ postId: string }> },
  countDownload: boolean,
) {
  const { postId } = await context.params;
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      slug: true,
      status: true,
      priceCents: true,
      authorId: true,
      externalUrl: true,
      assets: { select: { id: true }, take: 1 },
    },
  });

  if (!post || post.status !== "PUBLISHED") {
    return privateRedirect(new URL(MARKET_PATH, request.url));
  }
  const user = await getCurrentUser();
  if (!(await canAccessPostResource(post, user))) {
    return privateRedirect(new URL(postHref(post), request.url));
  }

  const destination = validExternalUrl(post.externalUrl);
  if (destination) {
    if (countDownload && !isPrefetch(request)) {
      await recordDownload({
        postId: post.id,
        externalUrl: post.externalUrl!,
        userId: user?.id ?? null,
        ...getVisitorIdentity(request, user),
      });
    }
    return privateRedirect(destination);
  }
  // 旧附件仍交由 files 路由鉴权并返回 410，不写下载或贡献统计。
  if (!post.externalUrl && post.assets[0]) {
    return privateRedirect(new URL(`/files/${post.assets[0].id}`, request.url));
  }
  return privateRedirect(new URL(postHref(post), request.url));
}

export async function GET(request: Request, context: { params: Promise<{ postId: string }> }) {
  return redirectToResource(request, context, true);
}

/** HEAD 与 GET 使用相同权限和 Location，但不写任何统计。 */
export async function HEAD(request: Request, context: { params: Promise<{ postId: string }> }) {
  return redirectToResource(request, context, false);
}
