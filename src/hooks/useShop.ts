"use client";

// Catalog queries run on Wix before pagination. A changed selection starts a fresh cursor chain.
import { useCallback, useEffect, useRef, useState } from "react";
import { searchProducts, queryCategories, CATALOG_SORTS } from "@/rest/store-catalog";
import { deduplicateRequest, dedupeKey } from "@/api/dedupe";
import { apiErrorMessage } from "@/lib/apiError";

export const SORTS = CATALOG_SORTS;
const SYSTEM_CATEGORY_SLUG = "all-products";
const INITIAL_PRODUCTS_CURSOR = "initial-server-products";

interface Product {
  id: string;
  slug: string;
  name: string;
  [key: string]: unknown;
}

interface Category {
  id: string;
  slug: string;
  name: string;
  visible?: boolean;
  [key: string]: unknown;
}

interface PageState {
  key: string | null;
  products: Product[] | null;
  cursor: string | null;
  error: string | null;
  loadingMore: boolean;
}

interface UseShopReturn {
  categories: Category[];
  categoriesError: string | null;
  retryCategories: () => void;
  activeCategory: Category | null;
  setActiveCategory: (cat: Category | null) => void;
  sort: string;
  setSort: (sort: string) => void;
  filters: Record<string, unknown>;
  setFilters: (filters: Record<string, unknown>) => void;
  products: Product[] | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  loadingMore: boolean;
}

interface UseShopOptions {
  pageSize?: number;
  initialCategories?: Category[];
  initialProducts?: Product[];
  initialNextCursor?: string | null;
}

export function useShop({
  pageSize = 24,
  initialCategories,
  initialProducts,
  initialNextCursor,
}: UseShopOptions = {}): UseShopReturn {
  const [categories, setCategories] = useState<Category[]>(initialCategories || []);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoriesAttempt, setCategoriesAttempt] = useState(0);
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [sort, setSort] = useState("featured");
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [attempt, setAttempt] = useState(0);
  // Undefined means no server page was available; an empty array is a valid empty page.
  const hydratedProducts = initialProducts === undefined ? null : initialProducts;
  const initialPageKey = JSON.stringify([pageSize, null, "featured", "", 0]);
  const [page, setPage] = useState<PageState>({
    key: hydratedProducts ? initialPageKey : null,
    products: hydratedProducts,
    cursor:
      hydratedProducts !== null
        ? initialNextCursor !== undefined
          ? initialNextCursor
          : hydratedProducts.length >= pageSize
            ? INITIAL_PRODUCTS_CURSOR
            : null
        : null,
    error: null,
    loadingMore: false,
  });
  const initialProductsKey = useRef(hydratedProducts !== null ? initialPageKey : null);
  const initialCategoriesLoaded = useRef(initialCategories !== undefined);
  const generation = useRef(0);
  const pendingMore = useRef<{ generation: number; key: string } | null>(null);
  const key = JSON.stringify([
    pageSize,
    activeCategory?.id ?? null,
    sort,
    filters.search ?? "",
    attempt,
  ]);
  const currentKey = useRef(key);
  currentKey.current = key;

  useEffect(() => {
    if (initialCategoriesLoaded.current) return;
    let alive = true;
    deduplicateRequest(dedupeKey("shop-categories", { limit: 100 }), () =>
      queryCategories({ limit: 100 })
    )
      .then(({ categories: list }) => {
        if (alive) {
          setCategoriesError(null);
          setCategories((list || []).filter((c) => c.visible !== false && c.slug !== SYSTEM_CATEGORY_SLUG));
        }
      })
      .catch((e) => {
        if (alive) {
          setCategoriesError(apiErrorMessage(e) || "بارگذاری دسته‌بندی‌ها انجام نشد.");
          setCategories([]);
        }
      });
    return () => {
      alive = false;
    };
  }, [categoriesAttempt]);

  const retryCategories = useCallback(() => setCategoriesAttempt((n) => n + 1), []);

  useEffect(() => {
    if (initialProductsKey.current !== null) {
      if (initialProductsKey.current === key) return;
      initialProductsKey.current = null;
    }

    const id = ++generation.current;
    const generationSnapshot = generation.current;
    let alive = true;
    const controller = new AbortController();
    pendingMore.current = null;
    const [limit, categoryId, selectedSort, search] = JSON.parse(key);
    searchProducts({ limit, categoryId, sort: selectedSort, search, signal: controller.signal })
      .then((res) => {
        if (alive && generation.current === id && currentKey.current === key) {
          setPage({ key, products: res.products, cursor: res.nextCursor ?? null, error: null, loadingMore: false });
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted && alive && generation.current === id && currentKey.current === key) {
          setPage((previous) => ({
            key,
            products: previous.products ?? [],
            cursor: null,
            error: apiErrorMessage(e) || "Couldn't load products.",
            loadingMore: false,
          }));
        }
      });
    return () => {
      alive = false;
      controller.abort();
      generation.current = generationSnapshot + 1;
    };
  }, [key]);

  const loadMore = useCallback(async () => {
    if (page.key !== key || !page.cursor || pendingMore.current) return;
    const request = { generation: generation.current, key };
    pendingMore.current = request; // blocks repeated clicks before React rerenders
    const isCurrent = () => generation.current === request.generation && currentKey.current === key;
    setPage((p) => ({ ...p, loadingMore: true, error: null }));
    try {
      let res;
      const [limit, categoryId, selectedSort, search] = JSON.parse(key);
      if (page.cursor === INITIAL_PRODUCTS_CURSOR) {
        const firstPage = await searchProducts({ limit, categoryId, sort: selectedSort, search });
        res = firstPage.nextCursor
          ? await searchProducts({
              limit,
              cursor: firstPage.nextCursor,
              categoryId,
              sort: selectedSort,
              search,
            })
          : { products: [], nextCursor: null };
      } else {
        res = await searchProducts({
          limit: pageSize,
          cursor: page.cursor,
          categoryId,
          sort: selectedSort,
          search,
        });
      }
      if (isCurrent())
        setPage((p) => {
          const seen = new Set((p.products || []).map((product) => product.id));
          return {
            ...p,
            products: [
              ...(p.products || []),
              ...res.products.filter((product) => {
                if (seen.has(product.id)) return false;
                seen.add(product.id);
                return true;
              }),
            ],
            cursor: res.nextCursor ?? null,
          };
        });
    } catch (e) {
      if (isCurrent()) setPage((p) => ({ ...p, error: apiErrorMessage(e) || "Couldn't load more products." }));
    } finally {
      if (pendingMore.current === request) pendingMore.current = null;
      if (isCurrent()) setPage((p) => ({ ...p, loadingMore: false }));
    }
  }, [key, page.key, page.cursor, pageSize]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const current = page.key === key;
  return {
    categories,
    categoriesError,
    retryCategories,
    activeCategory,
    setActiveCategory,
    sort,
    setSort,
    filters,
    setFilters,
    products: page.products,
    loading: !current || page.products === null,
    error: current ? page.error : null,
    retry,
    hasMore: current && !!page.cursor,
    loadMore,
    loadingMore: current && page.loadingMore,
  };
}
