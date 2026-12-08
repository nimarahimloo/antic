import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Markdown for Agents content negotiation middleware.
 *
 * When a request includes `Accept: text/markdown`, the request is rewritten
 * to `/_markdown<path>` which renders a markdown representation of the page.
 * HTML remains the default for all other requests.
 *
 * Note: Next.js 16 deprecates the middleware.ts file convention in favor of
 * inline config, but inline config cannot import from `next/server` at config
 * load time. This file convention still works correctly and will be migrated
 * when Next.js provides a compatible alternative for header-based rewrites.
 */

const MARKDOWN_ACCEPT = "text/markdown";
const MARKDOWN_ROUTE_PREFIX = "/_markdown";

// Paths that should never be rewritten to markdown.
const EXCLUDED_PREFIXES = [
  "/_next",
  "/_markdown",
  "/api",
  "/favicon.ico",
  "/manifest.json",
  "/robots.txt",
  "/sitemap.xml",
];

export function middleware(request: NextRequest): NextResponse {
  const accept = request.headers.get("accept") || "";
  const wantsMarkdown = accept.includes(MARKDOWN_ACCEPT);
  const path = request.nextUrl.pathname;

  // Never rewrite markdown routes, API routes, static assets, or special files
  if (EXCLUDED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return NextResponse.next();
  }

  if (wantsMarkdown) {
    const url = request.nextUrl.clone();
    url.pathname = `${MARKDOWN_ROUTE_PREFIX}${path}`;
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
     * - _markdown (markdown route itself)
     * - api (API routes)
     * - favicon.ico, manifest.json, robots.txt, sitemap.xml
     */
    "/((?!_next|_markdown|api|favicon.ico|manifest.json|robots.txt|sitemap.xml).*)",
  ],
};
