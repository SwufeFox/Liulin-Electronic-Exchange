import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { toQuery, type RawSearchParams } from "@/lib/search-params";
import { Button } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { LoginForm } from "@/components/login-form";
import { Brand } from "@/components/brand";
import { demoLoginAction } from "@/app/actions/auth";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "登录",
  description: "登录柳林电子交易所，收藏、下载与发布西财课程资料。",
  robots: { index: false, follow: true },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");

  const query = toQuery(await searchParams);
  const next = safeNextPath(query.next);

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
          <h1 className="text-2xl font-bold text-foreground-intense">登录账号</h1>
          <p className="mt-2 text-xs leading-5 text-foreground-subtle">
            登录后可以收藏、下载、发布挂牌和管理订单。
          </p>
          <div className="mt-6">
            <LoginForm next={next} />
          </div>
        </Card>

        {env.demoLoginEnabled ? (
          <form action={demoLoginAction} className="mt-4 text-center">
            <Button type="submit" variant="ghost" size="sm">
              使用 demo 账号快速体验
            </Button>
          </form>
        ) : null}

        <p className="mt-5 text-center text-xs leading-5 text-foreground-subtle">
          登录即表示你已阅读并同意{" "}
          <Link href="/eura" prefetch={false} className="font-medium text-primary hover:underline">
            LLeeX EURA 终端用户协议
          </Link>
          {" "}与{" "}
          <Link href="/help/email" prefetch={false} className="font-medium text-primary hover:underline">
            西财邮箱使用说明
          </Link>
          。
        </p>
      </div>
    </div>
  );
}