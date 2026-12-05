"use client";

import Link from "next/link";
import { Phone, Mail, MapPin, Instagram } from "lucide-react";
import { useCurtainCategories } from "@/hooks/useCurtainCategories";
import { SITE_PHONE_HREF, SITE_PHONE_DISPLAY, SITE_EMAIL } from "@/lib/siteContact";
import { useAuth } from "@/lib/AuthContext";
import { ThumbnailImage } from "@/components/ui/image";

const DEFAULT_LOGO = "/brand/mark.svg";

function toTelHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return `tel:${digits}`;
}

export default function Footer() {
  const { categories } = useCurtainCategories({ catalogOnly: true });
  const topCats = (categories || []).slice(0, 6);
  const { appPublicSettings } = useAuth();
  const contactSettings = appPublicSettings?.public_settings as
    | { contact?: { phone?: unknown; phone_display?: unknown } }
    | undefined;
  const configuredPhone = String(contactSettings?.contact?.phone || "");
  const phoneDisplay = String(contactSettings?.contact?.phone_display || SITE_PHONE_DISPLAY);
  const phoneHref = configuredPhone ? toTelHref(configuredPhone) : SITE_PHONE_HREF;
  const logoSrc =
    appPublicSettings?.public_settings?.logo_url ||
    appPublicSettings?.public_settings?.logoUrl ||
    DEFAULT_LOGO;

  return (
    <footer className="border-t border-secondary/60 bg-background pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="mx-auto max-w-7xl px-5 py-10 lg:px-10 lg:py-24">
        <div className="grid gap-8 md:gap-12 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="flex items-center gap-3">
              <ThumbnailImage src={logoSrc} alt="Antic Curtain" size={44} className="object-contain" />
              <div className="flex flex-col leading-none">
                <span className="font-display text-lg font-bold text-foreground">پرده آنتیک</span>
                <span className="mt-1 font-body text-[11px] tracking-wider text-primary">ANTIC CURTAIN</span>
              </div>
            </div>
            <p className="mt-5 font-body text-sm leading-7 text-muted-foreground">
              خانه لوکس پرده و پارچه. از طراحی تا اجرا، هر پرده یک اثر معماری است.
            </p>
          </div>

          <div>
            <h4 className="eyebrow mb-5">دسته‌بندی‌ها</h4>
            <ul className="space-y-3 font-body text-sm text-muted-foreground">
              {topCats.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/catalog?category=${c.slug}`}
                    className="transition-colors hover:text-primary"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
              {!topCats.length && (
                <li>
                  <Link href="/catalog" className="transition-colors hover:text-primary">
                    کاتالوگ پرده
                  </Link>
                </li>
              )}
              <li>
                <Link href="/shop" className="transition-colors hover:text-primary">
                  فروشگاه
                </Link>
              </li>
              <li>
                <Link href="/projects" className="transition-colors hover:text-primary">
                  نمونه‌های اجرا شده
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition-colors hover:text-primary">
                  مشاوره و سفارش
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="eyebrow mb-5">تماس</h4>
            <ul className="space-y-3 font-body text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-primary" />
                <a href={phoneHref} className="hover:text-primary">{phoneDisplay}</a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-primary" />
                <a href={`mailto:${SITE_EMAIL}`} className="hover:text-primary">{SITE_EMAIL}</a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" /> تهران، نمایشگاه دائمی پرده
              </li>
            </ul>
          </div>

          <div>
            <h4 className="eyebrow mb-5">ما را دنبال کنید</h4>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="btn-ghost-gold w-full justify-center"
            >
              <Instagram className="h-4 w-4" /> اینستاگرام پرده آنتیک
            </a>
          </div>
        </div>

        <div className="gold-rule my-8 md:my-12" />

        <div className="flex flex-col items-center gap-4 md:flex-row md:justify-between text-center md:text-right">
          <p className="font-body text-xs text-muted-foreground">© ۱۴۰۵ پرده آنتیک — تمامی حقوق محفوظ است.</p>
          <p className="font-body text-xs text-primary">ANTIQUE DRAPERY</p>
        </div>
      </div>
    </footer>
  );
}
