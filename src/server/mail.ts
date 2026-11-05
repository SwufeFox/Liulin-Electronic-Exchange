import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import { reserveEmailBudget } from "@/server/mail-budget";

export function mailConfigured(): boolean {
  return Boolean(env.smtp?.from.trim());
}

/** 发出一封纯文本邮件。未配置或超时都抛错，由调用方记录，不假装成功。 */
export async function sendTextMail(input: { to: string; subject: string; text: string }): Promise<void> {
  const smtp = env.smtp;
  if (!smtp || !mailConfigured()) throw new Error("SMTP 未配置");
  await reserveEmailBudget();

  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 8_000,
  });

  await transport.sendMail({
    from: smtp.from,
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
}
