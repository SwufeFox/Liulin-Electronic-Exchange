import { describe, expect, test } from "bun:test";
import { formatBytes, formatCount, formatPostNo, formatPrice, statDateKey } from "./format";

describe("formatPrice", () => {
  test("免费资料显示免费", () => {
    expect(formatPrice(0)).toBe("免费");
  });
  test("整数人民币不显示小数", () => {
    expect(formatPrice(200)).toBe("¥2");
  });
  test("带角分显示两位小数", () => {
    expect(formatPrice(250)).toBe("¥2.50");
  });
});

describe("formatCount", () => {
  test("一万以下保留精确值", () => {
    expect(formatCount(9999)).toBe("9999");
  });
  test("一万以上使用万", () => {
    expect(formatCount(12000)).toBe("1.2万");
  });
});

describe("formatBytes", () => {
  test("KB 与 MB", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});

describe("formatPostNo", () => {
  test("补零到 5 位", () => {
    expect(formatPostNo(1)).toBe("#00001");
    expect(formatPostNo(2481)).toBe("#02481");
  });
  test("超过 5 位不截断", () => {
    expect(formatPostNo(123456)).toBe("#123456");
  });
  test("非法编号给出占位符", () => {
    expect(formatPostNo(0)).toBe("#-----");
    expect(formatPostNo(-3)).toBe("#-----");
    expect(formatPostNo(Number.NaN)).toBe("#-----");
  });
});

describe("statDateKey", () => {
  test("按 UTC+8 自然日生成日期键", () => {
    const date = new Date("2026-03-01T00:30:00.000Z");
    expect(statDateKey(date)).toBe("2026-03-01");
  });
});