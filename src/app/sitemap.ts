import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { postHref } from "@/lib/post-links";
import { getPublishedPostIds, type PublishedPostRef } from "@/server/posts";

export const dynamic = "force-dynamic";

const SITEMAP_CACHE_MS = 5 * 60 * 1000;
let publishedCache: { at: number; posts: PublishedPostRef[] } | null = null;

/** 公共主页与公开详情页参与收录；登录后的市集面板不进入站点地图。 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 爬虫会反复抓取；单实例部署下用 5 分钟进程缓存挡住重复的 2000 行查询。
  const nowMs = Date.now();
  if (!publishedCache || nowMs - publishedCache.at > SITEMAP_CACHE_MS) {
    publishedCache = { at: nowMs, posts: await getPublishedPostIds(2000) };
  }
  const posts = publishedCache.posts;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: env.siteUrl, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${env.siteUrl}/eura`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${env.siteUrl}/help/email`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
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
