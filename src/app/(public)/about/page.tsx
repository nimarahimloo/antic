import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import { Section } from "@/components/ds";
import { BRAND } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  title: "درباره ما",
  description: `${BRAND.tagline} — ${BRAND.pitch}`,
  path: "/about",
});

const VALUES = [
  "تنوع مدل و بافت با نگاه معماری",
  "مشاوره طراحی پیش از انتخاب",
  "اجرای دقیق و تحویل منظم",
  "پشتیبانی پس از نصب",
];

const STATS = [
  { value: "۱۵+", label: "سال تجربه", hint: "در پرده و بافت" },
  { value: "۵۰۰+", label: "پروژه اجرا", hint: "مسکونی و اداری" },
  { value: "۱۲۰+", label: "مدل کاتالوگ", hint: "رنگ و بافت متنوع" },
  { value: "۱۰۰٪", label: "تعهد کیفیت", hint: "از طراحی تا نصب" },
];

export default function AboutPage() {
  return (
    <div className="bg-background">
      <PageHero
        pageKey="about"
        eyebrow="درباره ما"
        title={BRAND.nameFa}
        description={`${BRAND.tagline} — ${BRAND.pitch}`}
      />

      <Section>
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="ds-stack">
            <div className="ds-stack-sm">
              <p className="ds-eyebrow">روایت برند</p>
              <h2 className="ds-display">
                داستان <span className="text-gold-gradient">ما</span>
              </h2>
            </div>
            <div className="space-y-5 font-body text-base leading-8 text-muted-foreground">
              <p>
                پرده آنتیک با این باور شکل گرفت که پرده فقط پوشش پنجره نیست؛ بخشی از معماری فضا
                است و نور، بافت و سکون را تعریف می‌کند.
              </p>
              <p>
                تیم ما از طراح داخلی، متخصص بافت و اجرای پروژه تشکیل شده تا مدل‌هایی بسازد که هم
                کارکرد داشته باشند و هم حضور بصری دقیق.
              </p>
              <p>
                امروز کاتالوگ، نمونه‌های اجرا و فروشگاه اکسسوری، مسیر کاملی از انتخاب تا نصب را
                برای فضاهای مسکونی و حرفه‌ای فراهم می‌کند.
              </p>
            </div>
          </div>

          <div className="ds-stack">
            <div className="ds-card p-8 lg:p-10">
              <h3 className="ds-title">چرا پرده آنتیک</h3>
              <ul className="mt-6 space-y-4">
                {VALUES.map((item) => (
                  <li key={item} className="flex items-start gap-3 ds-body text-muted-foreground">
                    <span
                      className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/45"
                      aria-hidden
                    >
                      <span className="h-2 w-2 rounded-full bg-primary" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {STATS.map((s) => (
                <div key={s.label} className="ds-card p-5">
                  <p className="font-display text-2xl font-bold text-primary">{s.value}</p>
                  <p className="mt-1 ds-title text-base">{s.label}</p>
                  <p className="ds-meta mt-1">{s.hint}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
}
