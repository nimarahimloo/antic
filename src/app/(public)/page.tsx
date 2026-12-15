import { Suspense } from "react";
import HeroSlider from "@/components/sections/HeroSlider";
import CategoryCarousel from "@/components/sections/CategoryCarousel";
import FabricLibrary from "@/components/sections/FabricLibrary";
import ProductSlider from "@/components/sections/ProductSlider";
import ContactCTA from "@/components/sections/ContactCTA";
import { StoriesRail } from "@/components/stories/StoriesRail";
import { STORIES_ENABLED } from "@/lib/stories";
import CollectionsSection from "@/components/sections/CollectionsSection";

import ShowroomSection from "@/components/sections/ShowroomSection";
import NewsletterSection from "@/components/sections/NewsletterSection";
import {
  HeroSliderSkeleton,
  CategoryCarouselSkeleton,
  FabricLibrarySkeleton,
  ProductSliderSkeleton,
  ContactCTASkeleton,
} from "@/components/Skeletons";
import {
  getCollections,
  getCurtainCategories,
  getPublicSettings,
  getStories,
  withTimeout,
} from "@/lib/server-data";

type HeroSlide = { space: string; title: string; subtitle: string; image: string };
type HarmonyBackgrounds = Record<string, string>;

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

/** Backgrounds for the homepage harmony cards; managed separately from categories. */
function normalizeHarmonyBackgrounds(settings: unknown): HarmonyBackgrounds {
  if (!settings || typeof settings !== "object") return {};
  const publicSettings = (settings as Record<string, unknown>).public_settings;
  if (!publicSettings || typeof publicSettings !== "object") return {};

  const values = publicSettings as Record<string, unknown>;
  const raw = values.harmony_backgrounds ?? values.harmonyBackgrounds;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const backgrounds: HarmonyBackgrounds = {};
  for (const [slug, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string" && value.trim()) backgrounds[slug] = value.trim();
  }
  return backgrounds;
}

export const revalidate = 3600;

export default async function HomePage() {
  let collections: Awaited<ReturnType<typeof getCollections>> = [];
  let categories: Awaited<ReturnType<typeof getCurtainCategories>> = [];
  let initialHeroSlides: HeroSlide[] = [];
  let initialHarmonyBackgrounds: HarmonyBackgrounds = {};
  let initialStories: Awaited<ReturnType<typeof getStories>> = [];

  // Fetch the first hero slide alongside the page's existing ISR data. This
  // lets Next.js emit the real LCP image in the initial HTML instead of
  // preloading a fallback and replacing it after AuthProvider hydrates.
  const [catalogResult, settingsResult, storiesResult] = await Promise.allSettled([
    withTimeout(Promise.all([getCollections(true), getCurtainCategories(true)])),
    withTimeout(getPublicSettings(), { timeoutMs: 2500 }),
    withTimeout(getStories(), { timeoutMs: 3000 }),
  ]);

  if (catalogResult.status === "fulfilled") {
    [collections, categories] = catalogResult.value;
  }

  if (settingsResult.status === "fulfilled") {
    initialHeroSlides = normalizeHeroSlides(settingsResult.value);
    initialHarmonyBackgrounds = normalizeHarmonyBackgrounds(settingsResult.value);
  }

  if (storiesResult.status === "fulfilled") {
    initialStories = storiesResult.value;
  }

  return (
    <div className="bg-background" dir="rtl">
      <div className="relative">
        {STORIES_ENABLED ? <StoriesRail initialStories={initialStories} overlay /> : null}
        <Suspense fallback={<HeroSliderSkeleton />}>
          <HeroSlider initialSlides={initialHeroSlides} />
        </Suspense>
      </div>
      <Suspense fallback={<CategoryCarouselSkeleton />}>
        <CategoryCarousel initialCategories={categories} />
      </Suspense>
      <CollectionsSection collections={collections} />
      <Suspense fallback={<FabricLibrarySkeleton />}>
        <FabricLibrary initialBackgrounds={initialHarmonyBackgrounds} />
      </Suspense>
      <Suspense fallback={<ProductSliderSkeleton />}>
        <ProductSlider />
      </Suspense>
      <ShowroomSection />
      <NewsletterSection />
      <Suspense fallback={<ContactCTASkeleton />}>
        <ContactCTA />
      </Suspense>
    </div>
  );
}
