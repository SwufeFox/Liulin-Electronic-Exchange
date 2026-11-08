import { getCurrentUser } from "@/lib/auth";
import { readBoundedJsonBody } from "@/lib/bounded-json-body";
import { MAX_VIEW_BATCH_BODY_LENGTH } from "@/lib/view-batch-contract";
import { parsePostViewBatch } from "@/lib/view-batch";
import { getVisitorIdentity, isPrefetch } from "@/lib/visitor";
import { prisma } from "@/lib/db";
import { cleanupPostViews, incrementPostViews } from "@/server/view-counter";

const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
/** 进程内节流：冷启动最多清理一次，避免每个浏览 beacon 都多一次写事务。 */
let lastCleanupAt = 0;

export async function POST(request: Request) {
  const result = await readBoundedJsonBody(request, MAX_VIEW_BATCH_BODY_LENGTH);
  if (result.status !== undefined) {
    return Response.json({ ok: false }, { status: result.status });
  }
  const postIds = parsePostViewBatch(result.body);
  if (!postIds) return Response.json({ ok: false }, { status: 400 });

  if (!isPrefetch(request)) {
    const publishedPosts = await prisma.post.findMany({
      where: { id: { in: postIds }, status: "PUBLISHED" },
      select: { id: true },
    });
    if (publishedPosts.length > 0) {
      const now = Date.now();
      if (now - lastCleanupAt >= CLEANUP_INTERVAL_MS) {
        lastCleanupAt = now;
        await cleanupPostViews(publishedPosts[0].id, now);
      }
      const user = await getCurrentUser();
      const { visitorHash } = getVisitorIdentity(request, user);
      await incrementPostViews(
        publishedPosts.map(({ id }) => ({ postId: id, visitorHash })),
      );
    }
  }

  return Response.json({ ok: true });
}
