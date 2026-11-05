import { prisma } from "../lib/db";
import { statDateKeyOffset } from "../lib/format";
import { SUBSTITUTE_KIND } from "../lib/substitute";

/** 市集统计一律排除代课：代课是独立市场。 */
const MARKET_ONLY = { status: "PUBLISHED", kind: { not: SUBSTITUTE_KIND } } as const;

const DAY = 24 * 60 * 60 * 1000;

export type MarketSnapshot = {
  totalPosts: number;
  newPosts24h: number;
  downloads24h: number;
  totalUsers: number;
  totalResources: number;
  totalGoods: number;
  totalWanted: number;
  /** 在售挂牌的平均标价（分），没有挂牌时为 0 */
  averagePriceCents: number;
  indexValue: number;
  indexSparkline: number[];
  indexLabels: string[];
};

export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  const since24h = new Date(Date.now() - DAY);

  const [
    totalPosts,
    newPosts24h,
    downloads24h,
    totalUsers,
    totalResources,
    totalGoods,
    totalWanted,
    priceAgg,
    heatAgg,
    trend,
  ] = await Promise.all([
    prisma.post.count({ where: MARKET_ONLY }),
    prisma.post.count({
      where: { ...MARKET_ONLY, createdAt: { gte: since24h } },
    }),
    prisma.download.count({ where: { createdAt: { gte: since24h } } }),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.post.count({
      where: { status: "PUBLISHED", kind: "RESOURCE" },
    }),
    prisma.post.count({
      where: { status: "PUBLISHED", kind: "GOODS" },
    }),
    prisma.post.count({
      where: { status: "PUBLISHED", kind: "WANTED" },
    }),
    prisma.post.aggregate({
      where: { ...MARKET_ONLY, priceCents: { gt: 0 } },
      _avg: { priceCents: true },
    }),
    // 保留逐帖四舍五入后的热度总和，不能用有限候选或先求和再取整替代。
    prisma.$queryRaw<Array<{ value: number | bigint }>>`
      SELECT COALESCE(SUM(CAST((
        "downloadCount" * 5 + "favoriteCount" * 4 + "likeCount" * 3
        + "commentCount" * 2 + "viewCount" * 0.1
        + MAX(0, 14 - (${Date.now()} - CASE
            WHEN typeof("createdAt") IN ('integer', 'real') THEN "createdAt"
            ELSE CAST(strftime('%s', "createdAt") AS INTEGER) * 1000
              + CAST(substr(strftime('%f', "createdAt"), 4, 3) AS INTEGER)
            END) / 86400000.0) * 0.6
      ) + 0.5 AS INTEGER)), 0) AS value
      FROM "Post" WHERE status = 'PUBLISHED' AND kind <> ${SUBSTITUTE_KIND}
    `,
    getDownloadTrend(7),
  ]);

  const indexValue = Number(heatAgg[0]?.value ?? 0);

  return {
    totalPosts,
    newPosts24h,
    downloads24h,
    totalUsers,
    totalResources,
    totalGoods,
    totalWanted,
    averagePriceCents: Math.round(priceAgg._avg.priceCents ?? 0),
    indexValue,
    indexSparkline: trend.values,
    indexLabels: trend.labels,
  };
}

export async function getDownloadTrend(days = 7) {
  const safeDays = Number.isFinite(days) ? Math.min(30, Math.max(2, Math.trunc(days))) : 7;
  const now = new Date();
  const keys = Array.from({ length: safeDays }, (_, index) => statDateKeyOffset(index - safeDays + 1, now));
  // 一次扫描按 UTC+8 自然日分组；createdAt 存的是带时区的 ISO 文本。
  const rows = await prisma.$queryRaw<Array<{ day: string; count: number | bigint }>>`
    SELECT strftime('%Y-%m-%d', "createdAt", '+8 hours') AS day, COUNT(*) AS count
    FROM "Download"
    WHERE "createdAt" >= ${new Date(`${keys[0]}T00:00:00+08:00`).toISOString().replace("Z", "+00:00")}
    GROUP BY day
  `;
  const counts = new Map(rows.map((row) => [row.day, Number(row.count)]));
  return {
    values: keys.map((key) => counts.get(key) ?? 0),
    labels: keys.map((key) => key.slice(5)),
  };
}

export type HotCourse = {
  id: string;
  slug: string;
  name: string;
  code: string | null;
  repositoryCount: number;
  wantedCount: number;
  demand: number;
};

