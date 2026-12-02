/** Relative API base used by browser client (proxied by next.config rewrites). */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";

/**
 * httpOnly session cookie — shared by Next.js Proxy and backend auth.
 * Must match backend/src/lib/cookies.ts AUTH_COOKIE and proxy.ts.
 */
export const AUTH_COOKIE = "antic_token";

/**
 * Legacy browser localStorage key still used by the client API SDK
 * (`src/api/token.ts`) for Bearer Authorization. Prefer the httpOnly cookie
 * for route protection; localStorage is transitional.
 */
export const TOKEN_KEY = "antic_access_token";

export const AUTH_EVENT = "antic:auth:unauthorized";
