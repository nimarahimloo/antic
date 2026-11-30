"use client";

import { useEffect, useId, useState } from "react";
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
    }
  }, [open, initialMode]);

  const strength = passwordStrength(password);

  const titles: Record<AuthModalMode, { title: string; description: string }> = {
    login: {
      title: "ورود به حساب",
      description: "برای پیگیری سفارش‌ها و پنل کاربری وارد شوید",
    },
    register: {
      title: "ایجاد حساب کاربری",
      description: "عضویت سریع برای سفارش و ذخیره آدرس‌ها",
    },
    forgot: {
      title: "بازیابی رمز عبور",
      description: "لینک امن بازیابی به ایمیل شما ارسال می‌شود",
    },
  };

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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden border-secondary/60 bg-card p-0 shadow-2xl",
          "sm:max-w-[420px]",
        )}
        dir="rtl"
      >
        <DialogHeader className="space-y-1 border-b border-secondary/40 bg-gradient-to-l from-primary/5 to-transparent px-6 pb-4 pt-6 text-right">
          <DialogTitle className="flex items-center gap-2 font-display text-lg text-foreground">
            {mode === "login" && <LogIn className="h-5 w-5 text-primary" />}
            {mode === "register" && <UserPlus className="h-5 w-5 text-primary" />}
            {mode === "forgot" && <KeyRound className="h-5 w-5 text-primary" />}
            {titles[mode].title}
          </DialogTitle>
          <DialogDescription className="font-body text-sm text-muted-foreground">
            {titles[mode].description}
          </DialogDescription>
        </DialogHeader>

        {mode !== "forgot" && (
          <div className="grid grid-cols-2 gap-1 border-b border-secondary/40 bg-secondary/20 p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={cn(
                "rounded-lg py-2.5 font-body text-sm font-semibold transition-colors",
                mode === "login"
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              ورود
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={cn(
                "rounded-lg py-2.5 font-body text-sm font-semibold transition-colors",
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
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 font-body text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {mode === "login" && (
            <form id={`${formId}-login`} onSubmit={handleLogin} className="space-y-4">
              <Field id={`${formId}-id`} label="ایمیل یا شماره موبایل" icon={<Mail className="h-4 w-4" />}>
                <Input
                  id={`${formId}-id`}
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com یا ۰۹۱۲…"
                  required
                  disabled={loading}
                  className="h-11 pr-10"
                />
              </Field>

              <Field
                id={`${formId}-pw`}
                label="رمز عبور"
                icon={<Lock className="h-4 w-4" />}
                trailing={
                  <button
                    type="button"
                    tabIndex={-1}
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "مخفی کردن رمز" : "نمایش رمز"}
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
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className="h-11 pr-10 pl-10"
                />
              </Field>

              <div className="flex justify-end">
                <button
                  type="button"
                  className="font-body text-xs font-semibold text-primary hover:underline"
                  onClick={() => {
                    setMode("forgot");
                    setError("");
                    setForgotSent(false);
                  }}
                >
                  رمز عبور را فراموش کرده‌اید؟
                </button>
              </div>

              <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    در حال ورود…
                  </>
                ) : (
                  "ورود"
                )}
              </Button>
            </form>
          )}

          {mode === "register" && (
            <form id={`${formId}-register`} onSubmit={handleRegister} className="space-y-4">
              <Field id={`${formId}-name`} label="نام و نام خانوادگی">
                <Input
                  id={`${formId}-name`}
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: سارا محمدی"
                  required
                  disabled={loading}
                  className="h-11"
                />
              </Field>

              <Field id={`${formId}-reg-email`} label="ایمیل" icon={<Mail className="h-4 w-4" />}>
                <Input
                  id={`${formId}-reg-email`}
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com"
                  required
                  disabled={loading}
                  className="h-11 pr-10"
                />
              </Field>

              <Field
                id={`${formId}-reg-pw`}
                label="رمز عبور"
                icon={<Lock className="h-4 w-4" />}
                trailing={
                  <button
                    type="button"
                    tabIndex={-1}
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "مخفی کردن رمز" : "نمایش رمز"}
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
                  placeholder="حداقل ۶ کاراکتر"
                  required
                  minLength={6}
                  disabled={loading}
                  className="h-11 pr-10 pl-10"
                />
              </Field>

              {password.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className={cn(
                          "h-1 flex-1 rounded-full transition-colors",
                          i < strength.score ? "bg-primary" : "bg-secondary",
                        )}
                      />
                    ))}
                  </div>
                  <p className="font-body text-[11px] text-muted-foreground">قدرت رمز: {strength.label}</p>
                </div>
              )}

              <Field id={`${formId}-reg-pw2`} label="تکرار رمز عبور" icon={<Lock className="h-4 w-4" />}>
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
                  className={cn(
                    "h-11 pr-10",
                    passwordConfirm.length > 0 &&
                      passwordConfirm !== password &&
                      "border-destructive focus-visible:ring-destructive",
                  )}
                />
              </Field>

              <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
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
                <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-5 text-center">
                  <Mail className="mx-auto mb-2 h-8 w-8 text-primary" />
                  <p className="font-body text-sm leading-relaxed text-foreground">
                    اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی به‌زودی ارسال می‌شود.
                  </p>
                </div>
              ) : (
                <form id={`${formId}-forgot`} onSubmit={handleForgot} className="space-y-4">
                  <Field id={`${formId}-forgot-email`} label="آدرس ایمیل" icon={<Mail className="h-4 w-4" />}>
                    <Input
                      id={`${formId}-forgot-email`}
                      type="email"
                      autoComplete="email"
                      autoFocus
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="example@mail.com"
                      required
                      disabled={loading}
                      className="h-11 pr-10"
                    />
                  </Field>
                  <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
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
                className="flex w-full items-center justify-center gap-1 font-body text-sm font-semibold text-primary hover:underline"
                onClick={() => {
                  setMode("login");
                  setError("");
                  setForgotSent(false);
                }}
              >
                <ArrowRight className="h-3.5 w-3.5" />
                بازگشت به ورود
              </button>
            </div>
          )}
        </div>

        {mode !== "forgot" && (
          <div className="border-t border-secondary/40 bg-secondary/10 px-6 py-3 text-center">
            <p className="font-body text-xs text-muted-foreground">
              با ادامه، شرایط استفاده از پرده آنتیک را می‌پذیرید.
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
      <Label htmlFor={id} className="font-body text-xs text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute right-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground">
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
