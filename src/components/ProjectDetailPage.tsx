"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, AlertCircle, Maximize2, Phone, X } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { Breadcrumbs } from "@/components/ds/Breadcrumbs";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { getCategoryProjects, RelatedProject } from "@/rest/store-catalog";
import { ProjectsPageSkeleton } from "@/components/Skeletons";
import { SITE_PHONE_DISPLAY, SITE_PHONE_HREF } from "@/lib/siteContact";

interface ProjectDetailProps {
  projectId: string;
  categoryNames?: Record<string, string>;
}

export default function ProjectDetailPage({ projectId, categoryNames = {} }: ProjectDetailProps) {
  const searchParams = useSearchParams();
  const catalogCategorySlug = searchParams.get("catalogCategory") || undefined;
  const catalogSubcategory = searchParams.get("catalogSubcategory") || undefined;
  const [project, setProject] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [relatedProjects, setRelatedProjects] = useState<RelatedProject[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [relatedError, setRelatedError] = useState<string | null>(null);
  const [relatedRetryCount, setRelatedRetryCount] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchProject() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.entities.Project.get(projectId);
        if (!cancelled) {
          if (data) {
            setRelatedProjects([]);
            setRelatedError(null);
            setRelatedLoading(false);
            setProject(data as Record<string, unknown>);
          } else {
            setError("پروژه یافت نشد");
          }
          setLoading(false);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(apiErrorMessage(err));
          setLoading(false);
        }
      }
    }

    fetchProject();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Fetch related projects
  useEffect(() => {
    if (!project) return;

    const categorySlug = String(project.category_slug ?? project.categorySlug ?? "");
    const subcategory = (project.subcategory as string) || undefined;

    if (!categorySlug) return;

    let cancelled = false;

    async function fetchRelated() {
      setRelatedLoading(true);
      setRelatedError(null);
      setRelatedProjects([]);
      try {
        const projects = await getCategoryProjects(categorySlug, subcategory, 6);
        if (!cancelled) {
          setRelatedProjects(projects.filter((p) => p.id !== projectId));
        }
      } catch (err) {
        console.error("Failed to load related projects:", err);
        if (!cancelled) {
          setRelatedProjects([]);
          setRelatedError(apiErrorMessage(err) || "بارگذاری پروژه‌های مشابه ناموفق بود.");
        }
      } finally {
        if (!cancelled) {
          setRelatedLoading(false);
        }
      }
    }

    fetchRelated();

    return () => {
      cancelled = true;
    };
  }, [project, projectId, relatedRetryCount]);

  useEffect(() => {
    if (!lightbox) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightbox]);

  if (loading) {
    return <ProjectsPageSkeleton />;
  }

  if (error || !project) {
    return (
      <div className="ds-container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-20 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-6 w-6" aria-hidden />
        </span>
        <p className="font-body text-sm text-muted-foreground" role="alert">
          {error || "پروژه یافت نشد"}
        </p>
        <Link href="/projects" className="ds-btn ds-btn--outline ds-btn--sm">
          بازگشت به نمونه‌های اجرا
        </Link>
      </div>
    );
  }

  const title = (project.title as string) || "پروژه";
  const coverImage = String(project.cover_image ?? project.coverImage ?? "");
  const description = (project.description as string) || "";
  const subcategory = (project.subcategory as string) || "";
  const categorySlug = String(project.category_slug ?? project.categorySlug ?? "");
  const categoryLabel = categoryNames[categorySlug] || "دسته پروژه‌ها";
  const returnCategorySlug = catalogCategorySlug || categorySlug;
  const returnSubcategory = catalogSubcategory ?? subcategory;
  const catalogParams = new URLSearchParams();
  if (returnCategorySlug) catalogParams.set("category", returnCategorySlug);
  if (returnSubcategory) catalogParams.set("subcategory", returnSubcategory);
  const catalogHref = `/catalog${catalogParams.size ? `?${catalogParams.toString()}` : ""}`;
  const projectDetailHref = (id: string) => {
    if (!catalogCategorySlug) return `/projects/${encodeURIComponent(id)}`;
    const query = new URLSearchParams({ catalogCategory: catalogCategorySlug });
    if (catalogSubcategory) query.set("catalogSubcategory", catalogSubcategory);
    return `/projects/${encodeURIComponent(id)}?${query.toString()}`;
  };
  const images = (project.images as string[]) || [];
  const coverImageUrl = coverImage || images[0] || "";
  const galleryImages = images.filter((img) => img !== coverImageUrl);
  const projectsHref = categorySlug
    ? `/projects?category=${encodeURIComponent(categorySlug)}`
    : "/projects";

  return (
    <div className="bg-background pb-16">
      <div className="ds-container pt-5 sm:pt-7">
        <Breadcrumbs
          items={[
            { label: "نمونه‌های اجرا", href: "/projects" },
            ...(categorySlug ? [{ label: categoryLabel, href: projectsHref }] : []),
            { label: title },
          ]}
        />
      </div>

      <header className="ds-container mt-5 sm:mt-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="ds-eyebrow">نمونه اجرا</p>
            <h1 className="ds-display mt-2 text-3xl leading-tight sm:text-4xl">
              {title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {categorySlug ? (
                <Link href={projectsHref} className="ds-chip text-xs" data-active="true">
                  {categoryLabel}
                </Link>
              ) : null}
              {subcategory ? (
                <span className="rounded-full border border-border/70 px-3 py-1 font-body text-xs text-muted-foreground">
                  {subcategory}
                </span>
              ) : null}
            </div>
          </div>
          <Link href={projectsHref} className="ds-btn ds-btn--outline ds-btn--sm shrink-0">
            همه نمونه‌ها
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </header>

      {coverImageUrl ? (
        <div className="ds-container mt-6 sm:mt-8">
          <button
            type="button"
            onClick={() => setLightbox(coverImageUrl)}
            className="group relative block w-full overflow-hidden rounded-[calc(var(--radius)+0.35rem)] border border-border/70"
            aria-label={`بزرگ‌نمایی تصویر ${title}`}
          >
            <div className="relative aspect-[16/10] sm:aspect-[16/9]">
              <OptimizedImage
                src={coverImageUrl}
                alt={title}
                fill
                sizes="(max-width: 1024px) 100vw, 1100px"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                priority
              />
              <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background/70 px-3 py-1.5 font-body text-xs text-foreground backdrop-blur">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden />
                بزرگ‌نمایی
              </span>
            </div>
          </button>
        </div>
      ) : null}

      <div className="ds-container mt-8 sm:mt-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="space-y-8">
            <div className="ds-card p-5 sm:p-7">
              <p className="ds-eyebrow">درباره این پروژه</p>
              <h2 className="ds-title mt-2 text-lg sm:text-xl">روایت اجرا</h2>
              {description ? (
                <p className="mt-4 font-body text-sm leading-8 text-muted-foreground">
                  {description}
                </p>
              ) : (
                <p className="mt-4 font-body text-sm leading-8 text-muted-foreground">
                  جزئیات این پروژه به‌زودی تکمیل می‌شود. برای مشاهده نمونه‌های مشابه یا
                  دریافت مشاوره با ما در تماس باشید.
                </p>
              )}
            </div>

            {galleryImages.length > 0 ? (
              <div>
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="ds-eyebrow">تصاویر بیشتر</p>
                    <h2 className="ds-title mt-1 text-lg">گالری اجرا</h2>
                  </div>
                  <span className="ds-meta">
                    {images.length.toLocaleString("fa-IR")} تصویر
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {galleryImages.map((img, index) => (
                    <button
                      key={`${img}-${index}`}
                      type="button"
                      onClick={() => setLightbox(img)}
                      className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border/70"
                      aria-label={`بزرگ‌نمایی تصویر ${index + 2} از ${title}`}
                    >
                      <OptimizedImage
                        src={img}
                        alt={`${title} - تصویر ${index + 2}`}
                        fill
                        sizes="(max-width: 640px) 50vw, 360px"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="relative overflow-hidden rounded-[calc(var(--radius)+0.35rem)] border border-primary/25 bg-[radial-gradient(ellipse_at_80%_0%,hsl(var(--primary)/0.14),transparent_55%),hsl(var(--card))] p-5 sm:p-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="ds-title text-base sm:text-lg">پارچهٔ همین دسته را ببینید</p>
                  <p className="mt-1 font-body text-sm leading-7 text-muted-foreground">
                    برای دیدن مدل‌ها و ترکیب رنگ‌های مرتبط، کاتالوگ را مرور کنید.
                  </p>
                </div>
                <Link href={catalogHref} className="ds-btn ds-btn--primary ds-btn--sm shrink-0">
                  مشاهده کاتالوگ
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </div>
          </div>

          <aside className="order-first space-y-4 lg:order-none lg:sticky lg:top-[calc(var(--ds-header-h)+1.25rem)]">
            <div className="ds-card p-5">
              <h2 className="ds-title text-base">اطلاعات پروژه</h2>
              <dl className="mt-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-3">
                  <dt className="font-body text-xs text-muted-foreground">دسته‌بندی</dt>
                  <dd className="font-body text-sm text-foreground">{categoryLabel}</dd>
                </div>
                {subcategory ? (
                  <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-3">
                    <dt className="font-body text-xs text-muted-foreground">زیردسته</dt>
                    <dd className="font-body text-sm text-foreground">{subcategory}</dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-body text-xs text-muted-foreground">تعداد تصاویر</dt>
                  <dd className="font-body text-sm text-foreground">
                    {(images.length || 1).toLocaleString("fa-IR")}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="ds-card p-5">
              <p className="font-body text-sm leading-7 text-muted-foreground">
                برای اجرای مشابه در فضای خود، مشاوره و برآورد رایگان بگیرید.
              </p>
              <a href={SITE_PHONE_HREF} className="ds-btn ds-btn--primary ds-btn--sm mt-4 w-full">
                <Phone className="h-4 w-4" aria-hidden />
                <span dir="ltr">{SITE_PHONE_DISPLAY}</span>
              </a>
              <Link href="/contact" className="ds-btn ds-btn--outline ds-btn--sm mt-2 w-full">
                درخواست مشاوره
              </Link>
            </div>
          </aside>
        </div>

        {/* Similar Projects */}
        <section className="mt-12 border-t border-border/60 pt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="ds-eyebrow">پیشنهاد بعدی</p>
              <h2 className="ds-title mt-1 text-lg sm:text-xl">پروژه‌های مشابه</h2>
            </div>
            {relatedProjects.length > 0 ? (
              <Link href={projectsHref} className="ds-arrow-link">
                همه نمونه‌ها
              </Link>
            ) : null}
          </div>

          {relatedLoading ? (
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
              {[...Array(3)].map((_, index) => (
                <div key={index} className="animate-pulse">
                  <div className="aspect-[4/3] rounded-2xl bg-secondary/30" />
                  <div className="mt-3 h-5 w-3/4 rounded bg-secondary/30" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-secondary/30" />
                </div>
              ))}
            </div>
          ) : relatedError ? (
            <div className="py-6 text-center">
              <p className="font-body text-sm text-muted-foreground">{relatedError}</p>
              <button
                type="button"
                onClick={() => setRelatedRetryCount((count) => count + 1)}
                className="ds-btn ds-btn--outline ds-btn--sm mt-3"
              >
                تلاش دوباره
              </button>
            </div>
          ) : relatedProjects.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border/70 py-10 text-center font-body text-sm text-muted-foreground">
              پروژه مشابهی در این دسته ثبت نشده است.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
              {relatedProjects.map((related) => (
                <Link
                  key={related.id}
                  href={projectDetailHref(related.id)}
                  className="group block overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors hover:border-primary/45"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {related.cover_image ? (
                      <OptimizedImage
                        src={related.cover_image}
                        alt={related.title}
                        fill
                        sizes="(max-width: 640px) 50vw, 33vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-secondary/40" />
                    )}
                    <div className="ds-scrim" />
                  </div>
                  <div className="p-3.5 sm:p-4">
                    <h3 className="font-display text-sm font-bold leading-6 text-foreground transition-colors group-hover:text-primary sm:text-base">
                      {related.title}
                    </h3>
                    {related.subcategory ? (
                      <p className="mt-1 line-clamp-1 font-body text-xs text-muted-foreground">
                        {related.subcategory}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-6">
          <Link href={projectsHref} className="ds-arrow-link">
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            بازگشت به نمونه‌های اجرا
          </Link>
          <span className="ds-meta">پرده آنتیک · نمونه اجرا</span>
        </div>
      </div>

      {lightbox ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`تصویر ${title}`}
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground"
            aria-label="بستن تصویر"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          <div
            className="relative max-h-[85vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-border/70"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative aspect-[4/3] max-h-[85vh]">
              <OptimizedImage
                src={lightbox}
                alt={title}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
