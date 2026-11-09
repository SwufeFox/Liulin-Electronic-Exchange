"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import {
  createSession,
  destroySession,
  hashPassword,
  safeNextPath,
  verifyPassword,
} from "@/lib/auth";
import { sendPasswordReset, sendRegistrationConfirmation } from "@/server/notices";
import { readNotifyEmailToken } from "@/lib/notice-token";
import { mailConfigured } from "@/server/mail";
import { EmailBudgetExceededError } from "@/lib/daily-budget";
import { normalizeUsername, USERNAME_PATTERN } from "@/lib/slug";

export type AuthState = {
  ok?: true;
  redirectTo?: string;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const PENDING_REGISTRATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REGISTRATION_EMAIL_COOLDOWN_MS = 60 * 1000;

/**
 * 懒清理超过 7 天的未验证普通账户；只有完全没有会话或业务关联的数据才删除。
 * 过期确认令牌只有 24 小时，因此该宽限期不会与有效确认链接竞争。
 */
async function cleanupExpiredPendingRegistrations(username: string, email: string) {
  const candidates = await Promise.all([
    prisma.user.findUnique({ where: { username }, select: { id: true } }),
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
  ]);
  const ids = [...new Set(candidates.flatMap((user) => user ? [user.id] : []))];
  if (ids.length === 0) return;
  await prisma.user.deleteMany({
    where: {
      id: { in: ids },
      role: "USER",
      status: "ACTIVE",
      email: { not: null },
      emailVerifiedAt: null,
      createdAt: { lt: new Date(Date.now() - PENDING_REGISTRATION_TTL_MS) },
      posts: { none: {} },
      comments: { none: {} },
      likes: { none: {} },
      favorites: { none: {} },
      downloads: { none: {} },
      reportsMade: { none: {} },
      reportsHandled: { none: {} },
      sessions: { none: {} },
      ordersBought: { none: {} },
      ordersSold: { none: {} },
      orderMessages: { none: {} },
      reviewsWritten: { none: {} },
      reviewsReceived: { none: {} },
      substituteOrdersPublished: { none: {} },
      substituteOrdersTaken: { none: {} },
      notices: { none: {} },
    },
  });
}

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "请输入用户名")
    .regex(USERNAME_PATTERN, "3-20 位字母、数字或下划线，必须以字母开头"),
  displayName: z.string().trim().min(1, "请输入昵称").max(24, "昵称最多 24 个字"),
  email: z.string().trim().email("邮箱格式不正确").max(120, "邮箱太长了"),
  password: z.string().min(8, "密码至少 8 位").max(72, "密码最多 72 位"),
});

export async function registerAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  let createdUserId: string | null = null;
  try {
    if (!env.registrationOpen) return { error: "当前未开放注册，请稍后再试。" };
    if (!mailConfigured()) return { error: "站点邮件服务尚未配置，暂时无法注册。" };

    const parsed = registerSchema.safeParse({
      username: formData.get("username"),
      displayName: formData.get("displayName"),
      email: String(formData.get("email") ?? "").trim().toLowerCase(),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return { fieldErrors };
    }

    const username = normalizeUsername(parsed.data.username);
    const email = parsed.data.email;
    const next = safeNextPath(String(formData.get("next") ?? "/"));
    await cleanupExpiredPendingRegistrations(username, email);
    const duplicate = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { username: true },
    });
    if (duplicate?.username === username) return { fieldErrors: { username: "这个用户名已经被注册了" } };
    if (duplicate) return { fieldErrors: { email: "这个邮箱已经被注册了" } };

    const user = await prisma.user.create({
      data: {
        username,
        displayName: parsed.data.displayName,
        email,
        passwordHash: await hashPassword(parsed.data.password),
        school: "西南财经大学",
      },
      select: { id: true },
    });
    createdUserId = user.id;
    await sendRegistrationConfirmation(user.id, email, next);
    return { ok: true, message: "确认邮件已发送，请在 24 小时内点击邮件中的链接完成注册。" };
  } catch (error) {
    // 额度耗尽时确认信发不出去，不能留下无法验证、又占用用户名/邮箱的半成品账户。
    if (error instanceof EmailBudgetExceededError) {
      if (createdUserId) {
        await prisma.user
          .deleteMany({ where: { id: createdUserId, emailVerifiedAt: null } })
          .catch(() => undefined);
      }
      return { error: error.message };
    }
    console.error("[registerAction]", error);
    return { error: "注册失败或确认邮件发送失败，请稍后重试。" };
  }
}

export async function resendRegistrationConfirmationAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(String(formData.get("next") ?? "/"));
  const successMessage = "如果邮箱对应待验证账户且密码正确，冷却时间结束后会发送确认邮件；未收到可稍后重试。";

  if (!z.string().email().max(120).safeParse(email).success || !password || password.length > 72) {
    return { error: "请输入有效邮箱和注册时使用的密码。" };
  }
  if (!mailConfigured()) return { error: "站点邮件服务尚未配置，暂时无法发送确认邮件。" };

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, emailVerifiedAt: true, passwordHash: true, status: true },
    });
    if (
      user &&
      !user.emailVerifiedAt &&
      user.status === "ACTIVE" &&
      (await verifyPassword(password, user.passwordHash))
    ) {
      const now = new Date();
      const claimed = await prisma.user.updateMany({
        where: {
          id: user.id,
          email,
          status: "ACTIVE",
          emailVerifiedAt: null,
          updatedAt: { lt: new Date(now.getTime() - REGISTRATION_EMAIL_COOLDOWN_MS) },
        },
        // 待验证用户不能登录或修改资料；updatedAt 在这里作为持久化的重发冷却时钟。
        data: { updatedAt: now },
      });
      if (claimed.count === 1) {
        await sendRegistrationConfirmation(user.id, email, next);
      }
    }
    return { ok: true, message: successMessage };
  } catch (error) {
    if (error instanceof EmailBudgetExceededError) return { error: error.message };
    console.error("[resendRegistrationConfirmationAction]", error);
    return { error: "确认邮件发送失败，请稍后重试。" };
  }
}

