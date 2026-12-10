"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { SITE_EMAIL } from "@/lib/siteContact";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/design-system/input";
import { Label } from "@/components/design-system/label";
import { FieldError, describedBy } from "@/components/ui/field-error";

/**
 * Newsletter subscription section — a missing conversion element.
 * Placed near the bottom of the home page to capture interested visitors.
 */
export default function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const emailErrorId = "newsletter-email-error";

  // Password-manager extensions inject styles/buttons into SSR-ed email
  // inputs before hydration, which breaks React's hydration match. Render
  // a same-box placeholder on the server/first paint and swap in the real
  // input only after mount (post-hydration mutations are harmless).
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) {
      setEmailError("آدرس ایمیل را وارد کنید");
      document.getElementById("newsletter-email")?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setEmailError("آدرس ایمیل معتبر نیست؛ مثلاً name@example.com");
      document.getElementById("newsletter-email")?.focus();
      return;
    }
    setEmailError("");
    setStatus("sending");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error("subscribe failed");
      setStatus("success");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section
      className="ds-section ds-section--line relative overflow-hidden"
      aria-labelledby="newsletter-heading"
    >
      <div className="pointer-events-none absolute -top-1/2 left-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[130px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-1/2 right-1/4 h-80 w-80 rounded-full bg-primary/10 blur-[130px]" aria-hidden />

      <div className="relative ds-container">
        <div className="max-w-2xl mx-auto text-center">
          <p className="ds-eyebrow ds-eyebrow--plain">
            خبرنامه پرده آنتیک
          </p>
          <h2 id="newsletter-heading" className="ds-display mt-3">
            تازه‌ترین بافت‌ها، <span className="text-gold-gradient">در ایمیل شما</span>
          </h2>
          <p className="ds-lead mx-auto mt-4 max-w-lg">
            کالکشن‌های جدید، بافت‌های تازه و ایده‌های دکوراسیون را زودتر از
            دیگران ببینید.
          </p>

          {status === "success" ? (
            <div
              className="mt-8 flex flex-col items-center justify-center gap-3 text-center"
              role="status"
              aria-live="polite"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Mail className="h-7 w-7" aria-hidden />
              </div>
              <p className="font-display text-base font-bold text-foreground">
                عضو خبرنامه شدید
              </p>
              <p className="font-body text-sm text-muted-foreground">
                از این به بعد، تازه‌ترین بافت‌ها و کالکشن‌ها را برایتان ایمیل می‌کنیم.
              </p>
            </div>
          ) : (
            <>
              {status === "error" ? (
                <p
                  className="mx-auto mt-6 max-w-lg rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 font-body text-sm leading-7 text-foreground"
                  role="alert"
                >
                  ثبت‌نام آنلاین انجام نشد. برای عضویت، به{" "}
                  <a
                    href={`mailto:${SITE_EMAIL}?subject=${encodeURIComponent("عضویت در خبرنامه")}`}
                    className="font-bold underline underline-offset-4"
                    dir="ltr"
                  >
                    {SITE_EMAIL}
                  </a>{" "}
                  ایمیل بزنید.
                </p>
              ) : null}
              <form
                onSubmit={handleSubmit}
                noValidate
                className="mt-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3"
              >
                <div className="flex-1 min-w-0 text-start">
                  <Label htmlFor="newsletter-email">آدرس ایمیل</Label>
                  {mounted ? (
                    <Input
                      id="newsletter-email"
                      type="email"
                      autoComplete="email"
                      data-1p-ignore="true"
                      data-lpignore="true"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError("");
                      }}
                      placeholder="name@example.com"
                      required
                      disabled={status === "sending"}
                      className="h-12"
                      aria-invalid={emailError ? true : undefined}
                      aria-describedby={describedBy(emailError ? emailErrorId : undefined)}
                    />
                  ) : (
                    <div
                      id="newsletter-email"
                      aria-hidden="true"
                      className="flex h-12 w-full rounded-md border border-border bg-background/60"
                    />
                  )}
                  {emailError ? <FieldError id={emailErrorId}>{emailError}</FieldError> : null}
                </div>
                <Button
                  type="submit"
                  disabled={status === "sending"}
                  className="w-full sm:w-auto"
                >
                  {status === "sending" ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
                      در حال ثبت…
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4" aria-hidden />
                      ثبت‌نام در خبرنامه
                    </>
                  )}
                </Button>
              </form>
            </>
          )}
        </div>

        <div className="mt-12 border-t border-border/70 pt-8 flex flex-col items-center justify-between gap-4 sm:flex-row sm:justify-between">
          <p className="ds-meta">
            ایمیل شما فقط برای ارسال خبرنامه استفاده می‌شود.
          </p>
          <div className="flex items-center gap-2 font-body text-xs text-muted-foreground">
            <span>یا به ما ایمیل بزنید:</span>
            <a
              href={`mailto:${SITE_EMAIL}`}
              className="text-primary hover:underline"
              dir="ltr"
            >
              {SITE_EMAIL}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
