"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthDeepLinkFallback from "@/components/auth/AuthDeepLinkFallback";
import { AuthPageSkeleton } from "@/components/Skeletons";

/**
 * Deep-link /login still works for bookmarks and E2E.
 * The global AuthModal opens over this fallback; if the visitor closes it,
 * the card offers a clear way back into the flow.
 */
function LoginDeepLink() {
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "/";

  return <AuthDeepLinkFallback mode="login" returnTo={returnTo} />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton title="ورود" />}>
      <LoginDeepLink />
    </Suspense>
  );
}