export async function confirmRegistrationAction(token: string): Promise<AuthState> {
  const payload = readNotifyEmailToken(token, env.authSecret);
  if (!payload || payload.purpose !== "register") {
    return { error: "确认链接无效或已过期，请到注册恢复页重新发送确认邮件。" };
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.uid }, select: { email: true, emailVerifiedAt: true },
  });
  if (!user || user.email !== payload.email) return { error: "邮箱信息已变更，请重新注册。" };
  if (!user.emailVerifiedAt) {
    const result = await prisma.user.updateMany({
      where: { id: payload.uid, email: payload.email, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    if (result.count === 0) {
      const latest = await prisma.user.findUnique({
        where: { id: payload.uid }, select: { email: true, emailVerifiedAt: true },
      });
      if (!latest || latest.email !== payload.email || !latest.emailVerifiedAt) {
        return { error: "邮箱信息已变更，请重新注册。" };
      }
    }
  }
  const next = safeNextPath(payload.next);
  return {
    ok: true,
    message: "邮箱已验证，注册完成。现在可以登录。",
    redirectTo: `/login?next=${encodeURIComponent(next)}`,
  };
}


export async function loginAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  try {
    const account = String(formData.get("account") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (!account || account.length > 120 || !password || password.length > 72) {
      return { error: "请输入用户名 / 邮箱和密码。" };
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: normalizeUsername(account) }, { email: account }],
      },
    });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { error: "账号或密码不正确。" };
    }
    if (user.email && !user.emailVerifiedAt) {
      return { error: "邮箱尚未验证，请先点击注册确认邮件中的链接。" };
    }

    if (user.status !== "ACTIVE") {
      return { error: "该账号已被限制访问，如有疑问请联系管理员。" };
    }

    await createSession(user.id, "login");
    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date() },
    });

    return {
      ok: true,
      redirectTo: safeNextPath(String(formData.get("next") ?? "/")),
    };
  } catch (error) {
    console.error("[loginAction]", error);
    return { error: "登录失败，请稍后再试。如果问题持续存在，请联系管理员。" };
  }
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

const resetRequestSchema = z.object({
  email: z.string().trim().email("邮箱格式不正确").max(120, "邮箱太长了"),
});

const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "重置链接无效"),
    password: z.string().min(8, "密码至少 8 位").max(72, "密码最多 72 位"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "两次输入的密码不一致",
    path: ["confirmPassword"],
  });

/** 进程内冷却，避免同一邮箱被反复触发发信；邮件预算仍由全局额度兜底。 */
const resetRequestAt = new Map<string, number>();

/** 请求重置密码：无论邮箱是否存在都返回同一提示，避免暴露注册状态。 */
export async function requestPasswordResetAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = resetRequestSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "邮箱格式不正确。" };
  }
  if (!mailConfigured()) {
    return { error: "站点邮件服务尚未配置，暂时无法发送重置邮件，请联系管理员。" };
  }

  const now = Date.now();
  if (now - (resetRequestAt.get(parsed.data.email) ?? 0) < 60_000) {
    return {
      ok: true,
      message: "如果该邮箱已注册，重置链接会在几分钟内送达；刚申请过的话请稍后再试。",
    };
  }
  if (resetRequestAt.size > 1_000) resetRequestAt.clear();
  resetRequestAt.set(parsed.data.email, now);

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, emailVerifiedAt: true, status: true },
    });
    if (user?.email && user.emailVerifiedAt && user.status === "ACTIVE") {
      await sendPasswordReset(user.id, user.email);
    }
    return {
      ok: true,
      message: "如果该邮箱已注册，重置链接会在几分钟内送达；请检查收件箱与垃圾邮件。",
    };
  } catch (error) {
    if (error instanceof EmailBudgetExceededError) return { error: error.message };
    console.error("[requestPasswordResetAction]", error);
    return { error: "发送失败，请稍后再试。" };
  }
}

/** 用邮件里的令牌设置新密码，并让所有已登录设备失效。 */
export async function resetPasswordAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      fieldErrors: {
        [String(issue?.path[0] ?? "form")]: issue?.message ?? "输入有误。",
      },
    };
  }

  const payload = readNotifyEmailToken(parsed.data.token, env.authSecret);
  if (!payload || payload.purpose !== "reset") {
    return { error: "重置链接无效或已过期，请重新申请。" };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.uid },
      select: { email: true, emailVerifiedAt: true, status: true },
    });
    if (!user || user.email !== payload.email || !user.emailVerifiedAt || user.status !== "ACTIVE") {
      return { error: "重置链接无效或已过期，请重新申请。" };
    }

    const updated = await prisma.user.updateMany({
      where: { id: payload.uid, email: payload.email, status: "ACTIVE" },
      data: { passwordHash: await hashPassword(parsed.data.password) },
    });
    if (updated.count !== 1) return { error: "重置失败，请重新申请。" };

    await prisma.session.deleteMany({ where: { userId: payload.uid } });
    return {
      ok: true,
      message: "密码已重置，其他设备已退出登录。现在可以用新密码登录。",
      redirectTo: "/login",
    };
  } catch (error) {
    console.error("[resetPasswordAction]", error);
    return { error: "重置失败，请稍后再试。" };
  }
}
