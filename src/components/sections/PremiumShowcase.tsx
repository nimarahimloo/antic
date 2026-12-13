"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import {
  useCurtainCategories,
  pickVisualCategories,
  type Category,
} from "@/hooks/useCurtainCategories";

/**
 * Style picker — a compact answer to "where do I start?".
 * Deliberately smaller and more editorial than the collection section so the
 * home page keeps a clear hierarchy instead of two competing hero grids.
 */
export default function PremiumShowcase({
  initialCategories,
}: {
  initialCategories?: Category[];
} = {}) {
  const { categories, loading } = useCurtainCategories({ initialData: initialCategories });
  const items = pickVisualCategories(categories, 6);

  if (loading && !items.length) return null;
  if (!items.length) return null;

  return (
    <section className="ds-section" aria-labelledby="styles-heading">
      <div className="ds-container">
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="ds-section-head mb-0">
            <p className="ds-eyebrow">شروع انتخاب</p>
            <h2 id="styles-heading" className="ds-display">
              از کدام <span className="text-gold-gradient">سبک</span> شروع کنیم؟
            </h2>
            <p className="ds-lead">
              دسته‌های پرکاربرد را ببینید؛ هر سبک، مجموعه‌ای از مدل‌ها، بافت‌ها و رنگ‌هاست.
            </p>
          </div>
          <Link href="/catalog" className="ds-arrow-link shrink-0">
            کاتالوگ کامل
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
          {items.map((item, index) => (
            <Link
              key={item.slug}
              href={`/catalog/?category=${item.slug}`}
              className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors duration-300 hover:border-primary/50"
            >
              <div className="ds-media aspect-[4/3]">
                {item.image ? (
                  <OptimizedImage
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="(max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary via-card to-background" />
                )}
                <div className="ds-scrim" />
                <span className="ds-num absolute right-3 top-3 rounded-full border border-foreground/15 bg-background/45 px-2 py-0.5 text-xs text-foreground/80 backdrop-blur">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5 sm:p-4">
                  <h3 className="font-display text-sm font-bold text-foreground sm:text-base">{item.name}</h3>
                  <ArrowLeft className="h-4 w-4 shrink-0 text-primary transition-transform duration-300 group-hover:-translate-x-1" aria-hidden />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
