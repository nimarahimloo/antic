import { cache } from "react";
import { STORIES_ENABLED, type StoryItem } from "@/lib/stories";
import {
  SITE_PHONE,
  SITE_PHONE_DISPLAY,
  SITE_PHONE_SECONDARY,
  SITE_PHONE_SECONDARY_DISPLAY,
  SITE_EMAIL,
  SITE_ADDRESS,
} from "@/lib/siteContact";
import {
  CATALOG_SORTS,
  catalogTotalPages,
  DEFAULT_CATALOG_PAGE_SIZE,
  type CatalogSortKey,
} from "@/lib/catalogParams";

/**
 * Canonical server-side data layer for the Next.js App Router.
 *
 * Rules:
 * - All public reads go through this module (not client hooks / actions).
 * - React `cache()` for per-request dedupe.
 * - `next: { revalidate, tags }` for ISR / on-demand revalidation.
 * - Absolute backend URL only (relative `/api` fails in Node / build / RSC).
 */

// ---------------------------------------------------------------------------
// Backend base
// ---------------------------------------------------------------------------

function resolveBackendUrl(): string {
  const internal = process.env.BACKEND_INTERNAL_URL?.replace(/\/+$/, "");
  if (internal) return internal;
  // Local / Playwright: backend listens on 3001
  return "http://127.0.0.1:3001";
}

const BACKEND_URL = resolveBackendUrl();

// ---------------------------------------------------------------------------
// Timeout-guarded fetch
// ---------------------------------------------------------------------------
// Server-side data fetches must never block SSR indefinitely. If the backend
// (:3001) or database is slow/unreachable, the fetch aborts and callers degrade
// gracefully instead of streaming a partial page shell until the client times out.
const SERVER_DATA_FETCH_TIMEOUT_MS = Number(
  process.env.SERVER_DATA_FETCH_TIMEOUT_MS || '5000',
);

async function fetchWithTimeout(
  url: string | URL,
  init: RequestInit = {},
  { timeoutMs = SERVER_DATA_FETCH_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Wraps any promise with a hard timeout. Use at the page/component level as a
 * backstop so a hanging data fetch never blocks SSR beyond `timeoutMs`.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  { timeoutMs = SERVER_DATA_FETCH_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error(`server-data timeout after ${timeoutMs}ms`)),
      timeoutMs,
    ),
  );
  return Promise.race([promise, timeout]);
}

// ---------------------------------------------------------------------------
// Shared types (single source of truth for RSC + client islands)
// ---------------------------------------------------------------------------

export type Subcategory = { name: string; slug: string };

export type CurtainCategory = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description: string;
  order: number;
  mechanism: string | null;
  subcategories: Subcategory[];
  inCatalog: boolean;
  /** @deprecated alias for inCatalog — kept for transitional client code */
  in_catalog: boolean;
  backgroundImage: string | null;
  backgroundGradient: string | null;
  parent_slug: string | null;
};

export type Collection = {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  order: number;
  active: boolean;
};

export type SiteContact = {
  phone: string;
  phoneDisplay: string;
  phoneSecondary: string;
  phoneSecondaryDisplay: string;
  email: string;
  address: string;
};

// ---------------------------------------------------------------------------
// Low-level fetch helpers
// ---------------------------------------------------------------------------

async function fetchEntities(
  entity: string,
  params: URLSearchParams,
  tags: string[] = [`entity:${entity}`],
  revalidate = 3600,
): Promise<unknown[]> {
  const url = `${BACKEND_URL}/api/entities/${entity}?${params}`;
  try {
    const res = await fetchWithTimeout(url, {
      next: { revalidate, tags },
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) {
      throw new Error(`Failed to load ${entity} (HTTP ${res.status})`);
    }
    const data = await res.json();
    // Backend may return raw array or { items: [] }
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object" && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: unknown[] }).items;
    }
    return [];
  } catch (error) {
    console.error(`[server-data] ${entity} request failed`, error);
    throw error;
  }
}

