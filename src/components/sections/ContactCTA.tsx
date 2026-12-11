"use client";

import { useActionState, useState, useEffect, useId, useRef } from "react";
import { Phone, Check, Mail, MapPin, Clock, MessageCircle } from "lucide-react";
import {
  SITE_PHONE_HREF,
  SITE_PHONE_DISPLAY,
  SITE_EMAIL,
  SITE_ADDRESS,
  SITE_HOURS,
  SITE_WHATSAPP_URL,
} from "@/lib/siteContact";
import {
  FieldError,
  FieldErrorSummary,
  describedBy,
  type FieldErrorItem,
} from "@/components/ui/field-error";
import {
  submitConsultationAction,
  type ContactActionState,
} from "@/actions/contact";

const DETAILS = [
  { icon: Phone, label: "تلفن", value: SITE_PHONE_DISPLAY, href: SITE_PHONE_HREF, ltr: true },
  { icon: MessageCircle, label: "واتساپ", value: SITE_PHONE_DISPLAY, href: SITE_WHATSAPP_URL, ltr: true },
  { icon: Mail, label: "ایمیل", value: SITE_EMAIL, href: `mailto:${SITE_EMAIL}`, ltr: true },
  { icon: MapPin, label: "نمایشگاه", value: SITE_ADDRESS },
  { icon: Clock, label: "ساعت پاسخ‌گویی", value: SITE_HOURS },
];

/**
 * Home contact CTA — split layout: trust details beside the form.
 */
