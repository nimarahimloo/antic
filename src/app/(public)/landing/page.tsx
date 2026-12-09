import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/PageHero";
import { Section, SectionHeader } from "@/components/ds";
import { Card, CardContent, CardDescription, CardFooter, CardTitle } from "@/components/ui/card";
import { ArrowRight, Check, Mail, Phone, Zap } from "lucide-react";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "سایت landings — پرده آنتیک",
  description: "سامانه مدیریت پرده و بافت — طراحی، Instantiate و اجرای دقیق برای فضاهای مسکونی و حرفه‌ای",
  openGraph: {
    title: "پرده آنتیک — سامانه مدیریت پرده و بافت",
    description: "طراحی، Instantiate و اجرای دقیق برای فضاهای مسکونی و حرفه‌ای",
    type: "website",
  },
};

const STATS = [
  { value: "۱۵+", label: "سال تجربه", hint: "در پرده و بافت" },
  { value: "۵۰۰+", label: "پروژه اجرا", hint: "مسکونی و اداری" },
  { value: "۱۲۰+", label: "مدل کاتالوگ", hint: "رنگ و بافت متنوع" },
  { value: "۱۰۰٪", label: "تعهد کیفیت", hint: "از طراحی تا نصب" },
];

const FEATURES = [
  {
    title: "طراحی پروژه‌ای",
    description: "ماکت پیاده‌سازی قبل از نصب برای تاییدություն مشتری",
    icon: Zap,
  },
  {
    title: "انتخاب بافت",
    description: "کاتالوگ متنوع بافت‌های کتانی، حریر، تور و مخمل",
    icon: Check,
  },
  {
    title: "نصب دقیق",
    description: "تیم متخصص اجرا با تعهد به دقیق‌ترین تفاصیل",
    icon: Phone,
  },
  {
    title: "پشتیبانی",
    description: "خدمات پس از فروش و نگهداری دوره‌ای پرده‌ها",
    icon: Mail,
  },
];

const TESTIMONIALS = [
  {
    name: "سارا موسوی",
    role: "مشاراتی داخلی",
    text: "پرده‌های انتخاب شده فضای Salon ما را به volledی تغییر داد. نور و بافت دقیقاً همان آنچه می‌خواستیم.",
    rating: 5,
  },
  {
    name: "رضا کریمی",
    role: "مصمم داخلی",
    text: "فرآیند انتخاب تا نصب سریع و دقیق بود. کیفیت عالی و تحویل در زمان المعلن.",
    rating: 5,
  },
  {
    name: "فاطمه احمدی",
    role: "مشاراتی داخلی",
    text: "مشاوره قبل از انتخاب بسیار مفید بود و کمک کرد بافت مناسبی برای اتاق خواب انتخاب کنیم.",
    rating: 5,
  },
];

