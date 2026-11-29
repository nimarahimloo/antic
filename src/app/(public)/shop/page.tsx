import { Suspense } from "react";
import { connection } from "next/server";
import ShopPageComponent from "@/components/ShopPage";
import { ShopPageSkeleton } from "@/components/Skeletons";
import { getShopCategories, getShopProducts } from "@/lib/server-data";

export const revalidate = 3600; // Cached backend data is revalidated every hour.

export default async function ShopPageWrapper() {
  // Render the database-backed catalog on demand; its server fetches use ISR data caching.
  await connection();
  const [categories, products] = await Promise.all([
    getShopCategories(),
    getShopProducts({ limit: "24", visible: "true" }),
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
