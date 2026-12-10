import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getCollections } from "@/lib/server-data";
import CollectionsSection from "@/components/sections/CollectionsSection";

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
      <main className="flex min-h-[60vh] items-center justify-center bg-background px-5 py-16 text-center">
        <div role="alert" aria-live="polite">
          <p className="eyebrow mb-3">کالکشن</p>
          <h1 className="font-display text-3xl font-black text-foreground">مجموعه‌های پرده آنتیک</h1>
          <p className="mt-4 font-body text-muted-foreground">
            بارگذاری مجموعه‌ها موقتاً با مشکل روبه‌رو شده است. لطفاً کمی بعد دوباره تلاش کنید.
          </p>
        </div>
      </main>
    );
  }

  if (collections.length > 0) {
    return (
      <main className="bg-background py-10 lg:py-14">
        <CollectionsSection collections={collections} />
      </main>
    );
  }

  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-background px-5 py-16 text-center">
      <div>
        <p className="eyebrow mb-3">کالکشن</p>
        <h1 className="font-display text-3xl font-black text-foreground">مجموعه‌های پرده آنتیک</h1>
        <p className="mt-4 font-body text-muted-foreground">در حال حاضر مجموعه‌ای برای نمایش وجود ندارد.</p>
      </div>
    </main>
  );
}
