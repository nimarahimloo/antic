"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Layers, Phone, X } from "lucide-react";
import CurtainPreview from "@/components/catalog/CurtainPreview";
import PageHero from "@/components/PageHero";
import { preloadCurtainRenderTemplates } from "@/components/catalog/LiveChromaPreview";
import { useCurtainCategories, Category, parseSubs } from "@/hooks/useCurtainCategories";
import type { CurtainCategory } from "@/lib/server-data";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { getRootCategories } from "@/lib/categoryTree";
import { getCategoryProjects, getCurtainModelRelatedProjects, RelatedProject } from "@/rest/store-catalog";
import { api } from "@/api";
import { InteractiveCatalogSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";
import { ModelGrid } from "./ModelGrid";
import CatalogPagination from "@/components/catalog/CatalogPagination";
import CatalogToolbar from "@/components/catalog/CatalogToolbar";
import {
  CATALOG_SORTS,
  catalogHref,
  catalogTotalPages,
  parseCatalogQuery,
  type CatalogQueryPatch,
} from "@/lib/catalogParams";
import { cn } from "@/lib/utils";
import { OptimizedImage } from "@/components/ui/image";
import CategoryProjectsSlider from "@/components/sections/CategoryProjectsSlider";
import ProductSlider from "@/components/sections/ProductSlider";

interface InteractiveCatalogClientProps {
  /** Normalized categories from `@/lib/server-data` (RSC). */
  initialCategories?: CurtainCategory[];
  initialCategoryCounts: Record<string, number>;
  initialSubcategoryCounts?: Record<string, Record<string, number>>;
  initialTotalModels?: number;
}

function normalizeModelItem(item: Record<string, unknown>): Record<string, unknown> {
  return {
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
  };
}

/**
 * URL-driven catalog explorer.
 *
 * The query string is the single source of truth (`?category=&subcategory=
 * &q=&sort=&page=&size=&model=`), so selecting a category changes the URL,
 * refresh/back/share restore the exact view, and fabric lists are paged
 * server-side (limit/skip/search) instead of being truncated to the first
 * records. Category navigation is a sticky sidebar on desktop and chip
 * rails on mobile; related projects and accessories stay below the grid.
 */
export default function InteractiveCatalogClient({
  initialCategories,
  initialCategoryCounts,
  initialSubcategoryCounts = {},
  initialTotalModels = 0,
}: InteractiveCatalogClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = useMemo(() => parseCatalogQuery(searchParams), [searchParams]);
  const spString = searchParams.toString();

  const {
    categories: allCats,
    loading: catsLoading,
    error: categoriesError,
    reload: reloadCategories,
  } = useCurtainCategories({
    initialData: initialCategories,
  });

  const [modelFetchAttempt, setModelFetchAttempt] = useState(0);
  const [modelsResult, setModelsResult] = useState<{
    queryKey: string;
    items: Record<string, unknown>[];
    total: number;
    error: string | null;
  } | null>(null);
  const [fetchedModel, setFetchedModel] = useState<{
    key: string;
    model: Record<string, unknown> | null;
  } | null>(null);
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

  const rootCategories = useMemo(() => categories.filter((c) => !c.isSub), [categories]);
  const firstRootSlug = rootCategories[0]?.slug || "";

  // Resolve the URL selection: a subcategory slug passed as ?category= (old
  // links) is normalized to its parent; unknown subcategories are dropped.
  const resolved = useMemo(() => {
    const flat = new Map(categories.map((c) => [c.slug, c]));
    let category = query.category;
    let subcategory = query.subcategory;

    const catEntry = category ? flat.get(category) : undefined;
    if (catEntry?.isSub && catEntry.parentSlug) {
      subcategory = category;
      category = catEntry.parentSlug;
    } else if (subcategory && !category) {
      const subEntry = flat.get(subcategory);
      if (subEntry?.isSub) category = subEntry.parentSlug || "";
    }

    if (category && subcategory) {
      const parent = allCats.find((c) => c.slug === category);
      const valid = parent
        ? parseSubs(parent.subcategories).some((s) => s.slug === subcategory)
        : false;
      if (!valid) subcategory = "";
    }
    return { category, subcategory };
  }, [query.category, query.subcategory, categories, allCats]);

  const effCategory = resolved.category;
  const effSubcategory = resolved.subcategory;

  const navigate = useCallback(
    (patch: CatalogQueryPatch, mode: "push" | "replace" = "push") => {
      const href = catalogHref(searchParams, patch);
      if (mode === "replace") router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    },
    [router, searchParams],
  );

  // "All categories" keeps an explicit empty ?category= so a refresh stays in
  // all-mode instead of looking like a bare landing (which auto-opens the
  // first category below).
  const allCategoriesHref = useMemo(() => {
    const params = new URLSearchParams(searchParams);
    params.delete("subcategory");
    params.delete("model");
    params.delete("page");
    params.set("category", "");
    return `/catalog/?${params.toString()}`;
  }, [searchParams]);

  // Bare landing (/catalog/ with no params at all) opens the first category
  // and writes it to the URL, so refresh/share keep that exact section.
  // An unknown ?category= (removed/renamed slug) also falls back to it.
  const autoRedirectRef = useRef<string | null>(null);
  useEffect(() => {
    if (!categories.length || !firstRootSlug) return;
    let patch: CatalogQueryPatch | null = null;
    if (!spString) {
      patch = { category: firstRootSlug };
    } else if (query.category && !categories.some((c) => c.slug === query.category)) {
      patch = { category: firstRootSlug, subcategory: null, model: null };
    }
    if (!patch) return;
    const target = catalogHref(searchParams, patch);
    if (autoRedirectRef.current === target) return;
    autoRedirectRef.current = target;
    router.replace(target, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, firstRootSlug, spString, query.category]);

  const selectedCategoryInfo = useMemo(() => {
    if (!effCategory) return null;
    const parentCat = allCats.find((c) => c.slug === effCategory);
    if (effSubcategory) {
      const sub = parseSubs(parentCat?.subcategories).find((s) => s.slug === effSubcategory);
      return {
        id: parentCat?.id ?? "",
        name: sub?.name || effSubcategory,
        slug: effSubcategory,
        description: parentCat?.description ?? "",
        parent_slug: effCategory,
        isSub: true,
      };
    }
    if (!parentCat) return null;
    return {
      id: parentCat.id,
      name: parentCat.name,
      slug: parentCat.slug,
      description: parentCat.description ?? "",
      parent_slug: "",
      isSub: false,
    };
  }, [effCategory, effSubcategory, allCats]);

  const activeSubcategories = useMemo(() => {
    if (!effCategory) return [];
    const parent = allCats.find((c) => c.slug === effCategory);
    return parent ? parseSubs(parent.subcategories) : [];
  }, [effCategory, allCats]);

  useEffect(() => {
    if (effCategory) preloadCurtainRenderTemplates();
  }, [effCategory]);

  const apiSort = CATALOG_SORTS[query.sort].apiSort;
  const skip = (query.page - 1) * query.size;
  const awaitingAutoSelect = !spString && categories.length > 0;

  const modelQueryKey = JSON.stringify([
    effCategory,
    effSubcategory,
    query.q,
    query.sort,
    query.page,
    query.size,
    modelFetchAttempt,
  ]);
  const loading = modelsResult?.queryKey !== modelQueryKey;
  const currentModelsResult = modelsResult?.queryKey === modelQueryKey ? modelsResult : null;
  const gridItems = currentModelsResult?.items ?? [];
  const totalModels = currentModelsResult?.total ?? 0;
  const totalPages = catalogTotalPages(totalModels, query.size);

  // Fetch one server page of fabrics (+ total count) for the current view.
  useEffect(() => {
    if (awaitingAutoSelect) return;

    const controller = new AbortController();
    const filterParams: Record<string, string> = {};
    if (effCategory) filterParams.category_slug = effCategory;
    if (effSubcategory) filterParams.subcategory = effSubcategory;

    const itemsPromise = api.entities.CurtainModel.filter(filterParams, {
      limit: query.size,
      skip,
      sort: apiSort,
      search: query.q || undefined,
      signal: controller.signal,
    });
    const countPromise = api.entities.CurtainModel.count(filterParams, {
      search: query.q || undefined,
      signal: controller.signal,
    }).catch(() => null);

    Promise.all([itemsPromise, countPromise])
      .then(([items, totalCount]) => {
        if (controller.signal.aborted) return;
        const normalizedItems = (items as Record<string, unknown>[]).map(normalizeModelItem);
        const total =
          typeof totalCount === "number"
            ? totalCount
            : normalizedItems.length < query.size
              ? skip + normalizedItems.length
              : skip + normalizedItems.length + 1;
        setModelsResult({ queryKey: modelQueryKey, items: normalizedItems, total, error: null });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch models:", err);
          setModelsResult({
            queryKey: modelQueryKey,
            items: [],
            total: 0,
            error: "امکان بارگذاری پارچه‌ها وجود ندارد. لطفاً دوباره تلاش کنید.",
          });
        }
      });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelQueryKey, awaitingAutoSelect]);

  // Page beyond the end (e.g. after deletions/search): clamp via URL.
  useEffect(() => {
    if (!currentModelsResult || currentModelsResult.error || totalModels <= 0) return;
    if (query.page > totalPages) {
      navigate({ page: totalPages }, "replace");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentModelsResult, totalModels, totalPages, query.page]);

  // Open model (?model=<id>): prefer the card already on this page, otherwise
  // fetch the record so deep links/refreshes render the detail directly.
  const modelInGrid = gridItems.find((m) => String(m.id) === query.model);
  const fetchedForQuery =
    fetchedModel?.key === query.model ? fetchedModel.model : undefined;
  const selectedModel: Record<string, unknown> | null =
    query.model ? modelInGrid ?? fetchedForQuery ?? null : null;
  const modelFetchFailed = Boolean(
    query.model && !selectedModel && fetchedModel?.key === query.model && fetchedModel.model === null,
  );

  useEffect(() => {
    if (!query.model || modelInGrid || fetchedModel?.key === query.model) return;
    const controller = new AbortController();
    api.entities.CurtainModel.get(query.model, { signal: controller.signal })
      .then((model) => {
        if (!controller.signal.aborted) {
          setFetchedModel({
            key: query.model,
            model: normalizeModelItem(model as Record<string, unknown>),
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFetchedModel({ key: query.model, model: null });
      });
    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.model, Boolean(modelInGrid), fetchedModel?.key]);

  // Scroll the models section into view when a model is opened from the URL.
  useEffect(() => {
    if (!query.model) return;
    const el = document.getElementById("catalog-models");
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [query.model]);

  const handleModelClick = useCallback(
    (model: Record<string, unknown>) => {
      navigate({ model: String(model.id) });
    },
    [navigate],
  );

  // Related projects for the selected category (independent of the fabric).
  const categoryProjectsQueryKey = JSON.stringify([effCategory, effSubcategory, categoryProjectsAttempt]);
  const currentCategoryProjectsResult =
    categoryProjectsResult?.queryKey === categoryProjectsQueryKey ? categoryProjectsResult : null;
  const categoryProjects = currentCategoryProjectsResult?.projects ?? [];
  const categoryProjectsLoading = Boolean(effCategory) && !currentCategoryProjectsResult;
  const categoryProjectsError = currentCategoryProjectsResult?.error ?? null;

  useEffect(() => {
    if (!effCategory) return;

    const controller = new AbortController();
    getCategoryProjects(effCategory, effSubcategory || undefined, 20, controller.signal)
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
  }, [categoryProjectsQueryKey, effCategory, effSubcategory]);

  // Projects related to the currently open fabric.
  const selectedModelId = selectedModel?.id ? String(selectedModel.id) : null;
  const relatedProjects =
    relatedProjectsResult?.modelId === selectedModelId ? relatedProjectsResult.projects : [];
  const relatedProjectsLoading =
    Boolean(selectedModelId) && relatedProjectsResult?.modelId !== selectedModelId;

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

  const scrollToModels = useCallback(() => {
    const el = document.getElementById("catalog-models");
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, []);

  const rootHref = (slug: string) =>
    catalogHref(searchParams, { category: slug, subcategory: null, model: null, page: null });
  const subHref = (sub: string) =>
    catalogHref(searchParams, { subcategory: sub, model: null, page: null });

  const renderDesktopNav = () => (
    <nav aria-label="دسته‌بندی‌های کاتالوگ" className="space-y-1">
      <Link
        href={allCategoriesHref}
        prefetch={false}
        aria-current={!effCategory ? "true" : undefined}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
          router.push(allCategoriesHref, { scroll: false });
        }}
        className={cn(
          "flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 font-body text-sm transition-colors",
          !effCategory
            ? "bg-primary/10 font-bold text-primary"
            : "text-foreground/80 hover:bg-secondary/50 hover:text-foreground",
        )}
      >
        <span>همه دسته‌ها</span>
        {initialTotalModels > 0 ? (
          <span className="rounded-full border border-border/60 bg-background/60 px-2 py-0.5 text-xs text-muted-foreground">
            {initialTotalModels.toLocaleString("fa-IR")} مدل
          </span>
        ) : null}
      </Link>

      {rootCategories.map((root) => {
        const isActiveRoot = effCategory === root.slug;
        const exactActive = isActiveRoot && !effSubcategory;
        const count = initialCategoryCounts[root.slug] ?? 0;
        return (
          <div key={root.slug}>
            <Link
              href={rootHref(root.slug)}
              prefetch={false}
              aria-current={exactActive ? "true" : isActiveRoot ? "location" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
                if (!exactActive) navigate({ category: root.slug, subcategory: null, model: null, page: null });
              }}
              className={cn(
                "flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 font-body text-sm transition-colors",
                isActiveRoot
                  ? "bg-primary/10 font-bold text-primary"
                  : "text-foreground/80 hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{root.name}</span>
                {exactActive ? (
                  <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                    انتخاب شده
                  </span>
                ) : null}
              </span>
              {count > 0 ? (
                <span className="shrink-0 rounded-full border border-border/60 bg-background/60 px-2 py-0.5 text-xs text-muted-foreground">
                  {count.toLocaleString("fa-IR")}
                </span>
              ) : null}
            </Link>

            {isActiveRoot && activeSubcategories.length > 0 ? (
              <div className="ms-3 mt-1 space-y-1 border-s border-border/60 ps-3">
                <Link
                  href={rootHref(root.slug)}
                  prefetch={false}
                  aria-current={!effSubcategory ? "true" : undefined}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
                    if (effSubcategory) navigate({ subcategory: null, model: null, page: null });
                  }}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-lg px-2.5 py-1.5 font-body text-[13px] transition-colors",
                    !effSubcategory
                      ? "bg-primary/10 font-bold text-primary"
                      : "text-foreground/75 hover:bg-secondary/50 hover:text-foreground",
                  )}
                >
                  <span>همهٔ مدل‌های {root.name}</span>
                </Link>
                {activeSubcategories.map((sub) => {
                  const subActive = effSubcategory === sub.slug;
                  const subCount = initialSubcategoryCounts[root.slug]?.[sub.slug] ?? 0;
                  return (
                    <Link
                      key={sub.slug}
                      href={subHref(sub.slug)}
                      prefetch={false}
                      aria-current={subActive ? "true" : undefined}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
                        if (!subActive) navigate({ subcategory: sub.slug, model: null, page: null });
                      }}
                      className={cn(
                        "flex min-h-10 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 font-body text-[13px] transition-colors",
                        subActive
                          ? "bg-primary/10 font-bold text-primary"
                          : "text-foreground/75 hover:bg-secondary/50 hover:text-foreground",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{sub.name}</span>
                        {subActive ? (
                          <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                            انتخاب شده
                          </span>
                        ) : null}
                      </span>
                      {subCount > 0 ? (
                        <span className="shrink-0 rounded-full border border-border/60 bg-background/60 px-2 py-0.5 text-xs text-muted-foreground">
                          {subCount.toLocaleString("fa-IR")}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );

  const renderMobileChips = () => (
    <div className="lg:hidden">
      <div
        className="-mx-[var(--ds-gutter)] flex gap-2 overflow-x-auto px-[var(--ds-gutter)] pb-1 no-scrollbar"
        aria-label="دسته‌بندی‌های کاتالوگ"
      >
        <Link
          href={allCategoriesHref}
          prefetch={false}
          aria-current={!effCategory ? "true" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
            router.push(allCategoriesHref, { scroll: false });
          }}
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 font-body text-[13px] transition-colors",
            !effCategory
              ? "border-primary bg-primary font-bold text-primary-foreground"
              : "border-border/70 bg-card text-foreground/80",
          )}
        >
          همه دسته‌ها
        </Link>
        {rootCategories.map((root) => {
          const isActive = effCategory === root.slug;
          const count = initialCategoryCounts[root.slug] ?? 0;
          return (
            <Link
              key={root.slug}
              href={rootHref(root.slug)}
              prefetch={false}
              aria-current={isActive ? "true" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
                navigate({ category: root.slug, subcategory: null, model: null, page: null });
              }}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 font-body text-[13px] transition-colors",
                isActive
                  ? "border-primary bg-primary font-bold text-primary-foreground"
                  : "border-border/70 bg-card text-foreground/80",
              )}
            >
              {isActive ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
              {root.name}
              {count > 0 ? (
                <span className={cn("text-[11px]", isActive ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {count.toLocaleString("fa-IR")}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {activeSubcategories.length > 0 ? (
        <div className="-mx-[var(--ds-gutter)] mt-2 flex gap-2 overflow-x-auto px-[var(--ds-gutter)] pb-1 no-scrollbar" aria-label="زیردسته‌ها">
          <Link
            href={rootHref(effCategory)}
            prefetch={false}
            aria-current={!effSubcategory ? "true" : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
              navigate({ subcategory: null, model: null, page: null });
            }}
            className={cn(
              "flex min-h-10 shrink-0 items-center rounded-full border px-3 py-1.5 font-body text-xs transition-colors",
              !effSubcategory
                ? "border-primary bg-primary/15 font-bold text-primary"
                : "border-border/70 bg-card text-foreground/75",
            )}
          >
            همهٔ مدل‌ها
          </Link>
          {activeSubcategories.map((sub) => {
            const subActive = effSubcategory === sub.slug;
            const subCount = initialSubcategoryCounts[effCategory]?.[sub.slug] ?? 0;
            return (
              <Link
                key={sub.slug}
                href={subHref(sub.slug)}
                prefetch={false}
                aria-current={subActive ? "true" : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
                  navigate({ subcategory: sub.slug, model: null, page: null });
                }}
                className={cn(
                  "flex min-h-10 shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 font-body text-xs transition-colors",
                  subActive
                    ? "border-primary bg-primary/15 font-bold text-primary"
                    : "border-border/70 bg-card text-foreground/75",
                )}
              >
                {subActive ? <Check className="h-3 w-3" aria-hidden /> : null}
                {sub.name}
                {subCount > 0 ? <span className="text-[11px] text-muted-foreground">{subCount.toLocaleString("fa-IR")}</span> : null}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  if (catsLoading && !categories.length) {
    return <InteractiveCatalogSkeleton />;
  }

  const fa = (n: number) => n.toLocaleString("fa-IR");
  const rangeFrom = totalModels === 0 ? 0 : skip + 1;
  const rangeTo = skip + gridItems.length;
  const hasActiveFilters = Boolean(query.q || effSubcategory);

  const renderDetail = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="ds-eyebrow">جزئیات مدل</p>
          <h2 className="ds-title mt-1">
            پارچهٔ «{selectedModel ? String(selectedModel.name || selectedModel.code || "") : "…"}»
          </h2>
        </div>
        <Link
          href={catalogHref(searchParams, { model: null })}
          prefetch={false}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
            navigate({ model: null });
          }}
          className="ds-btn ds-btn--outline ds-btn--sm"
        >
          <X className="h-4 w-4" aria-hidden />
          بازگشت به لیست
        </Link>
      </div>

      {selectedModel ? (
        <>
          <CurtainPreview
            fabric={selectedModel as React.ComponentProps<typeof CurtainPreview>["fabric"]}
            publicMode
          />
          <div className="ds-panel p-4">
            <h3 className="mb-4 font-display text-lg font-bold">پروژه‌های مرتبط</h3>
            {relatedProjectsLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-20 animate-pulse rounded-xl bg-secondary/30" />
                ))}
              </div>
            ) : relatedProjects.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">پروژه مرتبطی یافت نشد</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {relatedProjects.map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${encodeURIComponent(project.id)}?catalogCategory=${encodeURIComponent(effCategory)}${effSubcategory ? `&catalogSubcategory=${encodeURIComponent(effSubcategory)}` : ""}`}
                    className="flex gap-3 rounded-xl p-3 transition-colors hover:bg-secondary/30"
                  >
                    <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-secondary/30">
                      {project.cover_image ? (
                        <OptimizedImage
                          src={project.cover_image}
                          alt={project.title as string}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <Layers className="h-5 w-5" aria-hidden />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-body text-sm font-medium">{project.title}</p>
                      {project.category_slug ? (
                        <p className="mt-1 font-body text-xs text-muted-foreground">{project.category_slug}</p>
                      ) : null}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      ) : modelFetchFailed ? (
        <div role="alert" className="ds-empty">
          <p className="font-display text-base font-bold text-foreground">این پارچه پیدا نشد</p>
          <p className="font-body text-sm text-muted-foreground">
            ممکن است حذف شده باشد یا لینک ناقص باشد. به لیست برگردید و دوباره انتخاب کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-secondary/30" />
          ))}
        </div>
      )}
    </div>
  );

  const renderGrid = () => (
    <>
      {selectedCategoryInfo ? (
        <div className="mb-5 rounded-2xl border border-border/70 bg-card/45 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="ds-eyebrow">دستهٔ انتخاب‌شده</p>
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                <h2 className="ds-title">
                  {selectedCategoryInfo.name}
                  {selectedCategoryInfo.isSub ? " (زیردسته)" : ""}
                </h2>
                {(totalModels > 0 || (initialCategoryCounts[effCategory] ?? 0) > 0) ? (
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 font-body text-xs text-primary">
                    {fa(totalModels || initialCategoryCounts[effCategory] || 0)} مدل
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
      ) : null}

      <CatalogToolbar
        q={query.q}
        sort={query.sort}
        size={query.size}
        placeholder={
          selectedCategoryInfo
            ? `جستجو در ${selectedCategoryInfo.name} با کد، نام یا رنگ…`
            : "جستجو با کد، نام، رنگ یا بافت…"
        }
      />

      <div className="mb-4 mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-body text-xs text-muted-foreground" role="status">
          {loading
            ? "در حال بارگذاری پارچه‌ها…"
            : totalModels > 0
              ? `نمایش ${fa(rangeFrom)} تا ${fa(rangeTo)} از ${fa(totalModels)} مدل${totalPages > 1 ? ` · صفحه ${fa(query.page)} از ${fa(totalPages)}` : ""}`
              : "مدلی برای نمایش نیست"}
        </p>
        {hasActiveFilters ? (
          <Link
            href={catalogHref(searchParams, { q: null, subcategory: null, page: null, model: null })}
            prefetch={false}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
              navigate({ q: null, subcategory: null, page: null, model: null });
            }}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border/70 px-3 font-body text-xs text-foreground/80 transition-colors hover:border-primary/60 hover:text-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            پاک‌کردن جستجو و زیردسته
          </Link>
        ) : null}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-secondary/30" />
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
        query.q ? (
          <div className="ds-empty">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
              <Layers className="h-5 w-5" aria-hidden />
            </span>
            <p className="font-display text-base font-bold text-foreground">
              نتیجه‌ای برای «{query.q}» پیدا نشد
            </p>
            <p className="max-w-sm font-body text-sm leading-7 text-muted-foreground">
              کد پارچه را دقیق‌تر بنویسید یا جستجو را پاک کنید تا همهٔ مدل‌های این بخش نمایش داده شوند.
            </p>
            <Link
              href={catalogHref(searchParams, { q: null, page: null })}
              prefetch={false}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
                navigate({ q: null, page: null });
              }}
              className="ds-btn ds-btn--outline ds-btn--sm mt-2"
            >
              پاک‌کردن جستجو
            </Link>
          </div>
        ) : (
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
        )
      ) : (
        <>
          <ModelGrid gridItems={gridItems} selectedModel={selectedModel} handleModelClick={handleModelClick} />
          <CatalogPagination
            page={query.page}
            totalPages={totalPages}
            pathname="/catalog"
            queryParams={Object.fromEntries(searchParams.entries())}
            onNavigate={scrollToModels}
          />
        </>
      )}
    </>
  );

  return (
    <div className="bg-background">
      <PageHero
        pageKey="catalog"
        compact
        eyebrow="کاتالوگ"
        title="پارچه‌ها و مدل‌ها"
        description="دسته‌ای را انتخاب کنید تا مدل‌ها، بافت و رنگ‌ها را ببینید. برای انتخاب دقیق‌تر، با ما مشورت کنید."
        breadcrumbs={
          selectedCategoryInfo
            ? [{ label: "کاتالوگ", href: allCategoriesHref }, { label: selectedCategoryInfo.name }]
            : [{ label: "کاتالوگ" }]
        }
      />

      <div className="ds-container pt-6 sm:pt-8">
        {categoriesError && categories.length === 0 ? (
          <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 py-8 text-center">
            <p className="font-body text-sm text-destructive">بارگذاری دسته‌بندی‌ها انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
            <button type="button" onClick={() => void reloadCategories(true)} className="ds-btn ds-btn--outline ds-btn--sm">
              دوباره تلاش کنید
            </button>
          </div>
        ) : (
          <div className="grid gap-6 pb-10 lg:grid-cols-[280px_minmax(0,1fr)]">
            <aside className="hidden lg:block">
              <div className="sticky top-[calc(var(--ds-header-h)+var(--ds-stories-h)+1.25rem)] rounded-2xl border border-border/70 bg-card/45 p-3">
                <p className="ds-eyebrow px-2 pb-2">دسته‌بندی‌ها</p>
                {renderDesktopNav()}
              </div>
            </aside>

            <section id="catalog-models" className="min-w-0 scroll-mt-[calc(var(--ds-header-h)+var(--ds-stories-h)+1.5rem)]">
              {renderMobileChips()}
              <div className="mt-4 lg:mt-0">{query.model ? renderDetail() : renderGrid()}</div>
            </section>
          </div>
        )}
      </div>

      {effCategory && (
        <>
          <CategoryProjectsSlider
            projects={categoryProjects}
            categorySlug={effCategory}
            subcategory={effSubcategory || undefined}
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
