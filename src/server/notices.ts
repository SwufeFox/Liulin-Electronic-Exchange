import { env } from "@/lib/env";
import { EmailBudgetExceededError } from "@/lib/daily-budget";
import { prisma } from "@/lib/db";
import {
  draftCounterpartyNotice,
  type CounterpartyNoticeInput,
  type NoticeDraft,
} from "@/lib/notices";
import { signNotifyEmailToken } from "@/lib/notice-token";
import { mailConfigured, sendTextMail } from "@/server/mail";

const EMAIL_ERROR_MAX = 200;

/** 写入一条提示，并按对方当时的设置决定要不要推浏览器、发邮件。失败不影响交易本身。 */
export async function emitNotice(draft: NoticeDraft): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: draft.userId },
      select: {
        notifyEmail: true,
        notifyEmailVerifiedAt: true,
        notifyEmailOn: true,
        notifyBrowser: true,
      },
    });
    if (!user) return;

    const wantEmail = Boolean(
      user.notifyEmailOn && user.notifyEmail && user.notifyEmailVerifiedAt && mailConfigured(),
    );
    const notice = await prisma.notice.create({
      data: {
        userId: draft.userId,
        kind: draft.kind,
        title: draft.title,
        body: draft.body,
        href: draft.href,
        wantBrowser: user.notifyBrowser,
      },
      select: { id: true },
    });

    if (!wantEmail || !user.notifyEmail) return;
    try {
      await sendTextMail({
        to: user.notifyEmail,
        subject: `${draft.title} · LLeeX`,
        text: `${draft.body}\n\n打开：${env.siteUrl}${draft.href}\n\n这是 LLeeX 柳林电子交易所的提示邮件。不想再收，可以在账户菜单的「提示」里关掉。`,
      });
      await prisma.notice.update({
        where: { id: notice.id },
        data: { emailedAt: new Date(), emailError: null },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "发信失败";
      await prisma.notice.update({
        where: { id: notice.id },
        data: { emailError: message.slice(0, EMAIL_ERROR_MAX) },
      });
      if (!(error instanceof EmailBudgetExceededError)) console.error("[emitNotice] mail", error);
    }
  } catch (error) {
    console.error("[emitNotice]", error);
  }
}

export async function notifyCounterparty(
  input: Omit<CounterpartyNoticeInput, "actorName">,
): Promise<void> {
  const actor = await prisma.user.findUnique({
    where: { id: input.actorId },
    select: { displayName: true },
  });
  const draft = draftCounterpartyNotice({
    ...input,
    actorName: actor?.displayName?.trim() || "对方",
  });
  if (!draft) return;
  await emitNotice(draft);
}

export async function sendNotifyEmailConfirmation(userId: string, email: string): Promise<boolean> {
  if (!mailConfigured()) return false;
  const token = signNotifyEmailToken({ uid: userId, email, purpose: "notify" }, env.authSecret);
  const link = `${env.siteUrl}/settings/notices/confirm?token=${encodeURIComponent(token)}`;
  await sendTextMail({
    to: email,
    subject: "确认 LLeeX 提示邮箱",
    text: `有人把这个邮箱设成了 LLeeX 柳林电子交易所的提示地址。\n\n如果是你，打开下面的链接并确认（24 小时内有效）：\n${link}\n\n如果不是你，忽略这封邮件即可。本站不会读取你的邮箱。`,
  });
  return true;
}

export async function sendRegistrationConfirmation(userId: string, email: string, next?: string): Promise<void> {
  const token = signNotifyEmailToken(
    { uid: userId, email, ...(next ? { next } : {}), purpose: "register" },
    env.authSecret,
  );
  const link = `${env.siteUrl}/register/confirm?token=${encodeURIComponent(token)}`;
  await sendTextMail({
    to: email,
    subject: "完成 LLeeX 注册邮箱验证",
    text: `请在 24 小时内打开以下链接验证邮箱并完成注册：\n${link}\n\n如果不是你发起的注册，请忽略此邮件。`,
  });
}

export async function sendPasswordReset(userId: string, email: string): Promise<void> {
  const token = signNotifyEmailToken({ uid: userId, email, purpose: "reset" }, env.authSecret);
  const link = `${env.siteUrl}/reset-password?token=${encodeURIComponent(token)}`;
  await sendTextMail({
    to: email,
    subject: "重置 LLeeX 账户密码",
    text: `有人请求重置这个邮箱对应的 LLeeX 账户密码。\n\n如果是你，打开下面的链接设置新密码（1 小时内有效）：\n${link}\n\n如果不是你，忽略这封邮件即可，原密码仍然有效。重置成功后其他设备会自动退出登录。`,
  });
}
