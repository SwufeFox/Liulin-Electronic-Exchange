import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma, runAtomicSqlBatch } from "@/lib/db";
import { getCurrentUser, hashVisitor } from "@/lib/auth";
import { MARKET_PATH, postHref } from "@/lib/post-links";
import { env } from "@/lib/env";

import { canAccessPostResource } from "@/server/orders";
const SIX_HOURS = 6 * 60 * 60 * 1000;

async function recordDownload(input: {
  postId: string;
  assetId: string | null;
  userId: string | null;
  visitorHash: string | null;
  ipHash: string | null;
}) {
  const existing = await prisma.download.findFirst({
    where: {
      postId: input.postId,
      ...(input.userId
        ? { userId: input.userId }
        : input.visitorHash
          ? { visitorHash: input.visitorHash }
          : { id: "never" }),
      createdAt: { gte: new Date(Date.now() - SIX_HOURS) },
    },
    select: { id: true },
  });
  if (existing) return;

  const now = new Date().toISOString();
  const id = randomUUID();
  const dedupeColumn = input.userId ? '"userId"' : '"visitorHash"';
  const dedupeValue = input.userId ?? input.visitorHash;
  if (!dedupeValue) return;

  const statements = [
    {
      sql: `INSERT INTO "Download" (
              "id", "postId", "assetId", "userId", "visitorHash", "ipHash", "createdAt"
            )
            SELECT ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED'
            ) AND (? IS NULL OR EXISTS (
              SELECT 1 FROM "Asset" WHERE "id" = ? AND "postId" = ?
            )) AND NOT EXISTS (
              SELECT 1 FROM "Download"
              WHERE "postId" = ? AND ${dedupeColumn} = ? AND "createdAt" >= ?
            )`,
      params: [
        id,
        input.postId,
        input.assetId,
        input.userId,
        input.visitorHash,
        input.ipHash,
        now,
        input.postId,
        input.assetId,
        input.assetId,
        input.postId,
        input.postId,
        dedupeValue,
        new Date(Date.now() - SIX_HOURS).toISOString(),
      ],
    },
    {
      sql: 'UPDATE "Post" SET "downloadCount" = "downloadCount" + 1, "updatedAt" = ? WHERE "id" = ? AND EXISTS (SELECT 1 FROM "Download" WHERE "id" = ?)',
      params: [now, input.postId, id],
    },
    ...(input.assetId
      ? [{
          sql: 'UPDATE "Asset" SET "downloadCount" = "downloadCount" + 1 WHERE "id" = ? AND EXISTS (SELECT 1 FROM "Download" WHERE "id" = ?)',
          params: [input.assetId, id],
        }]
      : []),
    ...(input.userId
      ? [{
          sql: 'UPDATE "User" SET "contribution" = "contribution" + 3, "updatedAt" = ? WHERE "id" = ? AND EXISTS (SELECT 1 FROM "Download" WHERE "id" = ?)',
          params: [now, input.userId, id],
        }]
      : []),
  ];
  await runAtomicSqlBatch(statements);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ postId: string }> },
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
    return NextResponse.redirect(new URL(MARKET_PATH, request.url));
  }

  const user = await getCurrentUser();
  if (!(await canAccessPostResource(post, user))) {
    return NextResponse.redirect(new URL(postHref(post), request.url));
  }
  const forwardedFor = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwardedFor.split(",")[0]?.trim() || "local";
  const userAgent = request.headers.get("user-agent") ?? "unknown";
  const visitorHash = user ? null : hashVisitor(ip, userAgent);
  const ipHash = createHash("sha256")
    .update(`${ip}:${env.authSecret}`)
    .digest("hex");

  await recordDownload({
    postId: post.id,
    assetId: post.assets[0]?.id ?? null,
    userId: user?.id ?? null,
    visitorHash,
    ipHash,
  });

  if (post.externalUrl) {
    return NextResponse.redirect(post.externalUrl);
  }

  if (post.assets[0]) {
    return NextResponse.redirect(new URL(`/files/${post.assets[0].id}`, request.url));
  }

  return NextResponse.redirect(new URL(postHref(post), request.url));
}