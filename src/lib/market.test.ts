import { describe, expect, test } from "bun:test";
import { makerTier } from "./market";

describe("makerTier", () => {
  test("按贡献度返回等级", () => {
    expect(makerTier(0).key).toBe("observer");
    expect(makerTier(30).key).toBe("quotemaker");
    expect(makerTier(150).key).toBe("marketmaker");
    expect(makerTier(600).key).toBe("chief");
  });
});