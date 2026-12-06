import { Suspense } from "react";
import ProjectDetailPage from "@/components/ProjectDetailPage";
import { ProjectDetailPageSkeleton } from "@/components/Skeletons";
import { getProjects } from "@/lib/server-data";

export const revalidate = 3600;
export const runtime = 'edge';

export async function generateStaticParams(): Promise<Array<{ id: string }>> {
  try {
    const projects = await getProjects({}, 50);
    return (projects || [])
      .map((p) => ({ id: String((p as { id?: string }).id || "") }))
      .filter((p) => p.id);
  } catch {
    return [];
  }
}

export default async function ProjectDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<ProjectDetailPageSkeleton />}>
      <ProjectDetailPage projectId={id} />
    </Suspense>
  );
}
