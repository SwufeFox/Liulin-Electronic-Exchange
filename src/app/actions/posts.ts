"use server";

import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma, runAtomicSqlBatch } from "@/lib/db";
import { env } from "@/lib/env";
import { deleteStoredFile, saveStoredFile } from "@/lib/object-storage";
import { getCurrentUser } from "@/lib/auth";
import { buildSlug, shortId, slugify } from "@/lib/slug";
import { MARKET_PATH } from "@/lib/post-links";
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

const ALLOWED_EXTENSIONS = new Set([
  "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "csv", "txt", "md",
  "zip", "png", "jpg", "jpeg", "webp", "gif", "ipynb", "py", "r", "do",
  "js", "ts", "tsx", "jsx", "sql", "json", "yaml", "yml", "xml",
]);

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

async function uniqueTagSlug(name: string): Promise<string> {
  const base = slugify(name, 32) || `tag-${shortId(4)}`;
  let candidate = base;
  for (let i = 0; i < 5; i += 1) {
    const exists = await prisma.tag.findUnique({ where: { slug: candidate } });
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

  return prisma.course.create({
    data: {
      name: trimmed,
      slug: await uniqueCourseSlug(trimmed),
      summary: `${trimmed} 的课程资料与学习经验`,
    },
  });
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
  const ids: string[] = [];
  for (const name of names) {
    let tag = await prisma.tag.findUnique({ where: { name } });
    if (!tag) {
      tag = await prisma.tag.create({
        data: { name, slug: await uniqueTagSlug(name) },
      });
    }
    ids.push(tag.id);
  }
  return ids;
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
  const file =
    data.kind === "RESOURCE" && isUploadedFile(fileValue) && fileValue.size > 0
      ? fileValue
      : null;

  if (data.kind === "RESOURCE" && !externalUrl && !file) {
    return { fieldErrors: { file: "资料挂牌至少需要上传一个文件或填写外部链接" } };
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

  let fileBuffer: Buffer | null = null;
  let storedFileName = "";
  let storageKey = "";
  let mimeType = "application/octet-stream";

  if (file) {
    if (file.size > env.maxUploadBytes) {
      return { fieldErrors: { file: `单个文件不能超过 ${Math.round(env.maxUploadBytes / 1024 / 1024)}MB` } };
    }

    storedFileName = path.basename(file.name || "upload").replace(/[\\/:*?"<>|]/g, "-");
    const extension = path.extname(storedFileName).slice(1).toLowerCase();
    if (!extension || !ALLOWED_EXTENSIONS.has(extension)) {
      return {
        fieldErrors: {
          file: `不支持 .${extension || "未知"} 文件。支持：PDF、Office、Markdown、图片、压缩包和常见代码文件。`,
        },
      };
    }

    mimeType = file.type || "application/octet-stream";
    storageKey = `${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, "0")}/${shortId(10)}-${storedFileName}`;
    fileBuffer = Buffer.from(await file.arrayBuffer());
  }

  const category = await findOrCreateCategory(data.categoryName);
  const course = await findOrCreateCourse(data.courseName);
  const tags = splitTags(data.tags);
  const tagIds = await findOrCreateTags(tags);
  const slug = await uniquePostSlug(data.title);

  const postId = randomUUID();
  const now = new Date().toISOString();
  const postParams = [
    postId,
    slug,
    data.kind,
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
              "id", "slug", "seq", "kind", "title", "summary", "body", "authorId",
              "courseId", "categoryId", "resourceType", "license", "priceCents", "contact",
              "externalUrl", "coverImageUrl", "goodsCondition", "location", "tradeMethod",
              "stock", "shippingFeeCents", "createdAt", "updatedAt"
            )
            SELECT ?, ?, COALESCE(MAX("seq"), 0) + 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            FROM "Post"`,
      params: postParams,
    },
    ...tagIds.map((tagId) => ({
      sql: 'INSERT INTO "PostTag" ("postId", "tagId") SELECT ?, ? WHERE changes() = 1',
      params: [postId, tagId],
    })),
    ...(file && fileBuffer
      ? [{
          sql: `INSERT INTO "Asset" (
                  "id", "postId", "fileName", "storageKey", "mimeType", "sizeBytes", "checksum"
                ) SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1`,
          params: [
            randomUUID(),
            postId,
            storedFileName,
            storageKey,
            mimeType,
            fileBuffer.length,
            createHash("sha256").update(fileBuffer).digest("hex"),
          ],
        }]
      : []),
  ];

  const results = await runAtomicSqlBatch(statements);
  if (results[0] !== 1) {
    throw new Error("POST_NOT_CREATED");
  }
  const post = { id: postId, slug, kind: data.kind };


  if (file && fileBuffer) {
    try {
      await saveStoredFile(storageKey, fileBuffer);
    } catch {
      await prisma.post.delete({ where: { id: post.id } }).catch(() => {});
      await deleteStoredFile(storageKey).catch(() => undefined);
      return { error: "文件保存失败，请重试或改用外部链接。" };
    }
  }

  revalidatePath(MARKET_PATH);
  revalidatePath("/publish");
  return { ok: true, slug: post.slug };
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
  if (post.authorId !== user.id && user.role !== "ADMIN") {
    return { error: "无权操作此挂牌" };
  }

  const isOwner = post.authorId === user.id && user.role !== "ADMIN";
  const nextStatus = post.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED";
  const where = isOwner
    ? ownerTakedownUpdateWhere(post, user.id)
    : { id: postId, status: post.status };
  if (!where) return { error: "此挂牌当前状态不可由所有者恢复" };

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
  revalidatePath(`/post/${post.slug}`);
  return { ok: true, status: nextStatus };
}
