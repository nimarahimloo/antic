/**
 * Local catalog API — product/category queries against our backend /api/catalog.
 */

const API = process.env.NEXT_PUBLIC_API_BASE || "/api";
const EDGE_API = (process.env.NEXT_PUBLIC_EDGE_API_BASE || "https://worker.pardehantic.ir/api").replace(/\/+$/, "");

/** Only anonymous public catalog reads use the edge subdomain. Entity API reads
 * stay on the canonical host so the shared publicRead policy and Route Worker
 * in the current architecture remain authoritative. */
function shouldUseEdgeApi(path: string): boolean {
  if (typeof window === "undefined") return false;
  // Local development and Playwright run against the local backend. Routing
  // those reads to the edge would silently serve production catalog data.
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "[::1]") {
    return false;
  }
  const pathname = path.split("?", 1)[0];
  if (pathname.startsWith("/catalog/admin/")) return false;
  return (
    pathname === "/catalog/categories" ||
    pathname.startsWith("/catalog/categories/") ||
    pathname === "/catalog/products" ||
    pathname.startsWith("/catalog/products/")
  );
}

export const CATALOG_SORTS = {
  featured: { label: "پیش‌فرض" },
  name: { label: "نام" },
  newest: { label: "جدیدترین" },
} as const;

export interface Product {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  images?: string[];
  categoryId?: string;
  install_image?: string;
  color_code?: string;
  fabric?: string;
  color?: string;
  code?: string;
  [key: string]: unknown;
}

interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  parentId?: string;
  children?: Category[];
  [key: string]: unknown;
}

export interface ProductsResponse {
  products: Product[];
  nextCursor?: string;
  totalCount?: number;
}

interface CategoriesResponse {
  categories: Category[];
  nextCursor?: string | null;
}

interface SearchProductsOptions {
  limit?: number;
  cursor?: string;
  categoryId?: string;
  sort?: string;
  search?: string;
  signal?: AbortSignal;
}

const EDGE_TIMEOUT_MS = 4000;

function timeoutSignal(signal: AbortSignal | undefined, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    },
  };
}

function errorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

async function request<T>(
  base: string,
  path: string,
  signal: AbortSignal | undefined,
  credentials: RequestCredentials,
): Promise<T> {
  const res = await fetch(`${base}${path}`, { signal, credentials });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const error = new Error(text || `Catalog error ${res.status}`) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return res.json();
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!shouldUseEdgeApi(path)) {
    return request<T>(API, path, signal, "same-origin");
  }

  const edge = timeoutSignal(signal, EDGE_TIMEOUT_MS);
  try {
    return await request<T>(EDGE_API, path, edge.signal, "omit");
  } catch (error) {
    if (signal?.aborted) throw error;
    const status = errorStatus(error);
    if (status !== undefined && status < 500) throw error;
    return request<T>(API, path, signal, "same-origin");
  } finally {
    edge.cleanup();
  }
}

export async function searchProducts({
  limit = 24,
  cursor,
  categoryId,
  sort = "featured",
  search = "",
  signal,
}: SearchProductsOptions = {}): Promise<ProductsResponse> {
  const q = new URLSearchParams();
  q.set("limit", String(limit));
  if (cursor) q.set("cursor", String(cursor));
  if (categoryId) q.set("categoryId", categoryId);
  if (sort) q.set("sort", sort);
  if (search) q.set("search", search);
  return get(`/catalog/products?${q}`, signal);
}

export function queryProducts(options: SearchProductsOptions = {}) {
  return searchProducts(options);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const res = await get<{ product?: Product }>(`/catalog/products/slug/${encodeURIComponent(slug)}`);
  return res?.product ?? null;
}

export function queryProductsByCategory(categoryId: string, options: SearchProductsOptions = {}) {
  return searchProducts({ ...options, categoryId });
}

export async function countProducts(): Promise<number> {
  const res = await get<{ count?: number }>("/catalog/products/count");
  return res?.count ?? 0;
}

export async function queryCategories({ limit = 100 } = {}): Promise<CategoriesResponse> {
  const res = await get<CategoriesResponse>(`/catalog/categories?limit=${limit}`);
  return {
    categories: res?.categories ?? [],
    nextCursor: null,
  };
}

