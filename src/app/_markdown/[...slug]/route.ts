import { NextResponse } from "next/server";
import { htmlToMarkdown } from "@/lib/markdown";

/**
 * Markdown for Agents route handler.
 *
 * Middleware rewrites requests with `Accept: text/markdown` to this route.
 * This handler fetches the HTML version of the original path (without the
 * markdown Accept header to avoid a loop), converts it to Markdown, and
 * returns it with `Content-Type: text/markdown`.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: Request,
  { params }: { params: { slug: string[] } },
): Promise<Response> {
  const slug = params.slug.join("/");
  const originalPath = `/${slug}`.replace(/\/$/, "") || "/";

  // Derive the base URL from the incoming request so this works in any
  // environment (local, staging, production) without hardcoding a domain.
  const requestUrl = new URL(request.url);
  const baseUrl = `${requestUrl.protocol}//${requestUrl.host}`;

  // Fetch the HTML version of the page. We must NOT include
  // Accept: text/markdown here, otherwise middleware would rewrite
  // this request again and cause an infinite loop.
  let html: string;
  try {
    const response = await fetch(`${baseUrl}${originalPath}`, {
      headers: {
        accept: "text/html,application/xhtml+xml",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch ${originalPath}: HTTP ${response.status}` },
        { status: response.status },
      );
    }

    html = await response.text();
  } catch (error) {
    return NextResponse.json(
      {
        error: `Failed to fetch ${originalPath}`,
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 502 },
    );
  }

  // Convert HTML to Markdown
  const markdown = htmlToMarkdown(html, {
    url: `${baseUrl}${originalPath}`,
    baseUrl,
  });

  // Estimate token count (bytes / 4, rounded down, per Cloudflare convention)
  const tokenCount = Math.floor(markdown.length / 4);

  return new NextResponse(markdown, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "vary": "Accept",
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      "x-content-type-options": "nosniff",
      "x-markdown-tokens": String(tokenCount),
      "content-signal": "ai-train=yes, search=yes, ai-input=yes",
    },
  });
}
