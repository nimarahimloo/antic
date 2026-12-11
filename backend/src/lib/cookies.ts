import type { Response } from "express";

/** httpOnly session cookie name — Next.js middleware and API both use this. */
export const AUTH_COOKIE = "antic_token";

/** Readable, non-sensitive hint so client code can skip guest session probes. */
export const SESSION_HINT_COOKIE = "antic_session";

const isProd = process.env.NODE_ENV === "production";

/** 7 days in seconds — matches JWT_EXPIRES in auth.ts */
const MAX_AGE_SEC = 7 * 24 * 60 * 60;

function cookieAttrs(maxAge?: number): string {
  const parts = ["Path=/", "SameSite=Lax", "HttpOnly"];
  if (isProd) parts.push("Secure");
  if (typeof maxAge === "number") parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

/**
 * Set the auth session cookie (httpOnly, SameSite=Lax).
 * Path=/ so Next.js middleware and /api proxy both receive it.
 */
export function setAuthCookie(res: Response, token: string) {
  const value = encodeURIComponent(token);
  const hintAttrs = ["Path=/", "SameSite=Lax", `Max-Age=${MAX_AGE_SEC}`];
  if (isProd) hintAttrs.push("Secure");
  res.setHeader("Set-Cookie", [
    `${AUTH_COOKIE}=${value}; ${cookieAttrs(MAX_AGE_SEC)}`,
    `${SESSION_HINT_COOKIE}=1; ${hintAttrs.join("; ")}`,
  ]);
}

/** Clear the auth session cookie and its readable hint. */
export function clearAuthCookie(res: Response) {
  const expiredHint = ["Path=/", "SameSite=Lax", "Max-Age=0"];
  if (isProd) expiredHint.push("Secure");
  res.setHeader("Set-Cookie", [
    `${AUTH_COOKIE}=; ${cookieAttrs(0)}`,
    `${SESSION_HINT_COOKIE}=; ${expiredHint.join("; ")}`,
  ]);
}

/**
 * Extract JWT from Authorization Bearer header or antic_token cookie.
 */
export function extractToken(req: {
  headers: { authorization?: string; cookie?: string };
}): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    const t = header.slice(7).trim();
    if (t) return t;
  }
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === AUTH_COOKIE) {
      const v = rest.join("=").trim();
      if (v) {
        try {
          return decodeURIComponent(v);
        } catch {
          return v;
        }
      }
    }
  }
  return null;
}
