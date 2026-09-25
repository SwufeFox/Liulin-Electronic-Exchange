import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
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

  await prisma.$transaction(async (tx) => {
    await tx.download.create({
      data: {
        postId: input.postId,
        assetId: input.assetId,
        userId: input.userId,
        visitorHash: input.visitorHash,
        ipHash: input.ipHash,
      },
    });
    await tx.post.update({
      where: { id: input.postId },
      data: { downloadCount: { increment: 1 } },
    });
    if (input.assetId) {
      await tx.asset.update({
        where: { id: input.assetId },
        data: { downloadCount: { increment: 1 } },
      });
    }
    if (input.userId) {
      await tx.user.update({
        where: { id: input.userId },
        data: { contribution: { increment: 3 } },
      });
    }
  });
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