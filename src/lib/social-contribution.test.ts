import { describe, expect, test } from "bun:test";
import { contributionDelta } from "./social-contribution";

describe("social contribution deltas", () => {
  test("reverses the points awarded for likes and favorites", () => {
    expect(contributionDelta("like", true)).toBe(1);
    expect(contributionDelta("like", false)).toBe(-1);
    expect(contributionDelta("favorite", true)).toBe(2);
    expect(contributionDelta("favorite", false)).toBe(-2);
  });
});
