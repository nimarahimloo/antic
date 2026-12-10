import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/PageHero";
import { ConsultationButton } from "@/components/consultation/ConsultationModal";
import { Section } from "@/components/ds";
import { OptimizedImage } from "@/components/ui/image";
import {
  ArrowLeft,
  Check,
  Phone,
  Ruler,
  ShieldCheck,
} from "lucide-react";
import { SITE_PHONE_DISPLAY, SITE_PHONE_HREF } from "@/lib/siteContact";
import {
  BRAND_STATS,
  BRAND_FEATURES,
  BRAND_STEPS,
  BRAND_PROMISES,
} from "@/lib/site-content";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "مشاوره و اجرای پرده",
  description:
    "طراحی، انتخاب بافت و اجرای دقیق پرده برای فضاهای مسکونی و حرفه‌ای؛ با مشاوره تخصصی پرده آنتیک.",
  openGraph: {
    title: "پرده آنتیک — مشاوره و اجرای پرده",
    description:
      "طراحی، انتخاب بافت و اجرای دقیق پرده برای فضاهای مسکونی و حرفه‌ای.",
    type: "website",
  },
};

export default function LandingPage() {
  return (
    <div className="bg-background">
      <PageHero
        pageKey="landing"
        eyebrow="پرده آنتیک"
        title="پرده، بخشی از معماری فضای شماست"
        description="نور، بافت و سکون فضا با انتخاب درست پرده شکل می‌گیرد. از مشاوره و اندازه‌گیری تا اجرا، همراه شما هستیم."
        imageSrc="/images/migrated/6414c7e99_generated_d7c22136.jpg"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <ConsultationButton className="ds-btn ds-btn--primary">
            درخواست مشاوره
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </ConsultationButton>
          <Link href="/catalog" className="ds-btn ds-btn--outline">
            مرور کاتالوگ
          </Link>
        </div>
      </PageHero>

      <Section tight>
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-4">
          {BRAND_STATS.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-border/60 bg-card/45 p-4 sm:p-5"
            >
              <p className="font-display text-2xl font-black text-primary sm:text-3xl">
                <span dir="ltr">{s.value}</span>
              </p>
              <p className="mt-2 ds-title text-sm sm:text-base">{s.label}</p>
              <p className="ds-meta mt-1">{s.hint}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section className="ds-section--line">
        <div className="ds-container">
          <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="ds-section-head mb-0">
              <p className="ds-eyebrow">چرا پرده آنتیک</p>
              <h2 className="ds-display">
                یک مسیر روشن، از انتخاب تا نصب
              </h2>
              <p className="ds-lead">
                پرده فقط پوشش پنجره نیست؛ بافت، نور و حریم خصوصی فضا را تعریف می‌کند.
                ما این مسیر را ساده و دقیق می‌کنیم.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {BRAND_FEATURES.map((feature, index) => {
              const Icon =
                index === 0 ? Ruler : index === 1 ? ShieldCheck : index === 2 ? Phone : ShieldCheck;
              return (
                <article
                  key={feature.title}
                  className="ds-card p-5 sm:p-6"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2 font-body text-sm leading-7 text-muted-foreground">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </Section>

      <Section className="bg-card/20">
        <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div className="relative overflow-hidden rounded-[calc(var(--radius)+0.5rem)] border border-border/70">
            <div className="relative aspect-[4/3]">
              <OptimizedImage
                src="/images/migrated/882904d61_generated_image.png"
                alt="پرده‌های پارچه‌ای در نور طبیعی"
                fill
                sizes="(max-width: 1024px) 100vw, 52vw"
                className="object-cover"
              />
            </div>
          </div>
          <div className="ds-stack">
            <p className="ds-eyebrow">انتخاب در نور واقعی</p>
            <h2 className="ds-display">
              بافت را از نزدیک ببینید،
              <br />
              <span className="text-gold-gradient">نه فقط از روی عکس</span>
            </h2>
            <p className="ds-lead">
              انتخاب پارچه از روی تصویر کافی نیست. نمونه‌های اصل را در محل پروژه
              می‌بینید و با مشاور طراحی درباره میزان نور، حریم خصوصی و سبک فضا
              گفتگو می‌کنید.
            </p>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {BRAND_PROMISES.map((item) => (
                <li key={item} className="flex items-start gap-2.5 font-body text-sm leading-6 text-foreground/80">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <ConsultationButton className="ds-btn ds-btn--primary ds-btn--sm">
                رزرو مشاوره
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </ConsultationButton>
              <a href={SITE_PHONE_HREF} className="ds-btn ds-btn--outline ds-btn--sm">
                <Phone className="h-4 w-4" aria-hidden />
                <span dir="ltr">{SITE_PHONE_DISPLAY}</span>
              </a>
            </div>
          </div>
        </div>
      </Section>

      <Section>
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14">
          <div className="ds-stack-sm">
            <p className="ds-eyebrow">مسیر همکاری</p>
            <h2 className="ds-display">از انتخاب تا نصب</h2>
            <p className="ds-lead">
              هر پروژه با شناخت فضا شروع می‌شود و با اجرای دقیق و پشتیبانی به پایان
              می‌رسد.
            </p>
          </div>
          <ol className="relative border-e border-border/70">
            {BRAND_STEPS.map((step) => (
              <li key={step.step} className="relative pe-6 pb-7 last:pb-0">
                <span className="absolute -end-[0.3rem] top-1 h-2.5 w-2.5 rounded-full border border-primary/50 bg-background" aria-hidden />
                <span className="ds-num text-xs text-primary/80">{step.step}</span>
                <h3 className="mt-1 font-display text-base font-bold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-1 font-body text-sm leading-7 text-muted-foreground">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section flush className="pb-[var(--ds-section-y)]">
        <div className="relative overflow-hidden rounded-[calc(var(--radius)+0.5rem)] border border-primary/25 bg-[radial-gradient(ellipse_at_20%_0%,hsl(var(--primary)/0.16),transparent_55%),hsl(var(--card))] px-6 py-12 text-center sm:px-10 sm:py-16">
          <p className="ds-eyebrow ds-eyebrow--plain justify-center">شروع یک تغییر</p>
          <h2 className="ds-display mx-auto mt-3 max-w-2xl">
            آماده‌اید فضای خود را دقیق‌تر تعریف کنید؟
          </h2>
          <p className="ds-lead mx-auto mt-4 max-w-xl">
            برای انتخاب پارچه، اندازه‌گیری و برآورد هزینه، مشاوره رایگان بگیرید.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            <ConsultationButton className="ds-btn ds-btn--primary">
              درخواست مشاوره
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </ConsultationButton>
            <Link href="/catalog" className="ds-btn ds-btn--outline">
              مرور کاتالوگ
            </Link>
          </div>
        </div>
      </Section>
    </div>
  );
}
