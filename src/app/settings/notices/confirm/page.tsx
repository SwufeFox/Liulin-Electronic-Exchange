import type { Metadata } from "next";
import { ConfirmNotifyEmail } from "@/components/confirm-notify-email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "确认提示邮箱",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConfirmNotifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  return <ConfirmNotifyEmail token={token} />;
}
