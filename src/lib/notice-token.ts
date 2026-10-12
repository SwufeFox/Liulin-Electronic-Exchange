import { createHmac, timingSafeEqual } from "node:crypto";

export type NotifyEmailToken = {
  uid: string;
  email: string;
  next?: string;
};

type TokenPayload = NotifyEmailToken & { exp: number };

const TTL_MS = 24 * 60 * 60 * 1000;

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function signNotifyEmailToken(
  payload: NotifyEmailToken,
  secret: string,
  now = Date.now(),
): string {
  const body = Buffer.from(
    JSON.stringify({
      uid: payload.uid,
      email: payload.email,
      exp: now + TTL_MS,
      ...(payload.next ? { next: payload.next } : {}),
    } satisfies TokenPayload),
  ).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function readNotifyEmailToken(
  token: string,
  secret: string,
  now = Date.now(),
): NotifyEmailToken | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!body || !signature || !safeEqual(signature, sign(body, secret))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<TokenPayload>;
    if (typeof parsed.uid !== "string" || typeof parsed.email !== "string" || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp < now) return null;
    if (parsed.next !== undefined && typeof parsed.next !== "string") return null;
    return {
      uid: parsed.uid,
      email: parsed.email,
      ...(typeof parsed.next === "string" ? { next: parsed.next } : {}),
    };
  } catch {
    return null;
  }
}
