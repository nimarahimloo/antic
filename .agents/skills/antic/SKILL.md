---
name: antic
description: Local development skill for پرده آنتیک — self-hosted Next.js + Express/Prisma curtain shop. Use for any change to this repo.
---

# Antic (local)

## When to use

Any task on the `antic` repository: UI, admin, catalogue, Prisma models, Express routes.

## Hard rules

- Full instructions: repository root `AGENTS.md` and `README.md`.
- Prefer imports:
  - `@/api` → `api`
  - `@/rest/store-catalog`
- Backend: `backend/` on port **3001**. Frontend: Next.js on **3000**.
- No cart, checkout, payment gateway, product price or financial workflow exists. Product CTAs open a phone call to the admin.

## Quick start

```bash
cd backend && cp .env.example .env && bun install && bun run db:setup && bun run dev
# other terminal
bun install && bun run dev
```

Admin: `admin@antic.local` / `admin123`

## Touch points

| Need | Where |
|------|--------|
| HTTP client | `src/api/index.ts` |
| Shop catalog | `src/rest/store-catalog.ts`, `backend/src/routes/catalog.ts` |
| Auth | `src/lib/AuthContext.tsx`, `backend/src/routes/auth.ts` |
| Schema | `backend/prisma/schema.prisma` |
| Entities CRUD | `backend/src/routes/entities.ts` |

## Do not

- Reintroduce Base44 SDK or Wix REST clients.
- Reintroduce payment, cart, checkout, pricing or financial code.
- Commit secrets, `dev.db`, or real upload binaries.
