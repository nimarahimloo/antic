import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getShopProduct } from "@/lib/server-data";
import ProductDetailPage from "@/components/ProductDetailPage";
import { ProductDetailPageSkeleton } from "@/components/Skeletons";

export const revalidate = 3600; // On-demand ISR for product pages.
export const runtime = 'edge';

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  // Product slugs are created/edited in the admin; generate each page on first request.
  return [];
}

export default async function ProductDetailPageWrapper({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getShopProduct(slug);

  if (!product) {
    notFound();
  }

  return (
    <Suspense fallback={<ProductDetailPageSkeleton />}>
      <ProductDetailPage product={product as Record<string, unknown>} />
    </Suspense>
  );
}
