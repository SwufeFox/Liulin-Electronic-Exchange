"use server";

import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readNotifyEmailToken } from "@/lib/notice-token";
import { env } from "@/lib/env";
import { mailConfigured } from "@/server/mail";
import { sendNotifyEmailConfirmation } from "@/server/notices";

export type NoticeSettingsState = {
  ok?: true;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export type NoticeSettingsData =
  | {
      ok: true;
      accountEmail: string | null;
      notifyEmail: string | null;
      emailVerified: boolean;
      emailOn: boolean;
      browserOn: boolean;
      smtpReady: boolean;
    }
  | { ok: false; error: string; unauthorized?: boolean };

const emailSchema = z
  .string()
  .trim()
  .email("邮箱格式不正确")
  .max(120, "邮箱太长了")
  .optional()
  .or(z.literal(""));

function normalizeEmail(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  return trimmed || null;
}

export async function getNoticeSettingsAction(): Promise<NoticeSettingsData> {
  const current = await getCurrentSession();
  if (!current) return { ok: false, error: "登录状态已失效，请重新登录。", unauthorized: true };

  const user = await prisma.user.findUnique({
    where: { id: current.userId },
    select: {
      email: true,
      notifyEmail: true,
      notifyEmailVerifiedAt: true,
      notifyEmailOn: true,
      notifyBrowser: true,
    },
  });
  if (!user) return { ok: false, error: "找不到这个账户。", unauthorized: true };

  return {
    ok: true,
    accountEmail: user.email,
    notifyEmail: user.notifyEmail,
    emailVerified: Boolean(user.notifyEmail && user.notifyEmailVerifiedAt),
    emailOn: user.notifyEmailOn,
    browserOn: user.notifyBrowser,
    smtpReady: mailConfigured(),
  };
}

export async function saveNotifyEmailAction(
  _previous: NoticeSettingsState,
  formData: FormData,
): Promise<NoticeSettingsState> {
  const current = await getCurrentSession();
  if (!current) return { error: "登录状态已失效，请重新登录。" };

  const parsed = emailSchema.safeParse(String(formData.get("notifyEmail") ?? ""));
  if (!parsed.success) {
    return { fieldErrors: { notifyEmail: parsed.error.issues[0]?.message ?? "邮箱格式不正确" } };
  }

  const email = normalizeEmail(parsed.data ?? "");
  const wantOn = formData.get("notifyEmailOn") === "on";
  const user = await prisma.user.findUnique({
    where: { id: current.userId },
    select: { notifyEmail: true, notifyEmailVerifiedAt: true },
  });
  if (!user) return { error: "找不到这个账户。" };

  const changed = (user.notifyEmail ?? "") !== (email ?? "");
  if (!email) {
    await prisma.user.update({
      where: { id: current.userId },
      data: { notifyEmail: null, notifyEmailVerifiedAt: null, notifyEmailOn: false },
    });
    return { ok: true, message: "已清空提示邮箱，邮件提示已关闭。" };
  }

  if (changed) {
    await prisma.user.update({
      where: { id: current.userId },
      data: { notifyEmail: email, notifyEmailVerifiedAt: null, notifyEmailOn: false },
    });
    if (!mailConfigured()) {
      return {
        ok: true,
        message: "地址已保存。服务器还没配置发信，确认信发不出去，邮件提示暂时开不了。",
      };
    }
    try {
      await sendNotifyEmailConfirmation(current.userId, email);
    } catch (error) {
      console.error("[saveNotifyEmailAction]", error);
      return { error: "地址已保存，但确认信没发出去。稍后再试一次。" };
    }
    return { ok: true, message: `确认信已发到 ${email}。打开邮件里的链接后才能开启邮件提示。` };
  }

  if (!wantOn) {
    await prisma.user.update({
      where: { id: current.userId },
      data: { notifyEmailOn: false },
    });
    return { ok: true, message: "邮件提示已关闭。" };
  }

  if (!user.notifyEmailVerifiedAt) {
    return { error: "这个邮箱还没确认。先收确认信，点开里面的链接。" };
  }
  if (!mailConfigured()) {
    return { error: "服务器还没配置发信，邮件提示暂时开不了。" };
  }

  await prisma.user.update({
    where: { id: current.userId },
    data: { notifyEmailOn: true },
  });
  return { ok: true, message: "邮件提示已开启。代课被接单、对方确认或留言时会发到这个邮箱。" };
}

export async function setNotifyBrowserAction(enabled: boolean): Promise<NoticeSettingsState> {
  const current = await getCurrentSession();
  if (!current) return { error: "登录状态已失效，请重新登录。" };
  await prisma.user.update({
    where: { id: current.userId },
    data: { notifyBrowser: enabled },
  });
  return { ok: true, message: enabled ? "浏览器提示已开启。" : "浏览器提示已关闭。" };
}

export async function confirmNotifyEmailAction(token: string): Promise<NoticeSettingsState> {
  const payload = readNotifyEmailToken(token, env.authSecret);
  if (!payload) return { error: "确认链接无效或已过期。回到设置页再发一次。" };

  const user = await prisma.user.findUnique({
    where: { id: payload.uid },
    select: { notifyEmail: true },
  });
  if (!user || user.notifyEmail !== payload.email) {
    return { error: "这个邮箱已经不是当前要确认的地址。回到设置页再发一次。" };
  }

  await prisma.user.update({
    where: { id: payload.uid },
    data: { notifyEmailVerifiedAt: new Date() },
  });
  return { ok: true, message: "邮箱已确认。回到设置页打开邮件提示即可。" };
}
