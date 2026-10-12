import { env } from "@/lib/env";
import { readRuntimeBinding } from "@/lib/runtime-env";

type WorkerEmailMessage = {
  to: string;
  from: string;
  subject: string;
  text: string;
};

type WorkerEmailBinding = {
  send(message: WorkerEmailMessage): Promise<unknown>;
};

function emailBinding(): WorkerEmailBinding | undefined {
  return readRuntimeBinding<WorkerEmailBinding>("EMAIL");
}

export function mailConfigured(): boolean {
  return Boolean(emailBinding());
}

/** Send a plain-text message through Cloudflare's native email binding. */
export async function sendTextMail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  const email = emailBinding();
  if (!email) throw new Error("Cloudflare Worker 缺少 EMAIL send_email binding");
  if (!env.mailFrom) {
    throw new Error("Worker 邮件需要配置 SMTP_FROM 作为已验证发件地址");
  }

  await email.send({
    from: env.mailFrom,
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
}
