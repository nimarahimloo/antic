import { NextResponse } from "next/server";

/**
 * API Catalog for automated agent discovery (RFC 9727).
 *
 * Serves application/linkset+json at /.well-known/api-catalog.
 * Lists machine-readable endpoints that AI agents can use to discover
 * and interact with this service.
 *
 * Reference: https://www.rfc-editor.org/rfc/rfc9727
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SITE = "https://pardehantic.ir";

const API_CATALOG = {
  linkset: [
    {
      anchor: SITE,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/api/docs/json`,
          type: "application/openapi+json",
        },
        {
          rel: "service-doc",
          href: `${SITE}/api/docs`,
          type: "text/html",
        },
        {
          rel: "status",
          href: `${SITE}/api/health`,
          type: "application/health+json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/oauth-protected-resource`,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/.well-known/oauth-protected-resource`,
          type: "application/json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/oauth-authorization-server`,
      links: [
        {
          rel: "service-doc",
          href: `${SITE}/.well-known/oauth-authorization-server`,
          type: "application/json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/mcp/server-card.json`,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/.well-known/mcp/server-card.json`,
          type: "application/json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/agent-skills/index.json`,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/.well-known/agent-skills/index.json`,
          type: "application/json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/agent-card.json`,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/.well-known/agent-card.json`,
          type: "application/json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/acp.json`,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/.well-known/acp.json`,
          type: "application/json",
        },
      ],
    },
    {
      anchor: `${SITE}/.well-known/api-catalog`,
      links: [
        {
          rel: "service-desc",
          href: `${SITE}/.well-known/api-catalog`,
          type: "application/linkset+json",
        },
      ],
    },
    {
      anchor: `${SITE}/api/health`,
      links: [
        {
          rel: "status",
          href: `${SITE}/api/health`,
          type: "application/health+json",
        },
      ],
    },
  ],
};

export async function GET(): Promise<Response> {
  return new NextResponse(JSON.stringify(API_CATALOG, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/linkset+json; charset=utf-8",
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      "x-content-type-options": "nosniff",
    },
  });
}
