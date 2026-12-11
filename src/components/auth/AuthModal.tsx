"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { api } from "@/api";
import { errorInfo } from "@/lib/apiError";
import { canonicalizeReturnTo } from "@/lib/authReturnTo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  FieldError,
  FieldErrorSummary,
  describedBy,
  useFocusSignal,
  type FieldErrorItem,
} from "@/components/ui/field-error";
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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorNonce, setErrorNonce] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  useFocusSignal(summaryRef, errorNonce);
  const [forgotSent, setForgotSent] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => firstFieldRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open]);

  const strength = passwordStrength(password);
  const passwordsMismatch = passwordConfirm.length > 0 && password !== passwordConfirm;
  const confirmErrorText =
    fieldErrors.passwordConfirm ||
    (passwordsMismatch ? "تکرار رمز عبور با رمز واردشده یکسان نیست" : "");

  const fieldIdFor = (key: string): string => {
    switch (key) {
      case "name":
        return `${formId}-name`;
      case "password":
        return mode === "register" ? `${formId}-reg-pw` : `${formId}-pw`;
      case "passwordConfirm":
        return `${formId}-reg-pw2`;
      case "email":
        return mode === "forgot"
          ? `${formId}-forgot-email`
          : mode === "register"
            ? `${formId}-reg-email`
            : `${formId}-email`;
      default:
        return key;
    }
  };
  const fieldLabelFor: Record<string, string> = {
    name: "نام و نام خانوادگی",
    email: "ایمیل",
    password: "رمز عبور",
    passwordConfirm: "تکرار رمز عبور",
  };
  const summaryItems: FieldErrorItem[] = Object.entries(fieldErrors)
    .filter(([, message]) => Boolean(message))
    .map(([key, message]) => ({
      fieldId: fieldIdFor(key),
      message: `${fieldLabelFor[key] ?? key}: ${message}`,
    }));

  const failWithFieldErrors = (errs: Record<string, string>) => {
    setFieldErrors(errs);
    setError("");
    setErrorNonce((n) => n + 1);
  };
  const failWithMessage = (msg: string) => {
    setFieldErrors({});
    setError(msg);
    setErrorNonce((n) => n + 1);
  };

  const switchMode = (next: AuthModalMode) => {
    setModeSelection({ initialMode, mode: next });
    setError("");
    setFieldErrors({});
    setForgotSent(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setModeSelection(null);
    setError("");
    setFieldErrors({});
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!identifier.trim()) errs.email = "ایمیل را وارد کنید";
    if (!password) errs.password = "رمز عبور را وارد کنید";
    if (Object.keys(errs).length > 0) {
      failWithFieldErrors(errs);
      return;
    }
    setLoading(true);
    setFieldErrors({});
    setError("");
    try {
      const res = await login(identifier.trim(), password);
      afterAuth((res as { user?: { role?: string } })?.user?.role);
    } catch (err) {
      const info = errorInfo(err);
      failWithMessage(
        info.status === 401
          ? "ایمیل یا رمز عبور درست نیست؛ دوباره تلاش کنید یا از «رمز عبور را فراموش کرده‌اید؟» استفاده کنید."
          : info.message,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.name = "نام و نام خانوادگی را وارد کنید";
    if (!identifier.trim()) errs.email = "ایمیل را وارد کنید";
    if (password.length < 6) errs.password = "رمز عبور باید حداقل ۶ کاراکتر باشد";
    if (password !== passwordConfirm) {
      errs.passwordConfirm = "تکرار رمز عبور با رمز واردشده یکسان نیست";
    }
    if (Object.keys(errs).length > 0) {
      failWithFieldErrors(errs);
      return;
    }
    setLoading(true);
    setFieldErrors({});
    setError("");
    try {
      await register(identifier.trim(), password, fullName.trim());
      afterAuth();
    } catch (err) {
      const info = errorInfo(err);
      failWithMessage(
        info.status === 409
          ? "حسابی با این ایمیل وجود دارد؛ وارد شوید یا با ایمیل دیگری ثبت‌نام کنید."
          : info.message,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = identifier.trim();
    if (!email) {
      failWithFieldErrors({ email: "آدرس ایمیل را وارد کنید" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      failWithFieldErrors({ email: "آدرس ایمیل معتبر نیست؛ مثلاً name@example.com" });
      return;
    }
    setLoading(true);
    setFieldErrors({});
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
        <DialogHeader className="border-b border-border px-6 py-5 pe-14 text-right sm:text-right">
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
          {error || summaryItems.length > 0 ? (
            <FieldErrorSummary
              ref={summaryRef}
              message={error || undefined}
              title={summaryItems.length ? undefined : "عملیات انجام نشد"}
              items={summaryItems}
            />
          ) : null}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <Field id={`${formId}-email`} label="ایمیل" icon={<Mail className="h-4 w-4" />}>
                <Input
                  ref={firstFieldRef}
                  id={`${formId}-email`}
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  disabled={loading}
                  placeholder="name@example.com"
                  className="h-11 ps-10"
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={describedBy(fieldErrors.email ? `${formId}-email-error` : undefined)}
                />
              </Field>
              {fieldErrors.email ? (
                <FieldError id={`${formId}-email-error`}>{fieldErrors.email}</FieldError>
              ) : null}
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
                    className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              >
                <Input
                  id={`${formId}-pw`}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10 pe-10"
                  aria-invalid={fieldErrors.password ? true : undefined}
                  aria-describedby={describedBy(fieldErrors.password ? `${formId}-pw-error` : undefined)}
                />
              </Field>
              {fieldErrors.password ? (
                <FieldError id={`${formId}-pw-error`}>{fieldErrors.password}</FieldError>
              ) : null}
              <div className="flex justify-start">
                <button type="button" className="font-body text-xs font-semibold text-primary" onClick={() => switchMode("forgot")}>
                  رمز عبور را فراموش کرده‌اید؟
                </button>
              </div>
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
                  name="fullName"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10"
                  aria-invalid={fieldErrors.name ? true : undefined}
                  aria-describedby={describedBy(fieldErrors.name ? `${formId}-name-error` : undefined)}
                />
              </Field>
              {fieldErrors.name ? (
                <FieldError id={`${formId}-name-error`}>{fieldErrors.name}</FieldError>
              ) : null}
              <Field id={`${formId}-reg-email`} label="ایمیل" icon={<Mail className="h-4 w-4" />}>
                <Input
                  id={`${formId}-reg-email`}
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10"
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={describedBy(fieldErrors.email ? `${formId}-reg-email-error` : undefined)}
                />
              </Field>
              {fieldErrors.email ? (
                <FieldError id={`${formId}-reg-email-error`}>{fieldErrors.email}</FieldError>
              ) : null}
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
                    className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              >
                <Input
                  id={`${formId}-reg-pw`}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10 pe-10"
                  aria-invalid={fieldErrors.password ? true : undefined}
                  aria-describedby={describedBy(fieldErrors.password ? `${formId}-reg-pw-error` : undefined)}
                />
              </Field>
              {fieldErrors.password ? (
                <FieldError id={`${formId}-reg-pw-error`}>{fieldErrors.password}</FieldError>
              ) : null}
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
                  name="passwordConfirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 ps-10"
                  aria-invalid={confirmErrorText ? true : undefined}
                  aria-describedby={describedBy(confirmErrorText ? `${formId}-reg-pw2-error` : undefined)}
                />
              </Field>
              {confirmErrorText ? (
                <FieldError id={`${formId}-reg-pw2-error`}>{confirmErrorText}</FieldError>
              ) : null}
              <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>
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
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      disabled={loading}
                      className="h-11 ps-10"
                      aria-invalid={fieldErrors.email ? true : undefined}
                      aria-describedby={describedBy(
                        fieldErrors.email ? `${formId}-forgot-email-error` : undefined,
                      )}
                    />
                  </Field>
                  {fieldErrors.email ? (
                    <FieldError id={`${formId}-forgot-email-error`}>{fieldErrors.email}</FieldError>
                  ) : null}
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
