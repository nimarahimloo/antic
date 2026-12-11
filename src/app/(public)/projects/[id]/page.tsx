import type { Metadata } from "next";
import { Suspense } from "react";
import ProjectDetailPage from "@/components/ProjectDetailPage";
import { ProjectDetailPageSkeleton } from "@/components/Skeletons";
import { getCurtainCategories, getProject } from "@/lib/server-data";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const project = (await getProject(id)) as Record<string, unknown> | null;
    const title = String(project?.title || "نمونه اجرا");
    const description = String(
      project?.description || "نمونه اجرای پرده توسط پرده آنتیک."
    ).slice(0, 160);
    return pageMetadata({
      title,
      description,
      path: `/projects/${encodeURIComponent(id)}`,
      image: typeof project?.cover_image === "string" ? project.cover_image : undefined,
    });
  } catch {
    return pageMetadata({
      title: "نمونه اجرا",
      description: "نمونه‌های اجرای پرده آنتیک.",
      path: `/projects/${encodeURIComponent(id)}`,
    });
  }
}

export default async function ProjectDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let categoryNames: Record<string, string> = {};
  try {
    const categories = await getCurtainCategories(true);
    categoryNames = Object.fromEntries(
      categories.map((category) => [category.slug, category.name])
    );
  } catch {
    categoryNames = {};
  }

  return (
    <Suspense fallback={<ProjectDetailPageSkeleton />}>
      <ProjectDetailPage projectId={id} categoryNames={categoryNames} />
    </Suspense>
  );
}
