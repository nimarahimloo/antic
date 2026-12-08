"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { canonicalizeReturnTo } from "@/lib/authReturnTo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";

export type AuthModalMode = "login" | "register" | "forgot";

export interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: AuthModalMode;
  returnTo?: string;
  /** When false, closing the modal may force re-auth (token expiry). Host-only; UI treats as optional. */
  softClose?: boolean;
}

// Turnstile widget ID for explicit rendering and reset
const TURNSTILE_SITEKEY = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY;

function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ["ضعیف", "متوسط", "خوب", "قوی", "عالی"];
  return { score, label: labels[Math.min(score, labels.length - 1)] };
}

function Field({
  id,
  label,
  icon,
  trailing,
  children,
}: {
  id: string;
  label: string;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="font-body text-sm">
        {label}
      </Label>
      <div className="relative">
        {icon ? (
          <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {children}
        {trailing ? (
          <span className="absolute end-3 top-1/2 z-10 -translate-y-1/2">{trailing}</span>
        ) : null}
      </div>
    </div>
  );
}

export function AuthModal({
  open,
  onOpenChange,
  mode: initialMode = "login",
  returnTo = "/",
  softClose: _softClose = true,
}: AuthModalProps) {
  const formId = useId();
  const { login, register } = useAuth();
  const [modeSelection, setModeSelection] = useState<{
    initialMode: AuthModalMode;
    mode: AuthModalMode;
  } | null>(null);
  const mode = modeSelection?.initialMode === initialMode ? modeSelection.mode : initialMode;
  const [identifier, setIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const loginTurnstileRef = useRef<HTMLDivElement>(null);
  const registerTurnstileRef = useRef<HTMLDivElement>(null);
  const loginWidgetId = useRef<number | null>(null);
  const registerWidgetId = useRef<number | null>(null);
  const errorId = `${formId}-error`;

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => firstFieldRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open, mode]);

  // Render Turnstile widgets explicitly so we can get widget IDs for reset
  useEffect(() => {
    if (!TURNSTILE_SITEKEY || typeof window === "undefined" || !window.turnstile) return;

    if (mode === "login" && loginTurnstileRef.current && !loginWidgetId.current) {
      loginWidgetId.current = window.turnstile.render(loginTurnstileRef.current, {
        sitekey: TURNSTILE_SITEKEY,
        action: "login",
      });
    }
    if (mode === "register" && registerTurnstileRef.current && !registerWidgetId.current) {
      registerWidgetId.current = window.turnstile.render(registerTurnstileRef.current, {
        sitekey: TURNSTILE_SITEKEY,
        action: "register",
      });
    }
  }, [mode, open]);

  // Clean up widget IDs when modal closes
  useEffect(() => {
    if (!open) {
      loginWidgetId.current = null;
      registerWidgetId.current = null;
    }
  }, [open]);

  const strength = passwordStrength(password);
  const passwordsMatch = passwordConfirm.length === 0 || password === passwordConfirm;

  const switchMode = (next: AuthModalMode) => {
    setModeSelection({ initialMode, mode: next });
    setError("");
    setForgotSent(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setModeSelection(null);
    setError("");
    setForgotSent(false);
    onOpenChange(nextOpen);
  };

  const title =
    mode === "login"
      ? "ورود به حساب"
      : mode === "register"
        ? "ایجاد حساب کاربری"
        : "بازیابی رمز عبور";

  const afterAuth = (role?: string) => {
    onOpenChange(false);
    const dest = role === "admin" ? "/admin" : canonicalizeReturnTo(returnTo);
    window.location.assign(dest);
  };

  const getTurnstileToken = (widgetId: number | null): string | undefined => {
    if (!widgetId || typeof window === "undefined" || !window.turnstile) return undefined;
    return window.turnstile.getResponse(widgetId);
  };

  const resetTurnstile = (widgetId: number | null) => {
    if (!widgetId || typeof window === "undefined" || !window.turnstile) return;
    window.turnstile.reset(widgetId);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const turnstileToken = getTurnstileToken(loginWidgetId.current);
      const res = await login(identifier.trim(), password, turnstileToken);
      afterAuth((res as { user?: { role?: string } })?.user?.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : apiErrorMessage(err) || "ورود ناموفق بود");
      // Reset Turnstile on failure so user can retry
      resetTurnstile(loginWidgetId.current);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("رمز عبور باید حداقل ۶ کاراکتر باشد");
      return;
    }
    if (password !== passwordConfirm) {
      setError("تکرار رمز عبور با رمز واردشده یکسان نیست");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const turnstileToken = getTurnstileToken(registerWidgetId.current);
      await register(identifier.trim(), password, fullName.trim(), turnstileToken);
      afterAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : apiErrorMessage(err) || "ثبت‌نام ناموفق بود");
      // Reset Turnstile on failure so user can retry
      resetTurnstile(registerWidgetId.current);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = identifier.trim();
    if (!email || !firstFieldRef.current?.checkValidity()) {
      setError("لطفاً آدرس ایمیل معتبری وارد کنید");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await api.auth.requestPasswordReset(email);
    } catch {
      // Keep success indistinguishable for existing and unknown email addresses.
    } finally {
      setLoading(false);
    }
    setForgotSent(true);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0 sm:rounded-2xl" dir="rtl">
        <DialogHeader className="border-b border-border px-6 py-5 text-right">
          <DialogTitle id={`${formId}-title`} className="font-display text-xl font-bold">
            {title}
          </DialogTitle>
          <DialogDescription className="font-body text-sm text-muted-foreground">
            {mode === "forgot"
              ? "لینک بازیابی به ایمیل شما ارسال می‌شود."
              : "ورود و ثبت‌نام با ایمیل و رمز عبور."}
          </DialogDescription>
        </DialogHeader>

        {mode !== "forgot" && (
          <div className="flex border-b border-border" role="group" aria-label="انتخاب نوع حساب">
            <button
              type="button"
              aria-pressed={mode === "login"}
              className={cn(
                "flex-1 py-3 font-body text-sm font-semibold transition-colors",
                mode === "login" ? "border-b-2 border-primary text-primary" : "text-muted-foreground",
              )}
              onClick={() => switchMode("login")}
            >
              ورود
            </button>
            <button
              type="button"
              aria-pressed={mode === "register"}
              className={cn(
                "flex-1 py-3 font-body text-sm font-semibold transition-colors",
                mode === "register" ? "border-b-2 border-primary text-primary" : "text-muted-foreground",
              )}
              onClick={() => switchMode("register")}
            >
              ثبت‌نام
            </button>
          </div>
        )}

        <div className="space-y-4 px-6 py-5">
          {error ? (
            <p id={errorId} role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 font-body text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <Field id={`${formId}-email`} label="ایمیل" icon={<Mail className="h-4 w-4" />}>
                <Input
                  ref={firstFieldRef}
                  id={`${formId}-email`}
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  disabled={loading}
                  placeholder="admin@antic.local"
                  className="h-11 ps-10"
                />
              </Field>
              <Field
                id={`${formId}-pw`}
                label="رمز عبور"
                icon={<Lock className="h-4 w-4" />}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "پنهان‌کردن" : "آشکارسازی"}
                    aria-pressed={showPassword}
                    className="rounded-md p-1 text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              >
                <Input
                  id={`${formId}-pw`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10 pe-10"
                />
              </Field>
              <div className="flex justify-end">
                <button type="button" className="font-body text-xs font-semibold text-primary" onClick={() => switchMode("forgot")}>
                  رمز عبور را فراموش کرده‌اید؟
                </button>
              </div>
              {TURNSTILE_SITEKEY && (
                <div ref={loginTurnstileRef} />
              )}
              <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    در حال ورود…
                  </>
                ) : (
                  "ورود"
                )}
              </Button>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-4" noValidate>
              <Field id={`${formId}-name`} label="نام و نام خانوادگی" icon={<User className="h-4 w-4" />}>
                <Input
                  ref={firstFieldRef}
                  id={`${formId}-name`}
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10"
                />
              </Field>
              <Field id={`${formId}-reg-email`} label="ایمیل" icon={<Mail className="h-4 w-4" />}>
                <Input
                  id={`${formId}-reg-email`}
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10"
                />
              </Field>
              <Field
                id={`${formId}-reg-pw`}
                label="رمز عبور"
                icon={<Lock className="h-4 w-4" />}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "پنهان‌کردن" : "آشکارسازی"}
                    aria-pressed={showPassword}
                    className="rounded-md p-1 text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              >
                <Input
                  id={`${formId}-reg-pw`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10 pe-10"
                />
              </Field>
              {password.length > 0 && (
                <div
                  className="space-y-1"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={strength.score}
                  aria-label={`قدرت رمز: ${strength.label}`}
                >
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={cn(
                          "h-1 flex-1 rounded-full",
                          i < strength.score ? "bg-primary" : "bg-muted",
                        )}
                      />
                    ))}
                  </div>
                  <p className="font-body text-xs text-muted-foreground">قدرت رمز: {strength.label}</p>
                </div>
              )}
              <Field id={`${formId}-reg-pw2`} label="تکرار رمز عبور" icon={<Lock className="h-4 w-4" />}>
                <Input
                  id={`${formId}-reg-pw2`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10"
                />
              </Field>
              {TURNSTILE_SITEKEY && (
                <div ref={registerTurnstileRef} />
              )}
              <Button type="submit" className="h-11 w-full font-semibold" disabled={loading || !passwordsMatch}>
                {loading ? (
                  <>
                    <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    در حال ثبت‌نام…
                  </>
                ) : (
                  "ایجاد حساب"
                )}
              </Button>
            </form>
          )}

          {mode === "forgot" && (
            <div className="space-y-4">
              {forgotSent ? (
                <p className="font-body text-sm" role="status">
                  اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی ارسال می‌شود.
                </p>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4" noValidate>
                  <Field id={`${formId}-forgot-email`} label="آدرس ایمیل" icon={<Mail className="h-4 w-4" />}>
                    <Input
                      ref={firstFieldRef}
                      id={`${formId}-forgot-email`}
                      type="email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      disabled={loading}
                      className="h-11 ps-10"
                    />
                  </Field>
                  <Button type="submit" className="h-11 w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        در حال ارسال…
                      </>
                    ) : (
                      "ارسال لینک بازیابی"
                    )}
                  </Button>
                </form>
              )}
              <button type="button" className="w-full font-body text-sm text-primary" onClick={() => switchMode("login")}>
                بازگشت به ورود
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
