"use client";

import { Suspense } from "react";
import AuthDeepLinkFallback from "@/components/auth/AuthDeepLinkFallback";
import { AuthPageSkeleton } from "@/components/Skeletons";

function ForgotDeepLink() {
  return <AuthDeepLinkFallback mode="forgot" />;
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton title="بازیابی رمز عبور" />}>
      <ForgotDeepLink />
    </Suspense>
  );
}
