"use client";

import Link from "next/link";
import { OptimizedImage } from "@/components/ui/image";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useCurtainCategories, pickFeaturedCategories, type Category } from "@/hooks/useCurtainCategories";

export default function PremiumShowcase({
  initialCategories,
}: {
  initialCategories?: Category[];
} = {}) {
  const { categories, loading } = useCurtainCategories({ initialData: initialCategories });
  const items = pickFeaturedCategories(categories, 6);

  if (loading && !items.length) return null;
  if (!items.length) return null;

  return (
    <section className="relative overflow-hidden border-y border-secondary/40 bg-card/30 py-20 lg:py-28">
      <div className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-primary/8 blur-[120px]" />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-10">
        <div className="mb-12 text-center">
          <span className="eyebrow mb-4 block">انتخاب‌های ویژه</span>
          <h2 className="font-display text-3xl font-black leading-tight text-foreground lg:text-5xl">
            مجموعه‌های <span className="text-gold-gradient">منتخب</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl font-body text-sm leading-7 text-muted-foreground">
            چند دسته پرطرفدار برای شروع انتخاب — هر مجموعه را باز کنید و مدل‌ها را ببینید.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
          {items.map((item, i) => (
            <motion.div
              key={item.slug}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.7, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <Link
                href={`/catalog?category=${item.slug}`}
                className="group light-leak relative block h-72 overflow-hidden rounded-3xl border border-secondary/60 bg-card transition-all duration-500 hover:border-primary lg:h-80"
              >
                {item.image ? (
                  <OptimizedImage
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-1200 ease-out group-hover:scale-105 motion-reduce:transition-none"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary via-card to-background" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
                <div className="relative flex h-full flex-col justify-end p-6 lg:p-8">
                  <h3 className="font-display text-2xl font-bold text-foreground lg:text-3xl">{item.name}</h3>
                  {item.description ? (
                    <p className="mt-2 line-clamp-2 font-body text-sm text-muted-foreground">{item.description}</p>
                  ) : null}
                  <span className="mt-4 inline-flex items-center gap-1.5 font-display text-xs font-bold text-primary">
                    مشاهده مدل‌ها
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
