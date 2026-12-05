"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AuthModal, type AuthModalMode } from "@/components/auth/AuthModal";
import { useAuth } from "@/lib/AuthContext";

type AuthModalRequest = {
  mode: AuthModalMode;
  returnTo: string;
  softClose: boolean;
};

/**
 * Global host for the auth modal.
 * - Opens from Header via custom event `antic:auth-modal`
 * - Opens from ?auth=login|register|forgot query
 * - Opens when AuthContext requests re-login (token expiry)
 */
export function AuthModalHost() {
  const { showLoginModal, closeLoginModal } = useAuth();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const [eventRequest, setEventRequest] = useState<AuthModalRequest | null>(null);
  const [dismissedRouteKey, setDismissedRouteKey] = useState<string | null>(null);

  const queryMode = searchParams.get("auth");
  const routeMode: AuthModalMode | null =
    pathname === "/login"
      ? "login"
      : pathname === "/register"
        ? "register"
        : pathname === "/forgot-password"
          ? "forgot"
          : null;
  const modeFromQuery: AuthModalMode | null =
    queryMode === "login" || queryMode === "register" || queryMode === "forgot"
      ? queryMode
      : null;
  const authMode = modeFromQuery || routeMode;
  const routeRequest = authMode
    ? {
        key: `${pathname}:${authMode}`,
        request: {
          mode: authMode,
          returnTo: searchParams.get("returnTo") || (routeMode ? "/" : pathname || "/"),
          softClose: true,
        },
      }
    : null;
  const contextRequest: AuthModalRequest | null = showLoginModal
    ? { mode: "login", returnTo: pathname || "/admin", softClose: false }
    : null;
  const activeRequest =
    eventRequest ??
    contextRequest ??
    (routeRequest && routeRequest.key !== dismissedRouteKey ? routeRequest.request : null);

  // Custom events are an external source of modal requests, so this effect only
  // manages the subscription; request state changes in the event handler.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: AuthModalMode; returnTo?: string }>).detail || {};
      setEventRequest({
        mode: detail.mode || "login",
        returnTo: detail.returnTo || pathname || "/",
        softClose: true,
      });
    };
    window.addEventListener("antic:auth-modal", handler);
    return () => window.removeEventListener("antic:auth-modal", handler);
  }, [pathname]);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setEventRequest(activeRequest ?? { mode: "login", returnTo: pathname || "/", softClose: true });
      setDismissedRouteKey(null);
      return;
    }

    setEventRequest(null);
    if (routeRequest) setDismissedRouteKey(routeRequest.key);
    closeLoginModal();

    // Strip ?auth= from URL without full reload.
    if (searchParams.get("auth")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("auth");
      const q = params.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    }
  };

  return (
    <AuthModal
      open={Boolean(activeRequest)}
      onOpenChange={handleOpenChange}
      mode={activeRequest?.mode ?? "login"}
      returnTo={activeRequest?.returnTo ?? "/"}
      softClose={activeRequest?.softClose ?? true}
    />
  );
}

/** Helper for any client component to open the auth modal */
export function openAuthModal(mode: AuthModalMode = "login", returnTo?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("antic:auth-modal", {
      detail: { mode, returnTo: returnTo || window.location.pathname },
    }),
  );
}
