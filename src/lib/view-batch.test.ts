import { describe, expect, test } from "bun:test";
import { parsePostViewBatch } from "./view-batch";
import { MAX_POST_VIEWS_PER_REQUEST } from "./view-batch-contract";

describe("parsePostViewBatch", () => {
  test("deduplicates valid post ids without changing their order", () => {
    expect(parsePostViewBatch('{"ids":["post-a","post-a","post-b"]}')).toEqual([
      "post-a",
      "post-b",
    ]);
  });

  test("accepts the batch limit and rejects larger, malformed, or oversized bodies", () => {
    const allowed = Array.from({ length: MAX_POST_VIEWS_PER_REQUEST }, (_, index) => `post-${index}`);
    const tooMany = [...allowed, "post-extra"];

    expect(parsePostViewBatch(JSON.stringify({ ids: allowed }))).toEqual(allowed);
    expect(parsePostViewBatch(JSON.stringify({ ids: tooMany }))).toBeNull();
    expect(parsePostViewBatch("{")).toBeNull();
    expect(parsePostViewBatch(JSON.stringify({ ids: ["x".repeat(129)] }))).toBeNull();
    expect(parsePostViewBatch(" ".repeat(8_193))).toBeNull();
  });
});
