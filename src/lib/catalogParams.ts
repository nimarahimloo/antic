/**
 * URL query state for the public curtain catalog (`/catalog/`).
 *
 * The selected category, subcategory, search text, sort, page, page size and
 * open model all live in the query string so every view is refresh-stable,
 * back-button friendly and shareable:
 *
 *   /catalog/?category=roman&subcategory=fold&q=ANT&page=2&size=48&model=<id>
 *
 * All helpers here are pure (no React) so server pages, client islands and
 * unit tests share exactly one parsing/serialization contract.
 */

export type CatalogSortKey = "new" | "code-asc" | "code-desc" | "name";

export const CATALOG_SORTS: Record<CatalogSortKey, { label: string; apiSort: string }> = {
  new: { label: "جدیدترین", apiSort: "-created_date" },
  "code-asc": { label: "کد (صعودی)", apiSort: "code" },
  "code-desc": { label: "کد (نزولی)", apiSort: "-code" },
  name: { label: "نام پارچه", apiSort: "name" },
};

export const CATALOG_PAGE_SIZES = [24, 48, 96] as const;
export type CatalogPageSize = (typeof CATALOG_PAGE_SIZES)[number];
export const DEFAULT_CATALOG_PAGE_SIZE: CatalogPageSize = 24;

export interface CatalogQueryState {
  category: string;
  subcategory: string;
  q: string;
  sort: CatalogSortKey;
  page: number;
  size: CatalogPageSize;
  model: string;
}

export const EMPTY_CATALOG_QUERY: CatalogQueryState = {
  category: "",
  subcategory: "",
  q: "",
  sort: "new",
  page: 1,
  size: DEFAULT_CATALOG_PAGE_SIZE,
  model: "",
};

type QueryInput =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function readParam(input: QueryInput, key: string): string {
  const raw = input instanceof URLSearchParams ? input.get(key) : input[key];
  if (Array.isArray(raw)) return raw[0] ?? "";
  return typeof raw === "string" ? raw : "";
}

/** Normalize any incoming query (URLSearchParams or Next searchParams record). */
export function parseCatalogQuery(input: QueryInput): CatalogQueryState {
  const sortRaw = readParam(input, "sort").trim();
  const sort = (Object.keys(CATALOG_SORTS) as CatalogSortKey[]).includes(sortRaw as CatalogSortKey)
    ? (sortRaw as CatalogSortKey)
    : "new";

  const pageRaw = Number(readParam(input, "page"));
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;

  const sizeRaw = Number(readParam(input, "size"));
  const size = (CATALOG_PAGE_SIZES as readonly number[]).includes(sizeRaw)
    ? (sizeRaw as CatalogPageSize)
    : DEFAULT_CATALOG_PAGE_SIZE;

  return {
    category: readParam(input, "category").trim(),
    subcategory: readParam(input, "subcategory").trim(),
    q: readParam(input, "q").trim(),
    sort,
    page,
    size,
    model: readParam(input, "model").trim(),
  };
}

export function toSearchParams(input: QueryInput): URLSearchParams {
  if (input instanceof URLSearchParams) return new URLSearchParams(input);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" && value) params.set(key, value);
    else if (Array.isArray(value) && value[0]) params.set(key, value[0]);
  }
  return params;
}

export interface CatalogQueryPatch {
  category?: string | null;
  subcategory?: string | null;
  q?: string | null;
  sort?: CatalogSortKey | null;
  page?: number | null;
  size?: CatalogPageSize | null;
  model?: string | null;
}

/**
 * Apply a patch to the current query params.
 * - `undefined` patch value  → leave the param untouched
 * - `null` / `""` patch      → remove the param
 * - changing category/subcategory/q/sort/size resets `page` to 1 and clears
 *   the open `model`, unless the patch sets them explicitly.
 * Default-valued params (page 1, size 24, sort "new") are omitted so URLs
 * stay short and canonical.
 */
export function withCatalogQuery(
  current: URLSearchParams,
  patch: CatalogQueryPatch,
): URLSearchParams {
  const before = parseCatalogQuery(current);
  const next: CatalogQueryState = { ...before, page: before.page, size: before.size };

  const touchesFilter =
    ("category" in patch && (patch.category || "") !== before.category) ||
    ("subcategory" in patch && (patch.subcategory || "") !== before.subcategory) ||
    ("q" in patch && (patch.q || "").trim() !== before.q) ||
    ("sort" in patch && (patch.sort || "new") !== before.sort) ||
    ("size" in patch && (patch.size || DEFAULT_CATALOG_PAGE_SIZE) !== before.size);

  if ("category" in patch) next.category = (patch.category || "").trim();
  if ("subcategory" in patch) {
    next.subcategory = (patch.subcategory || "").trim();
  } else if ("category" in patch && next.category !== before.category) {
    // A subcategory only exists under its parent category.
    next.subcategory = "";
  }
  if ("q" in patch) next.q = (patch.q || "").trim();
  if ("sort" in patch) next.sort = patch.sort || "new";
  if ("size" in patch && patch.size) next.size = patch.size;
  if ("page" in patch) next.page = patch.page && patch.page >= 1 ? Math.floor(patch.page) : 1;
  if ("model" in patch) next.model = (patch.model || "").trim();

  if (touchesFilter) {
    if (!("page" in patch)) next.page = 1;
    if (!("model" in patch)) next.model = "";
  }
  if ("page" in patch && !("model" in patch) && !touchesFilter) {
    // Paging away from an open model returns to the grid.
    next.model = "";
  }

  const params = new URLSearchParams();
  if (next.category) params.set("category", next.category);
  if (next.subcategory) params.set("subcategory", next.subcategory);
  if (next.q) params.set("q", next.q);
  if (next.sort !== "new") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  if (next.size !== DEFAULT_CATALOG_PAGE_SIZE) params.set("size", String(next.size));
  if (next.model) params.set("model", next.model);
  return params;
}

/** `/catalog/?…` href for the interactive catalog explorer. */
export function catalogHref(current: URLSearchParams, patch: CatalogQueryPatch): string {
  const params = withCatalogQuery(current, patch);
  const query = params.toString();
  return query ? `/catalog/?${query}` : "/catalog/";
}

/** Same pathname (with trailing slash) plus patched catalog query params. */
export function pathWithCatalogQuery(
  pathname: string,
  current: URLSearchParams,
  patch: CatalogQueryPatch,
): string {
  const base = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const query = withCatalogQuery(current, patch).toString();
  return query ? `${base}?${query}` : base;
}

export function catalogTotalPages(total: number, size: number): number {
  if (!Number.isFinite(total) || total <= 0) return 1;
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}
