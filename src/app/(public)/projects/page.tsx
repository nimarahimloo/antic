import { Suspense } from "react";
import { connection } from "next/server";
import { getCurtainCategories } from "@/lib/server-data";
import { ProjectsPageSkeleton } from "@/components/Skeletons";
import ProjectsListClientWrapper from "./ProjectsListClientWrapper";

export const revalidate = 3600; // ISR: revalidate projects every hour

export default async function ProjectsPage() {
  // Load the current portfolio categories at request time; the API service is
  // not available during frontend image builds.
  await connection();
  let categories: Array<{ id: string; name: string; slug: string; image: string | null; description: string }> = [];
  
  try {
    categories = await getCurtainCategories();
  } catch {
    // Keep the route resilient to a temporary API failure without caching a
    // build-time empty catalogue; the next request can retry.
    categories = [];
  }

  return (
    <Suspense fallback={<ProjectsPageSkeleton />}>
      <ProjectsListClientWrapper categories={categories} />
    </Suspense>
  );
}