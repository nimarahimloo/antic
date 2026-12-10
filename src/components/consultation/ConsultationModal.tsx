"use client";

import { useEffect, useId, useRef, useState, useActionState } from "react";
import { Check, Phone } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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

export const CONSULTATION_OPEN_EVENT = "antic:consultation:open";

/** Open the global consultation modal from anywhere (optional prefilled message). */
export function openConsultationModal(message?: string): void {
  window.dispatchEvent(
    new CustomEvent(CONSULTATION_OPEN_EVENT, { detail: { message: message ?? "" } }),
  );
}

interface ConsultationButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Prefilled message shown in the modal's message field. */
  message?: string;
  children: React.ReactNode;
}

/**
 * Button that opens the consultation modal in place — the same primary
 * styles as the old /contact links, without leaving the current page.
 */
export function ConsultationButton({ message, children, onClick, type, ...props }: ConsultationButtonProps) {
  return (
    <button
      type={type ?? "button"}
      onClick={(event) => {
        onClick?.(event);
        openConsultationModal(message);
      }}
      {...props}
    >
      {children}
    </button>
  );
}

interface ConsultationOpenDetail {
  message?: string;
}

/**
 * Global consultation modal. Mounted once in the public layout and opened
 * from any "درخواست مشاوره" CTA via openConsultationModal(), so visitors
 * never leave the page they are on. Fields and validation are identical
 * to the contact page form (.ds-field pattern + server action).
 */
export default function ConsultationModal() {
  const [open, setOpen] = useState(false);
  const [prefill, setPrefill] = useState("");
  const [openCount, setOpenCount] = useState(0);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<ConsultationOpenDetail>).detail;
      setPrefill(detail?.message ?? "");
      setOpenCount((count) => count + 1);
      setOpen(true);
    };
    window.addEventListener(CONSULTATION_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(CONSULTATION_OPEN_EVENT, onOpen);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md gap-0 overflow-y-auto rounded-3xl border-border/80 bg-card p-0 shadow-2xl">
        <div className="px-6 pt-6 pe-14">
          <p className="ds-eyebrow">مشاوره رایگان</p>
          <DialogTitle className="mt-2 font-display text-xl font-extrabold text-foreground">
            درخواست مشاوره
          </DialogTitle>
          <DialogDescription className="mt-1.5 font-body text-xs leading-6 text-muted-foreground">
            نام و شماره تماس‌تان را بنویسید؛ کارشناس ما برای هماهنگی بازدید یا پاسخ به پرسش‌تان تماس می‌گیرد.
          </DialogDescription>
        </div>
        {open ? (
          <ConsultationForm
            key={openCount}
            initialMessage={prefill}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ConsultationForm({
  initialMessage,
  onClose,
}: {
  initialMessage: string;
  onClose: () => void;
}) {
  const [state, formAction, pending] = useActionState<
    ContactActionState | undefined,
    FormData
  >(submitConsultationAction, undefined);
  const [message, setMessage] = useState(initialMessage);
  const [showFormAgain, setShowFormAgain] = useState(false);

  const summaryRef = useRef<HTMLDivElement>(null);
  const formUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const nameId = `consult-${formUid}-name`;
  const phoneId = `consult-${formUid}-phone`;
  const nameErrorId = `consult-${formUid}-name-error`;
  const phoneErrorId = `consult-${formUid}-phone-error`;
  const phoneHintId = `consult-${formUid}-phone-hint`;
  const messageId = `consult-${formUid}-message`;

  // Move focus to the error summary after a failed submit.
  useEffect(() => {
    if (state?.error) summaryRef.current?.focus();
  }, [state]);

  if (state?.ok && !showFormAgain) {
    return (
      <div
        className="animate-fade-up px-6 pb-7 pt-5 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-6 w-6" aria-hidden />
        </div>
        <h3 className="font-display text-lg font-bold text-foreground">درخواست مشاوره شما ثبت شد</h3>
        <p className="mt-2 font-body text-sm leading-7 text-muted-foreground">
          کارشناس ما در ساعات کاری برای هماهنگی بازدید یا پاسخ به پرسش‌تان تماس می‌گیرد.
          اگر فوری پاسخ می‌خواهید، با این شماره تماس بگیرید:
        </p>
        <a href={SITE_PHONE_HREF} aria-label={`تماس فوری با آنتیک: ${SITE_PHONE_DISPLAY}`} className="btn-gold mt-5 inline-flex items-center justify-center gap-2">
          <Phone className="h-4 w-4" aria-hidden /> {SITE_PHONE_DISPLAY}
        </a>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={() => setShowFormAgain(true)} className="ds-btn ds-btn--outline ds-btn--sm">
            ارسال درخواست دیگر
          </button>
          <button type="button" onClick={onClose} className="ds-btn ds-btn--primary ds-btn--sm">
            بستن
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4 px-6 pb-6 pt-4" noValidate>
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
            autoFocus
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
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="مثال: اتاق نشیمن، عرض حدود ۳ متر، پارچه کتان"
            disabled={pending}
          />
        </label>
      </div>

      <button type="submit" className="ds-btn ds-btn--primary w-full" disabled={pending}>
        {pending ? "در حال ارسال…" : "ارسال درخواست"}
      </button>
      <p className="text-center font-body text-[11px] leading-5 text-muted-foreground">
        ارسال فرم به معنی ثبت درخواست مشاوره است؛ کارشناس ما در ساعات کاری تماس می‌گیرد.
      </p>
    </form>
  );
}
