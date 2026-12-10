import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { sendError } from "../lib/errors.js";
import { searchRateLimiter } from "../lib/rateLimit.js";
import {
  STATIC_SEARCH_PAGES,
  buildSearchTokenGroups,
  normalizeSearchText,
  scoreStaticSearchEntry,
} from "../lib/searchText.js";

const router = Router();

/**
 * Public entity search.
 *
 * One UNION ALL query covers every searchable public entity, ranked per type.
 * The trigram indexes created in 20261210120000_search_trgm_indexes keep the
 * ILIKE filters index-backed even when the tables grow large. Per-type totals
 * use a window function, so each group can show an accurate count without a
 * second round trip.
 */

const SEARCH_TYPES = [
  "model",
  "category",
  "project",
  "product",
  "shop-category",
  "collection",
  "page",
] as const;

type SearchType = (typeof SEARCH_TYPES)[number];

const TYPE_RANK: Record<SearchType, number> = {
  model: 1,
  category: 2,
  project: 3,
  product: 4,
  "shop-category": 5,
  collection: 6,
  page: 7,
};

const BASE_SCORE: Record<Exclude<SearchType, "page">, number> = {
  model: 32,
  category: 26,
  project: 28,
  product: 24,
  "shop-category": 18,
  collection: 22,
};

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 120;
const MAX_PER_TYPE = 10;
const DEFAULT_PER_TYPE = 6;
const MAX_TOTAL_LIMIT = 120;
const CACHE_TTL_MS = 20_000;
const CACHE_MAX_ENTRIES = 300;

interface RawSearchRow {
  type: string;
  id: string;
  slug: string | null;
  title: string;
  subtitle: string | null;
  image: string | null;
  score: number;
  total_count: number;
}

interface SearchItem {
  type: SearchType;
  id: string;
  title: string;
  subtitle?: string;
  image?: string | null;
  href: string;
}

interface SearchGroup {
  type: SearchType;
  total: number;
  items: SearchItem[];
}

interface SearchPayload {
  q: string;
  normalized: string;
  total: number;
  tookMs: number;
  cached: boolean;
  minimumQueryLength: number;
  groups: SearchGroup[];
  results: SearchItem[];
}

const cache = new Map<string, { expiresAt: number; payload: SearchPayload }>();

function cacheGet(key: string): SearchPayload | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.payload;
}

