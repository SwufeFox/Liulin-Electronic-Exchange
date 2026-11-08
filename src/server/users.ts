import { prisma } from "../lib/db";
import { postCardSelect, userCardSelect } from "./selects";

export async function getUserByUsername(username: string) {
  return prisma.user.findUnique({
    where: { username },
    select: userCardSelect,
  });
}

export async function getUserProfileStats(userId: string) {
  // 只取聚合结果，避免把该用户的每条挂牌都搬进内存再求和。
  const stats = await prisma.post.aggregate({
    where: { authorId: userId, status: "PUBLISHED" },
    _count: { _all: true },
    _sum: {
      downloadCount: true,
      likeCount: true,
      favoriteCount: true,
      viewCount: true,
      commentCount: true,
    },
  });

  return {
    postCount: stats._count._all,
    downloads: stats._sum.downloadCount ?? 0,
    likes: stats._sum.likeCount ?? 0,
    favorites: stats._sum.favoriteCount ?? 0,
    views: stats._sum.viewCount ?? 0,
    comments: stats._sum.commentCount ?? 0,
  };
}

/** 个人主页 Tab 徽标只需要数量；比加载整份列表（每条 4 个关系查询）便宜得多。 */
export async function getUserCollectionCounts(userId: string) {
  const [favorites, downloads, likes] = await Promise.all([
    prisma.favorite.count({ where: { userId, post: { status: "PUBLISHED" } } }),
    prisma.$queryRaw<Array<{ count: number | bigint }>>`
      SELECT COUNT(DISTINCT d."postId") AS count
      FROM "Download" d
      JOIN "Post" p ON p.id = d."postId"
      WHERE d."userId" = ${userId} AND p.status = 'PUBLISHED'
    `,
    prisma.like.count({ where: { userId, post: { status: "PUBLISHED" } } }),
  ]);

  return {
    favorites,
    downloads: Number(downloads[0]?.count ?? 0),
    likes,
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