import type { Metadata } from "next";
import { rawSearchParams } from "@/lib/search-params";
import { PasswordResetForm } from "@/components/password-reset-form";
import { PasswordResetRequestForm } from "@/components/password-reset-request-form";

export const metadata: Metadata = {
  title: "重置密码",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = rawSearchParams(await searchParams);
  const token = typeof params.token === "string" ? params.token : undefined;

  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="lee-surface rounded-2xl p-6 sm:p-8">
        <h1 className="text-xl font-bold text-foreground-intense">
          {token ? "设置新密码" : "重置密码"}
        </h1>
        <p className="mt-2 text-xs leading-5 text-foreground-subtle">
          {token
            ? "链接 1 小时内有效。重置成功后，其他设备会自动退出登录。"
            : "输入注册邮箱，我们会发送一封带重置链接的邮件。"}
        </p>
        <div className="mt-6">
          {token ? <PasswordResetForm token={token} /> : <PasswordResetRequestForm />}
        </div>
      </div>
    </main>
  );
}