async function fetchEntity(
  entity: string,
  id: string,
  tags?: string[],
  revalidate = 3600,
): Promise<Record<string, unknown> | null> {
  const url = `${BACKEND_URL}/api/entities/${entity}/${encodeURIComponent(id)}`;
  try {
    const res = await fetchWithTimeout(url, {
      next: {
        revalidate,
        tags: tags ?? [`entity:${entity}`, `entity:${entity}:${id}`],
      },
      headers: { "Content-Type": "application/json" },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Failed to load ${entity} record (HTTP ${res.status})`);
    }
    return (await res.json()) as Record<string, unknown>;
  } catch (error) {
    console.error(`[server-data] ${entity}/${id} request failed`, error);
    throw error;
  }
}

async function fetchJson<T>(
  path: string,
  tags: string[],
  revalidate = 3600,
): Promise<T> {
  const url = path.startsWith("http") ? path : `${BACKEND_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetchWithTimeout(url, {
    next: { revalidate, tags },
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${res.status})`);
  }
  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Normalization (one place only)
// ---------------------------------------------------------------------------

export function parseSubcategories(raw: unknown): Subcategory[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((s) => {
        if (typeof s === "string") return { name: s, slug: s };
        const obj = s as { name?: string; slug?: string };
        return {
          name: String(obj.name || obj.slug || ""),
          slug: String(obj.slug || obj.name || "").trim(),
        };
      })
      .filter((s) => s.slug);
  }
  if (typeof raw === "string") {
    try {
      return parseSubcategories(JSON.parse(raw));
    } catch {
      return raw
        .split(/[,،]/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const [name, slug] = part.split(":").map((x) => x.trim());
          return { name: name || slug, slug: slug || name };
        })
        .filter((s) => s.slug);
    }
  }
  return [];
}

export function normalizeCurtainCategory(row: Record<string, unknown>): CurtainCategory | null {
  if (!row || !row.slug) return null;
  const rawIn = row.in_catalog ?? row.inCatalog;
  const inCatalog = !(rawIn === false || rawIn === 0 || rawIn === "false" || rawIn === "0");
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    slug: String(row.slug),
    image: row.image ? String(row.image) : null,
    description: row.description ? String(row.description) : "",
    order: Number(row.order) || 0,
    mechanism: row.mechanism ? String(row.mechanism) : null,
    subcategories: parseSubcategories(row.subcategories),
    inCatalog,
    in_catalog: inCatalog,
    backgroundImage: row.backgroundImage ? String(row.backgroundImage) : null,
    backgroundGradient: row.backgroundGradient ? String(row.backgroundGradient) : null,
    parent_slug: row.parent_slug != null ? String(row.parent_slug) : row.parentSlug != null ? String(row.parentSlug) : null,
  };
}

function sortCategories(list: CurtainCategory[]): CurtainCategory[] {
  return list
    .slice()
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "fa"));
}

// ---------------------------------------------------------------------------
// Curtain categories
// ---------------------------------------------------------------------------

export const getCurtainCategories = cache(async (catalogOnly = false): Promise<CurtainCategory[]> => {
  const params = new URLSearchParams({ sort_by: "order", limit: "500" });
  if (catalogOnly) params.set("catalog_only", "true");

  const rows = await fetchEntities("CurtainCategory", params, ["entity:CurtainCategory", "curtain-categories"]);
  const normalized = rows
    .map((row) => normalizeCurtainCategory(row as Record<string, unknown>))
    .filter((c): c is CurtainCategory => c !== null);

  const sorted = sortCategories(normalized);
  return catalogOnly ? sorted.filter((c) => c.inCatalog) : sorted;
});

export const getCurtainCategory = cache(async (slug: string): Promise<CurtainCategory | null> => {
  const categories = await getCurtainCategories(false);
  return categories.find((c) => c.slug === slug) ?? null;
});

export interface ModelCounts {
  total: number;
  byCategory: Record<string, number>;
  bySubcategory: Record<string, Record<string, number>>;
}

/**
 * Real fabric counts grouped by category/subcategory (backend groupBy).
 * Powers the catalog navigation badges; degrades to {} when unavailable.
 */
export const getModelCounts = cache(async (): Promise<ModelCounts> => {
  try {
    const data = await fetchJson<ModelCounts>(
      "/api/entities/CurtainModel/category-counts",
      ["entity:CurtainModel", "model-counts"],
    );
    return {
      total: data.total ?? 0,
      byCategory: data.byCategory ?? {},
      bySubcategory: data.bySubcategory ?? {},
    };
  } catch {
    return { total: 0, byCategory: {}, bySubcategory: {} };
  }
});

export const getCategoryCounts = cache(async (): Promise<Record<string, number>> => {
  return (await getModelCounts()).byCategory;
});

// ---------------------------------------------------------------------------
// Curtain models
// ---------------------------------------------------------------------------

export const getCurtainModels = cache(
  async (filters: Record<string, string> = {}, limit = 80): Promise<Record<string, unknown>[]> => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(filters || {})) {
      if (k.startsWith("$")) continue;
      if (v !== null && typeof v === "object") continue;
      if (v === undefined || v === "") continue;
      clean[k] = v;
    }
    const params = new URLSearchParams({
      sort_by: "-created_date",
      limit: String(limit),
    });
    if (Object.keys(clean).length) params.set("filter", JSON.stringify(clean));
    return fetchEntities("CurtainModel", params, ["entity:CurtainModel", "curtain-models"]) as Promise<
      Record<string, unknown>[]
    >;
  },
);

export const getCurtainModel = cache(async (id: string) => {
  return fetchEntity("CurtainModel", id);
});

export const getModelsByCategory = cache(async (categorySlug: string, subcategory?: string) => {
  const filter: Record<string, string> = { category_slug: categorySlug };
  if (subcategory) filter.subcategory = subcategory;
  return getCurtainModels(filter, 100);
});

export interface CurtainModelsPageResult {
  items: Record<string, unknown>[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

/**
 * One server-rendered page of fabrics for the dedicated category pages.
 * Uses the entities list endpoint (limit/skip/sort/search) plus the count
 * endpoint for the total, so categories with hundreds of fabrics stay
 * browsable instead of being truncated.
 */
export async function getCurtainModelsPage(opts: {
  categorySlug?: string;
  subcategory?: string;
  q?: string;
  sort?: CatalogSortKey;
  page?: number;
  size?: number;
}): Promise<CurtainModelsPageResult> {
  const page = Math.max(1, Math.floor(opts.page || 1));
  const size = opts.size && opts.size > 0 ? Math.floor(opts.size) : DEFAULT_CATALOG_PAGE_SIZE;
  const skip = (page - 1) * size;
  const sort = opts.sort && CATALOG_SORTS[opts.sort] ? opts.sort : "new";

  const filter: Record<string, string> = {};
  if (opts.categorySlug) filter.category_slug = opts.categorySlug;
  if (opts.subcategory) filter.subcategory = opts.subcategory;
  const q = (opts.q || "").trim();

  const params = new URLSearchParams({
    sort_by: CATALOG_SORTS[sort].apiSort,
    limit: String(size),
  });
  if (skip > 0) params.set("skip", String(skip));
  if (Object.keys(filter).length) params.set("filter", JSON.stringify(filter));
  if (q) params.set("search", q);

  const items = (await fetchEntities("CurtainModel", params, [
    "entity:CurtainModel",
    "curtain-models",
  ])) as Record<string, unknown>[];

  let total: number | null = null;
  try {
    const countParams = new URLSearchParams();
    if (Object.keys(filter).length) countParams.set("filter", JSON.stringify(filter));
    if (q) countParams.set("search", q);
    const suffix = countParams.toString() ? `?${countParams.toString()}` : "";
    const data = await fetchJson<{ count?: number }>(
      `/api/entities/CurtainModel/count${suffix}`,
      ["entity:CurtainModel", "curtain-models"],
    );
    total = typeof data.count === "number" ? data.count : null;
  } catch {
    total = null;
  }
  if (total === null) {
    // Lower-bound fallback keeps pagination conservative when the count
    // endpoint is unreachable but the list itself loaded.
    total = items.length < size ? skip + items.length : skip + items.length + 1;
  }

  return { items, total, page, size, totalPages: catalogTotalPages(total, size) };
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export const getProjects = cache(
  async (filters: Record<string, string> = {}, limit = 24): Promise<Record<string, unknown>[]> => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(filters || {})) {
      if (k.startsWith("$")) continue;
      if (v !== null && typeof v === "object") continue;
      if (v === undefined || v === "") continue;
      clean[k] = v;
    }
    const params = new URLSearchParams({
      sort_by: "-created_date",
      limit: String(limit),
    });
    if (Object.keys(clean).length) params.set("filter", JSON.stringify(clean));
    return fetchEntities("Project", params, ["entity:Project", "projects"]) as Promise<
      Record<string, unknown>[]
    >;
  },
);

export const getProject = cache(async (id: string) => {
  return fetchEntity("Project", id);
});

export const getProjectsByCategory = cache(async (categorySlug: string) => {
  return getProjects({ category_slug: categorySlug }, 50);
});

export const getCategoryProjects = cache(async (categorySlug: string) => {
  try {
    const data = await fetchJson<{ projects?: unknown[] }>(
      `/api/entities/CurtainCategory/${encodeURIComponent(categorySlug)}/projects`,
      ["entity:CurtainCategory", `category-projects:${categorySlug}`],
    );
    return (data?.projects ?? []) as Record<string, unknown>[];
  } catch {
    return [];
  }
});

export const getRelatedProjectsForModel = cache(async (modelId: string) => {
  try {
    const data = await fetchJson<{ projects?: unknown[] }>(
      `/api/entities/CurtainModel/${encodeURIComponent(modelId)}/related-projects`,
      ["entity:CurtainModel", `model-related:${modelId}`],
    );
    return (data?.projects ?? []) as Record<string, unknown>[];
  } catch {
    return [];
  }
});

// ---------------------------------------------------------------------------
// Shop (accessories catalog)
// ---------------------------------------------------------------------------

export const getShopCategories = cache(async () => {
  const data = await fetchJson<{ categories?: Record<string, unknown>[] }>(
    `/api/catalog/categories?limit=200`,
    ["catalog-categories"],
  );
  return data?.categories ?? [];
});

export const getShopProductsPage = cache(async (filters: Record<string, unknown> = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const data = await fetchJson<{ products?: Record<string, unknown>[]; nextCursor?: string | null }>(
    `/api/catalog/products?${params}`,
    ["catalog-products"],
    1800,
  );
  return { products: data?.products ?? [], nextCursor: data?.nextCursor };
});

export const getShopProducts = cache(async (filters: Record<string, unknown> = {}) => {
  return (await getShopProductsPage(filters)).products;
});

export const getShopProduct = cache(async (slug: string) => {
  try {
    const data = await fetchJson<{ product?: Record<string, unknown> | null }>(
      `/api/catalog/products/slug/${encodeURIComponent(slug)}`,
      ["catalog-products", `catalog-product:${slug}`],
    );
    return data?.product ?? null;
  } catch (error) {
    if (error instanceof Error && /404/.test(error.message)) return null;
    throw error;
  }
});

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

export const getCollections = cache(async (activeOnly = true): Promise<Collection[]> => {
  const params = new URLSearchParams({ sort_by: "order", limit: "500" });
  if (activeOnly) params.set("filter", JSON.stringify({ active: true }));
  const rows = await fetchEntities("Collection", params, ["entity:Collection", "collections"]);
  return (rows || [])
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: String(r.id),
        title: String(r.title ?? ""),
        slug: String(r.slug ?? ""),
        description: r.description ? String(r.description) : "",
        coverImage: (r.coverImage ?? r.cover_image) ? String(r.coverImage ?? r.cover_image) : null,
        order: Number(r.order) || 0,
        active: !(r.active === false || r.active === 0),
      } satisfies Collection;
    })
    .filter((c) => c.slug)
    .sort((a, b) => a.order - b.order);
});

export const getCollection = cache(async (slug: string): Promise<Collection | null> => {
  const collections = await getCollections(false);
  return collections.find((c) => c.slug === slug) ?? null;
});

export const getCollectionProjects = cache(async (collectionSlug: string, categorySlug?: string) => {
  const params = new URLSearchParams({ limit: "100" });
  if (categorySlug) params.set("categorySlug", categorySlug);
  const data = await fetchJson<{ projects?: Record<string, unknown>[] }>(
    `/api/entities/Collection/${encodeURIComponent(collectionSlug)}/projects?${params}`,
    ["collections", `collection-projects:${collectionSlug}`],
  );
  return data?.projects ?? [];
});

export const getCollectionCategories = cache(async (collectionSlug: string) => {
  const data = await fetchJson<{ categories?: Record<string, unknown>[] }>(
    `/api/entities/Collection/${encodeURIComponent(collectionSlug)}/categories`,
    ["collections", `collection-categories:${collectionSlug}`],
  );
  return data?.categories ?? [];
});

// ---------------------------------------------------------------------------
// Public settings & contact
// ---------------------------------------------------------------------------

/** Instagram-mirrored stories for the homepage rail (backend syncs hourly). */
export const getStories = cache(async (): Promise<StoryItem[]> => {
  // Stories UI is temporarily disabled: skip the backend request entirely.
  if (!STORIES_ENABLED) return [];
  try {
    const data = await fetchJson<{ stories?: StoryItem[] }>(`/api/stories`, ["stories"], 300);
    return Array.isArray(data.stories) ? data.stories : [];
  } catch {
    return [];
  }
});

export const getPublicSettings = cache(async () => {
  try {
    return await fetchJson<Record<string, unknown>>(
      `/api/app/public-settings`,
      ["public-settings"],
      300,
    );
  } catch (error) {
    console.error("[server-data] public settings request failed", error);
    throw error;
  }
});

export const getSiteContact = cache(async (): Promise<SiteContact> => {
  try {
    const settings = await getPublicSettings();
    const contact =
      (settings as { public_settings?: { contact?: Record<string, unknown> } })?.public_settings
        ?.contact || {};
    return {
      phone: String(contact.phone || SITE_PHONE),
      phoneDisplay: String(contact.phone_display || SITE_PHONE_DISPLAY),
      phoneSecondary: String(contact.phone_secondary || SITE_PHONE_SECONDARY),
      phoneSecondaryDisplay: String(
        contact.phone_secondary_display || SITE_PHONE_SECONDARY_DISPLAY,
      ),
      email: String(contact.email || SITE_EMAIL),
      address: String(contact.address || SITE_ADDRESS),
    };
  } catch {
    return {
      phone: SITE_PHONE,
      phoneDisplay: SITE_PHONE_DISPLAY,
      phoneSecondary: SITE_PHONE_SECONDARY,
      phoneSecondaryDisplay: SITE_PHONE_SECONDARY_DISPLAY,
      email: SITE_EMAIL,
      address: SITE_ADDRESS,
    };
  }
});

// ---------------------------------------------------------------------------
// Pagination helpers
// ---------------------------------------------------------------------------

export function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

export function getTotalPages(items: unknown[], pageSize: number): number {
  return Math.ceil(items.length / pageSize);
}
