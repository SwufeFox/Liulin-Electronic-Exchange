import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCategoriesWithCounts, getAllCourses } from "@/server/market";
import { toQuery, type RawSearchParams } from "@/lib/search-params";
import { POST_KINDS, type PostKind } from "@/lib/domain";
import { Card } from "@appica/ui-react/card";
import { PageHeader, PageShell } from "@/components/page-shell";
import { PublishForm } from "@/components/publish-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "发布",
  description:
    "发布课程资料、校园闲置、求资料或经验内容。",
  robots: { index: false, follow: true },
};

export default async function PublishPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const query = toQuery(await searchParams);
  const user = await getCurrentUser();
  const returnTo = query.kind ? `/publish?kind=${encodeURIComponent(query.kind)}` : "/publish";
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  const defaultKind = POST_KINDS.includes(query.kind as PostKind)
    ? (query.kind as PostKind)
    : "GOODS";
  const [categories, courses] = await Promise.all([
    getCategoriesWithCounts(),
    getAllCourses(200),
  ]);
  return (
    <PageShell width="wide">
      <PageHeader
        eyebrow="内容发布"
        title="发布"
        description="选择类型后填写对应信息。描述越具体，越容易被找到。"
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
        <PublishForm
          categories={categories.map((category) => ({
            slug: category.slug,
            name: category.name,
            icon: category.icon,
          }))}
          courses={courses.map((course) => ({
            name: course.name,
            code: course.code,
          }))}
          defaultCourse={query.course}
          defaultKind={defaultKind}
        />

        <aside className="space-y-4">
          <Card className="p-5 bg-background-subtle border-border/80 shadow-2xs">
            <p className="text-xs font-medium text-primary">鼓励挂什么</p>
            <h2 className="mt-1 text-sm font-bold text-foreground-intense">欢迎的内容</h2>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-foreground-muted">
              <li className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shrink-0" />
                你的原创笔记、整理与思维导图
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shrink-0" />
                获得原作者授权的资料
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shrink-0" />
                MIT / CC 等开源许可的内容
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shrink-0" />
                公开的官方文件与公共领域数据
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shrink-0" />
                闲置教材、数码与生活用品
              </li>
            </ul>
          </Card>

          <Card className="p-5 border-warning/30 bg-warning-subtle/40 shadow-2xs">
            <p className="text-xs font-bold text-warning-strong">不要发布</p>
            <ul className="mt-2.5 space-y-2 text-xs leading-5 text-foreground-muted">
              <li>• 盗版教材、付费课程与未授权真题答案</li>
              <li>• 色情、欺诈、恶意文件或垃圾广告</li>
              <li>• 涉及他人隐私或个人信息的文件</li>
            </ul>
          </Card>

          <Card className="p-5 bg-background-subtle border-border/80 shadow-2xs">
            <p className="text-xs font-semibold text-foreground-strong">发布之后</p>
            <p className="mt-1.5 text-xs leading-relaxed text-foreground-subtle">
              挂牌会立刻出现在市集大厅中，并同步收录至对应课程页面与你的个人主页。
            </p>
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}