import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db";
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
  const requestedPage = Number.isFinite(filters.page) ? Math.max(1, Math.trunc(filters.page!)) : 1;
  const pageSize = Number.isFinite(filters.pageSize)
    ? Math.min(48, Math.max(6, Math.trunc(filters.pageSize!))) : 12;
  const searchWindow = filters.q?.trim() ? SEARCH_CANDIDATE_LIMIT : null;
  if (searchWindow) {
    const ids = await searchPostIds(filters);
    const pageCount = Math.max(1, Math.ceil(ids.length / pageSize));
    // 超出末页的链接收敛到末页，避免「有结果却显示空列表」。
    const page = Math.min(requestedPage, pageCount);
    const pageIds = ids.slice((page - 1) * pageSize, page * pageSize);
    const posts = pageIds.length ? await prisma.post.findMany({
      where: { id: { in: pageIds } }, select: postCardSelect,
    }) : [];
    const positions = new Map(pageIds.map((id, index) => [id, index]));
    posts.sort((a, b) => positions.get(a.id)! - positions.get(b.id)!);
    return { posts, total: ids.length, searchWindow, page, pageSize, pageCount };
  }
  const where = buildWhere(filters);

  const [total, requestedPosts] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.findMany({
      where,
      orderBy: orderByFor(filters.sort),
      skip: (requestedPage - 1) * pageSize,
      take: pageSize,
      select: postCardSelect,
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  // 超出末页的链接收敛到末页，避免「有结果却显示空列表」。
  const page = Math.min(requestedPage, pageCount);
  const posts = page === requestedPage ? requestedPosts : await prisma.post.findMany({
    where,
    orderBy: orderByFor(filters.sort),
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: postCardSelect,
  });

  return {
    posts,
    total,
    searchWindow,
    page,
    pageSize,
    pageCount,
  };
}

/** 首页动态流只需要最新 N 条，不需要总数与分页，省掉一次 count。 */
export async function listFeedPosts(
  filters: Omit<PostFilters, "page" | "pageSize"> & { limit: number },
): Promise<PostCardData[]> {
  return prisma.post.findMany({
    where: buildWhere(filters),
    orderBy: orderByFor(filters.sort ?? "latest"),
    take: Math.min(48, Math.max(1, Math.trunc(filters.limit))),
    select: postCardSelect,
  });
}

/** generateMetadata 与页面渲染共用一次查询；React cache 按请求去重，脚本里退化为普通调用。 */
export const getPostBySlug = cache(async (slug: string): Promise<PostDetailData | null> => {
  return prisma.post.findUnique({
    where: { slug },
    select: postDetailSelect,
  });
});

/** 详情页的点赞/收藏状态一次取回，避免两个独立查询。 */
export async function getViewerPostState(postId: string, userId: string) {
  const rows = await prisma.$queryRaw<Array<{ liked: number | bigint; favorited: number | bigint }>>`
    SELECT
      EXISTS (SELECT 1 FROM "Like" WHERE "postId" = ${postId} AND "userId" = ${userId}) AS liked,
      EXISTS (SELECT 1 FROM "Favorite" WHERE "postId" = ${postId} AND "userId" = ${userId}) AS favorited
  `;
  const row = rows[0];
  return {
    liked: Number(row?.liked ?? 0) === 1,
    favorited: Number(row?.favorited ?? 0) === 1,
  };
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
    // 相关度排序要用标签 id，但卡片本身不渲染标签，所以只取 id 而不是完整标签。
    select: {
      ...postCardSelect,
      tags: { select: { tag: { select: { id: true } } } },
    },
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

export type PublishedPostRef = {
  id: string;
  slug: string;
  kind: string;
  updatedAt: Date;
};

export async function getPublishedPostIds(limit = 1000): Promise<PublishedPostRef[]> {
  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED", kind: { not: SUBSTITUTE_KIND } },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, slug: true, kind: true, updatedAt: true },
  });
  return posts;
}