"use client";

import React, { createContext, useState, useContext, useEffect, useCallback, ReactNode } from "react";
import { flushSync } from "react-dom";
import { api, AUTH_EVENT, clearToken, isApiError } from "@/api";

const AuthContext = createContext<AuthContextType | null>(null);
function isSameOriginUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

interface User {
  id: string;
  email: string | null;
  fullName: string;
  role: string;
  phone?: string;
  createdDate?: string;
}

function normalizeUser(data: unknown): User | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const id = typeof d.id === "string" ? d.id : null;
  const role = typeof d.role === "string" ? d.role : null;
  if (!id || !role) return null;
  const email = typeof d.email === "string" && d.email ? d.email : null;
  // A missing display name must never block an otherwise valid session
  // (e.g. legacy rows seeded without fullName) — fall back to the email
  // local-part, then a generic label.
  const rawName = [d.fullName, d.full_name, d.name].find(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  const fullName = rawName ?? email?.split("@")[0] ?? "کاربر";
  const phone = typeof d.phone === "string" ? d.phone : undefined;
  const createdDate = typeof d.createdDate === "string" ? d.createdDate : typeof d.created_date === "string" ? d.created_date : undefined;
  return { id, email, fullName, role, phone, createdDate };
}

function _isValidUser(data: unknown): data is User {
  return normalizeUser(data) !== null;
}

interface PublicSettings {
  id?: string;
  public_settings?: {
    logo_url?: string;
    logoUrl?: string;
    app_name?: string;
    locale?: string;
    page_heroes?: Record<string, { image?: string; eyebrow?: string; title?: string; description?: string }>;
    pageHeroes?: Record<string, { image?: string; eyebrow?: string; title?: string; description?: string }>;
    hero_slides?: Array<{ space?: string; title?: string; subtitle?: string; image?: string }>;
    heroSlides?: Array<{ space?: string; title?: string; subtitle?: string; image?: string }>;
    /** Homepage texture/colour cards, keyed by fabric slug (independent of categories). */
    harmony_backgrounds?: Record<string, string>;
  };
}

function normalizePublicSettings(data: unknown): PublicSettings | null {
  if (!data || typeof data !== "object") return null;
  const settings = data as PublicSettings;
  const ps = settings.public_settings;
  if (!ps || typeof ps !== "object") return settings;
  return settings;
}

