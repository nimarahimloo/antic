import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Must match backend/src/lib/cookies.ts AUTH_COOKIE and src/api/constants AUTH_COOKIE.
 * Legacy antic_access_token is accepted only as a transitional fallback.
 */
const AUTH_COOKIE = "antic_token";
const LEGACY_TOKEN_KEY = "antic_access_token";

/**
 * Next.js Middleware — route protection without React client state.
 *
 * - /admin/*  requires session cookie
 * - /account/* requires session cookie
 * Role enforcement for admin APIs remains on the backend (requireAdmin).
 */
export function middleware(request: NextRequest) {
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
