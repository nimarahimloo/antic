"use client";

export const runtime = 'edge';

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { openAuthModal } from "@/components/auth/AuthModalHost";
import { AuthPageSkeleton } from "@/components/Skeletons";

function RegisterDeepLink() {
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "/";

  useEffect(() => {
    openAuthModal("register", returnTo);
  }, [returnTo]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background px-5">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        <p className="font-body text-sm text-muted-foreground">در حال باز کردن ثبت‌نام…</p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton title="ثبت‌نام" />}>
      <RegisterDeepLink />
    </Suspense>
  );
}
