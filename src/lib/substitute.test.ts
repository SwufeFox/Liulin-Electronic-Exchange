import { describe, expect, test } from "bun:test";
import {
  addSubstituteDays,
  isValidSubstituteDate,
  canTakeSubstituteOrder,
  findSubstituteSlot,
  formatSubstituteDate,
  formatSubstitutePrice,
  formatSubstituteSpread,
  getSubstituteSlotSummary,
  getSubstituteSlots,
  getSubstituteTradingDays,
  substituteDateKey,
  substituteSpreadCents,
  substituteTotalCents,
} from "./substitute";

describe("isValidSubstituteDate", () => {
  test("accepts real calendar dates and rejects malformed or impossible dates", () => {
    expect(isValidSubstituteDate("2024-02-29")).toBe(true);
    expect(isValidSubstituteDate("2025-02-29")).toBe(false);
    expect(isValidSubstituteDate("2025-13-01")).toBe(false);
    expect(isValidSubstituteDate("2025-2-01")).toBe(false);
  });
});


describe("getSubstituteSlots", () => {
  test("按上午 4 节、下午 5 节、晚上 3 节生成 15 个连续时段", () => {
    const slots = getSubstituteSlots();
    expect(slots).toHaveLength(15);
    expect(slots.every((slot) => slot.periods === 2 || slot.periods === 3)).toBe(true);
  });

  test("每个时段不跨越早午晚边界", () => {
    const summary = getSubstituteSlotSummary();
    expect(summary).toEqual([
      { key: "MORNING", label: "上午", count: 4, combinations: 5 },
      { key: "AFTERNOON", label: "下午", count: 5, combinations: 7 },
      { key: "EVENING", label: "晚上", count: 3, combinations: 3 },
    ]);
    expect(getSubstituteSlots().some((slot) => slot.start > slot.end)).toBe(false);
  });

  test("时段 id 保持兼容，展示使用全日第 1–12 节", () => {
    expect(findSubstituteSlot("afternoon-2-4")?.label).toBe("下午第 6-8 节");
    expect(findSubstituteSlot("evening-1-3")?.ticker).toBe("10-12");
    expect(findSubstituteSlot(null)).toBeNull();
  });
});

describe("代课报价", () => {
  test("免费代课显示为人情", () => {
    expect(formatSubstitutePrice(0)).toBe("人情");
    expect(formatSubstitutePrice(5000)).toBe("¥50");
    expect(formatSubstitutePrice(4550)).toBe("¥45.50");
  });

  test("总报酬按节数放大", () => {
    expect(substituteTotalCents(5000, 3)).toBe(15000);
    expect(substituteTotalCents(0, 2)).toBe(0);
  });

  test("价差只有在两侧都有报价时才存在", () => {
    expect(substituteSpreadCents(null, 3000)).toBeNull();
    expect(substituteSpreadCents(5000, null)).toBeNull();
    expect(substituteSpreadCents(5000, 4000)).toBe(1000);
    expect(substituteSpreadCents(3000, 4000)).toBe(-1000);
  });

  test("价差可以是 0 或负数，不能当成「人情」", () => {
    expect(formatSubstituteSpread(null)).toBe("—");
    expect(formatSubstituteSpread(0)).toBe("¥0");
    expect(formatSubstituteSpread(1000)).toBe("¥10");
    expect(formatSubstituteSpread(-1000)).toBe("-¥10");
    expect(formatSubstituteSpread(550)).toBe("¥5.50");
  });

  test("吃单判定：求代课出价高于等于卖方要价，接代课要价低于等于买方出价", () => {
    // SEEK: 买方出价 >= 卖方要价
    expect(canTakeSubstituteOrder("SEEK", 5300, 0)).toBe(true); // 53元吃0元人情单
    expect(canTakeSubstituteOrder("SEEK", 5000, 5000)).toBe(true); // 平价撮合
    expect(canTakeSubstituteOrder("SEEK", 4000, 5000)).toBe(false); // 出价不够
    expect(canTakeSubstituteOrder("SEEK", 5300, null)).toBe(false); // 无对手单

    // TAKE: 卖方要价 <= 买方出价
    expect(canTakeSubstituteOrder("TAKE", 5000, 5300)).toBe(true); // 50元要价吃53元买单
    expect(canTakeSubstituteOrder("TAKE", 5300, 5300)).toBe(true); // 平价撮合
    expect(canTakeSubstituteOrder("TAKE", 0, 5300)).toBe(true); // 人情要价吃53元买单
    expect(canTakeSubstituteOrder("TAKE", 6000, 5300)).toBe(false); // 要价过高无法吃单
    expect(canTakeSubstituteOrder("TAKE", 5000, null)).toBe(false); // 无对手单
  });
});

describe("交易日", () => {
  test("按 UTC+8 取自然日，并可加减天数", () => {
    expect(substituteDateKey(new Date("2026-03-01T00:30:00.000Z"))).toBe("2026-03-01");
    expect(addSubstituteDays("2026-03-01", 1)).toBe("2026-03-02");
    expect(addSubstituteDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  test("今天与明天用中文标签，其余带星期", () => {
    expect(formatSubstituteDate("2026-03-01", "2026-03-01")).toBe("今天");
    expect(formatSubstituteDate("2026-03-02", "2026-03-01")).toBe("明天");
    expect(formatSubstituteDate("2026-03-04", "2026-03-01")).toBe("周三 03-04");
  });

  test("默认给出未来 7 个交易日", () => {
    const days = getSubstituteTradingDays(7, "2026-03-01");
    expect(days).toHaveLength(7);
    expect(days[0]!.key).toBe("2026-03-01");
    expect(days[6]!.key).toBe("2026-03-07");
  });
});
