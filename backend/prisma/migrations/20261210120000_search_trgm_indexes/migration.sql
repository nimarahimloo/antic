-- Fast, typo-tolerant public site search.
--
-- pg_trgm GIN indexes let ILIKE '%term%' queries use an index instead of a
-- sequential scan. The expression indexes mirror the exact `haystack`
-- expressions in backend/src/routes/search.ts; changing either side requires
-- a matching migration.
--
-- Note: on a very large production database, build these indexes during a
-- maintenance window or pre-create them CONCURRENTLY before running this
-- migration. Prisma applies migration files in order and plain CREATE INDEX
-- takes a SHARE lock that blocks writes for the duration of the build.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION public.antic_search_norm(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT lower(
    translate(
      regexp_replace(
        translate(
          translate(
            translate(
              coalesce(input, ''),
              'يىئكۀةأإآؤ',
              'یییکههاااو'
            ),
            chr(8204) || chr(8205) || chr(8206) || chr(8207),
            ''
          ),
          chr(8239),
          ' '
        ),
        '[[:space:]]+',
        ' ',
        'g'
      ),
      '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩ًٌٍَُِّْٰـ',
      '01234567890123456789'
    )
  );
$$;

CREATE INDEX IF NOT EXISTS "CurtainModel_search_trgm_idx"
ON "CurtainModel" USING gin (
  public.antic_search_norm(
    coalesce("name", '') || ' ' ||
    coalesce("code", '') || ' ' ||
    coalesce("categorySlug", '') || ' ' ||
    coalesce("subcategory", '') || ' ' ||
    coalesce("fabric", '') || ' ' ||
    coalesce("color", '') || ' ' ||
    coalesce("colorCode", '') || ' ' ||
    coalesce("material", '') || ' ' ||
    coalesce("texture", '') || ' ' ||
    coalesce("description", '')
  ) gin_trgm_ops
);

CREATE INDEX IF NOT EXISTS "CurtainCategory_search_trgm_idx"
ON "CurtainCategory" USING gin (
  public.antic_search_norm(
    coalesce("name", '') || ' ' ||
    coalesce("slug", '') || ' ' ||
    coalesce("description", '') || ' ' ||
    coalesce("mechanism", '') || ' ' ||
    coalesce("subcategories", '')
  ) gin_trgm_ops
)
WHERE "inCatalog" = true;

CREATE INDEX IF NOT EXISTS "Project_search_trgm_idx"
ON "Project" USING gin (
  public.antic_search_norm(
    coalesce("title", '') || ' ' ||
    coalesce("description", '') || ' ' ||
    coalesce("categorySlug", '') || ' ' ||
    coalesce("subcategory", '')
  ) gin_trgm_ops
);

CREATE INDEX IF NOT EXISTS "Product_search_trgm_idx"
ON "Product" USING gin (
  public.antic_search_norm(
    coalesce("name", '') || ' ' ||
    coalesce("slug", '') || ' ' ||
    coalesce("description", '') || ' ' ||
    coalesce("ribbon", '')
  ) gin_trgm_ops
)
WHERE "visible" = true;

CREATE INDEX IF NOT EXISTS "ShopCategory_search_trgm_idx"
ON "ShopCategory" USING gin (
  public.antic_search_norm(
    coalesce("name", '') || ' ' ||
    coalesce("slug", '') || ' ' ||
    coalesce("description", '')
  ) gin_trgm_ops
)
WHERE "visible" = true;

CREATE INDEX IF NOT EXISTS "Collection_search_trgm_idx"
ON "Collection" USING gin (
  public.antic_search_norm(
    coalesce("title", '') || ' ' ||
    coalesce("slug", '') || ' ' ||
    coalesce("description", '')
  ) gin_trgm_ops
)
WHERE "active" = true;
