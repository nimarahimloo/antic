import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import ShopPageComponent from "@/components/ShopPage";
import { ShopPageSkeleton } from "@/components/Skeletons";
import { getShopCategories, getShopProductsPage } from "@/lib/server-data";

/** ISR after deploy; build-time prerender must not depend on a live backend. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "فروشگاه اکسسوری",
  description: "اکسسوری و ملزومات پرده — فینیال، حاشیه، منگوله و قطعات تکمیل‌کننده فضای شما.",
  path: "/shop",
});

type ShopCategory = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description?: string;
  visible?: boolean;
  order?: number;
};

type ShopProduct = {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  categoryId?: string;
  visible?: boolean;
  ribbon?: string;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
};

/**
 * Docker Compose builds the frontend image *before* starting backend.
 * BACKEND_INTERNAL_URL (http://backend:3001) is fixed at Next build time and
 * is unreachable during `docker compose up --build`. Do not hit the API while
 * `next build` is prerendering this route (AGENTS.md: offline-safe builds).
 */
function isNextProductionBuild(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

export default async function ShopPageWrapper() {
  let categories: ShopCategory[] = [];
  let products: ShopProduct[] | undefined;
  let nextCursor: string | null | undefined;

  if (!isNextProductionBuild()) {
    const [cats, prods] = await Promise.all([
      getShopCategories().catch(() => [] as ShopCategory[]),
      getShopProductsPage({ limit: "24", visible: "true" }).catch(() => undefined),
    ]);
    categories = cats as ShopCategory[];
    products = prods?.products as ShopProduct[] | undefined;
    nextCursor = prods?.nextCursor;
  }

  return (
    <Suspense fallback={<ShopPageSkeleton />}>
      <ShopPageComponent
        initialCategories={categories}
        initialProducts={products}
        initialNextCursor={nextCursor}
      />
    </Suspense>
  );
}
