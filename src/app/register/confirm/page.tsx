import type { Metadata } from "next";
import { ConfirmRegistration } from "@/components/confirm-registration";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "完成邮箱验证",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConfirmRegistrationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  return <ConfirmRegistration token={token} />;
}
