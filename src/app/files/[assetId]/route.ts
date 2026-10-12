import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readStoredFile } from "@/lib/object-storage";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPostResource } from "@/server/orders";
import { MARKET_PATH, postHref } from "@/lib/post-links";

/**
 * 文件下载。
 *
 * 免费资料：登录与否都能下载。
 * 付费资料：作者、管理员，以及「卖家已确认订单」的买家可以下载（站内不收钱，结算走线下）。
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await context.params;
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    select: {
      id: true,
      fileName: true,
      storageKey: true,
      mimeType: true,
      post: {
        select: { id: true, slug: true, status: true, priceCents: true, authorId: true },
      },
    },
  });

  if (!asset || asset.post.status !== "PUBLISHED") {
    return NextResponse.redirect(new URL(MARKET_PATH, request.url));
  }

  if (asset.post.priceCents > 0) {
    const viewer = await getCurrentUser();
    if (!(await canAccessPostResource(asset.post, viewer))) {
      return NextResponse.redirect(
        new URL(postHref({ slug: asset.post.slug }), request.url),
      );
    }
  }

  try {
    const file = await readStoredFile(asset.storageKey);
    const encodedName = encodeURIComponent(asset.fileName);

    return new Response(
      file instanceof Uint8Array
        ? file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer
        : file,
      {
        headers: {
        "Content-Type": asset.mimeType || "application/octet-stream",
        ...(file instanceof Uint8Array ? { "Content-Length": String(file.byteLength) } : {}),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, max-age=0, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.redirect(new URL(MARKET_PATH, request.url));
  }
}
