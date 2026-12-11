import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import ShowroomSection from "@/components/sections/ShowroomSection";
import { Section } from "@/components/ds";
import { OptimizedImage } from "@/components/ui/image";
import { BRAND } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  BRAND_STATS,
  BRAND_VALUES,
  BRAND_STORY,
  BRAND_STEPS,
} from "@/lib/site-content";

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  title: "درباره پرده آنتیک",
  description:
    "با پرده آنتیک، تیم و مسیر کاری آن آشنا شوید؛ از مشاوره و انتخاب پارچه تا ساخت، نصب و پشتیبانی.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <div className="bg-background">
      <PageHero
        pageKey="about"
        eyebrow="آشنایی با آنتیک"
        title={`درباره ${BRAND.nameFa}`}
        description="با پرده آنتیک، تیم و مسیر کاری آن آشنا شوید؛ از مشاوره و انتخاب پارچه تا ساخت، نصب و پشتیبانی."
        breadcrumbs={[{ label: "درباره ما" }]}
      />

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:items-start lg:gap-16">
          <div className="ds-stack">
            <div className="ds-stack-sm">
              <p className="ds-eyebrow">چطور شروع کردیم</p>
              <h2 className="ds-display">
                {BRAND_STORY.title}
              </h2>
            </div>

            <p className="ds-lead max-w-xl">
              {BRAND_STORY.intro}
            </p>

            <div className="space-y-5 font-body text-[0.95rem] leading-8 text-muted-foreground sm:text-base">
              <p>{BRAND_STORY.body1}</p>
              <p>{BRAND_STORY.body2}</p>
            </div>

            <blockquote className="border-e-2 border-primary/60 pe-4">
              <p className="font-display text-base font-bold leading-8 text-foreground/90 sm:text-lg">
                «{BRAND_STORY.quote}»
              </p>
            </blockquote>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href={BRAND_STORY.ctaHref} className="ds-btn ds-btn--primary ds-btn--sm">
                {BRAND_STORY.cta}
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
              <Link href={BRAND_STORY.secondaryCtaHref} className="ds-arrow-link px-1">
                {BRAND_STORY.secondaryCta}
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="ds-stack">
            <figure className="relative overflow-hidden rounded-[calc(var(--radius)+0.5rem)] border border-border/70">
              <div className="relative aspect-[4/5]">
                <OptimizedImage
                  src="/images/migrated/16a76f542_generated_ec73a1e0.jpg"
                  alt="فضای نشیمن روشن با پرده‌های بافت‌دار"
                  fill
                  sizes="(max-width: 1024px) 100vw, 46vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background)/0)_45%,hsl(var(--background)/0.86)_100%)]" />
                <figcaption className="absolute inset-x-4 bottom-4 rounded-xl border border-foreground/10 bg-background/60 p-3.5 backdrop-blur-md sm:inset-x-5 sm:bottom-5">
                  <p className="font-display text-sm font-bold text-foreground">
                    نمایشگاه دائمی پرده آنتیک
                  </p>
                  <p className="mt-1 font-body text-xs leading-6 text-foreground/65">
                    نمونه پارچه‌ها را در نور واقعی ببینید و با مشاور طراحی
                    گفتگو کنید.
                  </p>
                </figcaption>
              </div>
            </figure>

            <div className="ds-card p-5 sm:p-6">
              <h3 className="ds-title text-base">مزیت‌های کار با آنتیک</h3>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {BRAND_VALUES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 font-body text-sm leading-6 text-muted-foreground">
                    <span
                      className="mt-2 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-primary/45"
                      aria-hidden
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Section>

      <Section tight className="ds-band">
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-4">
          {BRAND_STATS.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border/60 bg-background/40 p-4 sm:p-5">
              <p className="font-display text-2xl font-black text-primary sm:text-3xl"><span dir="ltr">{s.value}</span></p>
              <p className="mt-2 ds-title text-sm sm:text-base">{s.label}</p>
              <p className="ds-meta mt-1">{s.hint}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14">
          <div className="ds-stack-sm">
            <p className="ds-eyebrow">مسیر همکاری</p>
            <h2 className="ds-display">از انتخاب تا نصب</h2>
            <p className="ds-lead">
              از شناخت فضا شروع می‌کنیم و تا اجرا و پشتیبانی پس از نصب همراه شما هستیم.
            </p>
          </div>
          <ol className="relative border-e border-border/70">
            {BRAND_STEPS.map((chapter) => (
              <li key={chapter.step} className="relative pe-6 pb-7 last:pb-0">
                <span className="absolute -end-[0.3rem] top-1 h-2.5 w-2.5 rounded-full border border-primary/50 bg-background" aria-hidden />
                <span className="ds-num text-xs text-primary/80">{chapter.step}</span>
                <h3 className="mt-1 font-display text-base font-bold text-foreground">{chapter.title}</h3>
                <p className="mt-1 font-body text-sm leading-7 text-muted-foreground">{chapter.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <ShowroomSection />
    </div>
  );
}
