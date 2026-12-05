"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Search, Phone, X } from "lucide-react";
import CurtainPreview from "@/components/catalog/CurtainPreview";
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
  initialSubcategory,
  initialCategoryCounts,
}: InteractiveCatalogClientProps) {
  const {
    categories: allCats,
    loading: catsLoading,
    error: categoriesError,
    reload: reloadCategories,
  } = useCurtainCategories({
    catalogOnly: true,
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
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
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
        flat.push({ slug: sub.slug, name: sub.name, image: null, isSub: true, parentSlug: root.slug });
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
  const searchDebounceTimer = useRef<NodeJS.Timeout | null>(null);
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
      if (searchDebounceTimer.current) clearTimeout(searchDebounceTimer.current);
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
    debouncedSearch,
    modelFetchAttempt,
  ]);
  const loading = Boolean(selectedCategory) && modelsResult?.queryKey !== modelQueryKey;
  const searchDebouncing = search !== debouncedSearch;
  const currentModelsResult = modelsResult?.queryKey === modelQueryKey ? modelsResult : null;
  const gridItems = currentModelsResult?.items ?? [];
  const categoryProjectsQueryKey = JSON.stringify([selectedCategory, selectedSubcategory, categoryProjectsAttempt]);
  const currentCategoryProjectsResult = categoryProjectsResult?.queryKey === categoryProjectsQueryKey
    ? categoryProjectsResult
    : null;
  const categoryProjects = currentCategoryProjectsResult?.projects ?? [];
  const categoryProjectsLoading = Boolean(selectedCategory) && !currentCategoryProjectsResult;
  const categoryProjectsError = currentCategoryProjectsResult?.error ?? null;

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchDebounceTimer.current) clearTimeout(searchDebounceTimer.current);
    searchDebounceTimer.current = setTimeout(() => {
      searchDebounceTimer.current = null;
      setDebouncedSearch(value);
    }, 300);
  };

  // Fetch fabrics when category/subcategory/search changes
  useEffect(() => {
    if (!selectedCategory) return;

    const controller = new AbortController();

    const params: Record<string, string> = {
      category_slug: selectedCategory,
    };
    if (selectedSubcategory) {
      params.subcategory = selectedSubcategory;
    }

    api.entities.CurtainModel.filter(params, { search: debouncedSearch, limit: 50, signal: controller.signal })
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
  }, [debouncedSearch, modelFetchAttempt, modelQueryKey, selectedCategory, selectedSubcategory]);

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
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">
              پارچهٔ «{String(selectedModel?.name) || String(selectedModel?.code)}»
            </h2>
            <button
              onClick={clearSelection}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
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
        {/* Category header with description and background */}
        {selectedCategoryInfo && (
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold mb-2">
              {selectedCategoryInfo.name}
              {selectedCategoryInfo.isSub && " (زیردسته)"}
            </h2>
            {selectedCategoryInfo.description && (
              <p className="font-body text-sm text-muted-foreground mb-3">
                {selectedCategoryInfo.description}
              </p>
            )}
            {/* Background image or gradient for the category */}
            {selectedCategoryInfo.image && (
              <div className="relative h-48 rounded-xl overflow-hidden -mx-4 -mt-4 mb-4">
                <OptimizedImage
                  src={selectedCategoryInfo.image}
                  alt={selectedCategoryInfo.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 420px"
                  className="object-cover"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold">
            {selectedCategoryInfo
              ? `پارچه‌های ${selectedCategoryInfo.name}`
              : "دسته‌ای انتخاب نشده"}
          </h2>
          {selectedCategory && (
            <a
              href={`tel:${SITE_PHONE_HREF}`}
              className="flex items-center gap-2 text-sm text-primary hover:text-primary/80 font-medium"
            >
              <Phone className="h-4 w-4" />
              تماس برای سفارش
            </a>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
              تلاش دوباره
            </button>
          </div>
        ) : gridItems.length === 0 ? (
          <div className="text-center py-12">
            <svg
              className="mx-auto h-12 w-12 text-muted-foreground/50"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
            <p className="mt-4 font-body text-muted-foreground">
              {debouncedSearch
                ? `هیچ پارچه‌ای برای «${debouncedSearch}» یافت نشد`
                : "برای مشاهده پارچه‌ها، یک دسته را انتخاب کنید"}
            </p>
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
    <div className="flex flex-col gap-6">
      <div className="relative">
        <div
          ref={scrollerRef}
          className="flex gap-3 overflow-x-auto scrollbar-hide pb-4 -mx-4 px-4"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {categories.length === 0 ? (
            categoriesError ? (
              <div role="alert" className="flex min-w-full flex-col items-center gap-3 py-6 text-center">
                <p className="font-body text-sm text-destructive">بارگذاری دسته‌بندی‌ها ناموفق بود.</p>
                <button
                  type="button"
                  onClick={() => void reloadCategories(true)}
                  className="rounded-full border border-destructive px-4 py-2 text-sm font-bold text-destructive transition-colors hover:bg-destructive/10"
                >
                  تلاش دوباره
                </button>
              </div>
            ) : (
              <p className="min-w-full py-6 text-center font-body text-sm text-muted-foreground">
                دسته‌بندی‌ای برای نمایش وجود ندارد.
              </p>
            )
          ) : categories.map((cat) => {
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
                className={`flex-shrink-0 flex flex-col items-center gap-2 rounded-2xl transition-all duration-300 ${
                  isActive
                    ? "bg-primary/10 border-2 border-primary"
                    : "bg-background border border-secondary/40 hover:border-primary/50"
                }`}
                style={{ width: cat.isSub ? 100 : 120 }}
              >
                <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-secondary/30">
                  {cat.image ? (
                    <OptimizedImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 002-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                  )}
                  {isActive && (
                    <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                      <span className="bg-primary text-primary-foreground px-2 py-1 rounded-full text-xs font-bold">
                        انتخاب شده
                      </span>
                    </div>
                  )}
                </div>
                <span className="font-body text-sm font-medium text-center leading-snug line-clamp-2">
                  {cat.name}
                </span>
                {count > 0 && (
                  <span className="font-body text-xs text-muted-foreground bg-secondary/50 px-2 py-0.5 rounded-full">
                    {count} پارچه
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-background to-transparent pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none" />
      </div>

      <div className="relative max-w-xl mx-auto w-full">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground h-5 w-5" />
        <input
          type="search"
          placeholder="جستجو در پارچه‌ها..."
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="w-full pl-12 pr-4 py-3 rounded-xl border border-secondary/40 bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 font-body text-sm"
          aria-label="جستجوی پارچه‌ها"
        />
        {searchDebouncing && (
          <span className="mt-2 inline-flex items-center gap-1.5 font-body text-xs text-muted-foreground" role="status" aria-live="polite">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" aria-hidden="true" />
            در حال جستجو…
          </span>
        )}
      </div>

      <div className={selectedModel ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" : "grid gap-6"}>
        <div className="min-w-0">{renderModelsGrid()}</div>

        {selectedModel && <aside className="lg:sticky lg:top-24 space-y-4">
          {selectedModel && (
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-background border border-secondary/40 rounded-2xl p-4"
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
                            className="w-full h-full object-cover"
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
          <ProductSlider
            curtainCategorySlug={selectedCategory}
            categoryName={selectedCategoryInfo?.name}
          />
        </>
      )}
    </div>
  );
}
