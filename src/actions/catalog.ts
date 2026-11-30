"use server";

/**
 * Catalog server actions — thin surface over the canonical server-data layer.
 *
 * Public reads live in `@/lib/server-data` (React cache + ISR tags).
 * This file keeps the action boundary for RSC callers and future mutations.
 */

import {
  getCurtainCategories as loadCurtainCategories,
  getCurtainModels as loadCurtainModels,
  getCategoryProjects as loadCategoryProjects,
  getRelatedProjectsForModel,
  getCategoryCounts as loadCategoryCounts,
  type CurtainCategory,
} from "@/lib/server-data";

/**
 * List curtain categories (normalized).
 * Shape is stable for both RSC and client islands that accept `initialData`.
 */
export async function getCurtainCategories(catalogOnly = true): Promise<{
  items: CurtainCategory[];
}> {
  try {
    const items = await loadCurtainCategories(catalogOnly);
    return { items };
  } catch (error) {
    console.warn("[actions/catalog] getCurtainCategories failed", error);
    return { items: [] };
  }
}

export async function getCurtainModels(
  params: {
    category?: string;
    subcategory?: string;
    search?: string;
    limit?: number;
    sort?: string;
  } = {},
): Promise<{ count: number; items: Record<string, unknown>[] }> {
  try {
    const filter: Record<string, string> = {};
    if (params.category) filter.category_slug = params.category;
    if (params.subcategory) filter.subcategory = params.subcategory;

    const items = await loadCurtainModels(filter, params.limit ?? 80);
    // Client-side search filter when backend does not support `search` on entities
    const q = (params.search || "").trim().toLowerCase();
    const filtered = q
      ? items.filter((row) => {
          const name = String(row.name ?? "").toLowerCase();
          const code = String(row.code ?? "").toLowerCase();
          return name.includes(q) || code.includes(q);
        })
      : items;

    return { count: filtered.length, items: filtered };
  } catch (error) {
    console.warn("[actions/catalog] getCurtainModels failed", error);
    return { count: 0, items: [] };
  }
}

export async function getCategoryProjects(categorySlug: string) {
  try {
    const projects = await loadCategoryProjects(categorySlug);
    return { projects };
  } catch (error) {
    console.warn("[actions/catalog] getCategoryProjects failed", error);
    return { projects: [] };
  }
}

export async function getRelatedProjects(modelId: string) {
  try {
    const projects = await getRelatedProjectsForModel(modelId);
    return { projects };
  } catch (error) {
    console.warn("[actions/catalog] getRelatedProjects failed", error);
    return { projects: [] };
  }
}

export async function getCategoryCounts(): Promise<Record<string, number>> {
  try {
    return await loadCategoryCounts();
  } catch {
    return {};
  }
}
