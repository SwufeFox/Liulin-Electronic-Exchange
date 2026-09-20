import { prisma } from "../lib/db";
import { heatScore } from "../lib/market";
import { statDateKey, statDateKeyOffset } from "../lib/format";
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
    allPosts,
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
      where: { status: "PUBLISHED", priceCents: { gt: 0 } },
      _avg: { priceCents: true },
    }),
    prisma.post.findMany({
      where: MARKET_ONLY,
      select: {
        viewCount: true,
        downloadCount: true,
        likeCount: true,
        favoriteCount: true,
        commentCount: true,
        createdAt: true,
      },
    }),
    getDownloadTrend(7),
  ]);

  const indexValue = allPosts.reduce((sum, post) => sum + heatScore(post), 0);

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
  const safeDays = Math.min(30, Math.max(2, days));
  const since = new Date(Date.now() - safeDays * DAY);

  const rows = await prisma.download.findMany({
    where: { createdAt: { gte: since } },
    select: { createdAt: true },
  });

  const labels: string[] = [];
  const counts = new Map<string, number>();
  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const key = statDateKeyOffset(-i);
    labels.push(key.slice(5));
    counts.set(key, 0);
  }

  for (const row of rows) {
    const key = statDateKey(row.createdAt);
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return {
    values: labels.map((_, index) => {
      const key = statDateKeyOffset(-(safeDays - 1 - index));
      return counts.get(key) ?? 0;
    }),
    labels,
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
  const courses = await prisma.course.findMany({
    include: {
      posts: {
        where: { status: "PUBLISHED", kind: { in: ["RESOURCE", "WANTED"] } },
        select: { kind: true, favoriteCount: true },
      },
    },
  });

  return courses
    .map((course) => {
      const repositoryCount = course.posts.filter((post) => post.kind === "RESOURCE").length;
      const wanted = course.posts.filter((post) => post.kind === "WANTED");
      return {
        id: course.id,
        slug: course.slug,
        name: course.name,
        code: course.code,
        repositoryCount,
        wantedCount: wanted.length,
        demand: wanted.reduce((sum, post) => sum + post.favoriteCount + 1, 0),
      };
    })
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

