---
name: antic
description: Local development skill for the self-hosted Antic Curtain Next.js and Express/Prisma repository. Use for any change to this repo.
---

# Antic local skill

## When to use

Use this skill for any task in the Antic repository: frontend UI, admin dashboard, curtain catalog, accessory catalog, Prisma models, Express routes, tests, CI, or deployment scripts.

## Hard rules

- Read the repository root `AGENTS.md` and `README.md` before making a broad change.
- Prefer `@/api` for the frontend HTTP client and `@/rest/store-catalog` for accessory catalog helpers.
- The backend runs on port 3001 and the Next.js frontend runs on port 3000.
- Curtain catalog data (`CurtainCategory`/`CurtainModel`) and accessory store data (`ShopCategory`/`Product`) are separate domains.
- This product has no cart, checkout, payment gateway, price, or financial workflow. Product calls to action contact the administrator.
- Keep secrets, database dumps, real upload binaries, and private AI files out of source control.

## Quick start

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

Development admin credentials are defined by the seed configuration; the default local account is `admin@antic.local` / `admin123`. Change it outside local development.

## Touch points

| Need | Where |
| --- | --- |
| Frontend HTTP client | `src/api/index.ts` |
| Accessory catalog | `src/rest/store-catalog.ts`, `backend/src/routes/catalog.ts` |
| Authentication | `src/lib/AuthContext.tsx`, `backend/src/routes/auth.ts` |
| Database schema | `backend/prisma/schema.prisma` |
| Generic entities | `backend/src/routes/entities.ts` |
| AI provider routing | `backend/src/services/aiRouting.ts`, `backend/src/services/aiProviders.ts` |
| E2E tests | `tests/e2e/`, `playwright.config.mts` |

## Do not

- Reintroduce Base44 SDK or Wix REST clients.
- Reintroduce payment, cart, checkout, pricing, or financial code.
- Weaken authorization or silence a failing test to make CI green.
- Commit `.env` files, `dev.db`, PostgreSQL dumps, generated build output, or real upload binaries.
