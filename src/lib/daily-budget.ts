/** 固定预算行每日原地归零，不将日期或请求信息放入 key。 */
export type DailyBudgetKey = "email" | "dynamic" | "mutation";

/** 每日邮件额度用尽；调用方返回中文提示，不记录为异常。 */
export class EmailBudgetExceededError extends Error {
  constructor() {
    super("今日邮件发送额度已用尽，请明天再试。");
    this.name = "EmailBudgetExceededError";
  }
}

export type DailyBudgetStatement = { sql: string; params: (string | number)[] };

export type DailyBudgetD1Database = {
  prepare(sql: string): {
    bind(...params: (string | number)[]): {
      run(): Promise<{ meta: { changes: number } }>;
    };
  };
};

/** 只有未配置时使用默认值；空值、非法值及 0 一律关闭对应功能。 */
export function parseDailyLimit(value: string | undefined, defaultLimit: number): number {
  if (value === undefined) return defaultLimit;
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return 0;
  const limit = Number(value);
  return Number.isSafeInteger(limit) && limit > 0 ? limit : 0;
}

export function parseDailyEmailLimit(value: string | undefined): number {
  return parseDailyLimit(value, 100);
}

/** 只接受已验证的正整数；0 或任何非法输入均拒绝，不执行 SQL。 */
export function buildDailyBudgetStatement(
  key: DailyBudgetKey,
  limit: number,
  now: Date = new Date(),
): DailyBudgetStatement | null {
  if (!["email", "dynamic", "mutation"].includes(key)) return null;
  if (!Number.isSafeInteger(limit) || limit <= 0 || !Number.isFinite(now.getTime())) return null;
  const day = now.toISOString().slice(0, 10);
  return {
    sql: `INSERT INTO "DailyBudget" ("key", "day", "used") VALUES (?, ?, 1)
      ON CONFLICT("key") DO UPDATE SET
        "day" = excluded."day",
        "used" = CASE WHEN "DailyBudget"."day" < excluded."day" THEN 1 ELSE "DailyBudget"."used" + 1 END
      WHERE "DailyBudget"."day" < excluded."day"
        OR ("DailyBudget"."day" = excluded."day" AND "DailyBudget"."used" < ?)`,
    params: [key, day, limit],
  };
}

/** 单条条件 UPSERT 原子预留；存储故障交给调用方处理，绝不放行。 */
export async function reserveD1DailyBudget(
  db: DailyBudgetD1Database,
  key: DailyBudgetKey,
  limit: number,
  now: Date = new Date(),
): Promise<boolean> {
  const statement = buildDailyBudgetStatement(key, limit, now);
  if (!statement) return false;
  const result = await db.prepare(statement.sql).bind(...statement.params).run();
  return result.meta.changes === 1;
}
