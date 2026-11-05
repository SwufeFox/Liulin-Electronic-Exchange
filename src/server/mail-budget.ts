import { runAtomicSqlBatch } from "@/lib/db";
import { env } from "@/lib/env";
import { buildDailyBudgetStatement } from "@/lib/daily-budget";
import { EmailBudgetExceededError } from "@/lib/mail-errors";

/** 两种邮件通道共用持久化额度；发送失败也不退还，避免反复重试突破预算。 */
export async function reserveEmailBudget(now: Date = new Date()): Promise<void> {
  const statement = buildDailyBudgetStatement("email", env.dailyEmailLimit, now);
  if (!statement) throw new EmailBudgetExceededError();
  const [changes] = await runAtomicSqlBatch([statement]);
  if (changes !== 1) throw new EmailBudgetExceededError();
}
