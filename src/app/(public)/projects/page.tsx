import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import { getCurtainCategories } from "@/lib/server-data";
import { ProjectsPageSkeleton } from "@/components/Skeletons";
import ProjectsListClientWrapper from "./ProjectsListClientWrapper";

/** ISR: projects index is public; categories come from cached server-data. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "نمونه‌های اجرا",
  description: "گالری پروژه‌های اجراشده پرده آنتیک در فضاهای مسکونی و اداری.",
  path: "/projects",
});

export default async function ProjectsPage() {
  let categories: Array<{ id: string; name: string; slug: string; image: string | null; description: string }> = [];
  let categoriesError = false;

  try {
    categories = await getCurtainCategories();
  } catch {
    categories = [];
    categoriesError = true;
  }

  return (
    <Suspense fallback={<ProjectsPageSkeleton />}>
      <ProjectsListClientWrapper categories={categories} categoriesError={categoriesError} />
    </Suspense>
  );
}
