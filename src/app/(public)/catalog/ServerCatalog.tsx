import { Suspense } from "react";
import { getCurtainCategories, getModelCounts, withTimeout } from "@/lib/server-data";
import InteractiveCatalogClient from "./InteractiveCatalogClient";
import { InteractiveCatalogSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";

/**
 * Server entry for /catalog — loads normalized categories and real fabric
 * counts once, then hands a URL-driven client island for browsing. The
 * selection itself (category/subcategory/search/page/model) lives in the
 * query string and is read by the client via useSearchParams.
 */
export default async function ServerCatalog() {
  const [categories, counts] = await withTimeout(
    Promise.all([getCurtainCategories(true).catch(() => []), getModelCounts()]),
  );

  return (
    <Suspense fallback={<InteractiveCatalogSkeleton />}>
      <InteractiveCatalogClient
        initialCategories={categories}
        initialCategoryCounts={counts.byCategory}
        initialSubcategoryCounts={counts.bySubcategory}
        initialTotalModels={counts.total}
      />
    </Suspense>
  );
}
