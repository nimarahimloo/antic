"use server";

import { cookies } from "next/headers";
import { ApiError } from "@/api/types";

/** Must match backend AUTH_COOKIE (httpOnly session). */
const AUTH_COOKIE = "antic_token";
/** Legacy localStorage cookie name kept for transitional clients. */
const LEGACY_TOKEN_KEY = "antic_access_token";

/**
 * Server-side fetch requires an absolute URL. Relative `/api` fails in Node
 * with ERR_INVALID_URL (seen in Playwright CI for ServerCatalog).
 */
function resolveServerApiBase(): string {
  const internal = process.env.BACKEND_INTERNAL_URL?.replace(/\/+$/, "");
  if (internal) return `${internal}/api`;
  // Playwright / local: backend listens on 3001
  return "http://127.0.0.1:3001/api";
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(AUTH_COOKIE)?.value ||
    cookieStore.get(LEGACY_TOKEN_KEY)?.value;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const baseUrl = resolveServerApiBase();
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body,
      credentials: "include",
      cache: "no-store",
    });
  } catch (error) {
    // Network error (e.g., backend not running during build) - return empty data
    console.warn(`Server action fetch failed for ${path}:`, error);
    return undefined as T;
  }

  if (res.status === 204) return undefined as T;

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    if (res.status === 401) {
      cookieStore.delete(AUTH_COOKIE);
      cookieStore.delete(LEGACY_TOKEN_KEY);
    }
    let message: string;
    if (
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof (data as Record<string, unknown>).error === "string"
    ) {
      message = (data as Record<string, unknown>).error as string;
    } else {
      message = `HTTP ${res.status}`;
    }
    throw new ApiError(message, { status: res.status, data });
  }

  return data as T;
}

export async function getCurtainCategories(catalogOnly = true) {
  const params = new URLSearchParams({ catalog_only: String(catalogOnly) });
  return request<{
    items: Array<{
      id: string;
      name: string;
      slug: string;
      image: string | null;
      subcategories: unknown;
      parent_slug: string | null;
    }>;
  }>(`/entities/CurtainCategory?${params}`);
}

export async function getCurtainModels(
  params: {
    category?: string;
    subcategory?: string;
    search?: string;
    limit?: number;
    sort?: string;
  } = {},
) {
  const filter: Record<string, unknown> = {};
  if (params.category) filter.categorySlug = params.category;
  if (params.subcategory) filter.subcategory = params.subcategory;

  const searchParams = new URLSearchParams();
  if (Object.keys(filter).length) searchParams.set("filter", JSON.stringify(filter));
  if (params.search) searchParams.set("search", params.search);
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.sort) searchParams.set("sort_by", params.sort);

  return request<{ count: number; items: unknown[] }>(
    `/entities/CurtainModel?${searchParams}`,
  );
}

export async function getCategoryProjects(categorySlug: string) {
  return request<{ projects: unknown[] }>(
    `/entities/CurtainCategory/${encodeURIComponent(categorySlug)}/projects`,
  );
}

export async function getRelatedProjects(modelId: string) {
  return request<{ projects: unknown[] }>(
    `/entities/CurtainModel/${encodeURIComponent(modelId)}/related-projects`,
  );
}

export async function getCategoryCounts() {
  // Backend has no per-category count endpoint; return empty map so callers degrade gracefully.
  return {} as Record<string, number>;
}
