import { createHmac, timingSafeEqual } from "node:crypto";

export type TokenPurpose = "register" | "notify" | "reset";

export type NotifyEmailToken = {
  uid: string;
  email: string;
  next?: string;
  purpose?: TokenPurpose;
};

type TokenPayload = NotifyEmailToken & { exp: number };

const TTL_MS: Record<TokenPurpose, number> = {
  register: 24 * 60 * 60 * 1000,
  notify: 24 * 60 * 60 * 1000,
  reset: 60 * 60 * 1000,
};
const DEFAULT_TTL_MS = TTL_MS.register;
const PURPOSES = new Set<string>(Object.keys(TTL_MS));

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
  const ttl = payload.purpose ? TTL_MS[payload.purpose] : DEFAULT_TTL_MS;
  const body = Buffer.from(
    JSON.stringify({
      uid: payload.uid,
      email: payload.email,
      exp: now + ttl,
      ...(payload.next ? { next: payload.next } : {}),
      ...(payload.purpose ? { purpose: payload.purpose } : {}),
    } satisfies TokenPayload),
  ).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function readNotifyEmailToken(
  token: unknown,
  secret: string,
  now = Date.now(),
): NotifyEmailToken | null {
  if (typeof token !== "string" || token.length === 0 || token.length > 4096) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!body || !signature || !safeEqual(signature, sign(body, secret))) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const { uid, email, exp, next, purpose } = parsed as Record<string, unknown>;
    if (typeof uid !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(uid)) return null;
    if (typeof email !== "string" || email.length > 120 || /\p{Cc}/u.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    if (typeof exp !== "number" || !Number.isSafeInteger(exp) || exp <= now) return null;
    if (next !== undefined && (typeof next !== "string" || next.length > 2048)) return null;
    if (purpose !== undefined && (typeof purpose !== "string" || !PURPOSES.has(purpose))) return null;
    return {
      uid,
      email,
      ...(typeof next === "string" ? { next } : {}),
      ...(typeof purpose === "string" ? { purpose: purpose as TokenPurpose } : {}),
    };
  } catch {
    return null;
  }
}
