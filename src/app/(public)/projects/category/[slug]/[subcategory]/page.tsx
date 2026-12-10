import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHero from "@/components/PageHero";
import ProjectCard from "@/components/ProjectCard";
import { Section } from "@/components/ds";
import { getCurtainCategory, getProjects } from "@/lib/server-data";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 3600;

function normalizeSubcategory(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase()
    .replace(/[\s_]+/g, "-");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; subcategory: string }>;
}): Promise<Metadata> {
  const { slug, subcategory } = await params;
  try {
    const category = await getCurtainCategory(slug);
    const sub = category?.subcategories.find((item) => item.slug === subcategory);
    return pageMetadata({
      title: sub ? `${sub.name} — ${category?.name ?? "نمونه‌های اجرا"}` : "نمونه‌های اجرا",
      description: sub
        ? `نمونه‌های اجرا در زیردسته ${sub.name} از دسته ${category?.name ?? "پروژه‌ها"} را ببینید.`
        : "نمونه‌های اجرای پرده آنتیک.",
      path: `/projects/category/${encodeURIComponent(slug)}/${encodeURIComponent(subcategory)}`,
    });
  } catch {
    return pageMetadata({
      title: "نمونه‌های اجرا",
      description: "نمونه‌های اجرای پرده آنتیک.",
      path: `/projects/category/${encodeURIComponent(slug)}/${encodeURIComponent(subcategory)}`,
    });
  }
}

export default async function ProjectSubcategoryPage({
  params,
}: {
  params: Promise<{ slug: string; subcategory: string }>;
}) {
  const { slug, subcategory: subcategorySlug } = await params;
  const categoryPromise = getCurtainCategory(slug);
  const projectsPromise = getProjects({ category_slug: slug }, 100);
  const category = await categoryPromise;

  if (!category) {
    notFound();
  }

  const subcategory = category.subcategories.find((item) => item.slug === subcategorySlug);
  if (!subcategory) {
    notFound();
  }

  const rows = await projectsPromise;
  const targetValues = new Set([
    normalizeSubcategory(subcategory.slug),
    normalizeSubcategory(subcategory.name),
  ]);
  const projectRows = Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
  const projects = projectRows
    .filter((row) => targetValues.has(normalizeSubcategory(row.subcategory)))
    .map((row) => ({
      id: String(row.id),
      title: String(row.title ?? "پروژه"),
      cover_image: String(row.cover_image ?? row.coverImage ?? "") || undefined,
      subcategory: typeof row.subcategory === "string" ? row.subcategory : undefined,
    }))
    .filter((project) => project.id);

  return (
    <main className="bg-background pb-[var(--ds-section-y)]">
      <PageHero
        pageKey="project-category"
        compact
        eyebrow="نمونه‌های اجرا"
        title={subcategory.name}
        description={`نمونه‌های اجراشده در زیردسته ${subcategory.name} از مجموعه ${category.name}.`}
        breadcrumbs={[
          { label: "نمونه‌های اجرا", href: "/projects" },
          { label: category.name, href: `/projects/category/${category.slug}` },
          { label: subcategory.name },
        ]}
        imageSrc={category.image ?? undefined}
      />

      <Section tight>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ds-eyebrow">نمونه‌های اجرا</p>
            <h2 className="ds-title mt-1 text-lg sm:text-xl">همه نمونه‌های {subcategory.name}</h2>
          </div>
          <span className="ds-meta">{projects.length.toLocaleString("fa-IR")} پروژه</span>
        </div>

        {projects.length ? (
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
            {projects.map((project, index) => (
              <ProjectCard key={project.id} project={project} priority={index === 0} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 py-14 text-center">
            <p className="font-body text-sm text-muted-foreground">
              در این زیردسته هنوز نمونه‌ای ثبت نشده است.
            </p>
            <Link
              href={`/projects/category/${category.slug}`}
              className="ds-btn ds-btn--outline ds-btn--sm mt-4"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              بازگشت به {category.name}
            </Link>
          </div>
        )}
      </Section>
    </main>
  );
}
