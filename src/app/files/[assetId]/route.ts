import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPostResource } from "@/server/orders";
import { MARKET_PATH, postHref } from "@/lib/post-links";

/**
 * 旧文件下载。
 *
 * 免费资料：登录与否都可访问。
 * 付费资料：作者、管理员，以及卖家已确认订单的买家可访问。
 * 当前仅支持外链资料，因此通过权限检查后统一返回 410。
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

  return new Response(null, {
    status: 410,
    headers: { "Cache-Control": "no-store" },
  });
}
