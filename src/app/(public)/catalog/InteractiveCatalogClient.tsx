"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, ChevronLeft, Layers, Phone, X } from "lucide-react";
import CurtainPreview from "@/components/catalog/CurtainPreview";
import PageHero from "@/components/PageHero";
import { preloadCurtainRenderTemplates } from "@/components/catalog/LiveChromaPreview";
import { useCurtainCategories, Category, parseSubs } from "@/hooks/useCurtainCategories";
import type { CurtainCategory } from "@/lib/server-data";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { getRootCategories } from "@/lib/categoryTree";
import { getCategoryProjects, getCurtainModelRelatedProjects, RelatedProject } from "@/rest/store-catalog";
import { api } from "@/api";
import { CatalogCardSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";
import { InteractiveCatalogSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";
import { ModelGrid } from "./ModelGrid";
import { cn } from "@/lib/utils";
import { OptimizedImage } from "@/components/ui/image";
import CategoryProjectsSlider from "@/components/sections/CategoryProjectsSlider";
import ProductSlider from "@/components/sections/ProductSlider";
interface InteractiveCatalogClientProps {

  /** Normalized categories from `@/lib/server-data` (RSC). */
  initialCategories?: CurtainCategory[];
  initialCategory?: string;
  initialCategoryCounts: Record<string, number>;
  initialSubcategory?: string;
}

export default function InteractiveCatalogClient({
  initialCategories,
  initialCategory,
  initialCategoryCounts,
  initialSubcategory,
}: InteractiveCatalogClientProps) {
  const {
    categories: allCats,
    loading: catsLoading,
    error: categoriesError,
    reload: reloadCategories,
  } = useCurtainCategories({
    initialData: initialCategories,
  });

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || "");
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(initialSubcategory || "");
  const [modelFetchAttempt, setModelFetchAttempt] = useState(0);

  const [modelsResult, setModelsResult] = useState<{
    queryKey: string;
    items: Record<string, unknown>[];
    error: string | null;
  } | null>(null);
  const [selectedModel, setSelectedModel] = useState<Record<string, unknown> | null>(null);
  const categoryCounts = initialCategoryCounts;
  const [relatedProjectsResult, setRelatedProjectsResult] = useState<{
    modelId: string;
    projects: RelatedProject[];
  } | null>(null);
  const [categoryProjectsResult, setCategoryProjectsResult] = useState<{
    queryKey: string;
    projects: RelatedProject[];
    error: string | null;
  } | null>(null);
  const [categoryProjectsAttempt, setCategoryProjectsAttempt] = useState(0);

  useEffect(() => {
    setSelectedCategory(initialCategory || ""); // eslint-disable-line react-hooks/set-state-in-effect
    setSelectedSubcategory(initialSubcategory || "");
    setSelectedModel(null);
  }, [initialCategory, initialSubcategory]);

  // A catalog with nothing selected looks broken. Open the first available
  // root category so visitors immediately see fabrics. Only run once on mount.
  const autoSelectedRef = useRef(false);
  useEffect(() => {
    if (autoSelectedRef.current || selectedCategory) return;
    const firstRoot = getRootCategories(allCats, { includeSpace: false })[0];
    if (firstRoot) {
      autoSelectedRef.current = true;
      setSelectedCategory(firstRoot.slug); // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, [allCats, selectedCategory]);

  const categories = useMemo(() => {
    const cats: Category[] =
      allCats.length > 0
        ? allCats
        : (initialCategories ?? []).map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            image: c.image,
            description: c.description || "",
            order: c.order || 0,
            subcategories: c.subcategories?.length
              ? c.subcategories
              : parseSubs(c.subcategories as unknown),
            inCatalog: (c.in_catalog ?? c.inCatalog ?? true) !== false,
            in_catalog: (c.in_catalog ?? c.inCatalog ?? true) !== false,
            backgroundImage: c.backgroundImage,
            backgroundGradient: c.backgroundGradient,
          }));

    const roots = getRootCategories(cats, { includeSpace: false });
    const flat: Array<{ slug: string; name: string; image: string | null; isSub: boolean; parentSlug?: string }> = [];
    for (const root of roots) {
      flat.push({ slug: root.slug, name: root.name, image: root.image || null, isSub: false, parentSlug: undefined });
      for (const sub of parseSubs(root.subcategories)) {
        flat.push({ slug: sub.slug, name: sub.name, image: root.image || null, isSub: true, parentSlug: root.slug });
      }
    }
    return flat;
  }, [allCats, initialCategories]);

  // Find the selected category and subcategory info from the flat categories list
  // Also get full category info (description, background image, etc.) from allCats
  const selectedCategoryInfo = useMemo(() => {
    if (!selectedCategory) return null;
    
    // Find in flat categories to check if it's a subcategory
    const flatCat = categories.find((c) => c.slug === selectedCategory);
    const isSub = flatCat?.isSub ?? false;
    const parentSlug = flatCat?.parentSlug;
    
    // For subcategories, we display using the parent category's info
    // and the subcategory name as the title
    if (isSub && parentSlug) {
      const parentCat = allCats.find((c) => c.slug === parentSlug);
      return {
        id: parentCat?.id ?? "",
        name: flatCat.name,
        slug: selectedCategory,
        image: parentCat?.image ?? null,
        description: parentCat?.description ?? "",
        order: parentCat?.order ?? 0,
        subcategories: parentCat?.subcategories ?? [],
        inCatalog: parentCat?.inCatalog ?? true,
        in_catalog: parentCat?.in_catalog ?? true,
        backgroundImage: parentCat?.backgroundImage,
        backgroundGradient: parentCat?.backgroundGradient,
        parent_slug: parentSlug,
        isSub: true,
      };
    }
    
    // For main categories, return full info directly
    const cat = allCats.find((c) => c.slug === selectedCategory);
    if (!cat) return null;
    
    return {
      ...cat,
      isSub: false,
    };
  }, [selectedCategory, categories, allCats]);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
    pointerId: null as number | null,
  });
  const resumeTimer = useRef<NodeJS.Timeout | null>(null);
  const [paused, setPaused] = useState(false);
  const [_isDragging, _setIsDragging] = useState(false);

  useEffect(() => {
    if (selectedCategory) preloadCurtainRenderTemplates();
  }, [selectedCategory]);

  const pauseAuto = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!categories.length || !element) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let isVisible = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const syncAutoplay = () => {
      if (timer) clearInterval(timer);
      timer = null;
      if (!isVisible || document.visibilityState !== "visible" || reducedMotion.matches || paused) return;
      timer = setInterval(() => {
        const el = scrollerRef.current;
        if (!el || dragRef.current.active) return;
        const max = el.scrollWidth - el.clientWidth;
        if (max <= 4) return;
        if (el.scrollLeft >= max - 2) el.scrollLeft = 0;
        else el.scrollLeft += 0.75;
      }, 24);
    };
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = Boolean(entry?.isIntersecting);
      syncAutoplay();
    }, { rootMargin: "96px 0px" });
    observer.observe(element);
    document.addEventListener("visibilitychange", syncAutoplay);
    reducedMotion.addEventListener("change", syncAutoplay);
    return () => {
      if (timer) clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncAutoplay);
      reducedMotion.removeEventListener("change", syncAutoplay);
    };
  }, [categories.length, paused]);

  const onPointerDown = (e: React.PointerEvent) => {
    const el = scrollerRef.current;
    // Touch scrolling is handled natively by the horizontal overflow container.
    // Capturing a pointer from a category button retargets pointerup and can
    // suppress the button's click on mobile browsers.
    if (!el || e.pointerType === "touch" || (e.target instanceof Element && e.target.closest("button"))) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
      pointerId: e.pointerId,
    };
    pauseAuto();
    el.setPointerCapture(e.pointerId);
    _setIsDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 4) dragRef.current.moved = true;
    el.scrollLeft = dragRef.current.scrollLeft - dx;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const el = scrollerRef.current;
    if (el) el.releasePointerCapture(e.pointerId);
    dragRef.current.active = false;
    _setIsDragging(false);
  };

  const modelQueryKey = JSON.stringify([
    selectedCategory,
    selectedSubcategory,
    modelFetchAttempt,
  ]);
  const loading = Boolean(selectedCategory) && modelsResult?.queryKey !== modelQueryKey;
  const currentModelsResult = modelsResult?.queryKey === modelQueryKey ? modelsResult : null;
  const gridItems = currentModelsResult?.items ?? [];
  const categoryProjectsQueryKey = JSON.stringify([selectedCategory, selectedSubcategory, categoryProjectsAttempt]);
  const currentCategoryProjectsResult = categoryProjectsResult?.queryKey === categoryProjectsQueryKey
    ? categoryProjectsResult
    : null;
  const categoryProjects = currentCategoryProjectsResult?.projects ?? [];
  const categoryProjectsLoading = Boolean(selectedCategory) && !currentCategoryProjectsResult;
  const categoryProjectsError = currentCategoryProjectsResult?.error ?? null;

  // Fetch fabrics when category/subcategory changes
  useEffect(() => {
    if (!selectedCategory) return;

    const controller = new AbortController();

    const params: Record<string, string> = {
      category_slug: selectedCategory,
    };
    if (selectedSubcategory) {
      params.subcategory = selectedSubcategory;
    }

    api.entities.CurtainModel.filter(params, { limit: 50, signal: controller.signal })
      .then((items: unknown[]) => {
        if (!controller.signal.aborted) {
          const typedItems = items as Record<string, unknown>[];
          const normalizedItems = typedItems.map((item) => ({
            ...item,
            image: item.image ?? null,
            install_image: item.install_image ?? null,
            color: item.color ?? null,
            color_code: item.color_code ?? null,
            fabric: item.fabric ?? null,
            texture: item.texture ?? null,
            material: item.material ?? null,
            description: item.description ?? null,
            category_slug: item.category_slug ?? null,
            subcategory: item.subcategory ?? null,
          }));
          setModelsResult({
            queryKey: modelQueryKey,
            items: normalizedItems,
            error: null,
          });
        }
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch models:", err);
          setModelsResult({
            queryKey: modelQueryKey,
            items: [],
            error: "امکان بارگذاری پارچه‌ها وجود ندارد. لطفاً دوباره تلاش کنید.",
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [modelFetchAttempt, modelQueryKey, selectedCategory, selectedSubcategory]);

  // Fetch completed projects for the selected curtain category, independently
  // from the currently selected fabric.
  useEffect(() => {
    if (!selectedCategory) return;

    const controller = new AbortController();
    getCategoryProjects(selectedCategory, selectedSubcategory || undefined, 20, controller.signal)
      .then((projects) => {
        if (!controller.signal.aborted) {
          setCategoryProjectsResult({ queryKey: categoryProjectsQueryKey, projects, error: null });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCategoryProjectsResult({
            queryKey: categoryProjectsQueryKey,
            projects: [],
            error: "بارگذاری پروژه‌های اجراشده ناموفق بود.",
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedCategory, selectedSubcategory, categoryProjectsAttempt, categoryProjectsQueryKey]);

  // Fetch related projects when model selected
  const selectedModelId = selectedModel?.id ? String(selectedModel.id) : null;
  const relatedProjects = relatedProjectsResult?.modelId === selectedModelId
    ? relatedProjectsResult.projects
    : [];
  const relatedProjectsLoading = Boolean(selectedModelId) && relatedProjectsResult?.modelId !== selectedModelId;

  useEffect(() => {
    if (!selectedModelId) return;

    const controller = new AbortController();

    getCurtainModelRelatedProjects(selectedModelId, 6, controller.signal)
      .then((projects: RelatedProject[]) => {
        if (!controller.signal.aborted) setRelatedProjectsResult({ modelId: selectedModelId, projects });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch related projects:", err);
          setRelatedProjectsResult({ modelId: selectedModelId, projects: [] });
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedModelId]);

  const handleModelClick = useCallback(
    (model: Record<string, unknown>) => {
      setSelectedModel(model);
      pauseAuto();
    },
    [pauseAuto],
  );

  const clearSelection = useCallback(() => {
    setSelectedModel(null);
  }, []);

  if (catsLoading && !categories.length) {
    return <InteractiveCatalogSkeleton />;
  }

  const renderModelsGrid = () => {
    // When a model is selected, show model detail view
    if (selectedModel) {
      return (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="ds-eyebrow">جزئیات مدل</p>
              <h2 className="ds-title mt-1">
                پارچهٔ «{String(selectedModel?.name) || String(selectedModel?.code)}»
              </h2>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="ds-btn ds-btn--outline ds-btn--sm"
            >
              <X className="h-4 w-4" aria-hidden />
              بازگشت به لیست
            </button>
          </div>
          <CurtainPreview
            fabric={selectedModel as React.ComponentProps<typeof CurtainPreview>["fabric"]}
            publicMode
          />
        </motion.div>
      );
    }

    return (
      <>
        {/* Selected category header */}
        {selectedCategoryInfo && (
          <div className="mb-6 rounded-2xl border border-border/70 bg-card/45 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="ds-eyebrow">دستهٔ انتخاب‌شده</p>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <h2 className="ds-title">
                    {selectedCategoryInfo.name}
                    {selectedCategoryInfo.isSub ? " (زیردسته)" : ""}
                  </h2>
                  {(categoryCounts[selectedCategory] ?? 0) > 0 ? (
                    <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 font-body text-xs text-primary">
                      {(categoryCounts[selectedCategory] ?? 0).toLocaleString("fa-IR")} مدل
                    </span>
                  ) : null}
                </div>
                {selectedCategoryInfo.description ? (
                  <p className="mt-2.5 max-w-2xl font-body text-sm leading-7 text-muted-foreground">
                    {selectedCategoryInfo.description}
                  </p>
                ) : null}
              </div>
              <a href={SITE_PHONE_HREF} className="ds-btn ds-btn--outline ds-btn--sm shrink-0">
                <Phone className="h-3.5 w-3.5" aria-hidden />
                تماس برای سفارش
              </a>
            </div>
          </div>
        )}

        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-foreground">
            {selectedCategoryInfo
              ? `مدل‌های ${selectedCategoryInfo.name}`
              : "دسته‌ای انتخاب نشده"}
            {!loading && gridItems.length > 0 ? (
              <span className="ms-2 font-body text-xs font-normal text-muted-foreground">
                ({gridItems.length.toLocaleString("fa-IR")} مدل)
              </span>
            ) : null}
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <CatalogCardSkeleton key={i} />
            ))}
          </div>
        ) : currentModelsResult?.error ? (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="font-body text-sm text-destructive">{currentModelsResult.error}</p>
            <button
              type="button"
              onClick={() => setModelFetchAttempt((attempt) => attempt + 1)}
              className="mt-3 rounded-full border border-destructive px-4 py-2 text-sm font-bold text-destructive transition-colors hover:bg-destructive/10"
            >
              دوباره تلاش کنید
            </button>
          </div>
        ) : gridItems.length === 0 ? (
          <div className="ds-empty">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
              <Layers className="h-5 w-5" aria-hidden />
            </span>
            <p className="font-display text-base font-bold text-foreground">
              برای این دسته مدلی ثبت نشده
            </p>
            <p className="max-w-sm font-body text-sm leading-7 text-muted-foreground">
              دسته دیگری را انتخاب کنید یا برای مشاوره انتخاب پارچه با ما تماس بگیرید.
            </p>
            <a href={SITE_PHONE_HREF} className="ds-btn ds-btn--outline ds-btn--sm mt-2">
              <Phone className="h-3.5 w-3.5" aria-hidden />
              مشاوره تلفنی
            </a>
          </div>
        ) : (
          <React.Fragment>
            <ModelGrid
              gridItems={gridItems}
              selectedModel={selectedModel}
              handleModelClick={handleModelClick}
            />

          </React.Fragment>
        )}
      </>
    );
  };

  return (
    <div className="bg-background">
      <PageHero
        pageKey="catalog"
        compact
        eyebrow="کاتالوگ"
        title="پارچه‌ها و مدل‌ها"
        description="دسته‌ای را انتخاب کنید تا مدل‌ها، بافت و رنگ‌ها را ببینید. برای انتخاب دقیق‌تر، با ما مشورت کنید."
        breadcrumbs={[{ label: "کاتالوگ" }]}
      />

      <div className="ds-container pt-6 sm:pt-8">
        <div className="flex items-center gap-2.5 border-b border-border/60 pb-4">
          <h2 className="ds-title text-base">دسته‌بندی‌ها</h2>
          <span className="ds-meta">
            {categories.length.toLocaleString("fa-IR")} دسته
          </span>
        </div>
      </div>

      <div className="ds-container mt-5">
        <div className="relative">
          <div
            ref={scrollerRef}
            dir="rtl"
            className="-mx-[var(--ds-gutter)] flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-[var(--ds-gutter)] pb-3 no-scrollbar sm:gap-4"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {categories.length === 0 ? (
              categoriesError ? (
                <div role="alert" className="flex min-w-full flex-col items-center gap-3 py-6 text-center">
                  <p className="font-body text-sm text-destructive">بارگذاری دسته‌بندی‌ها انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
                  <button type="button" onClick={() => void reloadCategories(true)} className="ds-btn ds-btn--outline ds-btn--sm">
                    دوباره تلاش کنید
                  </button>
                </div>
              ) : (
                <p className="min-w-full py-6 text-center font-body text-sm text-muted-foreground">
                  دسته‌بندی‌ای برای نمایش وجود ندارد.
                </p>
              )
            ) : categories.map((cat, index) => {
              const isActive =
                (cat.isSub && cat.slug === selectedSubcategory) ||
                (!cat.isSub && cat.slug === selectedCategory && !selectedSubcategory);
              const count = categoryCounts[cat.slug] ?? 0;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    if (cat.isSub) {
                      setSelectedSubcategory(cat.slug);
                      setSelectedCategory(cat.parentSlug || "");
                    } else {
                      setSelectedCategory(cat.slug);
                      setSelectedSubcategory("");
                    }
                    setSelectedModel(null);
                    pauseAuto();
                  }}
                  className={cn(
                    "group relative h-52 w-40 shrink-0 snap-start overflow-hidden rounded-2xl border text-right shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-60 sm:w-48",
                    isActive
                      ? "border-primary ring-2 ring-primary/40"
                      : "border-border/70 hover:border-primary/50",
                  )}
                >
                  {cat.image ? (
                    <OptimizedImage
                      src={cat.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 160px, 192px"
                      className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                    />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-secondary via-card to-background" aria-hidden>
                      <span className="font-display text-3xl font-black text-foreground/35">{cat.name.slice(0, 2)}</span>
                    </span>
                  )}
                  <span className="ds-scrim" aria-hidden />
                  <span className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                    <span className="ds-num rounded-full border border-foreground/15 bg-background/55 px-2 py-1 text-xs text-foreground/80 backdrop-blur">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {isActive ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                        <Check className="h-3.5 w-3.5" aria-hidden />
                      </span>
                    ) : cat.isSub ? (
                      <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 font-body text-xs text-foreground/80 backdrop-blur">
                        زیردسته
                      </span>
                    ) : count > 0 ? (
                      <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 font-body text-xs text-foreground/80 backdrop-blur">
                        {count.toLocaleString("fa-IR")} مدل
                      </span>
                    ) : null}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 block p-3.5 text-right">
                    <span className={cn("block truncate font-display text-base font-bold leading-6", isActive ? "text-primary" : "text-foreground")}>
                      {cat.name}
                    </span>
                    <span className="mt-1 inline-flex min-h-7 items-center gap-1 font-body text-xs text-primary">
                      مشاهده مدل‌ها
                      <ChevronLeft className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" aria-hidden />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-l from-background to-transparent" />
        </div>
      </div>

      <div className="ds-container">

      <div className={selectedModel ? "grid gap-6 pb-10 lg:grid-cols-[minmax(0,1fr)_380px]" : "grid gap-6 pb-10"}>
        <div className="min-w-0">{renderModelsGrid()}</div>

        {selectedModel && <aside className="space-y-4 lg:sticky lg:top-[calc(var(--ds-header-h)+var(--ds-stories-h)+1.25rem)] lg:self-start">
          {selectedModel && (
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              className="ds-panel p-4"
            >
              <h3 className="font-display text-lg font-bold mb-4">پروژه‌های مرتبط</h3>
              {relatedProjectsLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-20 bg-secondary/30 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : relatedProjects.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">پروژه مرتبطی یافت نشد</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {relatedProjects.map((project) => (
                    <Link
                      key={project.id}
                      href={`/projects/${encodeURIComponent(project.id)}?catalogCategory=${encodeURIComponent(selectedCategory)}${selectedSubcategory ? `&catalogSubcategory=${encodeURIComponent(selectedSubcategory)}` : ""}`}
                      className="flex gap-3 p-3 rounded-xl hover:bg-secondary/30 transition-colors"
                    >
                      <div className="relative w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden bg-secondary/30">
                        {project.cover_image ? (
                          <OptimizedImage
                            src={project.cover_image}
                            alt={project.title as string}
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                              />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-body text-sm font-medium line-clamp-2">{project.title}</p>
                        {project.category_slug && (
                          <p className="font-body text-xs text-muted-foreground mt-1">{project.category_slug}</p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </aside>}
      </div>
      </div>

      {selectedCategory && (
        <>
          <CategoryProjectsSlider
            projects={categoryProjects}
            categorySlug={selectedCategory}
            subcategory={selectedSubcategory || undefined}
            loading={categoryProjectsLoading}
            error={categoryProjectsError}
            onRetry={() => setCategoryProjectsAttempt((attempt) => attempt + 1)}
          />
          <ProductSlider />
        </>
      )}
    </div>
  );
}
