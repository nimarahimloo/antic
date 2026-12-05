"use client";

import { useActionState, useState, useEffect } from "react";
import { Phone, Check } from "lucide-react";
import { SITE_PHONE_HREF, SITE_PHONE_DISPLAY } from "@/lib/siteContact";
import {
  submitConsultationAction,
  type ContactActionState,
} from "@/actions/contact";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Home contact CTA — design-system form with a11y status.
 */
export default function ContactCTA() {
  const [state, formAction, pending] = useActionState<
    ContactActionState | undefined,
    FormData
  >(submitConsultationAction, undefined);
  const [form, setForm] = useState({ name: "", phone: "", message: "" });

  // Render Turnstile widget
  useEffect(() => {
    if (TURNSTILE_SITE_KEY && typeof window !== "undefined") {
      // @ts-expect-error - turnstile loaded from Cloudflare script
      if (window.turnstile) {
        // @ts-expect-error - turnstile global
        window.turnstile.render("#cf-turnstile-cta", {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "light",
        });
      } else {
        // Load Turnstile script if not already loaded
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
        script.async = true;
        script.defer = true;
        script.onload = () => {
          // @ts-expect-error - turnstile loaded
          if (window.turnstile) {
            // @ts-expect-error - turnstile global
            window.turnstile.render("#cf-turnstile-cta", {
              sitekey: TURNSTILE_SITE_KEY,
              theme: "light",
            });
          }
        };
        document.head.appendChild(script);
      }
    }
  }, []);

  return (
    <section
      id="contact"
      className="ds-section relative overflow-hidden border-t border-secondary/40"
      aria-labelledby="contact-cta-heading"
    >
      <div className="pointer-events-none absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-primary/8 blur-[120px]" />

      <div className="relative ds-container max-w-3xl text-center">
        <p className="ds-eyebrow mb-4">مشاوره و سفارش</p>
        <h2 id="contact-cta-heading" className="ds-display">
          آماده‌ید از <span className="text-gold-gradient">مشاوره</span> شروع کنیم؟
        </h2>
        <p className="mx-auto mt-5 max-w-xl ds-lead">
          نام و شماره تماس را بگذارید تا برای هماهنگی بازدید یا پاسخ سوالات با شما تماس بگیریم.
          قیمت بر اساس ابعاد و نوع پارچه اعلام می‌شود.
        </p>

        <div className="mx-auto mt-10 max-w-md">
          {state?.ok ? (
            <div className="ds-card p-8 text-center" role="status" aria-live="polite">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="h-6 w-6 aria-hidden" />
              </div>
              <p className="ds-title">درخواست شما ثبت شد</p>
              <p className="mt-2 ds-body text-muted-foreground">به‌زودی با شما تماس می‌گیریم.</p>
            </div>
          ) : (
            <form action={formAction} className="ds-card p-6 text-right sm:p-8" noValidate>
              {state?.error ? (
                <p
                  className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 font-body text-sm text-destructive"
                  role="alert"
                  aria-live="assertive"
                >
                  {state.error}
                </p>
              ) : null}
              <label className="mb-4 block">
                <span className="mb-1.5 block font-body text-xs text-muted-foreground">نام و نام خانوادگی</span>
                <input
                  required
                  name="name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  disabled={pending}
                  className="w-full rounded-xl border border-secondary bg-background px-4 py-3 font-body text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25"
                  placeholder="مثال: سارا محمدی"
                  autoComplete="name"
                />
              </label>
              <label className="mb-4 block">
                <span className="mb-1.5 block font-body text-xs text-muted-foreground">شماره تماس</span>
                <input
                  required
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  disabled={pending}
                  className="w-full rounded-xl border border-secondary bg-background px-4 py-3 font-body text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25"
                  placeholder="09xxxxxxxxx"
                  autoComplete="tel"
                  dir="ltr"
                />
              </label>
              <label className="mb-5 block">
                <span className="mb-1.5 block font-body text-xs text-muted-foreground">توضیح مختصر (اختیاری)</span>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                  name="message"
                  rows={4}
                  disabled={pending}
                  className="w-full resize-none rounded-xl border border-secondary bg-background px-4 py-3 font-body text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25"
                  placeholder="ابعاد تقریبی، نوع فضا یا مدل مورد علاقه…"
                />
              </label>

              {/* Turnstile widget */}
              <div id="cf-turnstile-cta" className="mb-4 hidden" />

              <button type="submit" className="btn-gold w-full justify-center" style={{ minHeight: 48 }} disabled={pending}>
                {pending ? "در حال ارسال…" : "ارسال درخواست"}
              </button>
            </form>
          )}
        </div>

        <a
          href={SITE_PHONE_HREF}
          className="mt-8 inline-flex items-center gap-2 font-body text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <Phone className="h-4 w-4" aria-hidden />
          <span dir="ltr">{SITE_PHONE_DISPLAY}</span>
        </a>
      </div>
    </section>
  );
}