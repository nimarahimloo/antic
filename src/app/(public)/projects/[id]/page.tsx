import { Suspense } from "react";
import ProjectDetailPage from "@/components/ProjectDetailPage";
import { ProjectDetailPageSkeleton } from "@/components/Skeletons";
import { getProjects } from "@/lib/server-data";

export const revalidate = 3600;
export const runtime = 'edge';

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
