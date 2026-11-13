"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma, runAtomicSqlBatch } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { buildSlug, shortId, slugify } from "@/lib/slug";
import { MARKET_PATH, postHref } from "@/lib/post-links";
import { ownerTakedownUpdateWhere } from "@/lib/post-takedown";
import {
  GOODS_CONDITIONS,
  LICENSES,
  POST_KINDS,
  PRICE_MAX_CENTS,
  PRICE_MIN_CENTS,
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABEL,
  TRADE_METHODS,
} from "@/lib/domain";

const MAX_SHIPPING_FEE_CENTS = 10_000; // ¥100
const MAX_STOCK = 99;

export type PublishState = {
  ok?: true;
  slug?: string;
  kind?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const schema = z.object({
  kind: z.enum(POST_KINDS),
  title: z.string().trim().min(4, "标题至少 4 个字").max(80, "标题最多 80 个字"),
  summary: z
    .string()
    .trim()
    .min(10, "请用一两句话描述资料内容")
    .max(300, "描述最多 300 个字"),
  body: z.string().trim().max(20000, "正文最多 20000 字").optional(),
  courseName: z.string().trim().max(60, "课程名最多 60 个字").optional(),
  categoryName: z.string().trim().max(40, "分类最多 40 个字").optional(),
  tags: z.string().trim().max(200, "标签最多 200 个字符").optional(),
  resourceType: z.string().trim().max(40, "资料类型最多 40 个字").optional(),
  license: z.enum(LICENSES),
  priceMode: z.enum(["free", "paid"]),
  priceYuan: z.string().trim().optional(),
  contact: z.string().trim().max(200, "联系方式最多 200 个字").optional(),
  externalUrl: z.string().trim().max(500).optional(),
  coverImageUrl: z.string().trim().max(500).optional(),
  // 实物挂牌属性（kind = GOODS）
  goodsCondition: z.enum(GOODS_CONDITIONS).optional(),
  tradeMethod: z.enum(TRADE_METHODS).optional(),
  location: z.string().trim().max(80, "地点最多 80 个字").optional(),
  stock: z.coerce.number().int().min(1, "库存至少 1 件").max(MAX_STOCK, `库存最多 ${MAX_STOCK} 件`).optional(),
  shippingFeeYuan: z.string().trim().optional(),
});

function splitTags(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw.split(/[,，;；、]+/)) {
    const name = item.trim().replace(/^#/, "").slice(0, 16);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    result.push(name);
    if (result.length >= 8) break;
  }
  return result;
}

async function uniqueCourseSlug(name: string): Promise<string> {
  const base = slugify(name, 60) || `course-${shortId(4)}`;
  let candidate = base;
  for (let i = 0; i < 5; i += 1) {
    const exists = await prisma.course.findUnique({ where: { slug: candidate } });
    if (!exists) return candidate;
    candidate = `${base}-${shortId(4)}`;
  }
  return `${base}-${shortId(8)}`;
}

async function uniqueCategorySlug(name: string): Promise<string> {
  const base = slugify(name, 40) || `category-${shortId(4)}`;
  let candidate = base;
  for (let i = 0; i < 5; i += 1) {
    const exists = await prisma.category.findUnique({ where: { slug: candidate } });
    if (!exists) return candidate;
    candidate = `${base}-${shortId(4)}`;
  }
  return `${base}-${shortId(8)}`;
}

async function uniquePostSlug(title: string): Promise<string> {
  for (let i = 0; i < 6; i += 1) {
    const candidate = buildSlug(title);
    const exists = await prisma.post.findUnique({ where: { slug: candidate } });
    if (!exists) return candidate;
  }
  return buildSlug(title, shortId(10));
}

async function findOrCreateCourse(name: string | undefined) {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;

  const existing = await prisma.course.findUnique({ where: { name: trimmed } });
  if (existing) return existing;

  try {
    return await prisma.course.create({
      data: {
        name: trimmed,
        slug: await uniqueCourseSlug(trimmed),
        summary: `${trimmed} 的课程资料与学习经验`,
      },
    });
  } catch {
    // 并发发布同一门课时，另一个请求可能刚创建成功；先复用，再退化为随机 slug。
    const concurrent = await prisma.course.findUnique({ where: { name: trimmed } });
    if (concurrent) return concurrent;
    const base = slugify(trimmed, 60) || "course";
    return prisma.course.create({
      data: {
        name: trimmed,
        slug: `${base}-${shortId(8)}`,
        summary: `${trimmed} 的课程资料与学习经验`,
      },
    });
  }
}

async function findOrCreateCategory(name: string | undefined) {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;

  const existing = await prisma.category.findFirst({ where: { name: trimmed } });
  if (existing) return existing;

  return prisma.category.create({
    data: {
      name: trimmed,
      slug: await uniqueCategorySlug(trimmed),
    },
  });
}

function normalizeResourceType(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const known = RESOURCE_TYPES.find(
    (type) => type === trimmed || RESOURCE_TYPE_LABEL[type] === trimmed,
  );
  return known ?? trimmed;
}

async function findOrCreateTags(names: string[]) {
  if (names.length === 0) return [];

  // 常见情况是标签已存在：一次 IN 查询替代逐个 findUnique。
  const existing = await prisma.tag.findMany({
    where: { name: { in: names } },
    select: { id: true, name: true },
  });
  const byName = new Map(existing.map((tag) => [tag.name, tag.id]));

  for (const name of names) {
    if (byName.has(name)) continue;
    // 新标签直接写基础 slug；只有 slug 冲突时才探测/加随机后缀，省掉一次预查询。
    const base = slugify(name, 32) || `tag-${shortId(4)}`;
    try {
      const created = await prisma.tag.create({ data: { name, slug: base } });
      byName.set(name, created.id);
    } catch {
      const fallback = await prisma.tag.findUnique({ where: { name } });
      if (fallback) {
        byName.set(name, fallback.id);
        continue;
      }
      const created = await prisma.tag.create({
        data: { name, slug: `${base}-${shortId(8)}` },
      });
      byName.set(name, created.id);
    }
  }

  return names.map((name) => byName.get(name)!);
}

function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    "size" in value &&
    "arrayBuffer" in value &&
    typeof value.arrayBuffer === "function"
  );
}

