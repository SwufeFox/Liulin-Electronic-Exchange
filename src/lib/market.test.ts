import { describe, expect, test } from "bun:test";
import { heatScore, makerTier } from "./market";

describe("heatScore", () => {
  test("下载权重高于浏览", () => {
    const base = {
      viewCount: 0,
      downloadCount: 0,
      likeCount: 0,
      favoriteCount: 0,
      commentCount: 0,
      createdAt: new Date(),
    };
    expect(heatScore({ ...base, downloadCount: 1 })).toBeGreaterThan(
      heatScore({ ...base, viewCount: 1 }),
    );
  });
});

describe("makerTier", () => {
  test("按贡献度返回等级", () => {
    expect(makerTier(0).key).toBe("observer");
    expect(makerTier(30).key).toBe("quotemaker");
    expect(makerTier(150).key).toBe("marketmaker");
    expect(makerTier(600).key).toBe("chief");
  });
});