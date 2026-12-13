"use client";

import Link from "next/link";
import { ConsultationButton } from "@/components/consultation/ConsultationModal";
import {
  Phone,
  Mail,
  MapPin,
  Instagram,
  Clock,
  ArrowLeft,
  MessageCircle,
} from "lucide-react";
import { useCurtainCategories } from "@/hooks/useCurtainCategories";
import {
  SITE_PHONE_HREF,
  SITE_PHONE_DISPLAY,
  SITE_PHONE_SECONDARY_DISPLAY,
  SITE_PHONE_SECONDARY_HREF,
  SITE_EMAIL,
  SITE_ADDRESS,
  SITE_HOURS,
  SITE_INSTAGRAM_URL,
  SITE_INSTAGRAM_HANDLE,
  SITE_WHATSAPP_URL,
} from "@/lib/siteContact";
import { useAuth } from "@/lib/AuthContext";
import { useMounted } from "@/hooks/useMounted";
import { ThumbnailImage } from "@/components/ui/image";

const DEFAULT_LOGO = "/brand/mark.svg";

const QUICK_LINKS = [
  { label: "کاتالوگ پرده", to: "/catalog" },
  { label: "نمونه‌های اجرا", to: "/projects" },
  { label: "مجموعه‌ها", to: "/collections" },
  { label: "فروشگاه اکسسوری", to: "/shop" },
  { label: "درباره آنتیک", to: "/about" },
  { label: "تماس و مشاوره", to: "/contact" },
];

function toTelHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return `tel:${digits}`;
}

