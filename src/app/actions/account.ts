"use server";

import { z } from "zod";
import {
  getCurrentSession,
  hashPassword,
  revokeOtherSessions,
  revokeSession,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

export type AccountState = {
  ok?: true;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export type SecuritySessionItem = {
  id: string;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
};

export type SecurityData =
  | {
      ok: true;
      currentSessionId: string;
      sessions: SecuritySessionItem[];
    }
  | {
      ok: false;
      error: string;
      unauthorized?: boolean;
    };

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "请输入当前密码").max(72, "当前密码最多 72 位"),
    newPassword: z
      .string()
      .min(10, "新密码至少 10 位")
      .max(72, "新密码最多 72 位"),
    confirmPassword: z.string().min(1, "请再次输入新密码"),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "两次输入的新密码不一致",
  });

const sessionSchema = z.object({
  sessionId: z
    .string()
    .trim()
    .min(1, "请选择要退出的会话")
    .max(128, "会话标识无效"),
});

function fieldErrorsFrom(
  issues: z.ZodIssue[],
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/** 返回账户安全页所需的非敏感会话信息，不包含任何令牌。 */
export async function getSecurityDataAction(): Promise<SecurityData> {
  try {
    const current = await getCurrentSession();
    if (!current) {
      return { ok: false, error: "登录状态已失效，请重新登录。", unauthorized: true };
    }

    const now = new Date();
    await prisma.session.deleteMany({
      where: { userId: current.userId, expiresAt: { lte: now } },
    });
    const sessions = await prisma.session.findMany({
      where: { userId: current.userId, expiresAt: { gt: now } },
      select: { id: true, userAgent: true, createdAt: true, expiresAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    return {
      ok: true,
      currentSessionId: current.id,
      sessions: sessions.map((session) => ({
        id: session.id,
        userAgent: session.userAgent,
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error("[getSecurityDataAction]", error);
    return { ok: false, error: "读取登录状态失败，请稍后再试。" };
  }
}

export async function changePasswordAction(
  _previous: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  try {
    const current = await getCurrentSession();
    if (!current) {
      return { error: "登录状态已失效，请重新登录。" };
    }

    const user = await prisma.user.findUnique({
      where: { id: current.userId },
      select: { passwordHash: true },
    });
    if (!user) {
      return { error: "账号不存在，请重新登录。" };
    }

    const passwordMatches = await verifyPassword(
      parsed.data.currentPassword,
      user.passwordHash,
    );
    if (!passwordMatches) {
      return { fieldErrors: { currentPassword: "当前密码不正确。" } };
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: current.userId },
      data: { passwordHash },
    });

    // 改密后立即注销其余设备，旧令牌不应继续可用。
    await revokeOtherSessions();
    // 当前设备保留登录，其它设备需重新验证。

    return { ok: true, message: "密码已修改，其他设备已退出登录。" };
  } catch (error) {
    console.error("[changePasswordAction]", error);
    return { error: "修改密码失败，请稍后再试。" };
  }
}

export async function revokeSessionAction(
  _previous: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const parsed = sessionSchema.safeParse({ sessionId: formData.get("sessionId") });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  try {
    if (!(await getCurrentSession())) {
      return { error: "登录状态已失效，请重新登录。" };
    }
    const revoked = await revokeSession(parsed.data.sessionId);
    if (!revoked) {
      return { error: "会话不存在或无权操作。" };
    }
    return { ok: true, message: "会话已退出。" };
  } catch (error) {
    console.error("[revokeSessionAction]", error);
    return { error: "退出会话失败，请稍后再试。" };
  }
}

export async function revokeOtherSessionsAction(
  _previous: AccountState,
  _formData: FormData,
): Promise<AccountState> {
  try {
    if (!(await getCurrentSession())) {
      return { error: "登录状态已失效，请重新登录。" };
    }
    await revokeOtherSessions();
    return { ok: true, message: "其他设备已退出登录。" };
  } catch (error) {
    console.error("[revokeOtherSessionsAction]", error);
    return { error: "退出其他设备失败，请稍后再试。" };
  }
}

const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "请输入昵称")
    .max(32, "昵称最多 32 个字符"),
  bio: z
    .string()
    .trim()
    .max(200, "个人简介最多 200 个字符")
    .optional()
    .transform((v) => (v ? v : null)),
  college: z
    .string()
    .trim()
    .max(50, "学院名称最多 50 个字符")
    .optional()
    .transform((v) => (v ? v : null)),
  major: z
    .string()
    .trim()
    .max(50, "专业名称最多 50 个字符")
    .optional()
    .transform((v) => (v ? v : null)),
  grade: z
    .string()
    .trim()
    .max(20, "年级最多 20 个字符")
    .optional()
    .transform((v) => (v ? v : null)),
});

export async function updateProfileAction(
  _previous: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const current = await getCurrentSession();
  if (!current) {
    return { error: "登录状态已失效，请重新登录。" };
  }

  const raw = {
    displayName: formData.get("displayName"),
    bio: formData.get("bio") || "",
    college: formData.get("college") || "",
    major: formData.get("major") || "",
    grade: formData.get("grade") || "",
  };

  const parsed = updateProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  try {
    await prisma.user.update({
      where: { id: current.userId },
      data: {
        displayName: parsed.data.displayName,
        bio: parsed.data.bio,
        college: parsed.data.college,
        major: parsed.data.major,
        grade: parsed.data.grade,
      },
    });

    return { ok: true, message: "个人资料已更新。" };
  } catch (error) {
    console.error("[updateProfileAction]", error);
    return { error: "保存资料失败，请稍后再试。" };
  }
}
