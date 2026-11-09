import { createHmac } from "node:crypto";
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

  test("keeps the purpose and uses a shorter reset lifetime", () => {
    const reset = signNotifyEmailToken(
      { uid: "user_1", email: "a@example.edu.cn", purpose: "reset" },
      secret,
      1_000,
    );
    expect(readNotifyEmailToken(reset, secret, 1_000)).toEqual({
      uid: "user_1",
      email: "a@example.edu.cn",
      purpose: "reset",
    });
    expect(readNotifyEmailToken(reset, secret, 1_000 + 61 * 60 * 1000)).toBeNull();

    const register = signNotifyEmailToken(
      { uid: "user_1", email: "a@example.edu.cn", purpose: "register" },
      secret,
      1_000,
    );
    expect(readNotifyEmailToken(register, secret, 1_000 + 23 * 60 * 60 * 1000)?.purpose).toBe("register");
  });

  test("rejects unknown purposes", () => {
    const valid = { uid: "user_1", email: "a@example.edu.cn", exp: 10_000, purpose: "admin" };
    const body = Buffer.from(JSON.stringify(valid)).toString("base64url");
    const token = `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
    expect(readNotifyEmailToken(token, secret, 1_000)).toBeNull();
  });

  test("rejects non-string and oversized input before signing", () => {
    for (const input of [null, undefined, 42, {}, [], "", "a".repeat(4097)]) {
      // 无效 secret 会让 HMAC 抛错，证明这些输入在 HMAC 前就被拒绝。
      expect(readNotifyEmailToken(input, null as unknown as string)).toBeNull();
    }
  });

  test("rejects signed payloads with unsafe fields", () => {
    const valid = { uid: "user_1", email: "a@example.edu.cn", exp: 10_000 };
    const signJson = (json: string) => {
      const body = Buffer.from(json).toString("base64url");
      return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
    };
    for (const payload of [
      null, [], {},
      { ...valid, uid: "" }, { ...valid, uid: "x".repeat(121) }, { ...valid, uid: "user\n" },
      { ...valid, email: "" }, { ...valid, email: "invalid" },
      { ...valid, email: `${"a".repeat(110)}@example.com` },
      { ...valid, email: "a\r\n@example.com" },
      { ...valid, exp: 1_000 }, { ...valid, exp: 1_000.5 },
      { ...valid, exp: Number.MAX_SAFE_INTEGER + 1 },
      { ...valid, next: 123 }, { ...valid, next: "x".repeat(2049) },
    ]) {
      expect(readNotifyEmailToken(signJson(JSON.stringify(payload)), secret, 1_000)).toBeNull();
    }
    expect(readNotifyEmailToken(signJson('{"uid":"user_1","email":"a@example.com","exp":1e400}'), secret, 1_000)).toBeNull();
  });
});
