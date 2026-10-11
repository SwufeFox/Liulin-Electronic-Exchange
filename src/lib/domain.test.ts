import { describe, expect, test } from "bun:test";
import { isDeliveryType } from "./domain";

describe("isDeliveryType", () => {
  test("accepts only server supported delivery enum values", () => {
    expect(isDeliveryType("MEETUP")).toBe(true);
    expect(isDeliveryType("DOWNLOAD")).toBe(true);
    expect(isDeliveryType("DROP_TABLE")).toBe(false);
    expect(isDeliveryType("")).toBe(false);
  });
});
