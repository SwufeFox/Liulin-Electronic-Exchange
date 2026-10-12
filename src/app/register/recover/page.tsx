import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@appica/ui-react/card";
import { Brand } from "@/components/brand";
import { RegistrationRecoveryForm } from "@/components/registration-recovery-form";
import { getCurrentUser, safeNextPath } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "恢复注册",
  description: "为尚未完成邮箱验证的账户重新发送确认邮件。",
  robots: { index: false, follow: false },
};

export default async function RegistrationRecoveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : "/");

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-md items-center px-4 py-12 sm:px-6">
      <div className="w-full">
        <div className="mb-6">
          <Brand />
        </div>
        <Card
          className="[--card-radius:var(--radius-xl)]"
          contentProps={{ className: "gap-0 p-6 sm:p-8" }}
        >
          <h1 className="text-2xl font-bold text-foreground-intense">恢复注册</h1>
          <p className="mt-2 text-xs leading-5 text-foreground-subtle">
            输入注册邮箱和原密码，为待验证账户重新发送确认邮件。账户信息和已有业务记录都会保留。
          </p>
          <div className="mt-6">
            <RegistrationRecoveryForm next={next} />
          </div>
        </Card>
      </div>
    </div>
  );
}
