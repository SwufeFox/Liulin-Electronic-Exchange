import { describe, expect, test } from "bun:test";
import { buildDailyBudgetStatement, parseDailyEmailLimit, reserveD1DailyBudget } from "./daily-budget";

describe("每日预算配置", () => {
  test("仅未配置使用 100，合法正整数可调整", () => {
    expect(parseDailyEmailLimit(undefined)).toBe(100);
    expect(parseDailyEmailLimit("25")).toBe(25);
    expect(parseDailyEmailLimit("200")).toBe(200);
  });

  test("非法或零额度 fail-closed", () => {
    for (const input of ["", " ", "0", "-1", "1.5", "NaN", "Infinity", "100abc", "0x64", "1e2", "9007199254740992"]) {
      expect(parseDailyEmailLimit(input)).toBe(0);
    }
  });
});

describe("每日预算 statement", () => {
  test("日期使用 UTC，key 不含日期", () => {
    const statement = buildDailyBudgetStatement("email", 100, new Date("2026-10-24T00:30:00+08:00"));
    expect(statement?.params).toEqual(["email", "2026-10-23", 100]);
  });

  test("拒绝未验证的限额、任意 key 及无效时间，且不访问 D1", async () => {
    const db = { prepare() { throw new Error("不得查询数据库"); } };
    for (const limit of [0, -1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1, "100" as unknown as number]) {
      expect(buildDailyBudgetStatement("email", limit)).toBeNull();
      expect(await reserveD1DailyBudget(db, "email", limit)).toBe(false);
    }
    expect(buildDailyBudgetStatement("user:123" as "email", 100)).toBeNull();
    expect(buildDailyBudgetStatement("email", 100, new Date(NaN))).toBeNull();
  });

  test("D1 故障不会被误认为成功预留", async () => {
    const db = { prepare() { throw new Error("D1 unavailable"); } };
    await expect(reserveD1DailyBudget(db, "email", 100)).rejects.toThrow("D1 unavailable");
  });
});
