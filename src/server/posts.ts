import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db";
import { heatScore, sortByHeat } from "../lib/market";
import { SUBSTITUTE_KIND } from "../lib/substitute";
import type { SortOption } from "../lib/domain";
import {
  commentSelect,
  postCardSelect,
  postDetailSelect,
  type CommentData,
  type PostCardData,
  type PostDetailData,
} from "./selects";

export type PostFilters = {
  q?: string;
  kind?: string;
  category?: string;
  course?: string;
  author?: string;
  tag?: string;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
};

const VALID_KINDS = new Set(["RESOURCE", "WANTED", "EXPERIENCE", "GOODS"]);

function buildWhere(filters: PostFilters): Prisma.PostWhereInput {
  const and: Prisma.PostWhereInput[] = [{ status: "PUBLISHED" }];

  // 代课是独立市场（/substitute），不进市集信息流。
  and.push({ kind: { not: SUBSTITUTE_KIND } });

  const kind = filters.kind?.trim().toUpperCase();
  if (kind && VALID_KINDS.has(kind)) {
    and.push({ kind });
  }

  if (filters.category) {
    and.push({ category: { is: { slug: filters.category } } });
  }
  if (filters.course) {
    and.push({ course: { is: { slug: filters.course } } });
  }
  if (filters.author) {
    and.push({ author: { is: { username: filters.author } } });
  }
  if (filters.tag) {
    and.push({ tags: { some: { tag: { slug: filters.tag } } } });
  }

  return { AND: and };
}

function orderByFor(sort: SortOption | undefined): Prisma.PostOrderByWithRelationInput[] {
  switch (sort) {
    case "downloads":
      return [{ downloadCount: "desc" }, { createdAt: "desc" }];
    case "likes":
      return [{ likeCount: "desc" }, { createdAt: "desc" }];
    case "favorites":
      return [{ favoriteCount: "desc" }, { createdAt: "desc" }];
    case "views":
      return [{ viewCount: "desc" }, { createdAt: "desc" }];
    case "hot":
      return [
        { downloadCount: "desc" },
        { favoriteCount: "desc" },
        { likeCount: "desc" },
        { createdAt: "desc" },
      ];
    case "latest":
    default:
      return [{ pinned: "desc" }, { createdAt: "desc" }];
  }
}

export const SEARCH_CANDIDATE_LIMIT = 1000;

