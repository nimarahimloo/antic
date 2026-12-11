"use client";

import { OptimizedImage } from "@/components/ui/image";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle, ArrowLeft } from "lucide-react";
import { Breadcrumbs } from "@/components/ds/Breadcrumbs";

interface Collection {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  order: number;
  active: boolean;
}

interface Project {
  id: string;
  title: string;
  cover_image?: string;
  coverImage?: string;
  subcategory?: string;
  categorySlug?: string;
}

function projectCover(project: Project): string | undefined {
  return project.cover_image || project.coverImage || undefined;
}

interface CollectionPageContentProps {
  collection: Collection;
  slug: string;
}

function ProjectCard({ project, priority = false }: { project: Project; priority?: boolean }) {
  const cover = projectCover(project);
  return (
    <Link href={`/projects/${project.id}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors duration-300 hover:border-primary/50">
        {cover ? (
          <OptimizedImage
            src={cover}
            alt={project.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
            priority={priority}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-secondary via-card to-background" />
        )}
        <div className="ds-scrim" />
        <div className="absolute inset-x-0 bottom-0 p-4 text-start sm:p-5">
          <span className="mb-1.5 block font-body text-xs tracking-[0.16em] text-primary/90">
            نمونه اجرا
          </span>
          <h3 className="font-display text-sm font-bold text-foreground transition-colors group-hover:text-primary sm:text-lg">
            {project.title}
          </h3>
          {project.subcategory && (
            <p className="mt-1 line-clamp-1 font-body text-xs text-foreground/65">
              {project.subcategory}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

function ProjectsGrid({ projects, loading }: { projects: Project[]; loading: boolean }) {
  if (loading && !projects.length) {
    return (
      <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl border border-border/60 bg-secondary/30" />
        ))}
      </div>
    );
  }

  if (!projects.length) {
    return (
      <div className="ds-empty">
        <svg className="h-8 w-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <h3 className="font-display text-base font-bold text-foreground">
          پروژه‌ای در این مجموعه یافت نشد
        </h3>
        <p className="ds-body max-w-sm text-muted-foreground">
          به‌زودی نمونه‌های اجرا در این مجموعه اضافه می‌شود.
        </p>
        <Link href="/collections" className="ds-btn ds-btn--outline ds-btn--sm mt-4">
          بازگشت به مجموعه‌ها
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <div aria-busy={loading}>
      {loading && (
        <p className="mb-4 inline-flex items-center gap-2 font-body text-xs text-muted-foreground" role="status" aria-live="polite">
          <LoaderCircle className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          در حال به‌روزرسانی نمونه‌ها…
        </p>
      )}
      <div className={`grid grid-cols-2 gap-3.5 transition-opacity sm:gap-5 lg:grid-cols-4 ${loading ? "opacity-65" : "opacity-100"}`}>
        {projects.map((project, index) => (
          <ProjectCard key={project.id} project={project} priority={index === 0} />
        ))}
      </div>
    </div>
  );
}

export function CollectionPageContent({ collection, slug }: CollectionPageContentProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [errorResult, setErrorResult] = useState<{ key: string; message: string } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = JSON.stringify([slug, retryCount]);

  // Load every project belonging to this collection.
  useEffect(() => {
    if (!slug) return;
    let alive = true;
    const requestForKey = requestKey;
    fetch(`/api/entities/Collection/${encodeURIComponent(slug)}/projects`, {
      headers: { "Content-Type": "application/json" },
    })
      .then((r) => {
        if (!r.ok) throw new Error("خطا در بارگذاری پروژه‌ها");
        return r.json();
      })
      .then((data) => {
        if (!alive) return;
        setProjects(Array.isArray(data?.projects) ? data.projects : []);
        setErrorResult(null);
      })
      .catch(() => {
        // Handled failure: surfaced below with a retry action. Intentionally
        // not console.error'd — Next.js turns that into a dev-overlay error
        // even though the user already sees a recovery path.
        if (!alive) return;
        setErrorResult({ key: requestForKey, message: "امکان بارگذاری پروژه‌ها وجود ندارد. لطفاً دوباره تلاش کنید." });
      })
      .finally(() => {
        if (alive) setLoadedKey(requestForKey);
      });
    return () => { alive = false };
  }, [slug, retryCount, requestKey]);

  const loadingProjects = loadedKey !== requestKey;
  const error = errorResult?.key === requestKey ? errorResult.message : null;

  return (
    <div className="bg-background pb-8">
      <div className="ds-container pt-5 sm:pt-7">
        <Breadcrumbs
          items={[
            { label: "مجموعه‌ها", href: "/collections" },
            { label: collection.title },
          ]}
        />
      </div>

      {error && (
        <div className="ds-container mt-6">
          <div className="rounded-xl border border-destructive/25 bg-destructive/5 p-5">
            <p className="font-body text-sm text-destructive">{error}</p>
            <button
              type="button"
              onClick={() => {
                setRetryCount((count) => count + 1);
              }}
              className="ds-btn ds-btn--outline ds-btn--sm mt-3 border-destructive/50 text-destructive"
            >
              دوباره تلاش کنید
            </button>
          </div>
        </div>
      )}

      <section className="ds-container py-8 lg:py-12">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-14">
          <div>
            <p className="ds-eyebrow">مجموعه</p>
            <h1 className="ds-display mt-3">{collection.title}</h1>
            {collection.description ? (
              <p className="ds-lead mt-5 max-w-xl">{collection.description}</p>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-body text-xs text-primary">
                {projects.length.toLocaleString("fa-IR")} نمونه اجرا
              </span>
              <Link href="/projects" className="ds-arrow-link">
                همه نمونه‌ها
              </Link>
            </div>
          </div>
          {collection.coverImage ? (
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border/70 lg:aspect-[5/4]">
              <OptimizedImage
                src={collection.coverImage}
                alt={collection.title}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
                priority
              />
            </div>
          ) : null}
        </div>

        <div className="mt-10 lg:mt-14">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <h2 className="ds-title text-lg">پروژه‌های {collection.title}</h2>
          </div>
          <ProjectsGrid projects={projects} loading={loadingProjects} />
        </div>
      </section>
    </div>
  );
}
