import { Suspense } from "react";
import Link from "next/link";
import { getCollections } from "@/lib/server-data";
import { CollectionPageContent } from "./CollectionPageContent";
import { CollectionPageSkeleton } from "@/components/Skeletons";

export const revalidate = 3600;


interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  let collections;
  try {
    collections = await getCollections(true);
  } catch (error) {
    // Backend unavailable etc.: show a recoverable message (same pattern as
    // the collections list page) instead of throwing to the route error
    // boundary, which surfaces as a full-page error in development.
    console.error("[collection] Failed to load collection page", error);
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <div role="alert" aria-live="polite">
          <h1 className="font-display text-2xl font-bold">بارگذاری مجموعه انجام نشد</h1>
          <p className="mt-3 font-body text-sm text-muted-foreground">
            اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href={`/collections/${encodeURIComponent(slug)}/`} className="ds-btn ds-btn--primary ds-btn--sm">
            تلاش مجدد
          </a>
          <Link href="/collections" className="ds-btn ds-btn--outline ds-btn--sm">
            بازگشت به مجموعه‌ها
          </Link>
        </div>
      </div>
    );
  }

  const collection = collections.find((c: { slug: string }) => c.slug === slug);

  if (!collection) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">مجموعه یافت نشد</h1>
        <Link href="/collections" className="ds-btn ds-btn--outline mt-6 inline-block">
          بازگشت به مجموعه‌ها
        </Link>
      </div>
    );
  }

  return (
    <Suspense fallback={<CollectionPageSkeleton />}>
      <CollectionPageContent collection={collection} slug={slug} />
    </Suspense>
  );
}
