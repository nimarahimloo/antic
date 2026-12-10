"use client";

import Link from "next/link";
import { ArrowLeft, KeyRound, LogIn, UserPlus } from "lucide-react";
import { openAuthModal } from "@/components/auth/AuthModalHost";
import type { AuthModalMode } from "@/components/auth/AuthModal";

const COPY = {
  login: {
    icon: LogIn,
    title: "ورود به حساب",
    description: "برای ورود، پنجره ورود را باز کنید یا به صفحه اصلی برگردید.",
    action: "باز کردن پنجره ورود",
  },
  register: {
    icon: UserPlus,
    title: "ایجاد حساب کاربری",
    description: "برای ثبت‌نام، پنجره ثبت‌نام را باز کنید یا به صفحه اصلی برگردید.",
    action: "باز کردن پنجره ثبت‌نام",
  },
  forgot: {
    icon: KeyRound,
    title: "بازیابی رمز عبور",
    description: "برای بازیابی رمز، پنجره بازیابی را باز کنید یا به صفحه اصلی برگردید.",
    action: "باز کردن پنجره بازیابی",
  },
} satisfies Record<AuthModalMode, { icon: typeof LogIn; title: string; description: string; action: string }>;

export default function AuthDeepLinkFallback({
  mode,
  returnTo = "/",
}: {
  mode: AuthModalMode;
  returnTo?: string;
}) {
  const copy = COPY[mode];
  const Icon = copy.icon;

  return (
    <div className="ds-container flex min-h-[60vh] items-center justify-center py-16">
      <div className="ds-card w-full max-w-md p-6 text-center sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="ds-title mt-5 text-xl">{copy.title}</h1>
        <p className="mt-2 font-body text-sm leading-7 text-muted-foreground">
          {copy.description}
        </p>
        <button
          type="button"
          onClick={() => openAuthModal(mode, returnTo)}
          className="ds-btn ds-btn--primary mt-6 w-full"
        >
          {copy.action}
        </button>
        <Link href="/" className="ds-btn ds-btn--outline mt-2 w-full">
          بازگشت به خانه
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
