"use client";

import { useSearchParams } from "next/navigation";
import ProjectsList from "@/components/ProjectsList";

interface ProjectsListClientWrapperProps {
  categories: Array<{ id: string; name: string; slug: string; image: string | null; description: string }>;
  categoriesError?: boolean;
}

export default function ProjectsListClientWrapper({ categories, categoriesError = false }: ProjectsListClientWrapperProps) {
  const searchParams = useSearchParams();
  const _category = searchParams.get("category") || undefined;
  const _subcategory = searchParams.get("subcategory") || undefined;

  return <ProjectsList categories={categories} categoriesError={categoriesError} />;
}
