import { prisma } from "@/lib/db";

export type CategoryWithCount = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  postCount: number;
};

export async function getCategoriesWithCounts(): Promise<CategoryWithCount[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          posts: { where: { status: "PUBLISHED" } },
        },
      },
    },
  });

  return categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    icon: category.icon,
    description: category.description,
    postCount: category._count.posts,
  }));
}

export async function getAllCourses(limit = 200) {
  return prisma.course.findMany({
    orderBy: { name: "asc" },
    take: limit,
    select: {
      id: true,
      name: true,
      slug: true,
      code: true,
      college: true,
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
  });
}
