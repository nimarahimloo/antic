import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Must match backend/src/lib/cookies.ts AUTH_COOKIE and src/api/constants AUTH_COOKIE.
 * Legacy antic_access_token is accepted only as a transitional fallback.
 */
const AUTH_COOKIE = "antic_token";
const LEGACY_TOKEN_KEY = "antic_access_token";

/**
 * Next.js Proxy — route protection without React client state.
 *
 * - /admin/*  requires session cookie
 * - /account/* requires session cookie
 * - `Accept: text/markdown` rewrites to `/markdown<path>` (after the auth check)
 * Role enforcement for admin APIs remains on the backend (requireAdmin).
 */
const MARKDOWN_ACCEPT = "text/markdown";
const MARKDOWN_ROUTE_PREFIX = "/markdown";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token =
    request.cookies.get(AUTH_COOKIE)?.value ||
    request.cookies.get(LEGACY_TOKEN_KEY)?.value;

  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAccountRoute = pathname === "/account" || pathname.startsWith("/account/");

  if ((isAdminRoute || isAccountRoute) && !token) {
    const login = new URL("/login", request.url);
    login.searchParams.set("returnTo", pathname);
    return NextResponse.redirect(login);
  }

  // Markdown for Agents content negotiation: `Accept: text/markdown`
  // rewrites to `/markdown<path>`; HTML remains the default. Auth runs
  // first so protected routes are never rewritten around the login check.
  const accept = request.headers.get("accept") || "";
  if (accept.includes(MARKDOWN_ACCEPT) && !(isAdminRoute || isAccountRoute)) {
    const url = request.nextUrl.clone();
    url.pathname = `${MARKDOWN_ROUTE_PREFIX}${pathname}`;
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - markdown (markdown route itself)
     * - api (API routes)
     * - favicon.ico, manifest.json, robots.txt, sitemap.xml
     */
    "/((?!_next|markdown|api|favicon.ico|manifest.json|robots.txt|sitemap.xml).*)",
  ],
};