type AuthError = { type: string; message: string } | null;

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  isLoadingPublicSettings: boolean;
  authError: AuthError;
  appPublicSettings: PublicSettings | null;
  authChecked: boolean;
  login: (email: string, password: string) => Promise<unknown>;
  register: (email: string, password: string, fullName: string) => Promise<unknown>;
  logout: (shouldRedirect?: boolean) => Promise<void>;
  navigateToLogin: (returnUrl?: string) => void;
  initializeAuth: () => Promise<void>;
  isLoggingIn: boolean;
  isRegistering: boolean;
  showLoginModal: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState<AuthError>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState<PublicSettings | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  /** Tracks whether we had a session so AUTH_EVENT can distinguish guest vs expired session. */
  const wasAuthenticatedRef = React.useRef(false);

  const navigateToLogin = useCallback(
    (returnUrl?: string) => {
      const validated = returnUrl && isSameOriginUrl(returnUrl) ? returnUrl : undefined;
      api.auth.redirectToLogin(validated);
    },
    [],
  );

  const openLoginModal = useCallback(() => {
    setShowLoginModal(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setShowLoginModal(false);
  }, []);

  const initializeAuth = useCallback(async () => {
    setIsLoadingAuth(true);
    setIsLoadingPublicSettings(true);
    setAuthError(null);

    try {
      // These requests are independent. Start them together so public pages do
      // not wait for the settings response before probing the current session.
      const settingsRequest = api.app.getPublicSettings();

      // The canonical session cookie is HTTP-only. The backend also writes a
      // readable, non-sensitive hint cookie so guests do not make a doomed
      // /auth/me request on every page. api.auth.me still handles expired tokens.
      const hasSessionHint =
        typeof document !== "undefined" &&
        document.cookie
          .split("; ")
          .some((cookie) => cookie.startsWith("antic_session="));

      const authRequest: Promise<unknown> | null = hasSessionHint ? api.auth.me() : null;

      try {
        const settings = await settingsRequest;
        setAppPublicSettings(normalizePublicSettings(settings));
      } catch {
        setAppPublicSettings({
          id: "antic",
          public_settings: { app_name: "پرده آنتیک", locale: "fa" },
        });
      }

      // Probe /auth/me with credentials:include so httpOnly cookie sessions work.
      // api.auth.me uses suppressAuthEvent — guest 401 must not redirect public pages.
      if (authRequest) {
        try {
          const currentUser = await authRequest;
          const nextUser = normalizeUser(currentUser);
          if (nextUser) {
            setUser(nextUser);
            setIsAuthenticated(true);
            wasAuthenticatedRef.current = true;
          } else {
            clearToken();
            setUser(null);
            setIsAuthenticated(false);
            wasAuthenticatedRef.current = false;
          }
        } catch (error) {
          if (isApiError(error) && error.isAuthError) {
            clearToken();
            setUser(null);
            setIsAuthenticated(false);
            wasAuthenticatedRef.current = false;
          } else {
            setUser(null);
            setIsAuthenticated(false);
            wasAuthenticatedRef.current = false;
          }
        }
      }

      setIsLoadingAuth(false);
      setAuthChecked(true);
    } catch (error) {
      setAuthError({
        type: "initialization_failed",
        message: error instanceof Error ? error.message : "Failed to initialize auth",
      });
      setIsLoadingAuth(false);
      setIsLoadingPublicSettings(false);
      setAuthChecked(true);
    } finally {
      setIsLoadingPublicSettings(false);
    }
  }, []);

  const initializeAuthRef = React.useRef(initializeAuth);

  useEffect(() => {
    (async () => {
      initializeAuthRef.current();
    })();
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      const path = typeof window !== "undefined" ? window.location.pathname : "";
      const hadSession = wasAuthenticatedRef.current;

      clearToken();
      setUser(null);
      setIsAuthenticated(false);
      wasAuthenticatedRef.current = false;
      setAuthChecked(true);

      // Admin shell: soft modal, do not bounce the whole app.
      if (path.startsWith("/admin")) {
        setShowLoginModal(true);
        return;
      }

      // Only redirect when a real session expired mid-navigation — never for guests.
      if (hadSession) {
        navigateToLogin();
      }
    };
    window.addEventListener(AUTH_EVENT, onUnauthorized);
    return () => {
      window.removeEventListener(AUTH_EVENT, onUnauthorized);
    };
  }, [navigateToLogin]);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const res = await api.auth.login(email, password);
      const userData = res && typeof res === "object" && "user" in res ? (res as { user: unknown }).user : res;
      const nextUser = normalizeUser(userData);
      if (!nextUser) throw new Error("Invalid user data from server");
      flushSync(() => {
        setUser(nextUser);
        setIsAuthenticated(true);
        wasAuthenticatedRef.current = true;
        setAuthChecked(true);
        setIsLoadingAuth(false);
      });
      return res;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      setAuthError({ type: "login_failed", message: err.message });
      throw error;
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  const register = useCallback(async (email: string, password: string, fullName: string) => {
    setIsRegistering(true);
    setAuthError(null);
    try {
      const res = await api.auth.register(email, password, fullName);
      const userData = res && typeof res === "object" && "user" in res ? (res as { user: unknown }).user : res;
      const nextUser = normalizeUser(userData);
      if (!nextUser) throw new Error("Invalid user data from server");
      flushSync(() => {
        setUser(nextUser);
        setIsAuthenticated(true);
        wasAuthenticatedRef.current = true;
        setAuthChecked(true);
        setIsLoadingAuth(false);
      });
      return res;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      setAuthError({ type: "register_failed", message: err.message });
      throw error;
    } finally {
      setIsRegistering(false);
    }
  }, []);

  const logout = useCallback(async (shouldRedirect = true) => {
    try {
      await api.auth.logout(shouldRedirect ? window.location.origin + "/" : undefined);
    } finally {
      clearToken();
      setUser(null);
      setIsAuthenticated(false);
      wasAuthenticatedRef.current = false;
      setAuthChecked(true);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoadingAuth,
        isLoadingPublicSettings,
        authError,
        appPublicSettings,
        authChecked,
        login,
        register,
        logout,
        navigateToLogin,
        initializeAuth,
        isLoggingIn,
        isRegistering,
        showLoginModal,
        openLoginModal,
        closeLoginModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
