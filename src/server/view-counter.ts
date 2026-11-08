import { runAtomicSqlBatch } from "@/lib/db";

const VIEW_DEDUPLICATION_MS = 30 * 60 * 1000;
const VIEW_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** 每次最多清理 100 条过期记录；调用频率由路由层节流。 */
export async function cleanupPostViews(publishedPostId: string, now = Date.now()) {
  const [deleted] = await runAtomicSqlBatch([{
    sql: `DELETE FROM "PostView"
          WHERE EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = 'PUBLISHED')
            AND ("postId", "visitorHash") IN (
              SELECT "postId", "visitorHash" FROM "PostView"
              WHERE "createdAt" < ? ORDER BY "createdAt" LIMIT 100
            )`,
    params: [publishedPostId, new Date(now - VIEW_RETENTION_MS).toISOString()],
  }]);
  return deleted;
}

/** 同一访客 30 分钟内只计一次；去重和计数在同一原子批次内完成。 */
export async function incrementPostView(postId: string, visitorHash: string) {
  const [counted] = await incrementPostViews([{ postId, visitorHash }]);
  return counted === true;
}

/**
 * 批量计数：一次 beacon 最多 25 条浏览记录。
 * 逐条调用会把每个 id 变成一次独立事务；这里把每条的
 * 「插入 + 计数」按顺序交错，仍用 changes() 保证只对真正写入的记录加一。
 */
export async function incrementPostViews(
  entries: ReadonlyArray<{ postId: string; visitorHash: string }>,
) {
  if (entries.length === 0) return [];

  const now = Date.now();
  const timestamp = new Date(now).toISOString();
  const cutoff = new Date(now - VIEW_DEDUPLICATION_MS).toISOString();
  const statements = entries.flatMap(({ postId, visitorHash }) => [
    {
      sql: 'INSERT INTO "PostView" ("postId", "visitorHash", "createdAt") SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM "Post" WHERE "id" = ? AND "status" = ?) ON CONFLICT ("postId", "visitorHash") DO UPDATE SET "createdAt" = excluded."createdAt" WHERE "PostView"."createdAt" <= ?',
      params: [postId, visitorHash, timestamp, postId, "PUBLISHED", cutoff],
    },
    {
      sql: 'UPDATE "Post" SET "viewCount" = "viewCount" + 1, "updatedAt" = ? WHERE "id" = ? AND "status" = ? AND changes() = 1 AND EXISTS (SELECT 1 FROM "PostView" WHERE "postId" = ? AND "visitorHash" = ? AND "createdAt" = ?)',
      params: [timestamp, postId, "PUBLISHED", postId, visitorHash, timestamp],
    },
  ]);

  const changes = await runAtomicSqlBatch(statements);
  return entries.map((_, index) => changes[index * 2 + 1] === 1);
}
