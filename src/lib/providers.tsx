"use client";

import { ReactNode, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import { useSmoothScroll } from "@/hooks/useSmoothScroll";
import { PWARegistration } from "@/components/PWARegistration";
import { WebMCPRegistration } from "@/components/WebMCPRegistration";
import { AuthModalHost } from "@/components/auth/AuthModalHost";
import { NavigationProgress } from "@/components/motion/NavigationProgress";

function AuthInitializer({ children }: { children: ReactNode }) {
  const { isLoadingAuth, isLoadingPublicSettings } = useAuth();

  // Only block on public settings — auth can hydrate in the background so
  // public pages are not stuck behind a full-screen spinner.
  if (isLoadingPublicSettings) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  // Soft indicator while auth resolves (does not block the tree)
  void isLoadingAuth;

  return <>{children}</>;
}

function SmoothScrollProvider({ children }: { children: ReactNode }) {
  useSmoothScroll();
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SmoothScrollProvider>
        <AuthInitializer>{children}</AuthInitializer>
        <Suspense fallback={null}>
          <AuthModalHost />
          <NavigationProgress />
        </Suspense>
        <PWARegistration />
        <WebMCPRegistration />
        <Toaster />
      </SmoothScrollProvider>
    </AuthProvider>
  );
}
