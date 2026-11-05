import { getCurrentUser } from "@/lib/auth";
import { readBoundedJsonBody } from "@/lib/bounded-json-body";
import { prisma } from "@/lib/db";

const MAX_PUSH = 20;
const MAX_ACK_BODY_BYTES = 8_192;
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

export async function GET() {
  const current = await getCurrentUser();
  if (!current) return json({ items: [] }, 401);
  if (!current.notifyBrowser) return json({ items: [] });

  const items = await prisma.notice.findMany({
    where: { userId: current.id, wantBrowser: true, pushedAt: null },
    orderBy: { createdAt: "asc" },
    take: MAX_PUSH,
    select: { id: true, title: true, body: true, href: true },
  });
  return json({ items });
}

export async function POST(request: Request) {
  const current = await getCurrentUser();
  if (!current) return json({ ok: false }, 401);

  const result = await readBoundedJsonBody(request, MAX_ACK_BODY_BYTES);
  if (result.status !== undefined) return json({ ok: false }, result.status);

  let ids: unknown;
  try {
    ids = JSON.parse(result.body)?.ids;
  } catch {
    return json({ ok: false }, 400);
  }
  if (!Array.isArray(ids) || ids.length > MAX_PUSH ||
      ids.some((id) => typeof id !== "string" || !id.length || id.length > 128)) {
    return json({ ok: false }, 400);
  }

  await prisma.notice.updateMany({
    where: { userId: current.id, wantBrowser: true, pushedAt: null, id: { in: [...new Set(ids)] } },
    data: { pushedAt: new Date() },
  });
  return json({ ok: true });
}
