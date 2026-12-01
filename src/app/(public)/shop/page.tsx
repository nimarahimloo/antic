import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import ShopPageComponent from "@/components/ShopPage";
import { ShopPageSkeleton } from "@/components/Skeletons";
import { getShopCategories, getShopProducts } from "@/lib/server-data";

/** ISR: shop listing is public and cacheable via server-data revalidate tags. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "فروشگاه اکسسوری",
  description: "اکسسوری و ملزومات پرده — فینیال، حاشیه، منگوله و قطعات تکمیل‌کننده فضای شما.",
  path: "/shop",
});

export default async function ShopPageWrapper() {
  // Build/CI (Docker frontend image) has no backend — never fail the route.
  const [categories, products] = await Promise.all([
    getShopCategories().catch(() => []),
    getShopProducts({ limit: "24", visible: "true" }).catch(() => []),
  ]);

  return (
    <Suspense fallback={<ShopPageSkeleton />}>
      <ShopPageComponent
        initialCategories={categories as Array<{ id: string; name: string; slug: string; image: string | null; description?: string; visible?: boolean; order?: number }>}
        initialProducts={products as Array<{ id: string; slug: string; name: string; description?: string; image?: string; categoryId?: string; visible?: boolean; ribbon?: string; sortOrder?: number; createdAt?: string; updatedAt?: string }>}
      />
    </Suspense>
  );
}
