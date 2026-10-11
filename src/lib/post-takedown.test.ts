import { describe, expect, test } from "bun:test";
import { ownerTakedownUpdateWhere } from "./post-takedown";

const owned = {
  id: "post-1",
  authorId: "owner-1",
};

describe("ownerTakedownUpdateWhere", () => {
  test("owner cannot restore REMOVED posts", () => {
    expect(ownerTakedownUpdateWhere({ ...owned, status: "REMOVED", moderationNote: "removed by admin" }, "owner-1"))
      .toBeNull();
  });

  test("owner cannot restore admin-hidden posts", () => {
    expect(ownerTakedownUpdateWhere({ ...owned, status: "HIDDEN", moderationNote: "hidden by admin" }, "owner-1"))
      .toBeNull();
  });

  test("owner restore is atomically limited to their own unmoderated hidden post", () => {
    expect(ownerTakedownUpdateWhere({ ...owned, status: "HIDDEN", moderationNote: null }, "owner-1"))
      .toEqual({ ...owned, status: "HIDDEN", moderationNote: null });
    expect(ownerTakedownUpdateWhere({ ...owned, status: "HIDDEN", moderationNote: null }, "other-user"))
      .toBeNull();
  });
});
