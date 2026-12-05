import { Suspense } from "react";
import { connection } from "next/server";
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
import { getCollections, getCurtainCategories, withTimeout } from "@/lib/server-data";

export default async function HomePage() {
  // Keep HTML out of ISR/CDN caches so it cannot reference chunks from an older build.
  // The data helpers retain their own explicit next.revalidate cache policies.
  await connection();

  let collections: Awaited<ReturnType<typeof getCollections>> = [];
  let categories: Awaited<ReturnType<typeof getCurtainCategories>> = [];
  try {
    const [cols, cats] = await withTimeout(
      Promise.all([getCollections(true), getCurtainCategories(true)]),
    );
    collections = cols;
    categories = cats;
  } catch {
    collections = [];
    categories = [];
  }
  return (
    <div className="bg-background" dir="rtl">
      <Suspense fallback={<HeroSliderSkeleton />}><HeroSlider /></Suspense>
      <Suspense fallback={<CategoryCarouselSkeleton />}>
        <CategoryCarousel initialCategories={categories} />
      </Suspense>
      <Suspense fallback={<PremiumShowcaseSkeleton />}>
        <PremiumShowcase initialCategories={categories} />
      </Suspense>
      <Suspense fallback={<FabricLibrarySkeleton />}>
        <FabricLibrary initialCategories={categories} />
      </Suspense>
      <Suspense fallback={<ProductSliderSkeleton />}><ProductSlider /></Suspense>
      <Suspense fallback={<CatalogTeaserSkeleton />}><CatalogTeaser /></Suspense>
      <CollectionsSection collections={collections} />
      <Suspense fallback={<ContactCTASkeleton />}><ContactCTA /></Suspense>
    </div>
  );
}
