"use client";

import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useProductDetail, type DetailProduct } from "@/hooks/useProductDetail";
import { productGallery, storeImage } from "@/lib/storeImage";
import ProductGallery from "@/components/product/ProductGallery";
import { ConsultationButton } from "@/components/consultation/ConsultationModal";
import ProductSpecs from "@/components/product/ProductSpecs";
import RelatedProjects from "@/components/RelatedProjects";
import ProductCard from "@/components/ProductCard";
import { Breadcrumbs } from "@/components/ds/Breadcrumbs";
import { searchProducts } from "@/rest/store-catalog";
import {
  AlertCircle,
  Headphones,
  Phone,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";

export default function ProductDetailPage({ product }: { product: Record<string, unknown> }) {
  const d = useProductDetail(
    String(product.slug || ""),
    product as unknown as DetailProduct | null
  );

  // Similar products: same category, excluding current, published only
  const [similarResult, setSimilarResult] = useState<{
    key: string;
    products: Array<{ id: string; slug: string; name: string; image?: string }>;
    error: string | null;
  } | null>(null);
  const [similarRetryCount, setSimilarRetryCount] = useState(0);
  const similarCategoryId = d.product?.categoryId ?? "";
  const similarProductId = d.product?.id ?? "";
  const similarKey = JSON.stringify([similarCategoryId, similarProductId, similarRetryCount]);
  const currentSimilarResult = similarResult?.key === similarKey ? similarResult : null;
  const similarProducts = currentSimilarResult?.products ?? [];
  const similarError = currentSimilarResult?.error ?? null;
  const similarLoading = Boolean(d.product?.categoryId) && !currentSimilarResult;

  useEffect(() => {
    if (!similarCategoryId) {
      return;
    }
    let cancelled = false;

    searchProducts({
      categoryId: similarCategoryId,
      limit: 8,
    })
      .then((res) => {
        if (cancelled) return;
        const products = (res?.products || [])
          .filter((p) => p.id !== similarProductId && p.visible !== false)
          .map((p) => ({
            id: p.id,
            slug: p.slug,
            name: p.name,
            image: (p as { media?: { main?: { image?: { url: string } } } }).media?.main?.image?.url || p.image,
          }));
        setSimilarResult({ key: similarKey, products, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setSimilarResult({
          key: similarKey,
          products: [],
          error: "بارگذاری محصولات مشابه انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.",
        });
      });

    return () => { cancelled = true; };
  }, [similarCategoryId, similarProductId, similarKey]);

  const images = useMemo(
    () =>
      d.product
        ? productGallery(d.product)
            .map((img) => ({ url: storeImage(img.url), altText: img.altText }))
            .filter((img): img is { url: string; altText: string } => img.url !== null)
        : [],
    [d.product]
  );

  const friendlyError = (() => {
    const raw = String(d.error ?? "");
    if (/failed to fetch|network|load failed/i.test(raw)) {
      return "اتصال به سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.";
    }
    return /[\u0600-\u06FF]/.test(raw)
      ? raw
      : "بارگذاری محصول انجام نشد. دوباره تلاش کنید یا به فروشگاه بازگردید.";
  })();

  if (d.error) {
    return (
      <div className="ds-container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-20 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="ds-display text-2xl">بارگذاری محصول انجام نشد</h1>
        <p className="font-body text-sm text-muted-foreground" role="alert">{friendlyError}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={d.retry} className="ds-btn ds-btn--outline ds-btn--sm">
            دوباره تلاش کنید
          </button>
          <Link href="/shop" className="ds-btn ds-btn--outline ds-btn--sm">
            بازگشت به فروشگاه
          </Link>
        </div>
      </div>
    );
  }

  if (d.notFound) {
    return (
      <div className="ds-container flex min-h-[60vh] flex-col items-center justify-center gap-3 py-20 text-center">
        <h1 className="ds-display text-2xl">محصول پیدا نشد</h1>
        <p className="ds-body text-muted-foreground">محصول مورد نظر در دسترس نیست.</p>
        <Link href="/shop" className="ds-btn ds-btn--outline ds-btn--sm mt-2">
          بازگشت به فروشگاه
        </Link>
      </div>
    );
  }

  if (!d.product) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" aria-hidden="true" />
          <p className="font-body text-xs text-muted-foreground" role="status" aria-live="polite">در حال بارگذاری…</p>
        </div>
      </div>
    );
  }

  const specRows = [
    { key: "برند", value: "پرده آنتیک" },
    ...(d.product?.categoryName ? [{ key: "دسته‌بندی", value: d.product.categoryName }] : []),
  ];

  return (
    <div className="bg-background pb-16">
      <div className="ds-container pt-5 sm:pt-7">
        <Breadcrumbs
          items={[
            { label: "فروشگاه", href: "/shop" },
            { label: d.product.name },
          ]}
        />
      </div>

      <div className="ds-container mt-5 sm:mt-7">
        <div className="grid gap-7 lg:grid-cols-12 lg:gap-10">
          {/* Gallery first in DOM and visually at every breakpoint */}
          <div className="lg:col-span-5">
            <ProductGallery images={images} focusUrl={null} productName={d.product?.name ?? ""} />
          </div>

          {/* Details second */}
          <div className="lg:col-span-7">
            <div className="lg:sticky lg:top-[calc(var(--ds-header-h)+var(--ds-stories-h)+1.25rem)]">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-body text-xs text-primary">
                  <Store className="h-3.5 w-3.5" aria-hidden />
                  فروشگاه پرده آنتیک
                </span>
                {d.product.categoryName ? (
                  <span className="rounded-full border border-border/70 px-3 py-1 font-body text-xs text-muted-foreground">
                    {d.product.categoryName}
                  </span>
                ) : null}
              </div>

              <h1 className="ds-display mt-4 text-[1.65rem] leading-snug sm:text-4xl">
                {d.product.name}
              </h1>

              <div className="mt-6 grid grid-cols-3 gap-2.5 border-y border-border/60 py-4 sm:gap-3">
                <Trust icon={<Truck className="h-4 w-4" />} title="ارسال سریع" hint="تحویل منظم" />
                <Trust icon={<ShieldCheck className="h-4 w-4" />} title="ضمانت اصالت" hint="تولید پرده آنتیک" />
                <Trust icon={<Headphones className="h-4 w-4" />} title="پشتیبانی" hint="پاسخگویی در ساعات کاری" />
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <a
                  href={SITE_PHONE_HREF}
                  aria-label={`ثبت سفارش تلفنی ${d.product.name}`}
                  className="ds-btn ds-btn--primary w-full sm:w-auto"
                >
                  <Phone className="h-4 w-4" aria-hidden />
                  ثبت سفارش تلفنی
                </a>
                <ConsultationButton
                  className="ds-btn ds-btn--outline w-full sm:w-auto"
                  aria-label={`درخواست مشاوره درباره ${d.product.name}`}
                  message={`برای محصول «${d.product.name}» مشاوره می‌خوام`}
                >
                  درخواست مشاوره
                </ConsultationButton>
              </div>

              <p className="mt-3 font-body text-xs leading-6 text-muted-foreground">
                برای انتخاب رنگ، جنس و هماهنگی ارسال، کارشناس ما در ساعات کاری پاسخگو است.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-5 lg:mt-16 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <div className="ds-card h-full p-5 sm:p-7">
              <p className="ds-eyebrow">معرفی محصول</p>
              <h2 className="ds-title mt-2 text-lg sm:text-xl">جزئیات و کاربرد</h2>
              <div className="mt-4 font-body text-sm leading-8 text-muted-foreground">
                {d.product.plainDescription ? (
                  <p>{d.product.plainDescription}</p>
                ) : (
                  <p>معرفی این محصول به‌زودی تکمیل می‌شود. برای دریافت جزئیات با ما تماس بگیرید.</p>
                )}
              </div>
            </div>
          </div>
          <div className="lg:col-span-5">
            <ProductSpecs rows={specRows} />
          </div>
        </div>
      </div>

      {/* Related Projects Section */}
      <RelatedProjects
        productId={d.product?.id ?? ""}
        productCategorySlug={undefined}
        limit={6}
      />

      {/* Similar Products Section */}
      <section className="ds-container mt-12 sm:mt-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-t border-border/60 pt-8">
          <div>
            <p className="ds-eyebrow">ادامه انتخاب</p>
            <h2 className="ds-title mt-1 text-lg sm:text-xl">محصولات مشابه</h2>
          </div>
          <Link href="/shop" className="ds-arrow-link">
            همه محصولات
          </Link>
        </div>

        {similarLoading ? (
          <>
            <p className="sr-only" role="status">در حال بارگذاری محصولات مشابه…</p>
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4" aria-hidden="true">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-border/60 bg-card p-4">
                  <div className="mb-3 aspect-[4/5] rounded-xl bg-secondary/30" />
                  <div className="mb-1.5 h-4 w-3/4 rounded bg-secondary/30" />
                  <div className="h-3 w-1/2 rounded bg-secondary/30" />
                </div>
              ))}
            </div>
          </>
        ) : similarError ? (
          <div className="py-8 text-center" role="alert">
            <p className="font-body text-sm text-destructive">{similarError}</p>
            <button
              type="button"
              onClick={() => setSimilarRetryCount((count) => count + 1)}
              className="ds-btn ds-btn--outline ds-btn--sm mt-3"
            >
              دوباره تلاش کنید
            </button>
          </div>
        ) : similarProducts.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border/70 py-10 text-center font-body text-sm text-muted-foreground">
            محصول مشابهی در این دسته ثبت نشده است.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {similarProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p as { id: string; slug: string; name: string; image?: string; [key: string]: unknown }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Trust({
  icon,
  title,
  hint,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/30 bg-primary/5 text-primary">
        {icon}
      </span>
      <span className="font-display text-xs font-bold text-foreground">{title}</span>
      <span className="font-body text-xs text-muted-foreground">{hint}</span>
    </div>
  );
}
