import Link from "next/link";
import { ArrowLeft, Layers, Palette, Ruler } from "lucide-react";
import { ConsultationButton } from "@/components/consultation/ConsultationModal";
import { OptimizedImage } from "@/components/ui/image";

const FEATURES = [
  { icon: Layers, title: "مدل و مکانیزم", text: "شید، رومن، پلیسه، پنل و پرده‌های کلاسیک" },
  { icon: Palette, title: "بافت و رنگ", text: "نمونه پارچه‌ها با کد رنگ و امکان سفارش" },
  { icon: Ruler, title: "اندازه و نصب", text: "ابعاد دهانه، محل نصب و جزئیات اجرا" },
];

/**
 * Server Component — editorial bridge toward the full catalog.
 */
export default function CatalogTeaser() {
  return (
    <section className="ds-section ds-section--line relative overflow-hidden" aria-labelledby="catalog-teaser-heading">
      <div className="ds-container">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div className="ds-stack-sm order-2 lg:order-1">
            <p className="ds-eyebrow">کاتالوگ پرده</p>
            <h2 id="catalog-teaser-heading" className="ds-display">
              مدل‌ها را <span className="text-gold-gradient">با جزئیات</span> ببینید
            </h2>
            <p className="ds-lead">
              برای هر مدل، دسته، بافت، رنگ و نمای نصب را بررسی کنید. انتخاب آگاهانه،
              قدم اول یک اجرای تمیز است.
            </p>

            <ul className="mt-4 space-y-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/8 text-primary">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-display text-sm font-bold text-foreground">{title}</span>
                    <span className="mt-0.5 block font-body text-xs leading-6 text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/catalog" className="ds-btn ds-btn--primary">
                مشاهده کاتالوگ
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
              <ConsultationButton
                className="ds-btn ds-btn--outline"
                message="برای مشاوره طراحی پرده پیام می‌فرستم"
              >
                مشاوره طراحی
              </ConsultationButton>
            </div>
          </div>

          <div className="relative order-1 lg:order-2">
            <div className="ds-media aspect-[4/5] overflow-hidden rounded-[calc(var(--radius)+8px)] border border-border/70 sm:aspect-[5/4] lg:aspect-[4/5]">
              <OptimizedImage
                src="/images/migrated/4c8e23e61_generated_image.png"
                alt="نمونه پرده لوکس در فضای داخلی"
                fill
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent" />
            </div>

            <div className="absolute bottom-4 right-4 left-4 flex items-center justify-between gap-3 rounded-xl border border-foreground/10 bg-background/70 px-4 py-3 backdrop-blur-md sm:left-auto sm:w-64">
              <div>
                <p className="font-display text-2xl font-extrabold text-primary">+۱۲۰</p>
                <p className="font-body text-xs text-muted-foreground">مدل در کاتالوگ</p>
              </div>
              <div className="h-9 w-px bg-border" aria-hidden />
              <div>
                <p className="font-display text-2xl font-extrabold text-foreground">۱۹</p>
                <p className="font-body text-xs text-muted-foreground">دسته‌بندی تخصصی</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
