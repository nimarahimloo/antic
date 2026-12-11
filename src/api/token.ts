/**
 * Browser authentication is cookie-only. These functions remain as no-op
 * compatibility shims for legacy callers and non-browser transports.
 */
export function getToken(): string | null {
  return null;
}

/** Browser-only access to the current application JWT for non-JSON transports. */
export function getAccessToken(): string | null {
  return getToken();
}

export function setToken(token: string | null) {
  void token;
}

export function clearToken() {
  setToken(null);
  if (typeof document !== "undefined") {
    document.cookie = "antic_session=; Path=/; Max-Age=0; SameSite=Lax";
  }
}
