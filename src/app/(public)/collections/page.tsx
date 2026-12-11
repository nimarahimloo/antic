import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getCollections } from "@/lib/server-data";
import CollectionsSection from "@/components/sections/CollectionsSection";
import PageHero from "@/components/PageHero";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "مجموعه‌های پرده آنتیک",
  description: "مجموعه‌های منتخب پرده آنتیک را برای یافتن سبک و بافت مناسب فضای خود مرور کنید.",
  path: "/collections",
});

export default async function CollectionsPage() {
  let collections;
  try {
    collections = await getCollections(true);
  } catch (error) {
    console.error("[collections] Failed to load collection list", error);
    return (
      <main className="bg-background">
        <PageHero
          pageKey="collections"
          compact
          eyebrow="مجموعه‌ها"
          title="مجموعه‌های پرده آنتیک"
          description="ترکیب‌های آمادهٔ بافت، رنگ و فضا برای انتخاب سریع‌تر."
          breadcrumbs={[{ label: "مجموعه‌ها" }]}
        />
        <div className="ds-container ds-section flex min-h-[40vh] items-center justify-center text-center">
          <div role="alert" aria-live="polite">
            <p className="ds-lead mx-auto">
              بارگذاری مجموعه‌ها انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (collections.length > 0) {
    return (
      <main className="bg-background pb-[var(--ds-section-y)]">
        <PageHero
          pageKey="collections"
          compact
          eyebrow="مجموعه‌ها"
          title="مجموعه‌های پرده آنتیک"
          description="ترکیب‌های آماده از بافت و رنگ برای فضاهای مختلف؛ انتخاب را ساده‌تر می‌کنید."
          breadcrumbs={[{ label: "مجموعه‌ها" }]}
          imageSrc={collections[0]?.coverImage || undefined}
        />
        <CollectionsSection collections={collections} variant="grid" />
        <div className="ds-container mt-10 flex justify-center">
          <Link href="/catalog" className="ds-btn ds-btn--outline">
            مرور کاتالوگ
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-background">
      <PageHero
        pageKey="collections"
        compact
        eyebrow="مجموعه‌ها"
        title="مجموعه‌های پرده آنتیک"
        description="ترکیب‌های آمادهٔ بافت، رنگ و فضا برای انتخاب سریع‌تر."
        breadcrumbs={[{ label: "مجموعه‌ها" }]}
      />
      <div className="ds-container ds-section flex min-h-[40vh] items-center justify-center text-center">
        <div>
          <p className="ds-lead mx-auto">در حال حاضر مجموعه‌ای برای نمایش وجود ندارد.</p>
          <Link href="/catalog" className="ds-btn ds-btn--outline ds-btn--sm mt-6">
            مرور کاتالوگ
          </Link>
        </div>
      </div>
    </main>
  );
}
