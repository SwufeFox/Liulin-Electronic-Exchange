import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const MAX_PUSH = 20;

export async function GET() {
  const current = await getCurrentUser();
  if (!current) return Response.json({ items: [] }, { status: 401 });

  if (!current.notifyBrowser) return Response.json({ items: [] });

  const items = await prisma.notice.findMany({
    where: { userId: current.id, wantBrowser: true, pushedAt: null },
    orderBy: { createdAt: "asc" },
    take: MAX_PUSH,
    select: { id: true, title: true, body: true, href: true },
  });
  return Response.json({ items });
}

export async function POST(request: Request) {
  const current = await getCurrentUser();
  if (!current) return Response.json({ ok: false }, { status: 401 });

  let ids: unknown;
  try {
    ids = (await request.json()).ids;
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || id.length > 128)) {
    return Response.json({ ok: false }, { status: 400 });
  }

  await prisma.notice.updateMany({
    where: { userId: current.id, id: { in: ids.slice(0, MAX_PUSH) } },
    data: { pushedAt: new Date() },
  });
  return Response.json({ ok: true });
}
