import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import ServerCatalog from "./ServerCatalog";
import { InteractiveCatalogSkeleton } from "@/components/sections/InteractiveCatalogSkeletons";

export const revalidate = 3600;
export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: "کاتالوگ پرده",
  description: "مرور پارچه‌ها و بافت‌های پرده آنتیک — شید، رومن، زبرا، رول و مجموعه‌های تخصصی.",
  path: "/catalog",
});

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; subcategory?: string; [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const initialCategory =
    typeof resolvedSearchParams.category === "string" ? resolvedSearchParams.category : undefined;
  const initialSubcategory =
    typeof resolvedSearchParams.subcategory === "string" ? resolvedSearchParams.subcategory : undefined;

  return (
    <Suspense fallback={<InteractiveCatalogSkeleton />}>
      <ServerCatalog initialCategory={initialCategory} initialSubcategory={initialSubcategory} />
    </Suspense>
  );
}
