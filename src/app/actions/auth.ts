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
import { normalizeUsername, USERNAME_PATTERN } from "@/lib/slug";

export type AuthState = {
  ok?: true;
  redirectTo?: string;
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
  email: z
    .string()
    .trim()
    .email("邮箱格式不正确")
    .optional()
    .or(z.literal("")),
  password: z.string().min(8, "密码至少 8 位").max(72, "密码最多 72 位"),
});

export async function registerAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  try {
    if (!env.registrationOpen) {
      return { error: "当前未开放注册，请稍后再试。" };
    }

    const rawEmail = String(formData.get("email") ?? "").trim();
    const parsed = registerSchema.safeParse({
      username: formData.get("username"),
      displayName: formData.get("displayName"),
      email: rawEmail,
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
    const email = parsed.data.email || null;

    const duplicate = await prisma.user.findFirst({
      where: {
        OR: [{ username }, ...(email ? [{ email }] : [])],
      },
      select: { username: true, email: true },
    });

    if (duplicate) {
      if (duplicate.username === username) {
        return { fieldErrors: { username: "这个用户名已经被注册了" } };
      }
      return { fieldErrors: { email: "这个邮箱已经被注册了" } };
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        username,
        displayName: parsed.data.displayName,
        email,
        passwordHash,
        school: "西南财经大学",
      },
      select: { id: true },
    });

    await createSession(user.id, "register");

    return {
      ok: true,
      redirectTo: safeNextPath(String(formData.get("next") ?? "/")),
    };
  } catch (error) {
    console.error("[registerAction]", error);
    return { error: "注册失败，请稍后再试。如果问题持续存在，请联系管理员。" };
  }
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