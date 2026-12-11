"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Phone, Check } from "lucide-react";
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
import { SITE_PHONE_DISPLAY, SITE_PHONE_HREF } from "@/lib/siteContact";

interface ContactFormProps {
  phoneDisplay?: string;
  phoneHref?: string;
}

export default function ContactForm({
  phoneDisplay = SITE_PHONE_DISPLAY,
  phoneHref = SITE_PHONE_HREF,
}: ContactFormProps) {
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

  if (state?.ok && !showFormAgain) {
    return (
      <div
        className="animate-fade-up rounded-2xl border border-primary/40 bg-card p-8 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-6 w-6" />
        </div>
        <h3 className="font-display text-xl font-bold text-foreground">درخواست مشاوره شما ثبت شد</h3>
        <p className="mt-2 font-body text-sm text-muted-foreground">
          کارشناس ما در ساعات کاری برای هماهنگی بازدید یا پاسخ به پرسش‌تان تماس می‌گیرد.
          اگر فوری پاسخ می‌خواهید، با این شماره تماس بگیرید:
        </p>
        <a href={phoneHref} aria-label={`تماس فوری با آنتیک: ${phoneDisplay}`} className="btn-gold mt-5 inline-flex items-center justify-center gap-2">
          <Phone className="h-4 w-4" /> {phoneDisplay}
        </a>
        <div>
          <button type="button" onClick={() => setShowFormAgain(true)} className="ds-btn ds-btn--outline ds-btn--sm mt-4">
            ارسال درخواست دیگر
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <div className="mb-1">
        <p className="ds-eyebrow ds-eyebrow--plain text-xs">برای هماهنگی بازدید</p>
        <h3 className="ds-title mt-1.5 text-lg">فرم درخواست مشاوره</h3>
        <p className="mt-1.5 font-body text-xs leading-6 text-muted-foreground">
          فیلدهای ستاره‌دار الزامی هستند. پس از ثبت درخواست، برای هماهنگی با شما تماس می‌گیریم.
        </p>
      </div>

      {state?.error ? (
        <FieldErrorSummary
          ref={summaryRef}
          message={state.error}
          title={
            state.fieldErrors && Object.keys(state.fieldErrors).length > 0
              ? undefined
              : "ثبت درخواست انجام نشد"
          }
          items={[
            state.fieldErrors?.name
              ? { fieldId: nameId, message: `نام و نام خانوادگی: ${state.fieldErrors.name}` }
              : null,
            state.fieldErrors?.phone
              ? { fieldId: phoneId, message: `شماره تماس: ${state.fieldErrors.phone}` }
              : null,
          ].filter((item): item is FieldErrorItem => Boolean(item))}
        />
      ) : null}

      <div>
        <label htmlFor={nameId} className="ds-field block">
          <span className="mb-1.5 block font-body text-xs text-muted-foreground">
            نام و نام خانوادگی{" "}
            <span className="text-destructive" aria-hidden="true">*</span>
            <span className="sr-only">(الزامی)</span>
          </span>
          <input
            id={nameId}
            name="name"
            type="text"
            placeholder="مثال: سارا محمدی"
            autoComplete="name"
            maxLength={100}
            required
            disabled={pending}
            aria-invalid={state?.fieldErrors?.name ? true : undefined}
            aria-describedby={describedBy(state?.fieldErrors?.name ? nameErrorId : undefined)}
          />
        </label>
        {state?.fieldErrors?.name ? (
          <FieldError id={nameErrorId}>{state.fieldErrors.name}</FieldError>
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
            name="phone"
            type="tel"
            placeholder="۰۹۱۲…"
            autoComplete="tel"
            inputMode="tel"
            dir="ltr"
            maxLength={20}
            required
            disabled={pending}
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
          <FieldError id={phoneErrorId}>{state.fieldErrors.phone}</FieldError>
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
            placeholder="مثال: اتاق نشیمن، عرض حدود ۳ متر، پارچه کتان"
            disabled={pending}
          />
        </label>
      </div>

      <button type="submit" className="ds-btn ds-btn--primary w-full" disabled={pending}>
        {pending ? "در حال ارسال…" : "ارسال درخواست"}
      </button>
    </form>
  );
}