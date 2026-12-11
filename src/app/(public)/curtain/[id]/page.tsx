import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Phone } from "lucide-react";
import {
  getCurtainCategories,
  getCurtainModel,
  getProjectsByCategory,
} from "@/lib/server-data";
import CurtainPreview from "@/components/catalog/CurtainPreview";
import ProjectCard from "@/components/ProjectCard";
import { Breadcrumbs } from "@/components/ds/Breadcrumbs";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { CurtainDetailPageSkeleton } from "@/components/Skeletons";

export const revalidate = 3600; // ISR: revalidate curtain model every hour

interface CurtainDetailPageProps {
  params: Promise<{ id: string }>;
}

interface CurtainModel {
  id?: string;
  code?: string;
  name?: string;
  image?: string;
  install_image?: string;
  color?: string;
  color_code?: string;
  fabric?: string;
  texture?: string;
  material?: string;
  category_slug?: string;
  description?: string;
}

async function getModel(id: string) {
  const model = await getCurtainModel(id);
  if (!model) return null;

  const categorySlug = (model as CurtainModel).category_slug;
  let relatedProjects: Array<{ id: string; title: string; cover_image?: string }> = [];
  let categoryName = "";

  if (categorySlug) {
    try {
      const [projects, categories] = await Promise.all([
        getProjectsByCategory(String(categorySlug)),
        getCurtainCategories(true),
      ]);
      relatedProjects = projects as Array<{ id: string; title: string; cover_image?: string }>;
      categoryName =
        categories.find((category) => category.slug === categorySlug)?.name ?? "";
    } catch {
      relatedProjects = [];
    }
  }

  return { model: model as CurtainModel, relatedProjects, categoryName };
}

export async function generateMetadata({ params }: CurtainDetailPageProps) {
  try {
    const resolvedParams = await params;
    const data = await getModel(resolvedParams.id);
    if (!data?.model) return { title: "مدل پیدا نشد" };

    const model = data.model;
    return {
      title: String(model.code || model.name || "پرده آنتیک"),
      description: String(model.description || "").slice(0, 160),
      openGraph: {
        title: String(model.code || model.name || "پرده آنتیک"),
        description: String(model.description || "").slice(0, 160),
        images: model.image ? [String(model.image)] : [],
      },
    };
  } catch {
    return { title: "پرده آنتیک" };
  }
}

async function CurtainDetailServer({ params }: CurtainDetailPageProps) {
  const resolvedParams = await params;
  const data = await getModel(resolvedParams.id);

  if (!data?.model) {
    notFound();
  }

  const { model, relatedProjects, categoryName } = data;

  return (
    <div className="bg-background pb-16">
      <div className="ds-container pt-5 sm:pt-7">
        <Breadcrumbs
          items={[
            { label: "کاتالوگ", href: "/catalog" },
            ...(categoryName
              ? [
                  {
                    label: categoryName,
                    href: `/catalog/${encodeURIComponent(
                      String(model.category_slug)
                    )}/`,
                  },
                ]
              : []),
            { label: String(model.name || model.code || "مدل پرده") },
          ]}
        />
      </div>

      <div className="ds-container mt-5 sm:mt-7">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-[calc(var(--ds-header-h)+var(--ds-stories-h)+1.25rem)]">
              <CurtainPreview fabric={model} publicMode />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              {model.code ? (
                <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-body text-xs text-primary">
                  {String(model.code)}
                </span>
              ) : null}
              {categoryName ? (
                <span className="rounded-full border border-border/70 px-3 py-1 font-body text-xs text-muted-foreground">
                  {categoryName}
                </span>
              ) : null}
            </div>

            <h1 className="ds-display mt-4 text-3xl leading-tight sm:text-4xl">
              {String(model.name || model.code)}
            </h1>

            {model.description ? (
              <p className="mt-3 max-w-xl font-body text-sm leading-8 text-muted-foreground">
                {String(model.description)}
              </p>
            ) : null}

            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3">
              {model.fabric ? <Spec label="نوع پارچه" value={String(model.fabric)} /> : null}
              {model.color ? <Spec label="رنگ" value={String(model.color)} /> : null}
              {model.texture ? <Spec label="بافت" value={String(model.texture)} /> : null}
              {model.material ? <Spec label="جنس" value={String(model.material)} /> : null}
            </div>

            {model.color_code ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-border/60 bg-card/45 px-4 py-3">
                <span
                  className="h-8 w-8 shrink-0 rounded-lg border border-border/70"
                  style={{ backgroundColor: String(model.color_code) }}
                  aria-hidden
                />
                <div>
                  <p className="font-body text-xs text-muted-foreground">نمونه رنگ</p>
                  <p className="font-display text-xs font-bold text-foreground">
                    {String(model.color || model.color_code)}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <a
                href={SITE_PHONE_HREF}
                className="ds-btn ds-btn--primary w-full sm:w-auto"
                aria-label={`مشاوره و سفارش تلفنی مدل ${String(model.name || model.code || "")}`}
              >
                <Phone className="h-4 w-4" aria-hidden />
                مشاوره و سفارش
              </a>
              <Link href="/catalog" className="ds-btn ds-btn--outline w-full sm:w-auto">
                بازگشت به کاتالوگ
              </Link>
            </div>
          </div>
        </div>

        {relatedProjects.length > 0 ? (
          <section className="mt-12 border-t border-border/60 pt-8 sm:mt-16">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="ds-eyebrow">همین دسته</p>
                <h2 className="ds-title mt-1 text-lg sm:text-xl">نمونه‌های اجرا شده مرتبط</h2>
              </div>
              {model.category_slug ? (
                <Link
                  href={`/projects?category=${encodeURIComponent(String(model.category_slug))}`}
                  className="ds-arrow-link"
                >
                  مشاهده همه
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                </Link>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
              {relatedProjects.slice(0, 6).map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/45 px-4 py-3">
      <p className="font-body text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-sm font-bold text-foreground">{value}</p>
    </div>
  );
}

export default async function CurtainDetailPage({ params }: CurtainDetailPageProps) {
  return (
    <Suspense fallback={<CurtainDetailPageSkeleton />}>
      <CurtainDetailServer params={params} />
    </Suspense>
  );
}
