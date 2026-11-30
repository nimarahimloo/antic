import { Suspense } from "react";
import { connection } from "next/server";
import Layout from "@/components/Layout";
import HeroSlider from "@/components/sections/HeroSlider";
import CategoryCarousel from "@/components/sections/CategoryCarousel";
import PremiumShowcase from "@/components/sections/PremiumShowcase";
import FabricLibrary from "@/components/sections/FabricLibrary";
import ProductSlider from "@/components/sections/ProductSlider";
import CatalogTeaser from "@/components/sections/CatalogTeaser";
import ContactCTA from "@/components/sections/ContactCTA";
import CollectionsSection from "@/components/sections/CollectionsSection";
import {
  HeroSliderSkeleton,
  CategoryCarouselSkeleton,
  PremiumShowcaseSkeleton,
  FabricLibrarySkeleton,
  ProductSliderSkeleton,
  CatalogTeaserSkeleton,
  ContactCTASkeleton,
} from "@/components/Skeletons";
import { getCollections } from "@/lib/server-data";

export const revalidate = 3600;

/**
 * صفحه اول — جریان خواندن RTL از هیرو تا مشاوره
 */
export default async function HomePage() {
  await connection();
  let collections: Array<{
    id: string;
    title: string;
    slug: string;
    description: string;
    coverImage: string | null;
    order: number;
    active: boolean;
  }> = [];

  try {
    collections = await getCollections(true);
  } catch {
    collections = [];
  }

  return (
    <Layout>
      <div className="bg-background" dir="rtl">
        <Suspense fallback={<HeroSliderSkeleton />}>
          <HeroSlider />
        </Suspense>
        <Suspense fallback={<CategoryCarouselSkeleton />}>
          <CategoryCarousel />
        </Suspense>
        <Suspense fallback={<PremiumShowcaseSkeleton />}>
          <PremiumShowcase />
        </Suspense>
        <Suspense fallback={<FabricLibrarySkeleton />}>
          <FabricLibrary />
        </Suspense>
        <Suspense fallback={<ProductSliderSkeleton />}>
          <ProductSlider />
        </Suspense>
        <Suspense fallback={<CatalogTeaserSkeleton />}>
          <CatalogTeaser />
        </Suspense>
        <CollectionsSection collections={collections} />
        <Suspense fallback={<ContactCTASkeleton />}>
          <ContactCTA />
        </Suspense>
      </div>
    </Layout>
  );
}
