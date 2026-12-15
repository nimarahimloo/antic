"use client";

import { Phone, Mail, MapPin, Clock, MessageCircle } from "lucide-react";
import type { SiteContact } from "@/lib/server-data";
import {
  SITE_PHONE_HREF as FALLBACK_PHONE_HREF,
  SITE_PHONE_DISPLAY as FALLBACK_PHONE_DISPLAY,
  SITE_PHONE_SECONDARY_HREF as FALLBACK_PHONE2_HREF,
  SITE_PHONE_SECONDARY_DISPLAY as FALLBACK_PHONE2_DISPLAY,
  SITE_EMAIL as FALLBACK_EMAIL,
  SITE_ADDRESS as FALLBACK_ADDRESS,
  SITE_HOURS,
  SITE_WHATSAPP_URL as FALLBACK_WHATSAPP_URL,
  SITE_WHATSAPP_SECONDARY_URL as FALLBACK_WHATSAPP2_URL,
} from "@/lib/siteContact";
import PageHero from "@/components/PageHero";
import ContactForm from "@/components/ContactForm";
import AiAssistantSection from "@/components/sections/AiAssistantSection";

function toTelHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.startsWith("+") || digits.startsWith("00") ? `tel:${digits}` : `tel:${digits}`;
}

interface ContactPageContentProps {
  contact?: SiteContact;
}

export function ContactPageContent({ contact }: ContactPageContentProps) {
  const phoneDisplay = contact?.phoneDisplay || FALLBACK_PHONE_DISPLAY;
  const phoneHref = contact?.phone ? toTelHref(contact.phone) : FALLBACK_PHONE_HREF;
  const phone2Display = contact?.phoneSecondaryDisplay || FALLBACK_PHONE2_DISPLAY;
  const phone2Href = contact?.phoneSecondary
    ? toTelHref(contact.phoneSecondary)
    : FALLBACK_PHONE2_HREF;
  const email = contact?.email || FALLBACK_EMAIL;
  const address = contact?.address || FALLBACK_ADDRESS;

  return (
    <div className="bg-background">
      <PageHero
        pageKey="contact"
        eyebrow="تماس با ما"
        title="تماس و مشاوره"
        description="برای مشاوره طراحی، هماهنگی بازدید یا سفارش پرده پیام بگذارید یا مستقیم تماس بگیرید."
        breadcrumbs={[{ label: "تماس و مشاوره" }]}
      />

      <section
        id="contact"
        className="ds-section relative overflow-hidden border-t border-border/50"
      >
        <div className="pointer-events-none absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-royal-green/8 blur-[120px]" />

        <div className="ds-container relative max-w-5xl">
          <div className="grid gap-10 lg:grid-cols-[1fr_0.95fr] lg:gap-14">
            <div>
              <p className="ds-eyebrow">مشاوره و هماهنگی بازدید</p>
              <h2 className="ds-display mt-3">
                برای مشاوره و سفارش <span className="text-gold-gradient">با ما در تماس باشید</span>
              </h2>
              <p className="mt-5 font-body text-base leading-8 text-muted-foreground">
                نام و شماره تماس‌تان را بنویسید و اگر مایل بودید، درباره فضای‌تان توضیح دهید؛
                برای هماهنگی بازدید یا پاسخ به پرسش‌هایتان تماس می‌گیریم. هزینه بر اساس
                ابعاد پنجره و نوع پارچه تعیین می‌شود.
              </p>

              <div className="mt-8 space-y-4">
                <div className="flex items-center gap-4 rounded-xl border border-transparent p-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                    <Phone className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="font-body text-xs text-muted-foreground">تماس مستقیم</p>
                    <p className="font-display text-base font-bold text-foreground">
                      <a
                        href={phoneHref}
                        aria-label={`تماس با آنتیک: ${phoneDisplay}`}
                        className="transition-colors hover:text-primary"
                        dir="ltr"
                      >
                        {phoneDisplay}
                      </a>
                    </p>
                    <p className="font-display text-base font-bold text-foreground">
                      <a
                        href={phone2Href}
                        aria-label={`تماس با آنتیک: ${phone2Display}`}
                        className="transition-colors hover:text-primary"
                        dir="ltr"
                      >
                        {phone2Display}
                      </a>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 rounded-xl border border-transparent p-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 text-[#25D366]">
                    <MessageCircle className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="font-body text-xs text-muted-foreground">واتساپ</p>
                    <p className="font-display text-base font-bold text-foreground">
                      <a
                        href={FALLBACK_WHATSAPP_URL}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`پیام در واتساپ: ${phoneDisplay}`}
                        className="transition-colors hover:text-[#25D366]"
                        dir="ltr"
                      >
                        {phoneDisplay}
                      </a>
                    </p>
                    <p className="font-display text-base font-bold text-foreground">
                      <a
                        href={FALLBACK_WHATSAPP2_URL}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`پیام در واتساپ: ${phone2Display}`}
                        className="transition-colors hover:text-[#25D366]"
                        dir="ltr"
                      >
                        {phone2Display}
                      </a>
                    </p>
                  </div>
                </div>
                <a href={`mailto:${email}`} aria-label={`ارسال ایمیل به ${email}`} className="group flex items-center gap-4 rounded-xl border border-transparent p-1 transition-colors hover:border-border/60">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Mail className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="font-body text-xs text-muted-foreground">ایمیل</p>
                    <p className="truncate font-display text-base font-bold text-foreground" dir="ltr" title={email}>{email}</p>
                  </div>
                </a>
                <div className="flex items-center gap-4 p-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card text-muted-foreground">
                    <MapPin className="h-5 w-5" aria-hidden />
                  </div>
                  <div>
                    <p className="font-body text-xs text-muted-foreground">نمایشگاه دائمی</p>
                    <p className="font-display text-base font-bold text-foreground">{address}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 p-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card text-muted-foreground">
                    <Clock className="h-5 w-5" aria-hidden />
                  </div>
                  <div>
                    <p className="font-body text-xs text-muted-foreground">ساعت بازدید</p>
                    <p className="font-display text-base font-bold text-foreground">{SITE_HOURS}</p>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="ds-card p-5 sm:p-7">
                <ContactForm phoneDisplay={phoneDisplay} phoneHref={phoneHref} />
                <p className="mt-4 border-t border-border/60 pt-3 text-center font-body text-xs leading-6 text-muted-foreground">
                  اطلاعات شما فقط برای هماهنگی همین درخواست استفاده می‌شود.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <AiAssistantSection />
    </div>
  );
}
