import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { getCurtainCategories } from "@/lib/server-data";
import { ProjectsPageSkeleton } from "@/components/Skeletons";
import ProjectsListClientWrapper from "./ProjectsListClientWrapper";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "نمونه‌های اجرا",
  description: "گالری پروژه‌های اجراشده پرده آنتیک در فضاهای مسکونی و اداری.",
  path: "/projects",
});

export default async function ProjectsPage() {
  await connection();
  let categories: Array<{ id: string; name: string; slug: string; image: string | null; description: string }> = [];

  try {
    categories = await getCurtainCategories();
  } catch {
    categories = [];
  }

  return (
    <Suspense fallback={<ProjectsPageSkeleton />}>
      <ProjectsListClientWrapper categories={categories} />
    </Suspense>
  );
}
