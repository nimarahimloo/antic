"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { useAuth } from "@/lib/AuthContext";
import { useMounted } from "@/hooks/useMounted";

/**
 * Homepage "texture & colour harmony" cards. These four fabrics are a fixed,
 * standalone editorial set and deliberately have no relationship to the
 * curtain category tree: no category fetch, no category links, and their
 * background images live in SiteSetting (`harmony_backgrounds`), managed from
 * admin settings.
 */
const HARMONY_FABRICS = [
  {
    slug: "cotton",
    name: "کتان",
    description: "بافت طبیعی و مات؛ مناسب فضای روزمره و روشن.",
    image: "/images/migrated/b585b8cc6_generated_0defa845.jpg",
    gradient: "linear-gradient(150deg, hsl(var(--gold) / 0.55), hsl(var(--secondary)))",
  },
  {
    slug: "silk",
    name: "حریر",
    description: "درخشش نرم و لطیف؛ برای پذیرایی و فضاهای رسمی.",
    image: "/images/migrated/54eb13e59_generated_65d4aa25.jpg",
    gradient: "linear-gradient(150deg, hsl(var(--gold-light) / 0.65), hsl(var(--gold-dark)) 75%)",
  },
  {
    slug: "sheer",
    name: "تور",
    description: "عبور نور و حفظ حریم؛ لایهٔ اول کنار پنجره.",
    image: "/images/migrated/74a24478c_generated_image.png",
    gradient: "linear-gradient(150deg, hsl(var(--bone) / 0.55), hsl(var(--card)))",
  },
  {
    slug: "velvet",
    name: "مخمل",
    description: "عمق رنگ و حس لوکس؛ برای تاریک‌کردن و جلوهٔ سنگین.",
    image: "/images/migrated/e47e7a9fe_generated_7545d3f6.jpg",
    gradient: "linear-gradient(150deg, hsl(var(--gold-dark)), hsl(var(--background)) 70%)",
  },
] as const;

type HarmonyBackgrounds = Record<string, string>;

export default function FabricLibrary({
  initialBackgrounds = null,
}: {
  initialBackgrounds?: HarmonyBackgrounds | null;
}) {
  const { appPublicSettings } = useAuth();
  const mounted = useMounted();

  const items = useMemo(() => {
    const runtime = mounted
      ? appPublicSettings?.public_settings?.harmony_backgrounds
      : undefined;
    const backgrounds: HarmonyBackgrounds = {
      ...(initialBackgrounds || {}),
      ...(runtime || {}),
    };
    return HARMONY_FABRICS.map((fabric) => ({
      ...fabric,
      media: backgrounds[fabric.slug] || fabric.image,
    }));
  }, [appPublicSettings, initialBackgrounds, mounted]);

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
          {items.map((item) => (
            <Link
              key={item.slug}
              href="/projects"
              aria-label={`مشاهده نمونه‌های اجراشده با بافت ${item.name}`}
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
                    نمونه‌های اجرا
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
