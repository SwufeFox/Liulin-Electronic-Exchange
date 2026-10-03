import { z } from "zod";
import {
  MAX_POST_VIEWS_PER_REQUEST,
  MAX_VIEW_BATCH_BODY_LENGTH,
} from "./view-batch-contract";

const viewBatchSchema = z
  .object({
    ids: z
      .array(z.string().min(1).max(128))
      .min(1)
      .max(MAX_POST_VIEWS_PER_REQUEST),
  })
  .strict();

/** 校验浏览器批量上报，并移除重复 id，避免重复数据库事务。 */
export function parsePostViewBatch(body: string): string[] | null {
  if (body.length > MAX_VIEW_BATCH_BODY_LENGTH) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return null;
  }

  const parsed = viewBatchSchema.safeParse(payload);
  if (!parsed.success) return null;
  return [...new Set(parsed.data.ids)];
}
