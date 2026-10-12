import { describe, expect, test } from "bun:test";
import { readNotifyEmailToken, signNotifyEmailToken } from "./notice-token";

const secret = "test-secret";

describe("notify email token", () => {
  test("round-trips the user and address", () => {
    const token = signNotifyEmailToken({ uid: "user_1", email: "a@example.edu.cn" }, secret, 1_000);
    expect(readNotifyEmailToken(token, secret, 1_000)).toEqual({
      uid: "user_1",
      email: "a@example.edu.cn",
    });
  });

  test("round-trips a signed registration next path", () => {
    const token = signNotifyEmailToken(
      { uid: "user_1", email: "a@example.edu.cn", next: "/orders?tab=pending" },
      secret,
      1_000,
    );
    expect(readNotifyEmailToken(token, secret, 1_000)).toEqual({
      uid: "user_1",
      email: "a@example.edu.cn",
      next: "/orders?tab=pending",
    });
  });

  test("rejects a tampered or expired token", () => {
    const token = signNotifyEmailToken({ uid: "user_1", email: "a@example.edu.cn" }, secret, 1_000);
    expect(readNotifyEmailToken(`${token}x`, secret, 1_000)).toBeNull();
    expect(readNotifyEmailToken(token, "other-secret", 1_000)).toBeNull();
    expect(readNotifyEmailToken(token, secret, 1_000 + 25 * 60 * 60 * 1000)).toBeNull();
  });
});
