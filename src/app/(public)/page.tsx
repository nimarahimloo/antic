import { Suspense } from "react";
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
import { getCollections, getCurtainCategories, getPublicSettings, withTimeout } from "@/lib/server-data";

type HeroSlide = { space: string; title: string; subtitle: string; image: string };

function normalizeHeroSlides(settings: unknown): HeroSlide[] {
  if (!settings || typeof settings !== "object") return [];
  const publicSettings = (settings as Record<string, unknown>).public_settings;
  if (!publicSettings || typeof publicSettings !== "object") return [];

  const values = publicSettings as Record<string, unknown>;
  const raw = values.hero_slides ?? values.heroSlides;
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((slide): slide is Record<string, unknown> => Boolean(slide) && typeof slide === "object")
    .map((slide) => ({
      space: String(slide.space ?? slide.title ?? ""),
      title: String(slide.title ?? slide.space ?? ""),
      subtitle: String(slide.subtitle ?? ""),
      image: String(slide.image ?? "").trim(),
    }))
    .filter((slide) => slide.image.length > 0);
}

export const revalidate = 3600;

export default async function HomePage() {
  let collections: Awaited<ReturnType<typeof getCollections>> = [];
  let categories: Awaited<ReturnType<typeof getCurtainCategories>> = [];
  let initialHeroSlides: HeroSlide[] = [];

  // Fetch the first hero slide alongside the page's existing ISR data. This
  // lets Next.js emit the real LCP image in the initial HTML instead of
  // preloading a fallback and replacing it after AuthProvider hydrates.
  const [catalogResult, settingsResult] = await Promise.allSettled([
    withTimeout(Promise.all([getCollections(true), getCurtainCategories(true)])),
    withTimeout(getPublicSettings(), { timeoutMs: 1000 }),
  ]);

  if (catalogResult.status === "fulfilled") {
    [collections, categories] = catalogResult.value;
  }

  if (settingsResult.status === "fulfilled") {
    initialHeroSlides = normalizeHeroSlides(settingsResult.value);
  }

  return (
    <div className="bg-background" dir="rtl">
      <Suspense fallback={<HeroSliderSkeleton />}><HeroSlider initialSlides={initialHeroSlides} /></Suspense>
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
