import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { compare, hash } from "bcryptjs";
import type { User } from "@prisma/client";
import { prisma } from "./db";
import { env, IS_PRODUCTION } from "./env";

const SESSION_COOKIE = "lee_session";
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, 10);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return compare(password, passwordHash);
}

/** Cookie 中是不透明随机令牌，数据库只保存加盐哈希。 */
function hashToken(token: string): string {
  return createHash("sha256")
    .update(`${token}:${env.authSecret}`)
    .digest("hex");
}

function hashIp(value: string): string {
  return createHash("sha256")
    .update(`${value}:${env.authSecret}`)
    .digest("hex");
}

export function hashVisitor(ip: string, userAgent: string): string {
  return hashIp(`${ip}|${userAgent}`);
}

export async function createSession(userId: string, userAgent?: string | null) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      token: hashToken(token),
      userId,
      userAgent: userAgent?.slice(0, 200) ?? null,
      expiresAt,
    },
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_PRODUCTION,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token: hashToken(token) } });
  }
  store.delete(SESSION_COOKIE);
}

/**
 * 当前登录用户。React cache 保证同一个请求内只查一次数据库。
 * 后端页面可安全依赖它的返回值。
 */
export type SessionUser = Omit<User, "passwordHash">;
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token: hashToken(token) },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (session.user.status !== "ACTIVE") return null;

  const { passwordHash: _passwordHash, ...safeUser } = session.user;
  return safeUser;
});

/**
 * 当前会话的非敏感标识（不含令牌本身）。
 * 账户安全页与改密流程需要区分「本次会话」与其余会话。
 */
export async function getCurrentSession(): Promise<{ id: string; userId: string } | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return { id: session.id, userId: session.userId };
}

/** 注销指定的会话；会话不存在或不属于当前用户时返回 false。 */
export async function revokeSession(sessionId: string): Promise<boolean> {
  const current = await getCurrentSession();
  if (!current) return false;

  const result = await prisma.session.deleteMany({
    where: { id: sessionId, userId: current.userId },
  });
  return result.count > 0;
}

/** 注销当前用户除本次以外的全部会话；当前设备保持登录。 */
export async function revokeOtherSessions(): Promise<void> {
  const current = await getCurrentSession();
  if (!current) return;

  await prisma.session.deleteMany({
    where: { userId: current.userId, id: { not: current.id } },
  });
}

export async function requireUser(nextPath: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

export async function requireStaff(nextPath = "/admin"): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (user.role !== "MODERATOR" && user.role !== "ADMIN") {
    redirect("/");
  }
  return user;
}

/** 只允许站内路径，避免 open redirect。 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/";
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";

  try {
    const target = new URL(value, "https://lleex.invalid");
    if (
      target.origin !== "https://lleex.invalid" ||
      !target.pathname.startsWith("/") ||
      target.pathname.startsWith("//")
    ) {
      return "/";
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}
