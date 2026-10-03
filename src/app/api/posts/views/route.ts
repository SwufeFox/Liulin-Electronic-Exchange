import { getCurrentUser, hashVisitor } from "@/lib/auth";
import { MAX_VIEW_BATCH_BODY_LENGTH } from "@/lib/view-batch-contract";
import { parsePostViewBatch } from "@/lib/view-batch";
import { incrementPostView } from "@/server/posts";

async function readBoundedBody(request: Request): Promise<string | null> {
  if (!request.body) return null;

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let byteLength = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_VIEW_BATCH_BODY_LENGTH) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }

  return body + decoder.decode();
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return Response.json({ ok: false }, { status: 415 });
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_VIEW_BATCH_BODY_LENGTH) {
    return Response.json({ ok: false }, { status: 413 });
  }

  const body = await readBoundedBody(request);
  if (body === null) return Response.json({ ok: false }, { status: 413 });

  const postIds = parsePostViewBatch(body);
  if (!postIds) return Response.json({ ok: false }, { status: 400 });

  const user = await getCurrentUser();
  const forwardedFor = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwardedFor.split(",")[0]?.trim().slice(0, 128) || "unknown";
  const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 200);
  const visitorHash = user
    ? hashVisitor(user.id, "authenticated")
    : hashVisitor(ip, userAgent);

  for (const postId of postIds) {
    await incrementPostView(postId, visitorHash);
  }

  return Response.json({ ok: true });
}
