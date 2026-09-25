import type { Prisma } from "@prisma/client";

/** 列表/卡片统一字段，避免每个页面都手写 include。 */
export const postCardSelect = {
  id: true,
  slug: true,
  seq: true,
  kind: true,
  direction: true,
  title: true,
  summary: true,
  resourceType: true,
  license: true,
  priceCents: true,
  externalUrl: true,
  status: true,
  courseId: true,
  categoryId: true,
  pinned: true,
  coverImageUrl: true,
  goodsCondition: true,
  location: true,
  tradeMethod: true,
  stock: true,
  shippingFeeCents: true,
  salesCount: true,
  // 代课属性（kind = SUBSTITUTE）。代课不进市集信息流，但个人主页会复用这张卡片。
  subSide: true,
  subSlotId: true,
  subDate: true,
  viewCount: true,
  downloadCount: true,
  likeCount: true,
  favoriteCount: true,
  commentCount: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      contribution: true,
    },
  },
  course: { select: { id: true, name: true, slug: true, code: true } },
  category: { select: { id: true, name: true, slug: true, icon: true } },
  tags: {
    select: { tag: { select: { id: true, name: true, slug: true } } },
  },
  assets: {
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
    },
    take: 1,
  },
} satisfies Prisma.PostSelect;

export type PostCardData = Prisma.PostGetPayload<{
  select: typeof postCardSelect;
}>;

export const postDetailSelect = {
  ...postCardSelect,
  body: true,
  contact: true,
  moderationNote: true,
  hiddenAt: true,
  author: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
      school: true,
      college: true,
      major: true,
      grade: true,
      role: true,
      contribution: true,
      createdAt: true,
    },
  },
  assets: {
    select: {
      id: true,
      fileName: true,
      storageKey: true,
      mimeType: true,
      sizeBytes: true,
      checksum: true,
      downloadCount: true,
      createdAt: true,
    },
  },
} satisfies Prisma.PostSelect;

export type PostDetailData = Prisma.PostGetPayload<{
  select: typeof postDetailSelect;
}>;

export const commentSelect = {
  id: true,
  body: true,
  status: true,
  replyToId: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      contribution: true,
    },
  },
} satisfies Prisma.CommentSelect;

export type CommentData = Prisma.CommentGetPayload<{
  select: typeof commentSelect;
}>;

export const userCardSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  bio: true,
  school: true,
  college: true,
  major: true,
  grade: true,
  role: true,
  contribution: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type UserCardData = Prisma.UserGetPayload<{
  select: typeof userCardSelect;
}>;