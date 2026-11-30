"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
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
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  UserPlus,
  KeyRound,
  ArrowRight,
  Check,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AuthModalMode = "login" | "register" | "forgot";

export interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: AuthModalMode;
  onSuccess?: (role?: string) => void;
  returnTo?: string;
  softClose?: boolean;
}

function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ["ضعیف", "قابل قبول", "خوب", "قوی", "عالی"];
  return { score, label: labels[Math.min(score, 4)] };
}

export function AuthModal({
  open,
  onOpenChange,
  mode: initialMode = "login",
  onSuccess,
  returnTo = "/",
  softClose = true,
}: AuthModalProps) {
  const router = useRouter();
  const { login, register, isAuthenticated } = useAuth();
  const formId = useId();
  const errorId = `${formId}-error`;
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError("");
      setForgotSent(false);
      setPassword("");
      setPasswordConfirm("");
      setShowPassword(false);
      const t = window.setTimeout(() => firstFieldRef.current?.focus(), 50);
      return () => window.clearTimeout(t);
    }
  }, [open, initialMode]);

  const strength = passwordStrength(password);
  const passwordsMatch =
    passwordConfirm.length === 0 || password === passwordConfirm;

  const titles: Record<
    AuthModalMode,
    { title: string; description: string; icon: typeof LogIn }
  > = {
    login: {
      title: "ورود به حساب",
      description: "برای پیگیری سفارش‌ها و پنل کاربری وارد شوید",
      icon: LogIn,
    },
    register: {
      title: "ایجاد حساب کاربری",
      description: "عضویت سریع برای سفارش و ذخیره آدرس‌ها",
      icon: UserPlus,
    },
    forgot: {
      title: "بازیابی رمز عبور",
      description: "لینک امن بازیابی به ایمیل شما ارسال می‌شود",
      icon: KeyRound,
    },
  };

  const ModeIcon = titles[mode].icon;

  const finishSuccess = (role?: string) => {
    onOpenChange(false);
    onSuccess?.(role);
    const dest = role === "admin" ? "/admin" : returnTo || "/";
    window.location.assign(dest);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await login(identifier.trim(), password);
      const role =
        (res as { user?: { role?: string } })?.user?.role ??
        (typeof res === "object" && res && "role" in res
          ? (res as { role?: string }).role
          : undefined);
      finishSuccess(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود");
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("رمز عبور باید حداقل ۶ کاراکتر باشد");
      return;
    }
    if (password !== passwordConfirm) {
      setError("تکرار رمز عبور با رمز واردشده یکسان نیست");
      return;
    }
    setLoading(true);
    try {
      const res = await register(identifier.trim(), password, fullName.trim());
      const role =
        (res as { user?: { role?: string } })?.user?.role ?? "user";
      finishSuccess(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت‌نام ناموفق بود");
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.auth.requestPasswordReset(identifier.trim());
    } catch (err) {
      console.error("Forgot password failed:", apiErrorMessage(err));
    } finally {
      setLoading(false);
      setForgotSent(true);
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      if (!softClose && !isAuthenticated) {
        router.push(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      }
      onOpenChange(false);
    } else {
      onOpenChange(true);
    }
  };

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError("");
    setForgotSent(false);
    setPassword("");
    setPasswordConfirm("");
    window.setTimeout(() => firstFieldRef.current?.focus(), 30);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden border-secondary/50 bg-card p-0 shadow-2xl",
          "sm:max-w-[440px] rounded-2xl",
        )}
        dir="rtl"
        aria-labelledby={`${formId}-title`}
        aria-describedby={`${formId}-desc`}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          firstFieldRef.current?.focus();
        }}
      >
        <DialogHeader className="space-y-2 border-b border-secondary/40 bg-gradient-to-l from-primary/[0.07] via-transparent to-transparent px-6 pb-5 pt-6 text-right">
          <div className="flex items-start gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"
              aria-hidden="true"
            >
              <ModeIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <DialogTitle
                id={`${formId}-title`}
                className="font-display text-lg font-bold leading-snug text-foreground"
              >
                {titles[mode].title}
              </DialogTitle>
              <DialogDescription
                id={`${formId}-desc`}
                className="font-body text-sm leading-relaxed text-muted-foreground"
              >
                {titles[mode].description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {mode !== "forgot" && (
          <div
            role="tablist"
            aria-label="انتخاب نوع حساب"
            className="grid grid-cols-2 gap-1 border-b border-secondary/40 bg-secondary/25 p-1.5"
          >
            <button
              type="button"
              role="tab"
              id={`${formId}-tab-login`}
              aria-selected={mode === "login"}
              aria-controls={`${formId}-panel-login`}
              tabIndex={mode === "login" ? 0 : -1}
              onClick={() => switchMode("login")}
              className={cn(
                "rounded-lg py-2.5 font-body text-sm font-semibold transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                mode === "login"
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              ورود
            </button>
            <button
              type="button"
              role="tab"
              id={`${formId}-tab-register`}
              aria-selected={mode === "register"}
              aria-controls={`${formId}-panel-register`}
              tabIndex={mode === "register" ? 0 : -1}
              onClick={() => switchMode("register")}
              className={cn(
                "rounded-lg py-2.5 font-body text-sm font-semibold transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                mode === "register"
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              ثبت‌نام
            </button>
          </div>
        )}

        <div className="px-6 py-5">
          <div
            id={errorId}
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
            className={cn(
              "mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 font-body text-sm text-destructive",
              !error && "hidden",
            )}
          >
            {error}
          </div>

          {mode === "login" && (
            <form
              id={`${formId}-panel-login`}
              role="tabpanel"
              aria-labelledby={`${formId}-tab-login`}
              onSubmit={handleLogin}
              className="space-y-4"
              noValidate
            >
              <Field
                id={`${formId}-id`}
                label="ایمیل یا شماره موبایل"
                icon={<Mail className="h-4 w-4" aria-hidden="true" />}
              >
                <Input
                  ref={firstFieldRef}
                  id={`${formId}-id`}
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com یا ۰۹۱۲…"
                  required
                  disabled={loading}
                  aria-required="true"
                  aria-invalid={!!error}
                  aria-describedby={error ? errorId : undefined}
                  className="h-11 pr-10"
                />
              </Field>

              <Field
                id={`${formId}-pw`}
                label="رمز عبور"
                icon={<Lock className="h-4 w-4" aria-hidden="true" />}
                trailing={
                  <button
                    type="button"
                    className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              >
                <Input
                  id={`${formId}-pw`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  aria-required="true"
                  className="h-11 pl-10 pr-10"
                />
              </Field>

              <div className="flex justify-end">
                <button
                  type="button"
                  className="rounded-md font-body text-xs font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  onClick={() => switchMode("forgot")}
                >
                  رمز عبور را فراموش کرده‌اید؟
                </button>
              </div>

              <Button type="submit" className="h-11 w-full font-semibold" disabled={loading} aria-busy={loading}>
                {loading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    در حال ورود…
                  </>
                ) : (
                  "ورود"
                )}
              </Button>
            </form>
          )}

          {mode === "register" && (
            <form
              id={`${formId}-panel-register`}
              role="tabpanel"
              aria-labelledby={`${formId}-tab-register`}
              onSubmit={handleRegister}
              className="space-y-4"
              noValidate
            >
              <Field id={`${formId}-name`} label="نام و نام خانوادگی">
                <Input
                  ref={firstFieldRef}
                  id={`${formId}-name`}
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: سارا محمدی"
                  required
                  disabled={loading}
                  aria-required="true"
                  className="h-11"
                />
              </Field>

              <Field
                id={`${formId}-reg-email`}
                label="ایمیل"
                icon={<Mail className="h-4 w-4" aria-hidden="true" />}
              >
                <Input
                  id={`${formId}-reg-email`}
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com"
                  required
                  disabled={loading}
                  aria-required="true"
                  className="h-11 pr-10"
                />
              </Field>

              <Field
                id={`${formId}-reg-pw`}
                label="رمز عبور"
                icon={<Lock className="h-4 w-4" aria-hidden="true" />}
                trailing={
                  <button
                    type="button"
                    className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              >
                <Input
                  id={`${formId}-reg-pw`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="حداقل ۶ کاراکتر"
                  required
                  minLength={6}
                  disabled={loading}
                  aria-required="true"
                  aria-describedby={`${formId}-strength`}
                  className="h-11 pl-10 pr-10"
                />
              </Field>

              {password.length > 0 && (
                <div id={`${formId}-strength`} className="space-y-1.5" aria-live="polite">
                  <div
                    className="flex gap-1"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={4}
                    aria-valuenow={strength.score}
                    aria-label={`قدرت رمز: ${strength.label}`}
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className={cn(
                          "h-1.5 flex-1 rounded-full transition-colors",
                          i < strength.score ? "bg-primary" : "bg-secondary",
                        )}
                      />
                    ))}
                  </div>
                  <p className="font-body text-[11px] text-muted-foreground">
                    قدرت رمز: {strength.label}
                  </p>
                </div>
              )}

              <Field
                id={`${formId}-reg-pw2`}
                label="تکرار رمز عبور"
                icon={<Lock className="h-4 w-4" aria-hidden="true" />}
                trailing={
                  passwordConfirm.length > 0 ? (
                    passwordsMatch ? (
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <X className="h-4 w-4 text-destructive" aria-hidden="true" />
                    )
                  ) : undefined
                }
              >
                <Input
                  id={`${formId}-reg-pw2`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="همان رمز را دوباره وارد کنید"
                  required
                  minLength={6}
                  disabled={loading}
                  aria-required="true"
                  aria-invalid={!passwordsMatch}
                  aria-describedby={
                    !passwordsMatch ? `${formId}-pw-mismatch` : undefined
                  }
                  className={cn(
                    "h-11 pl-10 pr-10",
                    !passwordsMatch &&
                      "border-destructive focus-visible:ring-destructive",
                  )}
                />
              </Field>
              {!passwordsMatch && (
                <p
                  id={`${formId}-pw-mismatch`}
                  className="font-body text-xs text-destructive"
                  role="status"
                >
                  رمزها یکسان نیستند
                </p>
              )}

              <Button
                type="submit"
                className="h-11 w-full font-semibold"
                disabled={loading || !passwordsMatch}
                aria-busy={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    در حال ثبت‌نام…
                  </>
                ) : (
                  "ایجاد حساب"
                )}
              </Button>
            </form>
          )}

          {mode === "forgot" && (
            <div className="space-y-4" role="region" aria-label="بازیابی رمز عبور">
              {forgotSent ? (
                <div
                  className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-5 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <Mail className="mx-auto mb-2 h-8 w-8 text-primary" aria-hidden="true" />
                  <p className="font-body text-sm leading-relaxed text-foreground">
                    اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی به‌زودی ارسال می‌شود.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4" noValidate>
                  <Field
                    id={`${formId}-forgot-email`}
                    label="آدرس ایمیل"
                    icon={<Mail className="h-4 w-4" aria-hidden="true" />}
                  >
                    <Input
                      ref={firstFieldRef}
                      id={`${formId}-forgot-email`}
                      type="email"
                      autoComplete="email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="example@mail.com"
                      required
                      disabled={loading}
                      aria-required="true"
                      className="h-11 pr-10"
                    />
                  </Field>
                  <Button type="submit" className="h-11 w-full font-semibold" disabled={loading} aria-busy={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        در حال ارسال…
                      </>
                    ) : (
                      "ارسال لینک بازیابی"
                    )}
                  </Button>
                </form>
              )}

              <button
                type="button"
                className="flex w-full items-center justify-center gap-1 rounded-md font-body text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onClick={() => switchMode("login")}
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                بازگشت به ورود
              </button>
            </div>
          )}
        </div>

        {mode !== "forgot" && (
          <div className="border-t border-secondary/40 bg-secondary/10 px-6 py-3 text-center">
            <p className="font-body text-xs leading-relaxed text-muted-foreground">
              ورود و ثبت‌نام فقط با ایمیل و رمز عبور انجام می‌شود.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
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
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-body text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        {icon && (
          <span
            className="pointer-events-none absolute right-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
        {children}
        {trailing && (
          <span className="absolute left-3 top-1/2 z-10 -translate-y-1/2">{trailing}</span>
        )}
      </div>
    </div>
  );
}
