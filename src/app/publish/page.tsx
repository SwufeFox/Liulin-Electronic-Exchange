import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCategoriesWithCounts, getAllCourses } from "@/server/market";
import { toQuery, type RawSearchParams } from "@/lib/search-params";
import { POST_KINDS, type PostKind } from "@/lib/domain";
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
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6">
      <header className="border-b border-border pb-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold tracking-widest text-primary">
              LLeeX
            </span>
            <span className="text-border-strong">/</span>
            <span className="font-mono text-xs text-foreground-subtle">
              LIULIN ELECTRONIC EXCHANGE
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
            发布挂牌
          </h1>
        </div>
      </header>

      <div className="mt-8">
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
      </div>
    </main>
  );
}