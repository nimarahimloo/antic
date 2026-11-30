"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AuthModal, type AuthModalMode } from "@/components/auth/AuthModal";
import { useAuth } from "@/lib/AuthContext";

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

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthModalMode>("login");
  const [returnTo, setReturnTo] = useState("/");
  const [softClose, setSoftClose] = useState(true);

  const openModal = useCallback(
    (nextMode: AuthModalMode = "login", nextReturnTo = "/", soft = true) => {
      setMode(nextMode);
      setReturnTo(nextReturnTo);
      setSoftClose(soft);
      setOpen(true);
    },
    [],
  );

  // Deep-link routes and query strings both open the shared auth dialog.
  // Route handling is intentionally owned here rather than relying only on a
  // custom event from the page: the page effect can run before this host has
  // registered its event listener during initial hydration.
  useEffect(() => {
    const queryMode = searchParams.get("auth");
    const routeMode: AuthModalMode | null =
      pathname === "/login"
        ? "login"
        : pathname === "/register"
          ? "register"
          : pathname === "/forgot-password"
            ? "forgot"
            : null;
    const modeFromQuery =
      queryMode === "login" || queryMode === "register" || queryMode === "forgot"
        ? queryMode
        : null;
    const auth = modeFromQuery || routeMode;

    if (auth) {
      const rt = searchParams.get("returnTo") || (routeMode ? "/" : pathname || "/");
      openModal(auth, rt, true);
    }
  }, [searchParams, pathname, openModal]);

  // Token-expiry modal from AuthContext
  useEffect(() => {
    if (showLoginModal) {
      openModal("login", pathname || "/admin", false);
    }
  }, [showLoginModal, pathname, openModal]);

  // Custom event from Header / any component
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: AuthModalMode; returnTo?: string }>).detail || {};
      openModal(detail.mode || "login", detail.returnTo || pathname || "/", true);
    };
    window.addEventListener("antic:auth-modal", handler);
    return () => window.removeEventListener("antic:auth-modal", handler);
  }, [openModal, pathname]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      closeLoginModal();
      // Strip ?auth= from URL without full reload
      if (searchParams.get("auth")) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("auth");
        const q = params.toString();
        router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
      }
    }
  };

  return (
    <AuthModal
      open={open}
      onOpenChange={handleOpenChange}
      mode={mode}
      returnTo={returnTo}
      softClose={softClose}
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
