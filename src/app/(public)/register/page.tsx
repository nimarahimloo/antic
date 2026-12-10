"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthDeepLinkFallback from "@/components/auth/AuthDeepLinkFallback";
import { AuthPageSkeleton } from "@/components/Skeletons";

function RegisterDeepLink() {
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "/";

  return <AuthDeepLinkFallback mode="register" returnTo={returnTo} />;
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton title="ثبت‌نام" />}>
      <RegisterDeepLink />
    </Suspense>
  );
}
