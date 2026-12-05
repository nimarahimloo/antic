"use client";

import { useActionState, useEffect } from "react";
import { Phone, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  submitConsultationAction,
  type ContactActionState,
} from "@/actions/contact";

interface ContactFormProps {
  phoneDisplay?: string;
  phoneHref?: string;
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function ContactForm({
  phoneDisplay = "۰۲۱-۹۱۰۰۰۰۰۰",
  phoneHref = "tel:02191000000",
}: ContactFormProps) {
  const [state, formAction, pending] = useActionState<
    ContactActionState | undefined,
    FormData
  >(submitConsultationAction, undefined);

  // Render Turnstile widget
  useEffect(() => {
    if (TURNSTILE_SITE_KEY && typeof window !== "undefined") {
      // @ts-expect-error - turnstile loaded from Cloudflare script
      if (window.turnstile) {
        // @ts-expect-error - turnstile global
        window.turnstile.render("#cf-turnstile", {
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
            window.turnstile.render("#cf-turnstile", {
              sitekey: TURNSTILE_SITE_KEY,
              theme: "light",
            });
          }
        };
        document.head.appendChild(script);
      }
    }
  }, []);

  if (state?.ok) {
    return (
      <div
        className="animate-fade-up rounded-2xl border border-primary/40 bg-card p-8 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-6 w-6" />
        </div>
        <h3 className="font-display text-xl font-bold text-foreground">درخواست شما ثبت شد</h3>
        <p className="mt-2 font-body text-sm text-muted-foreground">
          به‌زودی با شما تماس می‌گیریم. برای تماس فوری:
        </p>
        <a href={phoneHref} className="btn-gold mt-5 inline-flex items-center justify-center gap-2">
          <Phone className="h-4 w-4" /> {phoneDisplay}
        </a>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <h3 className="font-display text-lg font-bold text-foreground">فرم تماس</h3>

      {state?.error ? (
        <p
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 font-body text-sm text-destructive"
          role="alert"
          aria-live="assertive"
        >
          {state.error}
        </p>
      ) : null}

      <div>
        <Label htmlFor="name" className="mb-1.5 block font-body text-xs text-muted-foreground">
          نام و نام خانوادگی
        </Label>
        <Input
          id="name"
          name="name"
          type="text"
          className="h-12"
          placeholder="مثال: سارا محمدی"
          required
          disabled={pending}
        />
      </div>
      <div>
        <Label htmlFor="phone" className="mb-1.5 block font-body text-xs text-muted-foreground">
          شماره تماس
        </Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          className="h-12"
          placeholder="۰۹۱۲…"
          required
          disabled={pending}
        />
      </div>
      <div>
        <Label htmlFor="message" className="mb-1.5 block font-body text-xs text-muted-foreground">
          پیام
        </Label>
        <textarea
          id="message"
          name="message"
          rows={4}
          className="h-32 w-full rounded-xl border border-secondary bg-background px-4 py-3 font-body text-sm outline-none focus:border-primary resize-none disabled:opacity-60"
          placeholder="توضیحات پروژه، ابعاد تقریبی، نوع پارچه مورد نظر..."
          disabled={pending}
        />
      </div>

      {/* Turnstile widget */}
      <div id="cf-turnstile" className="hidden" />

      <Button type="submit" className="w-full" style={{ minHeight: 48 }} disabled={pending}>
        {pending ? "در حال ارسال…" : "ارسال درخواست"}
      </Button>
    </form>
  );
}