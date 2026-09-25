import { prisma } from "../lib/db";
import { postCardSelect, userCardSelect } from "./selects";

export async function getUserByUsername(username: string) {
  return prisma.user.findUnique({
    where: { username },
    select: userCardSelect,
  });
}

export async function getUserProfileStats(userId: string) {
  const posts = await prisma.post.findMany({
    where: { authorId: userId, status: "PUBLISHED" },
    select: {
      id: true,
      downloadCount: true,
      likeCount: true,
      favoriteCount: true,
      viewCount: true,
      commentCount: true,
    },
  });

  return {
    postCount: posts.length,
    downloads: posts.reduce((sum, post) => sum + post.downloadCount, 0),
    likes: posts.reduce((sum, post) => sum + post.likeCount, 0),
    favorites: posts.reduce((sum, post) => sum + post.favoriteCount, 0),
    views: posts.reduce((sum, post) => sum + post.viewCount, 0),
    comments: posts.reduce((sum, post) => sum + post.commentCount, 0),
  };
}

export async function getUserPosts(userId: string, limit = 30, includeHidden = false) {
  return prisma.post.findMany({
    where: {
      authorId: userId,
      status: includeHidden ? { in: ["PUBLISHED", "HIDDEN"] } : "PUBLISHED",
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: postCardSelect,
  });
}
export async function getUserFavorites(userId: string, limit = 30) {
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      post: { select: postCardSelect },
    },
  });

  return favorites
    .map((favorite) => favorite.post)
    .filter((post) => post.status === "PUBLISHED");
}

export async function getUserDownloads(userId: string, limit = 30) {
  const downloads = await prisma.download.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit * 3,
    include: {
      post: { select: postCardSelect },
    },
  });

  const seen = new Set<string>();
  const posts = [];
  for (const download of downloads) {
    if (download.post.status !== "PUBLISHED") continue;
    if (seen.has(download.post.id)) continue;
    seen.add(download.post.id);
    posts.push(download.post);
    if (posts.length >= limit) break;
  }
  return posts;
}

export async function getLikedPosts(userId: string, limit = 30) {
  const likes = await prisma.like.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      post: { select: postCardSelect },
    },
  });

  return likes
    .map((like) => like.post)
    .filter((post) => post.status === "PUBLISHED");
}