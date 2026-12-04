import { Suspense } from "react";
import { getCurtainCategories, getCategoryCounts, withTimeout } from "@/lib/server-data";
import InteractiveCatalogClient from "./InteractiveCatalogClient";
import { InteractiveCatalogSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";

interface ServerCatalogProps {
  initialSubcategory?: string;
  initialCategory?: string;
  initialSubcategory?: string;
}

/**
 * Server entry for /catalog — loads normalized categories once,
 * then hands a client island for interactive filtering.
 */
export default async function ServerCatalog({ initialCategory, initialSubcategory }: ServerCatalogProps) {
  const [categories, categoryCounts] = await withTimeout(
    Promise.all([
      getCurtainCategories(true).catch(() => []),
      getCategoryCounts().catch(() => ({})),
    ]),
  );

  return (
    <Suspense fallback={<InteractiveCatalogSkeleton />}>
      <InteractiveCatalogClient
        initialCategories={categories}
        initialCategory={initialCategory}
        initialSubcategory={initialSubcategory}
        initialCategoryCounts={categoryCounts}
      />
    </Suspense>
  );
}