export async function createPostAction(
  _previous: PublishState,
  formData: FormData,
): Promise<PublishState> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { error: "登录状态已失效，请重新登录后再发布。" };
    }
  const parsed = schema.safeParse({
    kind: formData.get("kind"),
    title: formData.get("title"),
    summary: formData.get("summary"),
    body: formData.get("body") ?? "",
    courseName: formData.get("courseName") ?? "",
    categoryName: formData.get("categoryName") ?? "",
    tags: formData.get("tags") ?? "",
    resourceType: normalizeResourceType(String(formData.get("resourceType") ?? "")),
    license: formData.get("license"),
    priceMode: formData.get("priceMode") ?? "free",
    priceYuan: formData.get("priceYuan") ?? "",
    contact: formData.get("contact") ?? "",
    externalUrl: formData.get("externalUrl") ?? "",
    coverImageUrl: formData.get("coverImageUrl") ?? "",
    goodsCondition: formData.get("goodsCondition") || undefined,
    tradeMethod: formData.get("tradeMethod") || undefined,
    location: formData.get("location") ?? "",
    stock: formData.get("stock") || undefined,
    shippingFeeYuan: formData.get("shippingFeeYuan") ?? "",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { fieldErrors };
  }

  const data = parsed.data;
  let priceCents = 0;
  let contact: string | null = null;

  if (data.priceMode === "paid") {
    const yuan = Number(data.priceYuan);
    if (!Number.isFinite(yuan) || yuan <= 0) {
      return { fieldErrors: { priceYuan: "请输入有效的价格" } };
    }
    priceCents = Math.round(yuan * 100);
    if (priceCents < PRICE_MIN_CENTS || priceCents > PRICE_MAX_CENTS) {
      return { fieldErrors: { priceYuan: "有偿资料价格范围为 ¥1 - ¥200" } };
    }
    if (!data.contact?.trim()) {
      return { fieldErrors: { contact: "有偿资料需要填写联系方式" } };
    }
    contact = data.contact.trim();
  }

  let externalUrl: string | null = null;
  if (data.externalUrl) {
    try {
      const url = new URL(data.externalUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return { fieldErrors: { externalUrl: "只支持 http / https 链接" } };
      }
      externalUrl = url.toString();
    } catch {
      return { fieldErrors: { externalUrl: "链接格式不正确" } };
    }
  }

  let coverImageUrl: string | null = null;
  if (data.coverImageUrl) {
    try {
      const url = new URL(data.coverImageUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return { fieldErrors: { coverImageUrl: "封面图只支持 http / https 链接" } };
      }
      coverImageUrl = url.toString();
    } catch {
      return { fieldErrors: { coverImageUrl: "封面图链接格式不正确" } };
    }
  }

  const fileValue = formData.get("file");
  if (isUploadedFile(fileValue) && fileValue.size > 0) {
    return { fieldErrors: { file: "文件上传暂时关闭，请填写外部链接" } };
  }

  if (data.kind === "RESOURCE" && !externalUrl) {
    return { fieldErrors: { externalUrl: "资料挂牌请填写外部链接" } };
  }
  if (data.kind === "RESOURCE" && !data.resourceType) {
    return { fieldErrors: { resourceType: "请填写资料类型" } };
  }

  // 实物挂牌：成色 / 交易方式 / 地点必填，库存与运费有区间约束。
  let goodsCondition: string | null = null;
  let location: string | null = null;
  let tradeMethod: string | null = null;
  let stock = 1;
  let shippingFeeCents = 0;

  if (data.kind === "GOODS") {
    if (!data.goodsCondition) {
      return { fieldErrors: { goodsCondition: "请选择实物成色" } };
    }
    if (!data.tradeMethod) {
      return { fieldErrors: { tradeMethod: "请选择交易方式" } };
    }
    if (!data.location?.trim()) {
      return { fieldErrors: { location: "请填写自提 / 发货地点" } };
    }

    goodsCondition = data.goodsCondition;
    tradeMethod = data.tradeMethod;
    location = data.location.trim();
    stock = data.stock ?? 1;

    const shippingYuan = data.shippingFeeYuan ? Number(data.shippingFeeYuan) : 0;
    if (!Number.isFinite(shippingYuan) || shippingYuan < 0) {
      return { fieldErrors: { shippingFeeYuan: "运费不能为负数" } };
    }
    shippingFeeCents = Math.round(shippingYuan * 100);
    if (shippingFeeCents > MAX_SHIPPING_FEE_CENTS) {
      return { fieldErrors: { shippingFeeYuan: "运费最多 ¥100" } };
    }
  }


  // 课程、分类、标签、slug 互不依赖，一次并发把写入前的往返压到一轮。
  const tags = splitTags(data.tags);
  const [category, course, tagIds, slug] = await Promise.all([
    findOrCreateCategory(data.categoryName),
    findOrCreateCourse(data.courseName),
    findOrCreateTags(tags),
    uniquePostSlug(data.title),
  ]);

  const postId = randomUUID();
  const now = new Date().toISOString();
  const postParams = [
    postId,
    slug,
    data.kind,
    data.kind === "WANTED" ? "WANT" : "SELL",
    data.title,
    data.summary,
    data.body?.trim() || null,
    user.id,
    course?.id ?? null,
    category?.id ?? null,
    data.kind === "RESOURCE" ? data.resourceType : null,
    data.license,
    priceCents,
    contact,
    externalUrl,
    coverImageUrl,
    goodsCondition,
    location,
    tradeMethod,
    stock,
    shippingFeeCents,
    now,
    now,
  ];
  const statements = [
    {
      sql: `INSERT INTO "Post" (
              "id", "slug", "seq", "kind", "direction", "title", "summary", "body", "authorId",
              "courseId", "categoryId", "resourceType", "license", "priceCents", "contact",
              "externalUrl", "coverImageUrl", "goodsCondition", "location", "tradeMethod",
              "stock", "shippingFeeCents", "createdAt", "updatedAt"
            )
            SELECT ?, ?, COALESCE(MAX("seq"), 0) + 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            FROM "Post"`,
      params: postParams,
    },
    ...tagIds.map((tagId) => ({
      sql: 'INSERT INTO "PostTag" ("postId", "tagId") SELECT ?, ? WHERE changes() = 1',
      params: [postId, tagId],
    })),
  ];

  const results = await runAtomicSqlBatch(statements);
  if (results[0] !== 1) {
    throw new Error("POST_NOT_CREATED");
  }
  revalidatePath(MARKET_PATH);
  revalidatePath("/publish");
  return { ok: true, slug };
  } catch (error) {
    console.error("[createPostAction]", error);
    return {
      error: "发布失败，请稍后再试。你的填写内容已保留，可以直接重试。",
    };
  }
}
export async function ownerTogglePostTakedownAction(postId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "请先登录" };

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      slug: true,
      status: true,
      moderationNote: true,
      author: { select: { username: true } },
    },
  });

  if (!post) return { error: "挂牌不存在" };
  if (post.authorId !== user.id) {
    return { error: "无权操作此挂牌" };
  }

  // 只允许作者在「公开」与「自己下架」之间切换；管理员下架、已删除的挂牌不走这个入口。
  const where = ownerTakedownUpdateWhere(post, user.id);
  if (!where) {
    return {
      error:
        post.status === "REMOVED"
          ? "已删除的挂牌不能重新上架"
          : "此挂牌由管理员下架，请联系管理员处理",
    };
  }
  const nextStatus = post.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED";

  const updated = await prisma.post.updateMany({
    where,
    data: {
      status: nextStatus,
      hiddenAt: nextStatus === "HIDDEN" ? new Date() : null,
    },
  });
  if (updated.count !== 1) return { error: "挂牌状态已变化，请刷新后重试" };

  revalidatePath(MARKET_PATH);
  revalidatePath(`/u/${user.username}`);
  revalidatePath(postHref(post));
  return { ok: true, status: nextStatus };
}
