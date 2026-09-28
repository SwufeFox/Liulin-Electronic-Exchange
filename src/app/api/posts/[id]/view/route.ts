import { getCurrentUser, hashVisitor } from "@/lib/auth";
import { incrementPostView } from "@/server/posts";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id) return Response.json({ ok: false }, { status: 400 });

  const user = await getCurrentUser();
  const forwardedFor = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwardedFor.split(",")[0]?.trim().slice(0, 128) || "unknown";
  const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 200);
  const visitorHash = user
    ? hashVisitor(user.id, "authenticated")
    : hashVisitor(ip, userAgent);

  await incrementPostView(id, visitorHash);
  return Response.json({ ok: true });
}