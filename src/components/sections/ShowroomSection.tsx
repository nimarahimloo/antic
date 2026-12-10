import { ArrowLeft, Clock3, MapPin, Navigation, Phone } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { SITE_PHONE_DISPLAY, SITE_PHONE_HREF } from "@/lib/siteContact";
import { ConsultationButton } from "@/components/consultation/ConsultationModal";

const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=%D8%AA%D9%87%D8%B1%D8%A7%D9%86%20%D9%86%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87%20%D9%BE%D8%B1%D8%AF%D9%87%20%D8%A2%D9%86%D8%AA%DB%8C%DA%A9";

/**
 * Physical-showroom invitation. A curtain purchase is tactile; giving the
 * showroom a dedicated band converts better than another text-only CTA.
 */
export default function ShowroomSection() {
  return (
    <section className="ds-section" aria-labelledby="showroom-heading">
      <div className="ds-container">
        <div className="grid items-stretch gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <div className="ds-stack justify-center">
            <p className="ds-eyebrow">نمایشگاه دائمی</p>
            <h2 id="showroom-heading" className="ds-display">
              بافت را از نزدیک ببینید،
              <br />
              <span className="text-gold-gradient">در نور واقعی فضا</span>
            </h2>
            <p className="ds-lead">
              انتخاب پارچه از روی عکس کافی نیست. نمونه‌های اصل را در نمایشگاه، زیر
              نور روز ببینید و با مشاور طراحی گفتگو کنید. اگر بخواهید، نمونه‌ها را
              به خانه شما می‌آوریم.
            </p>

            <ul className="mt-2 grid gap-3 sm:grid-cols-2">
              <li className="flex items-start gap-3 rounded-xl border border-border/65 bg-card/60 p-3.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="font-display text-sm font-bold text-foreground">نشانی</p>
                  <p className="mt-1 font-body text-[0.8125rem] leading-6 text-muted-foreground">
                    تهران، نمایشگاه دائمی پرده آنتیک
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-border/65 bg-card/60 p-3.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="font-display text-sm font-bold text-foreground">ساعت بازدید</p>
                  <p className="mt-1 font-body text-[0.8125rem] leading-6 text-muted-foreground">
                    شنبه تا پنجشنبه، ۱۰ تا ۱۹
                  </p>
                </div>
              </li>
            </ul>

            <div className="mt-2 flex flex-wrap gap-2.5">
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="ds-btn ds-btn--primary"
              >
                <Navigation className="h-4 w-4" aria-hidden />
                مسیریابی به نمایشگاه
              </a>
              <a
                href={SITE_PHONE_HREF}
                aria-label={`تماس با نمایشگاه: ${SITE_PHONE_DISPLAY}`}
                className="ds-btn ds-btn--outline"
              >
                <Phone className="h-4 w-4" aria-hidden />
                <span dir="ltr">{SITE_PHONE_DISPLAY}</span>
              </a>
              <ConsultationButton
                className="ds-arrow-link ms-auto self-center"
                message="برای هماهنگی بازدید از نمایشگاه پیام می‌فرستم"
              >
                هماهنگی بازدید
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              </ConsultationButton>
            </div>
          </div>

          <div className="relative min-h-[20rem] overflow-hidden rounded-[calc(var(--radius)+0.5rem)] border border-border/70 sm:min-h-[24rem]">
            <OptimizedImage
              src="/images/migrated/4c8e23e61_generated_image.png"
              alt="نمایشگاه پرده آنتیک با نمونه پارچه‌ها و فضای مشاوره"
              fill
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background)/0)_35%,hsl(var(--background)/0.9)_100%)]" />
            <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-foreground/10 bg-background/70 p-4 backdrop-blur-md">
              <p className="font-display text-sm font-bold text-foreground">
                مشاوره طراحی، پیش از انتخاب پارچه
              </p>
              <p className="mt-1 font-body text-xs leading-6 text-foreground/65">
                کارشناس ما ابعاد، میزان نور و سبک فضا را بررسی می‌کند تا انتخاب
                دقیق‌تری داشته باشید.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