function cacheSet(key: string, payload: SearchPayload): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const now = Date.now();
    for (const [entryKey, entry] of cache) {
      if (entry.expiresAt <= now) cache.delete(entryKey);
    }
    while (cache.size >= CACHE_MAX_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

function isSearchType(value: string): value is SearchType {
  return (SEARCH_TYPES as readonly string[]).includes(value);
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

function escapeLike(value: string): string {
  // Backslash is Postgres' default LIKE escape character, so escaping the
  // wildcards keeps codes such as "A_101" searchable without widening the match.
  return value.replace(/([\\%_])/g, "\\$1");
}

function likeContains(value: string): string {
  return `%${escapeLike(value)}%`;
}

function likePrefix(value: string): string {
  return `${escapeLike(value)}%`;
}

/** Normalized concatenation of columns; mirrors the migration's indexes. */
function normExpression(alias: string, fields: readonly string[]): Prisma.Sql {
  const expression = fields
    .map((field) => `coalesce(${alias}."${field}", '')`)
    .join(" || ' ' || ");
  return Prisma.raw(`public.antic_search_norm(${expression})`);
}

/** Normalized title, optionally falling back to another column. */
function titleExpression(alias: string, field: string, fallback?: string): Prisma.Sql {
  const source = fallback
    ? `coalesce(nullif(${alias}."${field}", ''), ${alias}."${fallback}", '')`
    : `coalesce(${alias}."${field}", '')`;
  return Prisma.raw(`public.antic_search_norm(${source})`);
}

function tokenWhere(haystack: Prisma.Sql, groups: string[][]): Prisma.Sql {
  const clauses = groups.map((group) => {
    const likes = group.map((variant) => Prisma.sql`${haystack} LIKE ${likeContains(variant)}`);
    return Prisma.sql`(${Prisma.join(likes, " OR ")})`;
  });
  return Prisma.sql`(${Prisma.join(clauses, " AND ")})`;
}

function scoreExpression(groups: string[][], fullQuery: string): Prisma.Sql {
  const titleTokenBonuses = groups.map((group) => {
    const likes = group.map((variant) => Prisma.sql`title_norm LIKE ${likeContains(variant)}`);
    return Prisma.sql`(CASE WHEN (${Prisma.join(likes, " OR ")}) THEN 10 ELSE 0 END)`;
  });
  const tokenBonus = titleTokenBonuses.length
    ? Prisma.sql` + ${Prisma.join(titleTokenBonuses, " + ")}`
    : Prisma.empty;

  return Prisma.sql`(
    CASE
      WHEN title_norm = ${fullQuery} THEN 120
      WHEN title_norm LIKE ${likePrefix(fullQuery)} THEN 80
      WHEN title_norm LIKE ${likeContains(fullQuery)} THEN 60
      ELSE 0
    END
    + CASE WHEN haystack LIKE ${likeContains(fullQuery)} THEN 25 ELSE 0 END
    ${tokenBonus}
  )`;
}

function hrefFor(row: RawSearchRow): string | null {
  switch (row.type) {
    case "model":
      return `/curtain/${encodeURIComponent(row.id)}`;
    case "category":
      return row.slug ? `/catalog?category=${encodeURIComponent(row.slug)}` : null;
    case "project":
      return `/projects/${encodeURIComponent(row.id)}`;
    case "product":
      return row.slug ? `/product/${encodeURIComponent(row.slug)}` : null;
    case "shop-category":
      return row.slug ? `/shop?category=${encodeURIComponent(row.slug)}` : null;
    case "collection":
      return row.slug ? `/collections/${encodeURIComponent(row.slug)}` : null;
    default:
      return null;
  }
}

const MODEL_FIELDS = [
  "name",
  "code",
  "categorySlug",
  "subcategory",
  "fabric",
  "color",
  "colorCode",
  "material",
  "texture",
  "description",
] as const;
const CATEGORY_FIELDS = ["name", "slug", "description", "mechanism", "subcategories"] as const;
const PROJECT_FIELDS = ["title", "description", "categorySlug", "subcategory"] as const;
const PRODUCT_FIELDS = ["name", "slug", "description", "ribbon"] as const;
const SHOP_CATEGORY_FIELDS = ["name", "slug", "description"] as const;
const COLLECTION_FIELDS = ["title", "slug", "description"] as const;

function buildEntitySelects(types: SearchType[], groups: string[][]): Prisma.Sql[] {
  const selects: Prisma.Sql[] = [];

  if (types.includes("model")) {
    const haystack = normExpression("m", MODEL_FIELDS);
    selects.push(Prisma.sql`
      SELECT
        'model'::text AS type,
        m."id" AS id,
        NULL::text AS slug,
        coalesce(nullif(m."name", ''), m."code") AS title,
        concat_ws(
          ' · ',
          nullif(m."code", ''),
          nullif(m."color", ''),
          nullif(mc."name", '')
        ) AS subtitle,
        m."image" AS image,
        ${titleExpression("m", "name", "code")} AS title_norm,
        ${haystack} AS haystack,
        ${BASE_SCORE.model}::int AS base_score,
        ${TYPE_RANK.model}::int AS type_rank
      FROM "CurtainModel" m
      LEFT JOIN "CurtainCategory" mc ON mc."slug" = m."categorySlug"
      WHERE ${tokenWhere(haystack, groups)}
    `);
  }

  if (types.includes("category")) {
    const haystack = normExpression("c", CATEGORY_FIELDS);
    selects.push(Prisma.sql`
      SELECT
        'category'::text AS type,
        c."id" AS id,
        c."slug" AS slug,
        c."name" AS title,
        concat_ws(' · ', 'دسته کاتالوگ', nullif(c."mechanism", '')) AS subtitle,
        c."image" AS image,
        ${titleExpression("c", "name")} AS title_norm,
        ${haystack} AS haystack,
        ${BASE_SCORE.category}::int AS base_score,
        ${TYPE_RANK.category}::int AS type_rank
      FROM "CurtainCategory" c
      WHERE c."inCatalog" = true
        AND ${tokenWhere(haystack, groups)}
    `);
  }

  if (types.includes("project")) {
    const haystack = normExpression("p", PROJECT_FIELDS);
    selects.push(Prisma.sql`
      SELECT
        'project'::text AS type,
        p."id" AS id,
        NULL::text AS slug,
        p."title" AS title,
        concat_ws(
          ' · ',
          'نمونه اجرا',
          nullif(pc."name", ''),
          nullif(p."subcategory", '')
        ) AS subtitle,
        p."coverImage" AS image,
        ${titleExpression("p", "title")} AS title_norm,
        ${haystack} AS haystack,
        ${BASE_SCORE.project}::int AS base_score,
        ${TYPE_RANK.project}::int AS type_rank
      FROM "Project" p
      LEFT JOIN "CurtainCategory" pc ON pc."slug" = p."categorySlug"
      WHERE ${tokenWhere(haystack, groups)}
    `);
  }

  if (types.includes("product")) {
    const haystack = normExpression("pr", PRODUCT_FIELDS);
    selects.push(Prisma.sql`
      SELECT
        'product'::text AS type,
        pr."id" AS id,
        pr."slug" AS slug,
        pr."name" AS title,
        concat_ws(' · ', 'محصول فروشگاه', nullif(sc."name", '')) AS subtitle,
        pr."image" AS image,
        ${titleExpression("pr", "name")} AS title_norm,
        ${haystack} AS haystack,
        ${BASE_SCORE.product}::int AS base_score,
        ${TYPE_RANK.product}::int AS type_rank
      FROM "Product" pr
      LEFT JOIN "ShopCategory" sc ON sc."id" = pr."categoryId"
      WHERE pr."visible" = true
        AND ${tokenWhere(haystack, groups)}
    `);
  }

  if (types.includes("shop-category")) {
    const haystack = normExpression("sc", SHOP_CATEGORY_FIELDS);
    selects.push(Prisma.sql`
      SELECT
        'shop-category'::text AS type,
        sc."id" AS id,
        sc."slug" AS slug,
        sc."name" AS title,
        'دسته فروشگاه'::text AS subtitle,
        sc."image" AS image,
        ${titleExpression("sc", "name")} AS title_norm,
        ${haystack} AS haystack,
        ${BASE_SCORE["shop-category"]}::int AS base_score,
        ${TYPE_RANK["shop-category"]}::int AS type_rank
      FROM "ShopCategory" sc
      WHERE sc."visible" = true
        AND ${tokenWhere(haystack, groups)}
    `);
  }

  if (types.includes("collection")) {
    const haystack = normExpression("col", COLLECTION_FIELDS);
    selects.push(Prisma.sql`
      SELECT
        'collection'::text AS type,
        col."id" AS id,
        col."slug" AS slug,
        col."title" AS title,
        'کالکشن'::text AS subtitle,
        col."coverImage" AS image,
        ${titleExpression("col", "title")} AS title_norm,
        ${haystack} AS haystack,
        ${BASE_SCORE.collection}::int AS base_score,
        ${TYPE_RANK.collection}::int AS type_rank
      FROM "Collection" col
      WHERE col."active" = true
        AND ${tokenWhere(haystack, groups)}
    `);
  }

  return selects;
}

async function queryDatabase(
  types: SearchType[],
  groups: string[][],
  fullQuery: string,
  perType: number,
): Promise<RawSearchRow[]> {
  const selects = buildEntitySelects(types, groups);
  if (!selects.length) return [];

  return prisma.$queryRaw<RawSearchRow[]>(Prisma.sql`
    WITH matches AS (
      ${Prisma.join(selects, " UNION ALL ")}
    ),
    scored AS (
      SELECT
        matches.*,
        (base_score + ${scoreExpression(groups, fullQuery)})::int AS score
      FROM matches
    ),
    ranked AS (
      SELECT
        scored.*,
        COUNT(*) OVER (PARTITION BY type)::int AS total_count,
        ROW_NUMBER() OVER (
          PARTITION BY type
          ORDER BY score DESC, title ASC
        )::int AS row_number
      FROM scored
    )
    SELECT type, id, slug, title, subtitle, image, score, total_count
    FROM ranked
    WHERE row_number <= ${perType}
    ORDER BY type_rank ASC, row_number ASC
  `);
}

function staticPagesFor(
  types: SearchType[],
  query: string,
  groups: string[][],
): SearchItem[] {
  if (!types.includes("page")) return [];
  return STATIC_SEARCH_PAGES.map((entry) => ({
    entry,
    score: scoreStaticSearchEntry(entry, query, groups),
  }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, "fa"))
    .map(({ entry }) => ({
      type: "page" as const,
      id: entry.id,
      title: entry.title,
      subtitle: entry.description,
      image: null,
      href: entry.href,
    }));
}

router.get("/", searchRateLimiter, async (req, res) => {
  const requestStarted = Date.now();
  try {
    const rawQuery = String(req.query.q ?? req.query.search ?? "").trim().slice(0, MAX_QUERY_LENGTH);
    const normalized = normalizeSearchText(rawQuery);
    const groups = buildSearchTokenGroups(rawQuery);
    const perType = clampInt(req.query.perType ?? req.query.per_type, DEFAULT_PER_TYPE, 1, MAX_PER_TYPE);
    const totalLimit = clampInt(req.query.limit, 60, 1, MAX_TOTAL_LIMIT);

    const requestedTypes = String(req.query.types ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(isSearchType);
    const types = requestedTypes.length ? requestedTypes : [...SEARCH_TYPES];

    if (normalized.length < MIN_QUERY_LENGTH || groups.length === 0) {
      return res.json({
        q: rawQuery,
        normalized,
        total: 0,
        tookMs: Date.now() - requestStarted,
        cached: false,
        minimumQueryLength: MIN_QUERY_LENGTH,
        groups: [],
        results: [],
      } satisfies SearchPayload);
    }

    const cacheKey = `${normalized}|${types.join(",")}|${perType}|${totalLimit}`;
    const cached = cacheGet(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true, tookMs: Date.now() - requestStarted });
    }

    const rows = await queryDatabase(types, groups, normalized, perType);
    const dbItems: SearchItem[] = [];
    const totals = new Map<SearchType, number>();

    for (const row of rows) {
      if (!isSearchType(row.type)) continue;
      const href = hrefFor(row);
      if (!href) continue;
      totals.set(row.type, Number(row.total_count) || 0);
      dbItems.push({
        type: row.type,
        id: row.id,
        title: row.title,
        subtitle: row.subtitle || undefined,
        image: row.image,
        href,
      });
    }

    const pageItems = staticPagesFor(types, rawQuery, groups);
    if (pageItems.length) totals.set("page", pageItems.length);

    const groupsOut: SearchGroup[] = [];
    for (const type of SEARCH_TYPES) {
      if (!types.includes(type)) continue;
      const total = totals.get(type) ?? 0;
      if (total <= 0) continue;
      const items = type === "page" ? pageItems : dbItems.filter((item) => item.type === type);
      if (!items.length) continue;
      groupsOut.push({ type, total, items: items.slice(0, perType) });
    }

    const results = groupsOut.flatMap((group) => group.items).slice(0, totalLimit);
    const total = groupsOut.reduce((sum, group) => sum + group.total, 0);

    const payload: SearchPayload = {
      q: rawQuery,
      normalized,
      total,
      tookMs: Date.now() - requestStarted,
      cached: false,
      minimumQueryLength: MIN_QUERY_LENGTH,
      groups: groupsOut,
      results,
    };

    cacheSet(cacheKey, payload);
    res.setHeader("Cache-Control", "no-store");
    return res.json(payload);
  } catch (error) {
    sendError(res, error);
  }
});

export default router;