/** 先物化候选再做 contains；LIMIT 只作用于候选，不把匹配结果误称为全站计数。 */
async function searchPostIds(filters: PostFilters): Promise<string[]> {
  const like = `%${filters.q!.trim()}%`;
  const kind = filters.kind?.trim().toUpperCase();
  const conditions: Prisma.Sql[] = [Prisma.sql`(
    p.title LIKE ${like} OR p.summary LIKE ${like} OR p.body LIKE ${like}
    OR EXISTS (SELECT 1 FROM "PostTag" pt JOIN "Tag" t ON t.id = pt."tagId"
               WHERE pt."postId" = p.id AND t.name LIKE ${like})
    OR c.name LIKE ${like} OR c.code LIKE ${like}
    OR c.code LIKE ${`%${filters.q!.trim().toUpperCase()}%`}
    OR c.code LIKE ${`%${filters.q!.trim().toLowerCase()}%`}
    OR a.username LIKE ${like} OR a."displayName" LIKE ${like}
  )`];
  if (kind && VALID_KINDS.has(kind)) conditions.push(Prisma.sql`p.kind = ${kind}`);
  if (filters.category) conditions.push(Prisma.sql`cat.slug = ${filters.category}`);
  if (filters.course) conditions.push(Prisma.sql`c.slug = ${filters.course}`);
  if (filters.author) conditions.push(Prisma.sql`a.username = ${filters.author}`);
  if (filters.tag) conditions.push(Prisma.sql`EXISTS (
    SELECT 1 FROM "PostTag" pt JOIN "Tag" t ON t.id = pt."tagId"
    WHERE pt."postId" = p.id AND t.slug = ${filters.tag}
  )`);
  // 列名和方向只来自固定排序表，不插入用户输入。
  const order = orderByFor(filters.sort).flatMap((item) =>
    Object.entries(item).map(([column, direction]) => Prisma.raw(`p."${column}" ${direction}`)));
  const rows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH candidates AS MATERIALIZED (
      SELECT * FROM "Post" WHERE status = 'PUBLISHED' AND kind <> ${SUBSTITUTE_KIND}
      ORDER BY "createdAt" DESC, id DESC LIMIT ${SEARCH_CANDIDATE_LIMIT}
    )
    SELECT p.id FROM candidates p
    JOIN "User" a ON a.id = p."authorId"
    LEFT JOIN "Course" c ON c.id = p."courseId"
    LEFT JOIN "Category" cat ON cat.id = p."categoryId"
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY ${Prisma.join(order)}, p.id DESC
  `);
  return rows.map((row) => row.id);
}

export async function listPosts(filters: PostFilters) {
  const page = Number.isFinite(filters.page) ? Math.max(1, Math.trunc(filters.page!)) : 1;
  const pageSize = Number.isFinite(filters.pageSize)
    ? Math.min(48, Math.max(6, Math.trunc(filters.pageSize!))) : 12;
  const searchWindow = filters.q?.trim() ? SEARCH_CANDIDATE_LIMIT : null;
  if (searchWindow) {
    const ids = await searchPostIds(filters);
    const pageIds = ids.slice((page - 1) * pageSize, page * pageSize);
    const posts = pageIds.length ? await prisma.post.findMany({
      where: { id: { in: pageIds } }, select: postCardSelect,
    }) : [];
    const positions = new Map(pageIds.map((id, index) => [id, index]));
    posts.sort((a, b) => positions.get(a.id)! - positions.get(b.id)!);
    return { posts, total: ids.length, searchWindow, page, pageSize,
      pageCount: Math.max(1, Math.ceil(ids.length / pageSize)) };
  }
  const where = buildWhere(filters);

  const [total, posts] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.findMany({
      where,
      orderBy: orderByFor(filters.sort),
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: postCardSelect,
    }),
  ]);

  return {
    posts,
    total,
    searchWindow,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** 首页「今日热门」：合并热度与最新候选，兼顾互动信号、新内容和内容多样性。 */
export async function getHotPosts(limit = 8): Promise<PostCardData[]> {
  const where = { status: "PUBLISHED", kind: { not: SUBSTITUTE_KIND } } as const;
  const candidateLimit = Math.max(80, limit * 10);
  const [popular, recent] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: [
        { downloadCount: "desc" },
        { favoriteCount: "desc" },
        { likeCount: "desc" },
        { createdAt: "desc" },
      ],
      take: candidateLimit,
      select: postCardSelect,
    }),
    prisma.post.findMany({
      where,
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      take: candidateLimit,
      select: postCardSelect,
    }),
  ]);
  const candidates = Array.from(
    new Map([...popular, ...recent].map((post) => [post.id, post])).values(),
  );

  const remaining = sortByHeat(candidates);
  const selected: PostCardData[] = [];
  const authorCounts = new Map<string, number>();
  const courseCounts = new Map<string, number>();
  while (remaining.length > 0 && selected.length < limit) {
    let bestIndex = 0;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < remaining.length; index += 1) {
      const post = remaining[index]!;
      const score =
        heatScore(post) -
        (authorCounts.get(post.author.id) ?? 0) * 3 -
        (post.courseId ? (courseCounts.get(post.courseId) ?? 0) * 2 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }
    const [post] = remaining.splice(bestIndex, 1);
    if (!post) break;
    selected.push(post);
    authorCounts.set(post.author.id, (authorCounts.get(post.author.id) ?? 0) + 1);
    if (post.courseId) {
      courseCounts.set(post.courseId, (courseCounts.get(post.courseId) ?? 0) + 1);
    }
  }
  return selected;
}

export async function getLatestPosts(limit = 8): Promise<PostCardData[]> {
  return prisma.post.findMany({
    where: { status: "PUBLISHED", kind: { not: SUBSTITUTE_KIND } },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: postCardSelect,
  });
}

export async function getWantedPosts(limit = 6): Promise<PostCardData[]> {
  return prisma.post.findMany({
    where: { status: "PUBLISHED", kind: "WANTED" },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: postCardSelect,
  });
}

/** 首页「校园实物」：售罄挂牌仍保留在信息流中，并按库存优先展示。 */
export async function getLatestGoods(limit = 6): Promise<PostCardData[]> {
  return prisma.post.findMany({
    where: { status: "PUBLISHED", kind: "GOODS" },
    orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: postCardSelect,
  });
}

export async function getPostBySlug(slug: string): Promise<PostDetailData | null> {
  return prisma.post.findUnique({
    where: { slug },
    select: postDetailSelect,
  });
}

export async function getPostById(id: string): Promise<PostDetailData | null> {
  return prisma.post.findUnique({
    where: { id },
    select: postDetailSelect,
  });
}

export async function getRelatedPosts(
  post: Pick<PostDetailData, "id" | "courseId" | "categoryId" | "kind" | "tags">,
  limit = 4,
  userId?: string,
): Promise<PostCardData[]> {
  if (post.kind === SUBSTITUTE_KIND) return [];

  const OR: Prisma.PostWhereInput[] = [];
  if (post.courseId) OR.push({ courseId: post.courseId });
  if (post.categoryId) OR.push({ categoryId: post.categoryId });
  const postTagIds = post.tags.map(({ tag }) => tag.id);
  if (postTagIds.length > 0) OR.push({ tags: { some: { tagId: { in: postTagIds } } } });

  const where: Prisma.PostWhereInput = {
    status: "PUBLISHED",
    kind: { not: SUBSTITUTE_KIND },
    id: { not: post.id },
    ...(OR.length > 0 ? { OR } : {}),
  };
  const orderBy: Prisma.PostOrderByWithRelationInput[] = [
    { downloadCount: "desc" },
    { createdAt: "desc" },
    { id: "asc" },
  ];

  // 收藏历史有明确的用户归属；浏览记录只保存匿名访客哈希，不用于个性化。
  const courseAffinity = new Map<string, number>();
  const categoryAffinity = new Map<string, number>();
  const tagAffinity = new Map<string, number>();
  if (userId) {
    const favorites = await prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        post: {
          select: {
            courseId: true,
            categoryId: true,
            tags: { select: { tagId: true } },
          },
        },
      },
    });
    favorites.forEach(({ post: favoritePost }, index) => {
      const recencyWeight = 1 - index / 25;
      if (favoritePost.courseId) {
        courseAffinity.set(favoritePost.courseId, (courseAffinity.get(favoritePost.courseId) ?? 0) + recencyWeight);
      }
      if (favoritePost.categoryId) {
        categoryAffinity.set(favoritePost.categoryId, (categoryAffinity.get(favoritePost.categoryId) ?? 0) + recencyWeight);
      }
      for (const { tagId } of favoritePost.tags) {
        tagAffinity.set(tagId, (tagAffinity.get(tagId) ?? 0) + recencyWeight);
      }
    });
  }

  const candidates = await prisma.post.findMany({
    where,
    orderBy,
    take: Math.max(40, limit * 10),
    select: postCardSelect,
  });
  const currentTagIds = new Set(postTagIds);
  const ranked = candidates.map((candidate, index) => {
    // 内容匹配权重：同课程 4、同类别 2、每个共同标签 1；个人偏好总加分最高 1.5。
    let contentScore = 0;
    if (post.courseId && candidate.courseId === post.courseId) contentScore += 4;
    if (post.categoryId && candidate.categoryId === post.categoryId) contentScore += 2;
    const sharedTagCount = candidate.tags.reduce(
      (count, { tag }) => count + Number(currentTagIds.has(tag.id)),
      0,
    );
    contentScore += sharedTagCount;

    const personalScore =
      (candidate.courseId ? courseAffinity.get(candidate.courseId) ?? 0 : 0) * 0.2 +
      (candidate.categoryId ? categoryAffinity.get(candidate.categoryId) ?? 0 : 0) * 0.1 +
      candidate.tags.reduce((score, { tag }) => score + (tagAffinity.get(tag.id) ?? 0) * 0.1, 0);
    return { candidate, index, score: contentScore + Math.min(1.5, personalScore) };
  });
  ranked.sort((left, right) => right.score - left.score || left.index - right.index);
  return ranked.slice(0, limit).map(({ candidate }) => candidate);
}

export type CommentThread = CommentData & { replies: CommentData[] };

export async function getCommentThread(postId: string): Promise<CommentThread[]> {
  const comments = await prisma.comment.findMany({
    where: { postId, status: "VISIBLE" },
    orderBy: { createdAt: "asc" },
    select: commentSelect,
  });

  const roots: CommentThread[] = [];
  const map = new Map<string, CommentThread>();

  for (const comment of comments) {
    if (!comment.replyToId) {
      const root: CommentThread = { ...comment, replies: [] };
      roots.push(root);
      map.set(root.id, root);
    }
  }

  for (const comment of comments) {
    if (!comment.replyToId) continue;
    const parent = map.get(comment.replyToId);
    if (parent) parent.replies.push(comment);
  }

  return roots;
}

export async function getPublishedPostIds(limit = 1000) {
  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED", kind: { not: SUBSTITUTE_KIND } },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, slug: true, kind: true, updatedAt: true },
  });
  return posts;
}