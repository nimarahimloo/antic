import { notFound } from "next/navigation";
import Link from "next/link";
import { OptimizedImage } from "@/components/ui/image";
import { ArrowRight } from "lucide-react";
import CategoryCoverCard from "@/components/CategoryCoverCard";
import ProjectCard from "@/components/ProjectCard";
import { mosaicGridClass, mosaicItemClass } from "@/lib/mosaicLayout";
import { api } from "@/api";
import { getCurtainCategory } from "@/lib/server-data";

export const revalidate = 3600;

interface PortfolioCategoryPageProps {
  params: Promise<{ slug: string }>;
}

type CategoryType = Awaited<ReturnType<typeof getCurtainCategory>>;
type ProjectItem = {
  id: string;
  title: string;
  cover_image?: string;
  subcategory?: string;
};

async function getCategoryAndProjects({ params }: PortfolioCategoryPageProps) {
  const { slug } = await params;
  const category = await getCurtainCategory(slug);

  if (!category) {
    return null;
  }

  let projects: ProjectItem[] = [];

  try {
    const rows = await api.entities.Project.filter(
      { category_slug: slug },
      { sort: "-created_date", limit: 100 }
    );

    projects = Array.isArray(rows) ? (rows as ProjectItem[]) : [];
  } catch (error) {
    // Keep the category page available if the projects endpoint is temporarily unavailable.
    console.error("[projects/category] Failed to load projects", error);
  }

  return { category, projects };
}

function PortfolioCategoryPageContent({
  category,
  projects,
}: {
  category: NonNullable<CategoryType>;
  projects: ProjectItem[];
}) {
  // Category data is already loaded by the Server Component. Do not call
  // the client-only useCurtainCategories hook from this server-rendered tree.
  const rootProjects = projects.filter((project) => !project.subcategory);

  return (
    <div className="bg-background pb-20">
      <div className="mx-auto max-w-7xl px-5 pt-8 lg:px-10">
        <nav className="flex flex-wrap items-center gap-2 font-body text-xs text-muted-foreground">
          <Link href="/" className="hover:text-primary">
            خانه
          </Link>
          <ArrowRight className="h-3 w-3" />
          <Link href="/projects" className="hover:text-primary">
            نمونه‌های اجرا شده
          </Link>
          <ArrowRight className="h-3 w-3" />
          <span className="text-foreground">{category.name}</span>
        </nav>
      </div>

      <section className="mx-auto max-w-7xl px-5 py-10 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="eyebrow mb-3 block">نمونه کار</span>
            <h1 className="font-display text-3xl font-black text-foreground lg:text-4xl">
              {category.name}
            </h1>
            {category.description ? (
              <p className="mt-4 font-body text-sm leading-8 text-muted-foreground">
                {category.description}
              </p>
            ) : null}
          </div>

          {category.image ? (
            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-secondary/60">
              <OptimizedImage
                src={category.image}
                alt={category.name}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="h-full w-full object-cover"
                priority
              />
            </div>
          ) : null}
        </div>

        {category.subcategories?.length ? (
          <div className="mt-12">
            <h2 className="mb-5 font-display text-lg font-bold text-foreground">
              زیردسته‌ها
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {category.subcategories.map((sub: { name: string; slug: string }) => (
                <CategoryCoverCard
                  key={sub.slug}
                  name={sub.name}
                  image={category.image ?? undefined}
                  href={`/projects/category/${category.slug}/${sub.slug}`}
                />
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-12">
          <h2 className="mb-5 font-display text-lg font-bold text-foreground">
            نمونه‌ها
          </h2>
          <div className={mosaicGridClass}>
            {rootProjects.map((project, index) => (
              <ProjectCard
                key={project.id}
                project={project}
                className={mosaicItemClass(index)}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default async function PortfolioCategoryPage({
  params,
}: PortfolioCategoryPageProps) {
  const data = await getCategoryAndProjects({ params });

  if (!data) {
    notFound();
  }

  return (
    <PortfolioCategoryPageContent
      category={data.category}
      projects={data.projects}
    />
  );
}
