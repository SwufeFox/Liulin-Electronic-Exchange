import { incrementPostView } from "@/server/posts";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id) return Response.json({ ok: false }, { status: 400 });

  await incrementPostView(id);
  return Response.json({ ok: true });
}