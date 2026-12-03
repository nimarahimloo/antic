"use client";

import { ReactNode, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/lib/AuthContext";
import { useSmoothScroll } from "@/hooks/useSmoothScroll";
import { PWARegistration } from "@/components/PWARegistration";
import { WebMCPRegistration } from "@/components/WebMCPRegistration";
import { AuthModalHost } from "@/components/auth/AuthModalHost";
import { NavigationProgress } from "@/components/motion/NavigationProgress";
import { installDiagnosticReporter } from "@/lib/diagnosticReporter";

function DiagnosticReporter() {
  useEffect(() => installDiagnosticReporter(), []);
  return null;
}

function SmoothScrollProvider({ children }: { children: ReactNode }) {
  useSmoothScroll();
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SmoothScrollProvider>
        <DiagnosticReporter />
        {children}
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
