-- 固定预算行按 UTC 日期原地复用，不累计每日历史行。
CREATE TABLE IF NOT EXISTS "DailyBudget" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "day" TEXT NOT NULL,
  "used" INTEGER NOT NULL
);