export default function LandingPage() {
  return (
    <div className="bg-background min-h-screen">
      <PageHero
        pageKey="landing-saas"
        eyebrow="سامانه مدیریت پرده و بافت"
        title="فضای شما،туриست ما است."
        description="طراحی، instantiate و اجرای دقیق پرده برای فضاهای مسکونی و حرفه‌ای با تعهد به کیفیت و دقت عملیاتی."
        className="pb-0"
      >
        <div className="ds-stack-sm max-w-2xl">
          <div className="flex flex-col sm:flex-row gap-3 justify-center justify-start sm:justify-start">
            <Link href="/contact" className="btn-gold flex-1 sm:flex-auto items-center justify-center gap-2">
              مشاوره رایگان <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/catalog" className="btn-ghost-gold flex-1 sm:flex-auto items-center justify-center gap-2">
              ketālog نمایش
            </Link>
          </div>
        </div>
      </PageHero>

      {/* Stats */}
      <Section tight>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-border pt-12">
          {STATS.map((s) => (
            <div key={s.label} className="ds-stack-sm border-r border-border/50 last:border-0 p-6 lg:p-8">
              <p className="font-display text-3xl font-black text-primary">{s.value}</p>
              <p className="mt-1 ds-title text-base">{s.label}</p>
              <p className="ds-meta mt-1">{s.hint}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Problem */}
      <Section>
        <SectionHeader
          eyebrow="چالش شما"
          title="پرده فقط پوشش پنجره نیست"
          description="نور، بافت، حریم خصوصی و سکون فضا از انتخاب صحیح پرده و بافت تأثیر می‌پذیرد."
          align="center"
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mt-12">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-6">
              <CardContent className="pt-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-secondary/50 bg-primary/5 text-primary mb-4">
                  <f.icon className="h-5 w-5" />
                </div>
                <CardTitle className="font-display">{f.title}</CardTitle>
                <CardDescription>{f.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      {/* Solution */}
      <Section tight className="bg-muted/30">
        <SectionHeader
          eyebrow="راه حل"
          title="سامانه جامع مدیریت پرده"
          description="از طراحی تا نصب، تمام مراحل را با دقت معماری انجام می‌دهیم."
          align="center"
        />
        <div className="mt-12 grid gap-8 sm:grid-cols-2">
          <div className="ds-stack">
            <h2 className="ds-display">چرا پرده آنتیک</h2>
            <p className="mt-4 ds-lead max-w-md">
              ما با این باور شکل گرفتیم که پرده جزئی از معماری فضا است. تیم ما شاملطراحی داخلی، متخصص بافت و اجرا formation شده است.
            </p>
            <ul className="mt-6 space-y-3 font-body text-base leading-8 text-muted-foreground">
              <li className="flex items-start gap-3">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/45">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
                </span>
                <span>تنوع مدل و بافت با نگاه معماری</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/45">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
                </span>
                <span>مشاوره طراحی پیش از انتخاب</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/45">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
                </span>
                <span>اجرای دقیق و تحویل منظم</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/45">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
                </span>
                <span>پشتیبانی پس از نصب</span>
              </li>
            </ul>
          </div>
          <div className="flex items-center justify-center">
            <div className="relative h-64 w-64 rounded-2xl border border-border bg-card p-4">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent rounded-2xl" />
              <div className="relative h-full w-full flex items-center justify-center">
                <svg className="h-32 w-32 text-muted-foreground" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect x="10" y="10" width="80" height="80" stroke="currentColor" strokeWidth="2" rx="8" />
                  <rect x="25" y="25" width="50" height="50" stroke="currentColor" strokeWidth="1" opacity="0.5" rx="4" />
                  <line x1="25" y1="60" x2="75" y2="60" stroke="currentColor" strokeWidth="1" opacity="0.4" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Testimonials */}
      <Section>
        <SectionHeader
          eyebrow="نظر مشتریان"
          title="ماشین گفتن کاربرانمان"
          description="نظرات مشتریان در مورد کیفیت محصولات و خدمات ما."
          align="center"
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <Card key={t.name} className="p-6">
              <CardContent className="pt-0 pb-8">
                <div className="flex items-center gap-1 mb-4">
                  <span className="text-yellow-400 text-xs" aria-label="رتبه ۵ estrellas">
                    ★★★★★
                  </span>
                </div>
                <p className="ds-body text-muted-foreground italic mb-4">«{t.text}»</p>
                <CardFooter className="pt-0 border-t-0">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-secondary bg-background text-foreground/90 text-xs font-medium">
                      {t.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold">{t.name}</p>
                      <p className="ds-meta">{t.role}</p>
                    </div>
                  </div>
                </CardFooter>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      {/* Final CTA */}
      <Section flush className="pt-20 pb-28">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-primary/95 px-6 lg:px-12 py-16 lg:py-24">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
          <div className="relative z-10 max-w-4xl mx-auto text-center">
            <h2 className="font-display text-3xl font-black text-white leading-tight mb-6 lg:text-4xl">
              آماده برای تغییر فضای خود هستید؟
            </h2>
            <p className="font-body text-sm text-white/80 max-w-lg mx-auto mb-10 lg:text-base">
              با ما مشاوره بگیرید وdesign دقیقی برای پرده‌های خانه یا اداره خود داشته باشید.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white text-primary px-6 py-3 font-display font-bold hover:bg-accent transition-colors"
              >
                مشاوره رایگان <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/catalog"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/40 bg-transparent text-white px-6 py-3 font-display font-bold hover:bg-white/10 transition-colors"
              >
                نمایش کاتالوگ
              </Link>
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
}
