import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/db";
import { sortByHeat } from "../lib/market";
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

  const q = filters.q?.trim();
  if (q) {
    and.push({
      OR: [
        { title: { contains: q } },
        { summary: { contains: q } },
        { body: { contains: q } },
        { tags: { some: { tag: { name: { contains: q } } } } },
        { course: { is: { name: { contains: q } } } },
        {
          author: {
            is: {
              OR: [
                { username: { contains: q } },
                { displayName: { contains: q } },
              ],
            },
          },
        },
      ],
    });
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

export async function listPosts(filters: PostFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, Math.max(6, filters.pageSize ?? 12));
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
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** 首页「今日热门」：用可解释的热度公式在候选集中排序。 */
export async function getHotPosts(limit = 8): Promise<PostCardData[]> {
  const candidates = await prisma.post.findMany({
    where: { status: "PUBLISHED", kind: { not: SUBSTITUTE_KIND } },
    orderBy: [
      { downloadCount: "desc" },
      { favoriteCount: "desc" },
      { updatedAt: "desc" },
    ],
    take: 60,
    select: postCardSelect,
  });

  return sortByHeat(candidates).slice(0, limit);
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
  post: Pick<PostDetailData, "id" | "courseId" | "categoryId" | "kind">,
  limit = 4,
): Promise<PostCardData[]> {
  const OR: Prisma.PostWhereInput[] = [];
  if (post.courseId) OR.push({ courseId: post.courseId });
  if (post.categoryId) OR.push({ categoryId: post.categoryId });

  if (OR.length === 0) {
    return prisma.post.findMany({
      where: { status: "PUBLISHED", id: { not: post.id } },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: postCardSelect,
    });
  }

  return prisma.post.findMany({
    where: {
      status: "PUBLISHED",
      kind: post.kind,
      id: { not: post.id },
      OR,
    },
    orderBy: [{ downloadCount: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: postCardSelect,
  });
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

/**
 * 分配下一个挂牌编号。
 *
 * 必须在事务里调用：SQLite 的写锁保证同一时刻只有一个分配者，
 * 读 max(seq)+1 再插入不会撞上 Post_seq_key。
 */
export async function allocatePostSeq(tx: Prisma.TransactionClient): Promise<number> {
  const last = await tx.post.aggregate({ _max: { seq: true } });
  return (last._max.seq ?? 0) + 1;
}

/** 供详情页和下载路由复用的帖子计数增量。 */
export async function incrementPostView(postId: string) {
  await prisma.post.updateMany({
    where: { id: postId, status: "PUBLISHED" },
    data: { viewCount: { increment: 1 } },
  });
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