export default function ContactCTA() {
  const [state, formAction, pending] = useActionState<
    ContactActionState | undefined,
    FormData
  >(submitConsultationAction, undefined);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [showFormAgain, setShowFormAgain] = useState(false);
  const formUid = useId();
  const nameId = `${formUid}-name`;
  const phoneId = `${formUid}-phone`;
  const nameErrorId = `${formUid}-name-error`;
  const phoneErrorId = `${formUid}-phone-error`;
  const phoneHintId = `${formUid}-phone-hint`;
  const messageId = `${formUid}-message`;

  // Move focus to the error summary after a failed submit.
  useEffect(() => {
    if (state?.error) summaryRef.current?.focus();
  }, [state]);

  return (
    <section
      id="contact"
      className="ds-section ds-section--line relative overflow-hidden"
      aria-labelledby="contact-cta-heading"
    >
      <div className="pointer-events-none absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[130px]" aria-hidden />

      <div className="relative ds-container">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-start lg:gap-16">
          <div>
            <p className="ds-eyebrow">مشاوره و سفارش</p>
            <h2 id="contact-cta-heading" className="ds-display mt-3">
              آماده‌اید از <span className="text-gold-gradient">مشاوره</span> شروع کنیم؟
            </h2>
            <p className="ds-lead mt-5">
              نام و شماره تماس را بگذارید تا برای هماهنگی بازدید یا پاسخ به
              پرسش‌های شما تماس بگیریم. قیمت را بر اساس ابعاد و نوع پارچه اعلام
              می‌کنیم.
            </p>

            <ul className="mt-8 space-y-3">
              {DETAILS.map(({ icon: Icon, label, value, href, ltr }) => (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-4 py-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/8 text-primary">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-xs text-muted-foreground">{label}</p>
                    {href ? (
                      <a
                        href={href}
                        className="block truncate font-body text-sm text-foreground transition-colors hover:text-primary"
                        dir={ltr ? "ltr" : undefined}
                      >
                        {value}
                      </a>
                    ) : (
                      <p className="font-body text-sm text-foreground">{value}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="ds-card p-5 sm:p-7">
            {state?.ok && !showFormAgain ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center" role="status" aria-live="polite">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-7 w-7" aria-hidden />
                </div>
                <p className="ds-title">درخواست مشاوره ثبت شد</p>
                <p className="mt-2 ds-body text-muted-foreground">
                  در ساعات کاری با شما تماس می‌گیریم.
                </p>
                <button
                  type="button"
                  onClick={() => setShowFormAgain(true)}
                  className="ds-btn ds-btn--outline ds-btn--sm mt-4"
                >
                  ارسال درخواست دیگر
                </button>
              </div>
            ) : (
              <form action={formAction} className="text-right" noValidate>
                <div className="mb-5 flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-foreground">درخواست مشاوره</h3>
                  <span className="ds-badge">رایگان</span>
                </div>

                {state?.error ? (
                  <FieldErrorSummary
                    ref={summaryRef}
                    className="mb-4"
                    message={state.error}
                    title={
                      state?.fieldErrors && Object.keys(state?.fieldErrors).length > 0
                        ? undefined
                        : "ثبت درخواست انجام نشد"
                    }
                    items={[
                      state?.fieldErrors?.name
                        ? { fieldId: nameId, message: `نام و نام خانوادگی: ${state?.fieldErrors.name}` }
                        : null,
                      state?.fieldErrors?.phone
                        ? { fieldId: phoneId, message: `شماره تماس: ${state?.fieldErrors.phone}` }
                        : null,
                    ].filter((item): item is FieldErrorItem => Boolean(item))}
                  />
                ) : null}

                <div className="space-y-4">
                  <div>
                    <label htmlFor={nameId} className="ds-field block">
                      <span className="mb-1.5 block font-body text-xs text-muted-foreground">
                        نام و نام خانوادگی{" "}
                        <span className="text-destructive" aria-hidden="true">*</span>
                        <span className="sr-only">(الزامی)</span>
                      </span>
                      <input
                        id={nameId}
                        required
                        name="name"
                        disabled={pending}
                        placeholder="مثال: سارا محمدی"
                        autoComplete="name"
                        maxLength={100}
                        aria-invalid={state?.fieldErrors?.name ? true : undefined}
                        aria-describedby={describedBy(state?.fieldErrors?.name ? nameErrorId : undefined)}
                      />
                    </label>
                    {state?.fieldErrors?.name ? (
                      <FieldError id={nameErrorId}>{state?.fieldErrors.name}</FieldError>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor={phoneId} className="ds-field block">
                      <span className="mb-1.5 block font-body text-xs text-muted-foreground">
                        شماره تماس{" "}
                        <span className="text-destructive" aria-hidden="true">*</span>
                        <span className="sr-only">(الزامی)</span>
                      </span>
                      <input
                        id={phoneId}
                        required
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        disabled={pending}
                        placeholder="۰۹۱۲…"
                        autoComplete="tel"
                        dir="ltr"
                        maxLength={20}
                        aria-invalid={state?.fieldErrors?.phone ? true : undefined}
                        aria-describedby={describedBy(
                          state?.fieldErrors?.phone ? phoneErrorId : undefined,
                          phoneHintId,
                        )}
                      />
                    </label>
                    <p id={phoneHintId} className="mt-1.5 font-body text-xs leading-5 text-muted-foreground">
                      شماره تماس را بدون فاصله وارد کنید؛ دست‌کم ۸ رقم.
                    </p>
                    {state?.fieldErrors?.phone ? (
                      <FieldError id={phoneErrorId}>{state?.fieldErrors.phone}</FieldError>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor={messageId} className="ds-field block">
                      <span className="mb-1.5 block font-body text-xs text-muted-foreground">
                        پیام شما <span className="text-muted-foreground">(اختیاری)</span>
                      </span>
                      <textarea
                        id={messageId}
                        name="message"
                        rows={4}
                        maxLength={1000}
                        disabled={pending}
                        placeholder="مثال: اتاق نشیمن، عرض حدود ۳ متر، پارچه کتان"
                      />
                    </label>
                  </div>
                </div>

                <button type="submit" className="ds-btn ds-btn--primary ds-btn--block mt-4" disabled={pending}>
                  {pending ? "در حال ارسال…" : "ارسال درخواست"}
                </button>
                <p className="mt-3 text-center font-body text-xs text-muted-foreground">
                  یا مستقیم تماس بگیرید:{" "}
                  <a href={SITE_PHONE_HREF} className="text-primary hover:underline" dir="ltr">
                    {SITE_PHONE_DISPLAY}
                  </a>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
