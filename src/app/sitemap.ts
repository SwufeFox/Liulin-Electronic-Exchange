import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { postHref } from "@/lib/post-links";
import { getPublishedPostIds } from "@/server/posts";

export const dynamic = "force-dynamic";

/** 公共主页与公开详情页参与收录；登录后的市集面板不进入站点地图。 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPublishedPostIds(2000);
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: env.siteUrl, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${env.siteUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${env.siteUrl}/guidelines`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  return [
    ...staticRoutes,
    ...posts.map((post) => ({
      url: `${env.siteUrl}${postHref(post)}`,
      lastModified: post.updatedAt,
      changeFrequency: "weekly" as const,
      priority: post.kind === "GOODS" ? 0.6 : 0.7,
    })),
  ];
}
