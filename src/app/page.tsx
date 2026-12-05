import { Suspense } from "react";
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
import { getCollections, getCurtainCategories, withTimeout } from "@/lib/server-data";

/** ISR: public home is cacheable; data layer uses next.revalidate + tags. */
export const revalidate = 3600;

export default async function HomePage() {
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
    <Layout>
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
    </Layout>
  );
}
