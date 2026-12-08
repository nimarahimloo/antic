# Antic Engineering Guide

This file is the operational guide for contributors and coding agents. Executable files are authoritative: `package.json`, `backend/package.json`, `*.config.*`, `.env.example`, `.gitignore`, the Prisma schema, and the source code take precedence over this document.

## Architecture

- The root package is a Next.js 16 App Router application using React 19 and TypeScript.
- `backend/` is an independent Express 4 + Prisma service using PostgreSQL.
- The frontend runs on port 3000; the backend runs on port 3001.
- `my-agent/` and each Cloudflare Worker are independent packages; do not assume root dependencies are available there.
- Use Bun 1.4.5 and Node.js 22+. Keep both `bun.lock` files committed.

## Data-domain boundaries

The application has two different catalog domains. Do not merge them or reuse one domain's hooks, models, or endpoints in the other domain.

| Domain | Models | API/UI |
| --- | --- | --- |
| Curtain catalog | `CurtainCategory`, `CurtainModel` | `/api/entities/*`, `/catalog` |
| Accessories store | `ShopCategory`, `Product` | `/api/catalog/*`, `/shop` |

The store is for accessories only. Product records must not be connected to `CurtainCategory`.

Important normalization helpers include `src/lib/server-data.ts`, `src/lib/categoryTree.ts`, `src/lib/installCategories.ts`, `src/lib/curtainStyleResolve.ts`, and `src/rest/store-catalog.ts`.

## Authentication and route protection

- The canonical session cookie is the HTTP-only `antic_token`; `antic_access_token` is retained only as a transitional client fallback.
- The frontend proxy protects `/admin/*` and `/account/*` when no session cookie exists.
- Backend authorization remains authoritative: use `requireAuth` for user routes and `requireAdmin` for admin routes.
- Bearer authentication is supported for API and test clients: `Authorization: Bearer <jwt>`.
- Login, register, and forgot-password pages are deep links that open the global authentication modal. They must work with and without a trailing slash.

Never weaken backend authorization because frontend proxy protection exists.

## SSR and hydration rules

- Never read `window`, `document`, `localStorage`, or browser-only state at module scope or in a server-rendered initializer.
- Browser preferences and auth storage must be initialized after mount.
- Keep server and first client renders deterministic. For animations, use `initial={false}` or a reduced-motion-safe zero-duration path.
- Server data helpers must tolerate an unavailable backend during `next build` and return safe fallbacks where the current implementation expects them.

## API and UI contracts

- Prefer imports from `@/api`; keep `src/api/client.ts` only for compatibility.
- Use `api.agents.createConversation`, `api.agents.addMessage`, and `api.media.upload`. Do not introduce the obsolete singular `api.agent` or the old `api.integrations.Core.UploadFile` contract.
- Preserve `FloatingBot` and `MessageBubble` public props unless all call sites are updated together.
- Use `.ts`/`.tsx` modules. Do not create a same-name `.js` file because Next.js resolution can prefer it.
- UI copy is Persian, but source code, identifiers, comments, and documentation are English.

## Local setup

```bash
# Terminal 1
cd backend
cp .env.example .env
bun install
bun run db:setup
bun run dev

# Terminal 2
bun install
bun run dev
```

PostgreSQL must be running and `DATABASE_URL` must point to the same database used by migrations. The backend health endpoint is `GET http://localhost:3001/api/health`.

## Environment rules

- Never commit `.env`, `backend/.env`, database dumps, uploads, private AI files, or generated build output.
- Never place secrets in `NEXT_PUBLIC_*` variables.
- `BACKEND_INTERNAL_URL` is used by Next.js rewrites and server-side fetches; rebuild after changing it.
- Keep `AI_PRIVATE_DIR` outside public uploads.
- All AI providers are disabled by default. Enabling one requires an explicit `AI_ENABLE_*` flag and a server-side credential.
- A provider's free label, gateway, or local quota guard is not a billing guarantee.

## Database rules

- `backend/prisma/schema.prisma` is the only operational schema.
- `backend/prisma/migrations/` contains PostgreSQL migrations.
- `backend/prisma/migrations-sqlite-legacy/` is historical only and must never be applied to PostgreSQL production.
- Run `bunx prisma generate` after schema or dependency changes and before backend typecheck/build when needed.

## Commands and test order

```bash
# Root
bun run lint
bun run typecheck
bun test tests/functional
bun run build

# Backend
cd backend
bun run typecheck
bun run test
bun run test:database
bun run test:ai-provider-gating
```

For API and E2E tests, use a migrated and seeded PostgreSQL database. The Playwright config starts the backend and frontend servers and the CI workflow provisions its own isolated database.

When fixing a test, preserve the behavior it protects. Do not disable a test, add unconditional skips, weaken authorization assertions, or replace a real integration test with a no-op merely to make CI green.

## Cloudflare Workers

- `cloudflare/workers/nvidia-mcp-server/` is the public MCP transport and catalog/cache boundary.
- `cloudflare/workers/pardehantic-ai-workflows/` refreshes catalog cache on its scheduled trigger.
- Worker bindings and secrets are environment-specific; never hard-code production credentials.

## Deployment and operations

Use the scripts and runbooks under `scripts/`, `docs/`, and `deploy/`. Backup/restore and production migration scripts are destructive or operationally sensitive: read their comments and verify the target environment before running them.

There is no cart, checkout, payment, or product-price workflow. Do not add one without an explicit product decision and corresponding API/security design.

## Next.js version note

This project uses a current Next.js release with behavior that can differ from older versions. Before changing framework APIs, inspect the installed Next.js documentation under `node_modules/next/dist/docs/` and follow the conventions generated by the repository's Next.js agent rules.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
