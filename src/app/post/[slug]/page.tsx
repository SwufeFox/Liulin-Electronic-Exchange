import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { PostDetailView, loadPostForDetail } from "@/components/post-detail";
import { POST_KIND_META, isStaff as isStaffRole, type PostKind } from "@/lib/domain";
import { postHref } from "@/lib/post-links";
import { SUBSTITUTE_KIND } from "@/lib/substitute";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPostForDetail(slug);
  if (!post) return { title: "挂牌不存在" };

  const viewer = await getCurrentUser();
  if (
    post.status !== "PUBLISHED" &&
    viewer?.id !== post.author.id &&
    !isStaffRole(viewer?.role)
  ) {
    return { title: "挂牌不存在", robots: { index: false } };
  }

  const kindLabel = post.kind === SUBSTITUTE_KIND
    ? "代课报价"
    : (POST_KIND_META[post.kind as PostKind] ?? POST_KIND_META.RESOURCE).label;
  const canonical = postHref(post);

  return {
    title: `${post.title} · ${kindLabel}`,
    description: post.summary,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.summary,
      url: `${env.siteUrl}${canonical}`,
      publishedTime: post.createdAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
    },
    robots: post.status === "PUBLISHED" ? { index: true, follow: true } : { index: false },
  };
}

export default async function PostDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return <PostDetailView slug={slug} substituteReturnTo={typeof query.next === "string" ? query.next : undefined} />;
}
