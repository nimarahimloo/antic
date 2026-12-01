"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { useCurtainCategories, type Category } from "@/hooks/useCurtainCategories";

const FALLBACK_META: Record<string, { name: string; blurb: string; tone: string }> = {
  cotton: {
    name: "کتان",
    blurb: "بافت طبیعی و مات؛ مناسب فضای روزمره و روشن.",
    tone: "from-[#c4b59a]/90 via-[#a8926e]/40 to-transparent",
  },
  silk: {
    name: "حریر",
    blurb: "درخشش نرم و لطیف؛ برای پذیرایی و فضاهای رسمی.",
    tone: "from-[#d4c4a8]/90 via-[#b89b6a]/35 to-transparent",
  },
  sheer: {
    name: "تور",
    blurb: "عبور نور و حفظ حریم؛ لایهٔ اول کنار پنجره.",
    tone: "from-[#e8e4dc]/90 via-[#cfc8bc]/30 to-transparent",
  },
  velvet: {
    name: "مخمل",
    blurb: "عمق رنگ و حس لوکس؛ برای تاریک‌کردن و جلوهٔ سنگین.",
    tone: "from-[#3b352c]/95 via-[#2a241c]/50 to-transparent",
  },
};

const PREFERRED_FABRIC_SLUGS = ["cotton", "silk", "sheer", "velvet"] as const;
const DEFAULT_TONE = "from-black/70 via-black/20 to-transparent";

function defaultGradient(slug: string): string {
  switch (slug) {
    case "velvet":
      return "from-[#4a4035] via-[#2f2922] to-[#1a1612]";
    case "sheer":
      return "from-[#f5f2eb] via-[#e8e2d6] to-[#d4cdc0]";
    case "silk":
      return "from-[#e6d9bf] via-[#c9b48a] to-[#a89068]";
    default:
      return "from-[#d9cfc0] via-[#b5a48c] to-[#8f7d64]";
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
    if (pool.length === 0) {
      return PREFERRED_FABRIC_SLUGS.map((slug) => {
        const fb = FALLBACK_META[slug];
        return {
          slug,
          name: fb.name,
          description: fb.blurb,
          image: null as string | null,
          backgroundImage: null as string | null,
          backgroundGradient: fb.tone,
          tone: fb.tone,
          href: `/projects/category/${encodeURIComponent(slug)}`,
        };
      });
    }
    return pool.map((cat) => {
      const slug = String(cat.slug).toLowerCase();
      const fb = FALLBACK_META[slug];
      const tone = cat.backgroundGradient || fb?.tone || DEFAULT_TONE;
      return {
        slug: cat.slug,
        name: cat.name || fb?.name || cat.slug,
        description:
          (cat.description && String(cat.description).trim()) || fb?.blurb || "",
        image: cat.image || null,
        backgroundImage: cat.backgroundImage || null,
        backgroundGradient: cat.backgroundGradient || null,
        tone,
        href: `/projects/category/${encodeURIComponent(cat.slug)}`,
      };
    });
  }, [categories]);

  return (
    <section id="fabrics" className="border-t border-secondary/40 bg-background py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <div className="mb-12 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="eyebrow mb-3 block">بافت · رنگ</span>
            <h2 className="font-display text-3xl font-bold leading-tight text-foreground lg:text-4xl">
              هارمونی <span className="text-gold-gradient">بافت و رنگ</span>
            </h2>
          </div>
          <p className="max-w-md font-body text-sm leading-7 text-muted-foreground">
            بافت‌های اصلی را کنار هم ببینید و نمونه‌های اجرا شده هر بافت را مرور کنید.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {loading &&
            !categories?.length &&
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-secondary/30" />
            ))}
          {items.map((item) => (
            <Link
              key={item.slug}
              href={item.href}
              className="group relative flex aspect-[3/4] flex-col overflow-hidden rounded-3xl border border-secondary/50 bg-card shadow-[0_8px_40px_-20px_rgba(0,0,0,0.35)] transition-all duration-500 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_20px_50px_-24px_rgba(201,162,39,0.35)]"
            >
              <div className="absolute inset-0">
                {item.backgroundImage ? (
                  <OptimizedImage
                    src={item.backgroundImage}
                    alt={item.name}
                    fill
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    priority={false}
                    quality={85}
                  />
                ) : (
                  <div
                    className={`h-full w-full bg-gradient-to-br ${
                      item.backgroundGradient || defaultGradient(String(item.slug))
                    }`}
                  />
                )}
                <div className={`absolute inset-0 bg-gradient-to-t ${item.tone}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent opacity-90" />
              </div>
              <div className="relative mt-auto flex flex-1 flex-col justify-end p-6">
                <span className="mb-2 font-display text-[10px] tracking-[0.35em] text-primary/90">
                  {String(item.slug).toUpperCase()}
                </span>
                <h3 className="font-display text-2xl font-bold text-foreground drop-shadow-sm lg:text-[1.65rem]">
                  {item.name}
                </h3>
                <p className="mt-2 line-clamp-2 font-body text-xs leading-6 text-muted-foreground">
                  {item.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 font-display text-xs font-bold text-primary opacity-90 transition-all group-hover:gap-2.5">
                  نمونه‌های اجرا
                  <ArrowLeft className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
