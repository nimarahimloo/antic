import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ProjectCard from "@/components/ProjectCard";
import { mosaicGridClass, mosaicItemClass } from "@/lib/mosaicLayout";
import { getCurtainCategory, getProjects } from "@/lib/server-data";

export const revalidate = 3600;

interface ProjectItem {
  id: string;
  title: string;
  cover_image?: string;
  subcategory?: string;
  [key: string]: unknown;
}

function normalizeSubcategory(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase()
    .replace(/[\s_]+/g, "-");
}

export default async function ProjectSubcategoryPage({
  params,
}: {
  params: Promise<{ slug: string; subcategory: string }>;
}) {
  const { slug, subcategory: subcategorySlug } = await params;
  const category = await getCurtainCategory(slug);

  if (!category) {
    notFound();
  }

  const subcategory = category.subcategories.find((item) => item.slug === subcategorySlug);
  if (!subcategory) {
    notFound();
  }

  let projects: ProjectItem[] = [];
  try {
    const rows = await getProjects({ category_slug: slug }, 100);
    const targetValues = new Set([
      normalizeSubcategory(subcategory.slug),
      normalizeSubcategory(subcategory.name),
    ]);
    const projectRows = Array.isArray(rows) ? rows as Record<string, unknown>[] : [];
    projects = projectRows
      .filter((row) => targetValues.has(normalizeSubcategory(row.subcategory)))
      .map((row) => ({
        id: String(row.id),
        title: String(row.title ?? "پروژه"),
        cover_image: String(row.cover_image ?? row.coverImage ?? "") || undefined,
        subcategory: typeof row.subcategory === "string" ? row.subcategory : undefined,
      }))
      .filter((project) => project.id);
  } catch (error) {
    // Keep the route available if the projects endpoint is temporarily unavailable.
    console.error("[projects/category/subcategory] Failed to load projects", error);
  }

  return (
    <div className="bg-background pb-20">
      <div className="mx-auto max-w-7xl px-5 pt-8 lg:px-10">
        <nav className="flex flex-wrap items-center gap-2 font-body text-xs text-muted-foreground">
          <Link href="/" className="hover:text-primary">خانه</Link>
          <ArrowRight className="h-3 w-3" />
          <Link href="/projects" className="hover:text-primary">نمونه‌های اجرا شده</Link>
          <ArrowRight className="h-3 w-3" />
          <Link href={`/projects/category/${category.slug}`} className="hover:text-primary">
            {category.name}
          </Link>
          <ArrowRight className="h-3 w-3" />
          <span className="text-foreground">{subcategory.name}</span>
        </nav>
      </div>

      <section className="mx-auto max-w-7xl px-5 py-10 lg:px-10">
        <span className="eyebrow mb-3 block">نمونه کار</span>
        <h1 className="font-display text-3xl font-black text-foreground lg:text-4xl">
          {subcategory.name}
        </h1>
        <p className="mt-3 font-body text-sm text-muted-foreground">دسته‌بندی: {category.name}</p>

        <div className="mt-10">
          <h2 className="mb-5 font-display text-lg font-bold text-foreground">نمونه‌ها</h2>
          {projects.length ? (
            <div className={mosaicGridClass}>
              {projects.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  className={mosaicItemClass(index)}
                />
              ))}
            </div>
          ) : (
            <p className="py-12 text-center font-body text-sm text-muted-foreground">
              در این زیردسته هنوز نمونه‌ای ثبت نشده است.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
