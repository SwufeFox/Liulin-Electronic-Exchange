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
import { sendRegistrationConfirmation } from "@/server/notices";
import { readNotifyEmailToken } from "@/lib/notice-token";
import { mailConfigured } from "@/server/mail";
import { normalizeUsername, USERNAME_PATTERN } from "@/lib/slug";

export type AuthState = {
  ok?: true;
  redirectTo?: string;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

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
    try {
      await sendRegistrationConfirmation(user.id, email);
    } catch (error) {
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
      throw error;
    }
    return { ok: true, message: "确认邮件已发送，请在 24 小时内点击邮件中的链接完成注册。" };
  } catch (error) {
    console.error("[registerAction]", error);
    return { error: "注册失败或确认邮件发送失败，请稍后重试。" };
  }
}

export async function confirmRegistrationAction(token: string): Promise<AuthState> {
  const payload = readNotifyEmailToken(token, env.authSecret);
  if (!payload) return { error: "确认链接无效或已过期，请重新注册。" };
  const user = await prisma.user.findUnique({ where: { id: payload.uid }, select: { email: true } });
  if (!user || user.email !== payload.email) return { error: "邮箱信息已变更，请重新注册。" };
  await prisma.user.update({ where: { id: payload.uid }, data: { emailVerifiedAt: new Date() } });
  return { ok: true, message: "邮箱已验证，注册完成。现在可以登录。" };
}


export async function loginAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  try {
    const account = String(formData.get("account") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (!account || !password) {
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

export async function demoLoginAction() {
  if (!env.demoLoginEnabled) {
    redirect("/login?error=demo-unavailable");
  }

  const demo = await prisma.user.findUnique({
    where: { username: "demo" },
    select: { id: true, status: true },
  });

  if (!demo || demo.status !== "ACTIVE") {
    redirect("/login?error=demo-unavailable");
  }

  await createSession(demo.id, "demo-login");
  redirect("/");
}