import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import ServerCatalog from "./ServerCatalog";
import { InteractiveCatalogSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "کاتالوگ پرده",
  description: "مرور پارچه‌ها و بافت‌های پرده آنتیک — شید، رومن، زبرا، رول و مجموعه‌های تخصصی.",
  path: "/catalog",
});

/**
 * The interactive explorer reads its state (category, subcategory, search,
 * sort, page, open model) from the URL query string on the client, so this
 * shell stays static while every view remains refresh/back/share stable.
 */
export default function CatalogPage() {
  return (
    <Suspense fallback={<InteractiveCatalogSkeleton />}>
      <ServerCatalog />
    </Suspense>
  );
}