export async function getCategoryBySlug(slug: string): Promise<Category | undefined> {
  const { categories } = await queryCategories();
  return categories.find((c) => c.slug === slug);
}

export interface RelatedProject {
  id: string;
  title: string;
  cover_image?: string;
  category_slug?: string;
  subcategory?: string;
}

export interface RelatedProjectsResponse {
  projects: RelatedProject[];
}

interface CategoryProjectApiRow extends RelatedProject {
  coverImage?: string;
  categorySlug?: string;
}

function normalizeCategoryProject(project: CategoryProjectApiRow): RelatedProject {
  const { coverImage, categorySlug, ...canonical } = project;
  return {
    ...canonical,
    cover_image: project.cover_image ?? coverImage,
    category_slug: project.category_slug ?? categorySlug,
  };
}

export async function getRelatedProjects(productId: string, limit = 6, signal?: AbortSignal): Promise<RelatedProject[]> {
  const res = await get<RelatedProjectsResponse>(`/catalog/products/${encodeURIComponent(productId)}/related-projects?limit=${limit}`, signal);
  return res?.projects ?? [];
}

// Admin functions
export async function getAdminRelatedProjects(productId: string): Promise<RelatedProject[]> {
  const res = await get<RelatedProjectsResponse>(`/catalog/admin/products/${encodeURIComponent(productId)}/related-projects`);
  return res?.projects ?? [];
}

export async function addRelatedProject(productId: string, projectId: string): Promise<RelatedProject[]> {
  const res = await fetch(`${API}/catalog/admin/products/${encodeURIComponent(productId)}/related-projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ projectId }),
  });
  if (!res.ok) throw new Error("Failed to add related project");
  const data = await res.json();
  return data?.projects ?? [];
}

export async function removeRelatedProject(productId: string, projectId: string): Promise<RelatedProject[]> {
  const res = await fetch(`${API}/catalog/admin/products/${encodeURIComponent(productId)}/related-projects/${encodeURIComponent(projectId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to remove related project");
  const data = await res.json();
  return data?.projects ?? [];
}

// CurtainModel related projects
export async function getCurtainModelRelatedProjects(modelId: string, limit = 6, signal?: AbortSignal): Promise<RelatedProject[]> {
  const res = await get<RelatedProjectsResponse>(`/entities/CurtainModel/${encodeURIComponent(modelId)}/related-projects?limit=${limit}`, signal);
  return res?.projects ?? [];
}

export async function getAdminCurtainModelRelatedProjects(modelId: string): Promise<RelatedProject[]> {
  const res = await get<RelatedProjectsResponse>(`/entities/admin/CurtainModel/${encodeURIComponent(modelId)}/related-projects`);
  return res?.projects ?? [];
}

export async function addCurtainModelRelatedProject(modelId: string, projectId: string): Promise<RelatedProject[]> {
  const res = await fetch(`${API}/entities/admin/CurtainModel/${encodeURIComponent(modelId)}/related-projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ projectId }),
  });
  if (!res.ok) throw new Error("Failed to add related project");
  const data = await res.json();
  return data?.projects ?? [];
}

export async function removeCurtainModelRelatedProject(modelId: string, projectId: string): Promise<RelatedProject[]> {
  const res = await fetch(`${API}/entities/admin/CurtainModel/${encodeURIComponent(modelId)}/related-projects/${encodeURIComponent(projectId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to remove related project");
  const data = await res.json();
  return data?.projects ?? [];
}

// Get projects for a category
export async function getCategoryProjects(categorySlug: string, subcategory?: string, limit = 20, signal?: AbortSignal): Promise<RelatedProject[]> {
  // Guard: don't call API with empty category slug
  if (!categorySlug) {
    return [];
  }
  const q = new URLSearchParams();
  q.set("limit", String(limit));
  if (subcategory) q.set("subcategory", subcategory);
  const res = await get<{ projects?: CategoryProjectApiRow[] }>(`/entities/CurtainCategory/${encodeURIComponent(categorySlug)}/projects?${q}`, signal);
  return (res?.projects ?? []).map(normalizeCategoryProject);
}