export default function Footer() {
  const { categories } = useCurtainCategories({ catalogOnly: true });
  const topCats = (categories || []).slice(0, 5);
  const { appPublicSettings } = useAuth();
  // Settings-derived contact/logo apply after mount only (hydration-safe).
  const mounted = useMounted();
  const publicSettings = mounted ? appPublicSettings?.public_settings : undefined;
  const contactSettings = publicSettings as
    | {
        contact?: {
          phone?: unknown;
          phone_display?: unknown;
          phone_secondary?: unknown;
          phone_secondary_display?: unknown;
        };
      }
    | undefined;
  const configuredPhone = String(contactSettings?.contact?.phone || "");
  const phoneDisplay = String(
    contactSettings?.contact?.phone_display || SITE_PHONE_DISPLAY,
  );
  const phoneHref = configuredPhone ? toTelHref(configuredPhone) : SITE_PHONE_HREF;
  const configuredPhoneSecondary = String(
    contactSettings?.contact?.phone_secondary || "",
  );
  const phoneSecondaryDisplay = String(
    contactSettings?.contact?.phone_secondary_display ||
      SITE_PHONE_SECONDARY_DISPLAY,
  );
  const phoneSecondaryHref = configuredPhoneSecondary
    ? toTelHref(configuredPhoneSecondary)
    : SITE_PHONE_SECONDARY_HREF;
  const logoSrc =
    publicSettings?.logo_url ||
    publicSettings?.logoUrl ||
    DEFAULT_LOGO;

  return (
    <footer className="border-t border-border/80 bg-card/20 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="ds-container">
        {/* Conversion band */}
        <div className="flex flex-col gap-5 border-b border-border/70 py-8 sm:flex-row sm:items-center sm:justify-between sm:py-9">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
              <MessageCircle className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold text-foreground">
                پروژه‌ای در ذهن دارید؟
              </p>
              <p className="mt-1 font-body text-sm leading-7 text-muted-foreground">
                برای انتخاب پارچه، اندازه‌گیری و برآورد هزینه، مشاوره رایگان بگیرید.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <ConsultationButton className="ds-btn ds-btn--primary ds-btn--sm">
              درخواست مشاوره
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </ConsultationButton>
            <a href={phoneHref} className="ds-btn ds-btn--outline ds-btn--sm">
              <Phone className="h-4 w-4" aria-hidden />
              تماس مستقیم
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-9 sm:gap-8 lg:grid-cols-[1.5fr_1fr_1fr_1.15fr] lg:py-12">
          <div className="col-span-2 sm:col-span-1">
            <Link href="/" className="inline-flex items-center gap-3">
              <ThumbnailImage
                src={logoSrc}
                alt=""
                size={42}
                className="object-contain"
              />
              <span className="flex flex-col leading-none">
                <span className="font-display text-lg font-extrabold text-foreground">
                  پرده آنتیک
                </span>
                <span className="ds-latin mt-1.5 font-body text-[9px] text-primary/90">
                  ANTIC CURTAIN
                </span>
              </span>
            </Link>
            <p className="mt-5 max-w-xs font-body text-sm leading-7 text-muted-foreground">
              خانه لوکس پرده و پارچه؛ از طراحی و انتخاب بافت تا اندازه‌گیری و اجرای
              دقیق در فضای شما.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={SITE_INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="اینستاگرام پرده آنتیک"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-3.5 py-2 font-body text-xs text-foreground/75 transition-colors hover:border-primary/60 hover:text-primary"
              >
                <Instagram className="h-4 w-4" aria-hidden />
                اینستاگرام پرده آنتیک
                <span dir="ltr" className="ds-latin text-primary/90">
                  {SITE_INSTAGRAM_HANDLE}
                </span>
              </a>
              <a
                href={SITE_WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="پیام در واتساپ به پرده آنتیک"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-3.5 py-2 font-body text-xs text-foreground/75 transition-colors hover:border-[#25D366]/70 hover:text-[#25D366]"
              >
                <MessageCircle className="h-4 w-4 text-[#25D366]" aria-hidden />
                واتساپ
                <span dir="ltr">{phoneDisplay}</span>
              </a>
            </div>
          </div>

          <nav aria-label="لینک‌های سریع">
            <h2 className="ds-eyebrow ds-eyebrow--plain mb-4 text-xs">
              دسترسی سریع
            </h2>
            <ul className="space-y-1 font-body text-sm text-muted-foreground">
              {QUICK_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    href={item.to}
                    className="inline-flex min-h-11 items-center transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="دسته‌بندی‌ها">
            <h2 className="ds-eyebrow ds-eyebrow--plain mb-4 text-xs">
              دسته‌بندی‌ها
            </h2>
            <ul className="space-y-1 font-body text-sm text-muted-foreground">
              {topCats.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/catalog/?category=${c.slug}`}
                    className="inline-flex min-h-11 items-center transition-colors hover:text-primary"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
              {!topCats.length && (
                <li>
                  <Link
                    href="/catalog"
                    className="inline-flex min-h-11 items-center transition-colors hover:text-primary"
                  >
                    کاتالوگ پرده
                  </Link>
                </li>
              )}
            </ul>
          </nav>

          <div className="col-span-2 sm:col-span-1">
            <h2 className="ds-eyebrow ds-eyebrow--plain mb-4 text-xs">تماس</h2>
            <ul className="space-y-3 font-body text-sm text-muted-foreground">
              <li>
                <a
                  href={phoneHref}
                  className="flex min-h-11 items-center gap-2.5 transition-colors hover:text-primary"
                >
                  <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span dir="ltr">{phoneDisplay}</span>
                </a>
              </li>
              <li>
                <a
                  href={phoneSecondaryHref}
                  className="flex min-h-11 items-center gap-2.5 transition-colors hover:text-primary"
                >
                  <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span dir="ltr">{phoneSecondaryDisplay}</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${SITE_EMAIL}`}
                  className="flex min-h-11 items-center gap-2.5 transition-colors hover:text-primary"
                >
                  <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span className="truncate" dir="ltr">
                    {SITE_EMAIL}
                  </span>
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span className="leading-7">{SITE_ADDRESS}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span className="leading-7">{SITE_HOURS}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="hairline" />

        <div className="flex flex-col items-center justify-between gap-2.5 py-6 text-center md:flex-row md:text-right">
          <p className="font-body text-xs text-muted-foreground">
            © ۱۴۰۵ پرده آنتیک — تمامی حقوق محفوظ است.
          </p>
          <p className="ds-latin font-body text-[9px] text-primary/70">
            ANTIQUE DRAPERY · QAZVIN
          </p>
        </div>
      </div>
    </footer>
  );
}
