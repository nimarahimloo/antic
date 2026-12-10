import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Images } from "lucide-react";
import PageHero from "@/components/PageHero";
import ProjectCard from "@/components/ProjectCard";
import { Section } from "@/components/ds";
import { getCurtainCategory, getProjects } from "@/lib/server-data";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 3600;

interface PortfolioCategoryPageProps {
  params: Promise<{ slug: string }>;
}

type ProjectItem = {
  id: string;
  title: string;
  cover_image?: string;
  subcategory?: string;
};

async function getCategoryAndProjects({ params }: PortfolioCategoryPageProps) {
  const { slug } = await params;
  const [category, rows] = await Promise.all([
    getCurtainCategory(slug),
    getProjects({ category_slug: slug }, 100),
  ]);

  if (!category) {
    return null;
  }

  const projects = Array.isArray(rows) ? (rows as ProjectItem[]) : [];

  return { category, projects };
}

export async function generateMetadata({
  params,
}: PortfolioCategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const category = await getCurtainCategory(slug);
    if (!category) {
      return pageMetadata({
        title: "نمونه‌های اجرا",
        description: "نمونه‌های اجرای پرده آنتیک.",
        path: `/projects/category/${encodeURIComponent(slug)}`,
      });
    }
    return pageMetadata({
      title: `${category.name} — نمونه‌های اجرا`,
      description:
        category.description ||
        `نمونه‌های اجرای پرده در دسته ${category.name} را ببینید و ایده بگیرید.`,
      path: `/projects/category/${encodeURIComponent(slug)}`,
      image: category.image ?? undefined,
    });
  } catch {
    return pageMetadata({
      title: "نمونه‌های اجرا",
      description: "نمونه‌های اجرای پرده آنتیک.",
      path: `/projects/category/${encodeURIComponent(slug)}`,
    });
  }
}

export default async function PortfolioCategoryPage({
  params,
}: PortfolioCategoryPageProps) {
  const data = await getCategoryAndProjects({ params });

  if (!data) {
    notFound();
  }

  const { category, projects } = data;

  return (
    <main className="bg-background pb-[var(--ds-section-y)]">
      <PageHero
        pageKey="project-category"
        compact
        eyebrow="نمونه‌های اجرا"
        title={category.name}
        description={
          category.description ||
          "نمونه‌های اجراشده این دسته را ببینید و ایده بگیرید."
        }
        breadcrumbs={[
          { label: "نمونه‌های اجرا", href: "/projects" },
          { label: category.name },
        ]}
        imageSrc={category.image ?? undefined}
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-3 py-1.5 font-body text-xs text-foreground">
          <Images className="h-3.5 w-3.5 text-primary" aria-hidden />
          {projects.length.toLocaleString("fa-IR")} نمونه اجرا
        </span>
      </PageHero>

      {category.subcategories?.length ? (
        <Section tight>
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="ds-eyebrow">زیردسته‌ها</p>
              <h2 className="ds-title mt-1 text-lg">لیست زیردسته‌ها</h2>
            </div>
            <Link href="/projects" className="ds-arrow-link">
              همه دسته‌ها
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
            {category.subcategories.map((sub: { name: string; slug: string }) => (
              <Link
                key={sub.slug}
                href={`/projects/category/${category.slug}/${sub.slug}`}
                className="group relative overflow-hidden rounded-xl border border-border/70 bg-card/50 p-4 transition-colors hover:border-primary/50"
                aria-label={`مشاهده نمونه‌های ${sub.name}`}
              >
                <span className="font-display text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                  {sub.name}
                </span>
                <span className="mt-1 block font-body text-xs text-muted-foreground">
                  نمونه‌های {sub.name}
                </span>
              </Link>
            ))}
          </div>
        </Section>
      ) : null}

      <Section tight>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ds-eyebrow">نمونه‌های اجرا</p>
            <h2 className="ds-title mt-1 text-lg sm:text-xl">همه نمونه‌های {category.name}</h2>
          </div>
          <span className="ds-meta">
            {projects.length.toLocaleString("fa-IR")} پروژه
          </span>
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
              هنوز نمونه‌ای در این دسته ثبت نشده است.
            </p>
            <Link href="/projects" className="ds-btn ds-btn--outline ds-btn--sm mt-4">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              بازگشت به نمونه‌ها
            </Link>
          </div>
        )}
      </Section>
    </main>
  );
}
