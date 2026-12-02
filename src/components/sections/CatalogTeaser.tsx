import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";

/**
 * Server Component — teaser toward the full catalog.
 */
export default function CatalogTeaser() {
  return (
    <section className="ds-section relative overflow-hidden" aria-labelledby="catalog-teaser-heading">
      <div className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-primary/8 blur-[100px]" />
      <div className="ds-container">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="ds-stack-sm">
            <p className="ds-eyebrow">کاتالوگ پرده</p>
            <h2 id="catalog-teaser-heading" className="ds-display">
              مدل‌ها را <span className="text-gold-gradient">با جزئیات</span> ببینید
            </h2>
            <p className="ds-lead max-w-lg">
              دسته‌های مختلف پرده را مرور کنید و برای هر مدل کد، رنگ و نمای نصب را بررسی کنید.
              انتخاب آگاهانه، قدم اول یک اجرای تمیز است.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link href="/catalog" className="btn-ghost-gold inline-flex items-center gap-2">
                مشاهده کاتالوگ
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/contact" className="btn-gold inline-flex items-center gap-2">
                مشاوره طراحی
              </Link>
            </div>
          </div>
          <div className="relative">
            <div className="ds-card relative aspect-[4/3] overflow-hidden border-primary/15">
              <div className="absolute inset-3 overflow-hidden rounded-[calc(var(--radius)+0.25rem)] border border-primary/20">
                <OptimizedImage
                  src="/images/migrated/4c8e23e61_generated_image.png"
                  alt="نمونه پرده لوکس در فضای داخلی"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                  priority={false}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