/** 资料市场按课程聚合已有资料与缺口，供首页快速扫描。 */
export async function getHotCourses(limit = 6): Promise<HotCourse[]> {
  const [courses, groups] = await Promise.all([
    prisma.course.findMany({ select: { id: true, slug: true, name: true, code: true } }),
    prisma.post.groupBy({
      by: ["courseId", "kind"],
      where: { status: "PUBLISHED", kind: { in: ["RESOURCE", "WANTED"] }, courseId: { not: null } },
      _count: { _all: true }, _sum: { favoriteCount: true },
    }),
  ]);
  const counts = new Map<string, { repositoryCount: number; wantedCount: number; demand: number }>();
  for (const group of groups) {
    if (!group.courseId) continue;
    const value = counts.get(group.courseId) ?? { repositoryCount: 0, wantedCount: 0, demand: 0 };
    if (group.kind === "RESOURCE") value.repositoryCount += group._count._all;
    else {
      value.wantedCount += group._count._all;
      value.demand += group._count._all + (group._sum.favoriteCount ?? 0);
    }
    counts.set(group.courseId, value);
  }
  return courses
    .map((course) => ({ ...course, ...(counts.get(course.id) ?? { repositoryCount: 0, wantedCount: 0, demand: 0 }) }))
    .filter((course) => course.repositoryCount > 0 || course.wantedCount > 0)
    .sort(
      (a, b) =>
        b.demand - a.demand ||
        b.repositoryCount - a.repositoryCount ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

export type CategoryWithCount = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  postCount: number;
};

export async function getCategoriesWithCounts(): Promise<CategoryWithCount[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          posts: { where: { status: "PUBLISHED" } },
        },
      },
    },
  });

  return categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    icon: category.icon,
    description: category.description,
    postCount: category._count.posts,
  }));
}

export async function getAllCourses(limit = 200) {
  return prisma.course.findMany({
    orderBy: { name: "asc" },
    take: limit,
    select: {
      id: true,
      name: true,
      slug: true,
      code: true,
      college: true,
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
  });
}

export async function getCourseBySlug(slug: string) {
  return prisma.course.findUnique({
    where: { slug },
    include: {
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
  });
}

export type TagWithCount = {
  id: string;
  name: string;
  slug: string;
  postCount: number;
};

export async function getTopTags(limit = 16): Promise<TagWithCount[]> {
  const tags = await prisma.tag.findMany({
    include: { _count: { select: { posts: true } } },
    take: 120,
  });

  return tags
    .map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      postCount: tag._count.posts,
    }))
    .filter((tag) => tag.postCount > 0)
    .sort((a, b) => b.postCount - a.postCount || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export async function getMakers(limit = 5) {
  return prisma.user.findMany({
    where: { status: "ACTIVE" },
    orderBy: { contribution: "desc" },
    take: limit,
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      college: true,
      contribution: true,
    },
  });
}

export async function getTotalContribution(userId: string) {
  const posts = await prisma.post.findMany({
    where: { authorId: userId, status: "PUBLISHED" },
    select: { downloadCount: true, favoriteCount: true, likeCount: true },
  });

  return posts.reduce(
    (sum, post) => sum + post.downloadCount + post.favoriteCount * 2 + post.likeCount,
    0,
  );
}
export async function getDownloadCount24h(postIds: string[]) {
  if (postIds.length === 0) return new Map<string, number>();

  const grouped = await prisma.download.groupBy({
    by: ["postId"],
    where: {
      postId: { in: postIds },
      createdAt: { gte: new Date(Date.now() - DAY) },
    },
    _count: { _all: true },
  });

  return new Map(
    grouped.map((row) => [row.postId, row._count._all] as const),
  );
}
export async function getTagBySlug(slug: string) {
  return prisma.tag.findUnique({
    where: { slug },
    select: { id: true, name: true, slug: true },
  });
}

export type MarketEvent = {
  id: string;
  time: string;
  action: string;
  title: string;
  type: "trade" | "listing" | "demand";
};

export async function getRecentMarketEvents(limit = 4): Promise<MarketEvent[]> {
  const [downloads, posts] = await Promise.all([
    prisma.download.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
      include: { post: { select: { title: true, kind: true } } },
    }),
    prisma.post.findMany({
      take: limit,
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, kind: true, createdAt: true },
    }),
  ]);

  const events: MarketEvent[] = [];

  for (const dl of downloads) {
    if (dl.post) {
      const minutesAgo = Math.max(1, Math.round((Date.now() - dl.createdAt.getTime()) / 60000));
      events.push({
        id: `dl-${dl.id}`,
        time: minutesAgo < 60 ? `${minutesAgo}分钟前` : `${Math.round(minutesAgo / 60)}小时前`,
        action: "完成交换",
        title: dl.post.title,
        type: "trade",
      });
    }
  }

  for (const post of posts) {
    const minutesAgo = Math.max(1, Math.round((Date.now() - post.createdAt.getTime()) / 60000));
    events.push({
      id: `post-${post.id}`,
      time: minutesAgo < 60 ? `${minutesAgo}分钟前` : `${Math.round(minutesAgo / 60)}小时前`,
      action: post.kind === "WANTED" ? "急求响应中" : post.kind === "SUBSTITUTE" ? "代课待匹配" : "新挂牌入场",
      title: post.title,
      type: post.kind === "WANTED" ? "demand" : "listing",
    });
  }

  return events.slice(0, limit);
}

