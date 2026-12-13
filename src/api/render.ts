import { request } from "./core";

export interface RenderFabric {
  id: string;
  code: string;
  name: string;
  category_slug?: string | null;
  subcategory?: string | null;
  image?: string | null;
  install_image?: string | null;
  install_status?: string | null;
  install_score?: number | null;
  updated_date?: string | null;
}

export interface RenderFabricPage {
  items: RenderFabric[];
  total: number;
  limit: number;
  skip: number;
}

export interface RenderBatchInput {
  regenerate?: boolean;
  limit?: number;
  model_ids?: string[];
}

export const renderApi = {
  categoriesCoverage() {
    return request("/render/categories-coverage");
  },
  templateFromCategory(category_slug: string, mechanism: string) {
    return request("/render/template/from-category", {
      method: "POST",
      body: { category_slug, mechanism },
    });
  },
  templateAllCategories() {
    return request("/render/template/all-categories", { method: "POST", body: {} });
  },
  seedSourceTemplates() {
    return request("/render/template/seed-source", { method: "POST", body: {} });
  },
  stats() {
    return request("/render/stats");
  },
  styles() {
    return request("/render/styles", { auth: false });
  },
  fabrics(params: {
    search?: string;
    category_slug?: string;
    status?: string;
    ids?: string[];
    limit?: number;
    skip?: number;
    signal?: AbortSignal;
  } = {}) {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.category_slug) q.set("category_slug", params.category_slug);
    if (params.status && params.status !== "all") q.set("status", params.status);
    if (params.ids?.length) q.set("ids", params.ids.join(","));
    if (params.limit) q.set("limit", String(params.limit));
    if (params.skip) q.set("skip", String(params.skip));
    return request<RenderFabricPage>(`/render/fabrics?${q}`, { signal: params.signal });
  },
  startBatch(input: RenderBatchInput) {
    return request("/render/batch", {
      method: "POST",
      body: input,
    });
  },
  batchStatus() {
    return request("/render/batch/status");
  },
};
