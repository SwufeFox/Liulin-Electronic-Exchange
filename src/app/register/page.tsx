import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { toQuery, type RawSearchParams } from "@/lib/search-params";
import { Card } from "@appica/ui-react/card";
import { RegisterForm } from "@/components/register-form";
import { Brand } from "@/components/brand";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "注册",
  description: "注册柳林电子交易所，开始搜索、收藏与发布西财课程资料。",
  robots: { index: false, follow: true },
};

export default async function RegisterPage({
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
          <h1 className="text-2xl font-bold text-foreground-intense">创建账号</h1>
          <p className="mt-2 text-xs leading-5 text-foreground-subtle">
            注册后即可发布资料、闲置、求购和经验内容。
          </p>
          <div className="mt-6">
            <RegisterForm next={next} />
          </div>
        </Card>

        <p className="mt-5 text-center text-xs leading-5 text-foreground-subtle">
          注册即表示你已阅读并同意{" "}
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