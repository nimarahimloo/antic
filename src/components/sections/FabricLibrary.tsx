"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { useCurtainCategories, type Category } from "@/hooks/useCurtainCategories";

const FALLBACK_META: Record<string, { name: string; blurb: string }> = {
  cotton: {
    name: "کتان",
    blurb: "بافت طبیعی و مات؛ مناسب فضای روزمره و روشن.",
  },
  silk: {
    name: "حریر",
    blurb: "درخشش نرم و لطیف؛ برای پذیرایی و فضاهای رسمی.",
  },
  sheer: {
    name: "تور",
    blurb: "عبور نور و حفظ حریم؛ لایهٔ اول کنار پنجره.",
  },
  velvet: {
    name: "مخمل",
    blurb: "عمق رنگ و حس لوکس؛ برای تاریک‌کردن و جلوهٔ سنگین.",
  },
};

const PREFERRED_FABRIC_SLUGS = ["cotton", "silk", "sheer", "velvet"] as const;

function fallbackGradient(slug: string): string {
  switch (slug) {
    case "velvet":
      return "linear-gradient(150deg, hsl(var(--gold-dark)), hsl(var(--background)) 70%)";
    case "sheer":
      return "linear-gradient(150deg, hsl(var(--bone) / 0.55), hsl(var(--card)))";
    case "silk":
      return "linear-gradient(150deg, hsl(var(--gold-light) / 0.65), hsl(var(--gold-dark)) 75%)";
    default:
      return "linear-gradient(150deg, hsl(var(--gold) / 0.55), hsl(var(--secondary)))";
  }
}

export default function FabricLibrary({
  initialCategories,
}: {
  initialCategories?: Category[];
} = {}) {
  const { categories, loading } = useCurtainCategories({
    catalogOnly: true,
    initialData: initialCategories,
  });

  const items = useMemo(() => {
    const list = Array.isArray(categories) ? categories : [];
    const bySlug = new Map(list.map((c) => [String(c.slug).toLowerCase(), c]));
    const preferred = PREFERRED_FABRIC_SLUGS.map((slug) => bySlug.get(slug)).filter(
      Boolean,
    ) as typeof list;
    const withBg = list.filter(
      (c) => c.backgroundImage && !preferred.some((p) => p.slug === c.slug),
    );
    const pool = [...preferred, ...withBg].slice(0, 4);

    if (!pool.length) {
      return PREFERRED_FABRIC_SLUGS.map((slug) => {
        const fb = FALLBACK_META[slug];
        return {
          slug,
          name: fb.name,
          description: fb.blurb,
          media: null as string | null,
          gradient: fallbackGradient(slug),
          href: `/projects/category/${encodeURIComponent(slug)}`,
        };
      });
    }

    return pool.map((cat) => {
      const slug = String(cat.slug).toLowerCase();
      const fb = FALLBACK_META[slug];
      return {
        slug: cat.slug,
        name: cat.name || fb?.name || cat.slug,
        description: (cat.description && String(cat.description).trim()) || fb?.blurb || "",
        media: cat.backgroundImage || cat.image || null,
        gradient: fallbackGradient(slug),
        href: `/projects/category/${encodeURIComponent(cat.slug)}`,
      };
    });
  }, [categories]);

  return (
    <section id="fabrics" className="ds-section ds-section--line" aria-labelledby="fabrics-heading">
      <div className="ds-container">
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="ds-section-head mb-0">
            <p className="ds-eyebrow">بافت · رنگ</p>
            <h2 id="fabrics-heading" className="ds-display">
              هارمونی <span className="text-gold-gradient">بافت و رنگ</span>
            </h2>
            <p className="ds-lead">
              بافت‌های اصلی را کنار هم ببینید و برای هر کدام، نمونه‌های اجراشده را مرور کنید.
            </p>
          </div>
          <Link href="/projects" className="ds-arrow-link shrink-0">
            نمونه‌های اجرا
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
          {loading &&
            !categories?.length &&
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-secondary/40" />
            ))}
          {items.map((item) => (
            <Link
              key={item.slug}
              href={item.href}
              aria-label={`مشاهده نمونه‌های ${item.name}`}
              className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors duration-300 hover:border-primary/50"
            >
              <div className="ds-media aspect-[3/4]">
                {item.media ? (
                  <OptimizedImage
                    src={item.media}
                    alt={item.name}
                    fill
                    sizes="(max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                    quality={80}
                  />
                ) : (
                  <div className="absolute inset-0" style={{ background: item.gradient }} />
                )}
                <div className="ds-scrim" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <span className="font-body text-xs tracking-[0.18em] text-primary/90">پارچه</span>
                  <h3 className="mt-1 font-display text-lg font-bold text-foreground sm:text-xl">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 font-body text-xs leading-5 text-foreground/60 sm:text-xs sm:leading-6">
                    {item.description}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1.5 font-display text-xs font-bold text-primary">
                    مشاهده نمونه‌ها
                    <ArrowLeft className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
