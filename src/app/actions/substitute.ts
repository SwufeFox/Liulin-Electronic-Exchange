"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { SUB_SIDES, findSubstituteSlot, substituteDateKey } from "@/lib/substitute";
import { createSubstituteQuote, withdrawSubstituteQuote } from "@/server/substitute";

export type SubstituteState = {
  ok?: true;
  error?: string;
  slug?: string;
};

const PRICE_MAX_CENTS = 100_000; // ¥1000 / 节

const priceYuanSchema = z.string().trim()
  .min(1, "请输入每节报酬，0 元也可以。")
  .refine((value) => !value.startsWith("-"), "每节报酬不能为负数，请输入 0–1000 的整数。")
  .regex(/^\d+$/, "每节报酬只接受整数元，不支持小数，请输入 0–1000 的整数。")
  .refine((value) => Number(value) <= PRICE_MAX_CENTS / 100, "每节报酬不能超过 1000 元。")
  .transform((value) => Number(value) * 100);
const quoteSchema = z.object({
  side: z.enum(SUB_SIDES),
  slotId: z.string().trim().min(1, "请选择一个代课时段"),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式不正确")
    .refine((value) => value >= substituteDateKey(new Date()), "只能发布今天或之后的代课"),
  priceCents: z.coerce
    .number()
    .int("价格必须是整数分")
    .min(0, "价格不能为负")
    .max(PRICE_MAX_CENTS, "单节报酬过高"),
  stock: z.coerce.number().int().min(1, "名额至少 1").max(99, "名额最多 99"),
  title: z.string().trim().max(60, "标题最多 60 个字").optional(),
  summary: z.string().trim().max(120, "摘要最多 120 个字").optional(),
  body: z.string().trim().max(2000, "说明最多 2000 个字").optional(),
  contact: z.string().trim().max(80, "联系方式最多 80 个字").optional(),
});

export async function createSubstituteAction(
  _previous: SubstituteState,
  formData: FormData,
): Promise<SubstituteState> {
  const user = await getCurrentUser();
  if (!user) return { error: "请先登录后再发布代课报价。" };
  const price = priceYuanSchema.safeParse(formData.get("priceYuan") ?? "");
  if (!price.success) return { error: price.error.issues[0]?.message ?? "请填写有效的整数报价。" };

  const parsed = quoteSchema.safeParse({
    side: String(formData.get("side") ?? "SEEK"),
    slotId: String(formData.get("slotId") ?? ""),
    date: String(formData.get("date") ?? ""),
    priceCents: price.data,
    stock: formData.get("stock") ?? 1,
    title: formData.get("title") ? String(formData.get("title")) : undefined,
    summary: formData.get("summary") ? String(formData.get("summary")) : undefined,
    body: formData.get("body") ? String(formData.get("body")) : undefined,
    contact: formData.get("contact") ? String(formData.get("contact")) : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "表单填写有误。" };
  }

  const slot = findSubstituteSlot(parsed.data.slotId);
  if (!slot) return { error: "请选择一个有效的代课时段。" };

  const result = await createSubstituteQuote({ authorId: user.id, ...parsed.data });
  if (!result.ok) return { error: result.error };

  revalidatePath("/substitute");
  return { ok: true, slug: result.slug };
}

export async function withdrawSubstituteAction(
  _previous: SubstituteState,
  formData: FormData,
): Promise<SubstituteState> {
  const user = await getCurrentUser();
  if (!user) return { error: "请先登录。" };

  const postId = String(formData.get("postId") ?? "");
  if (!postId) return { error: "缺少报价标识。" };

  const result = await withdrawSubstituteQuote(postId, user.id);
  if (!result.ok) return { error: result.error };

  revalidatePath("/substitute");
  return { ok: true };
}
