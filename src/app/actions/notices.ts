"use server";

import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readNotifyEmailToken } from "@/lib/notice-token";
import { env } from "@/lib/env";
import { EmailBudgetExceededError } from "@/lib/daily-budget";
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
    select: { notifyEmail: true, notifyEmailVerifiedAt: true, notifyEmailOn: true },
  });
  if (!user) return { error: "找不到这个账户。" };

  const changed = (user.notifyEmail ?? "") !== (email ?? "");
  if (!email) {
    if (changed || user.notifyEmailVerifiedAt || user.notifyEmailOn) {
      await prisma.user.update({
        where: { id: current.userId },
        data: { notifyEmail: null, notifyEmailVerifiedAt: null, notifyEmailOn: false },
      });
    }
    return { ok: true, message: "已清空提示邮箱，邮件提示已关闭。" };
  }

  if (changed || (!user.notifyEmailVerifiedAt && wantOn)) {
    if (!mailConfigured()) {
      if (changed) {
        await prisma.user.update({
          where: { id: current.userId },
          data: { notifyEmail: email, notifyEmailVerifiedAt: null, notifyEmailOn: false },
        });
      }
      return { ok: true, message: "邮箱地址已保存。" };
    }
    // 冷却属于账户；改地址和清空地址都不能重置。认领与地址写入使用同一次条件更新。
    const now = new Date();
    const claimed = await prisma.user.updateMany({
      where: {
        id: current.userId,
        notifyEmail: user.notifyEmail,
        notifyEmailVerifiedAt: user.notifyEmailVerifiedAt,
        OR: [
          { notifyEmailConfirmationSentAt: null },
          { notifyEmailConfirmationSentAt: { lte: new Date(now.getTime() - 60_000) } },
        ],
      },
      data: {
        notifyEmail: email, notifyEmailVerifiedAt: null, notifyEmailOn: false,
        notifyEmailConfirmationSentAt: now,
      },
    });
    if (claimed.count !== 1) {
      // 冷却只限制发信，不能把刚填的地址丢掉；条件更新保证并发下不覆盖别人的改动。
      let saved = true;
      if (changed) {
        const written = await prisma.user.updateMany({
          where: {
            id: current.userId,
            notifyEmail: user.notifyEmail,
            notifyEmailVerifiedAt: user.notifyEmailVerifiedAt,
          },
          data: { notifyEmail: email, notifyEmailVerifiedAt: null, notifyEmailOn: false },
        });
        saved = written.count === 1;
      }
      if (!saved) return { error: "邮箱设置已变化，请刷新后重试。" };
      return { ok: true, message: "地址已保存。确认邮件每 60 秒只能发送一次，请稍后重试。" };
    }
    try {
      await sendNotifyEmailConfirmation(current.userId, email);
    } catch (error) {
      if (error instanceof EmailBudgetExceededError) return { error: `地址已保存。${error.message}` };
      console.error("[saveNotifyEmailAction]", error);
      return { error: "地址已保存，但确认信没发出去。稍后再试一次。" };
    }
    return { ok: true, message: `确认信已发到 ${email}。打开邮件里的链接后才能开启邮件提示。` };
  }

  if (!wantOn) {
    if (user.notifyEmailOn) {
      await prisma.user.updateMany({
        where: { id: current.userId, notifyEmail: email, notifyEmailOn: true },
        data: { notifyEmailOn: false },
      });
    }
    return { ok: true, message: "邮件提示已关闭。" };
  }

  if (!user.notifyEmailVerifiedAt) {
    return { error: "这个邮箱还没确认。先收确认信，点开里面的链接。" };
  }
  if (!mailConfigured()) {
    return { error: "请先联系站点管理员完成邮件服务接入。" };
  }

  if (!user.notifyEmailOn) {
    const updated = await prisma.user.updateMany({
      where: { id: current.userId, notifyEmail: email, notifyEmailVerifiedAt: { not: null }, notifyEmailOn: false },
      data: { notifyEmailOn: true },
    });
    if (updated.count === 0) return { error: "邮箱设置已变化，请刷新后重试。" };
  }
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
  if (!payload || payload.purpose !== "notify") return { error: "确认链接无效或已过期。回到设置页再发一次。" };

  const user = await prisma.user.findUnique({
    where: { id: payload.uid },
    select: { notifyEmail: true, notifyEmailVerifiedAt: true },
  });
  if (!user || user.notifyEmail !== payload.email) {
    return { error: "这个邮箱已经不是当前要确认的地址。回到设置页再发一次。" };
  }

  if (!user.notifyEmailVerifiedAt) {
    const result = await prisma.user.updateMany({
      where: { id: payload.uid, notifyEmail: payload.email, notifyEmailVerifiedAt: null },
      data: { notifyEmailVerifiedAt: new Date() },
    });
    if (result.count === 0) {
      const latest = await prisma.user.findUnique({
        where: { id: payload.uid }, select: { notifyEmail: true, notifyEmailVerifiedAt: true },
      });
      if (!latest || latest.notifyEmail !== payload.email || !latest.notifyEmailVerifiedAt) {
        return { error: "这个邮箱已经不是当前要确认的地址。回到设置页再发一次。" };
      }
    }
  }
  return { ok: true, message: "邮箱已确认。回到设置页打开邮件提示即可。" };
}
