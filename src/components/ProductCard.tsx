"use client";

import Link from "next/link";
import { OptimizedImage } from "@/components/ui/image";
import { useProductCard } from "@/hooks/useProductCard";
import { storeImage } from "@/lib/storeImage";
import { Phone } from "lucide-react";
import { SITE_PHONE_HREF } from "@/lib/siteContact";

interface Product {
  id: string;
  slug: string;
  name: string;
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

  return (
    <article className="light-leak overflow-hidden rounded-2xl border border-secondary/60 bg-card transition-all duration-500 hover:border-primary/50">
      <Link href={`/product/${product.slug}`} className="group relative block aspect-[4/5] overflow-hidden bg-secondary/40">
        {image ? (
          <OptimizedImage
            src={storeImage(image) ?? undefined}
            alt={product.name}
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
      </Link>

      <div className="p-5">
        <h3 className="line-clamp-2 font-display text-base font-bold leading-7 text-foreground">
          <Link href={`/product/${product.slug}`} className="hover:text-primary">{product.name}</Link>
        </h3>
        {optionLabel && <p className="mt-1 font-body text-[11px] text-muted-foreground">{optionLabel}</p>}

        {colors.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5" aria-label="رنگ‌های قابل انتخاب">
            {colors.slice(0, 5).map((color, index) => (
              <span key={`${color}-${index}`} className="h-4 w-4 rounded-full border border-secondary/60" style={{ backgroundColor: color }} aria-hidden="true" />
            ))}
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <a
            href={SITE_PHONE_HREF}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/50 bg-primary/10 px-4 py-2 font-display text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            aria-label={`ثبت سفارش ${product.name} از طریق تماس تلفنی`}
          >
            <Phone className="h-4 w-4" />
            ثبت سفارش
          </a>
        </div>
      </div>
    </article>
  );
}
