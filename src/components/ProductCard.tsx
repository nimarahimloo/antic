"use client";

import Link from "next/link";
import { OptimizedImage } from "@/components/ui/image";
import { useProductCard } from "@/hooks/useProductCard";
import { storeImage } from "@/lib/storeImage";
import { Phone, Heart } from "lucide-react";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { useSavedProducts } from "@/hooks/useSavedProducts";
import { cn } from "@/lib/utils";

interface Product {
  id: string;
  slug: string;
  name: string;
  code?: string;
  color_code?: string;
  ribbon?: { name?: string };
  options?: Array<{
    name: string;
    choicesSettings?: { choices?: Array<{ colorCode?: string; visible?: boolean }> };
  }>;
  image?: string;
  [key: string]: unknown;
}

export default function ProductCard({ product }: { product: Product }) {
  const { colors, optionLabel, image, hoverImage } = useProductCard(product);
  const { isSaved, toggleSave } = useSavedProducts();
  const isSavedProduct = isSaved(product.id, product.color_code || "");

  return (
    <article className="group/card relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card transition-all duration-500 hover:border-primary/45 hover:shadow-[var(--ds-shadow-gold)]">
      <div className="group relative aspect-[4/5] overflow-hidden bg-secondary/40">
        {image ? (
          <OptimizedImage
            src={storeImage(image) ?? undefined}
            alt=""
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="h-full w-full object-cover transition-all duration-700 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center font-body text-xs text-muted-foreground">بدون تصویر</div>
        )}
        {hoverImage && (
          <OptimizedImage
            src={storeImage(hoverImage) ?? undefined}
            alt=""
            aria-hidden="true"
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100"
          />
        )}
        {product.ribbon?.name ? (
          <span className="pointer-events-none absolute right-3 top-3 rounded-full border border-foreground/15 bg-background/70 px-2.5 py-1 font-body text-xs text-primary backdrop-blur">
            {product.ribbon.name}
          </span>
        ) : null}
      </div>

      {/* Stretched link covers the whole card; heart and phone CTA are
          siblings above it (never nested inside the link). */}
      <Link
        href={`/product/${product.slug}`}
        aria-label={`مشاهده ${product.name}`}
        className="absolute inset-0 z-[1] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />

      <button
        type="button"
        onClick={() =>
          toggleSave(
            {
              id: product.id,
              slug: product.slug,
              code: product.code ?? "",
              name: product.name,
              color_code: product.color_code ?? "",
              image: product.image ?? "",
            },
            product.color_code as string | undefined,
          )
        }
        className={cn(
          "absolute left-3 top-3 z-[2] flex h-11 w-11 items-center justify-center rounded-full border border-foreground/20 bg-background/80 backdrop-blur-sm transition-colors",
          isSavedProduct
            ? "border-primary bg-primary text-primary-foreground"
            : "text-foreground/70 hover:border-primary/60 hover:bg-primary/5",
        )}
        aria-label={
          isSavedProduct
            ? `حذف ${product.name} از علاقه‌مندی‌ها`
            : `ذخیره ${product.name} در علاقه‌مندی‌ها`
        }
        aria-pressed={isSavedProduct}
      >
        <Heart className="h-4 w-4" aria-hidden />
      </button>

      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        <h3 className="line-clamp-2 min-h-[3rem] font-display text-sm font-bold leading-6 text-foreground sm:min-h-[3.5rem] sm:text-base sm:leading-7">
          {product.name}
        </h3>
        {optionLabel ? <p className="mt-1 font-body text-xs text-muted-foreground">{optionLabel}</p> : null}

        {colors.length > 0 && (
          <div
            className="mt-3 flex items-center gap-1.5"
            role="group"
            aria-label={`${colors.length.toLocaleString("fa-IR")} رنگ موجود`}
          >
            {colors.slice(0, 5).map((color, index) => (
              <span key={`${color}-${index}`} className="h-4 w-4 rounded-full border border-secondary/60" style={{ backgroundColor: color }} aria-hidden="true" />
            ))}
            {colors.length > 5 ? (
              <span className="font-body text-xs text-muted-foreground" aria-hidden="true">
                +{(colors.length - 5).toLocaleString("fa-IR")}
              </span>
            ) : null}
          </div>
        )}

        <a
          href={SITE_PHONE_HREF}
          className="ds-btn ds-btn--outline ds-btn--sm relative z-[2] mt-auto w-full"
          aria-label={`ثبت سفارش ${product.name} از طریق تماس تلفنی`}
        >
          <Phone className="h-3.5 w-3.5" aria-hidden />
          ثبت سفارش
        </a>
      </div>
    </article>
  );
}
