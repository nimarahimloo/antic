# Antic Curtain

Antic is a Persian-language curtain and accessories platform. It is a self-hosted monorepo with a Next.js frontend and an Express backend. The application does not implement a shopping cart, online checkout, payment processing, or product prices; customer requests are handled through contact and consultation flows.

## Stack

- **Frontend:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, Bun 1.4.5
- **Backend:** Express 4, TypeScript, Bun, Prisma 6, PostgreSQL
- **Testing:** Bun/Node test runners, Playwright Chromium E2E tests
- **Workers:** Cloudflare Workers for the public MCP service and catalog refresh workflow
- **Runtime:** Node.js 22 or newer and Bun 1.4.5 or newer

The frontend and backend are separate packages. Run `bun install` in the repository root and independently in `backend/`; this repository is not a Bun workspace.

## Product boundaries

Antic has two intentionally separate catalog domains:

| Domain | Main models | Frontend area |
| --- | --- | --- |
| Curtain catalog | `CurtainCategory`, `CurtainModel` | `/catalog` |
| Accessories store | `ShopCategory`, `Product` | `/shop` |

`ShopCategory` must not be connected to `CurtainCategory`. The store contains accessories only. The application also includes projects, collections, consultation requests, account pages, an admin dashboard, and an opt-in AI workspace.

## Main capabilities

- Public curtain catalog, curtain models, collections, projects, and accessory catalog
- Admin management of catalog records, products, categories, media, collections, projects, settings, requests, diagnostics, and render jobs
- Password-based authentication with an HTTP-only `antic_token` session cookie and a backward-compatible bearer-token client path
- User profiles, addresses, consultation history, password reset, and logout
- AI workspace with conversations, private files, image generation, provider routing, memory, quotas, and circuit breakers
- Public MCP discovery at `/api/mcp` and the deployed MCP endpoint at `https://mcp.pardehantic.ir/mcp`
- PostgreSQL migrations and deterministic seed data for local development and CI

## Repository layout

```text
src/                         Next.js frontend, API client, server data layer, UI
backend/src/                 Express application, middleware, routes, services
backend/prisma/              PostgreSQL schema, migrations, and seed script
tests/functional/            Frontend tests that do not require a running server
tests/e2e/                   Playwright Chromium tests
tests/                         Additional frontend and backend tests
cloudflare/workers/          Cloudflare MCP and catalog workflow workers
scripts/                     Maintenance, migration, backup, and deployment scripts
docs/                        Operational and database documentation
.github/workflows/           CI, release-readiness, and repository automation
```

## Local development

### Prerequisites

Install Node.js 22+, Bun 1.4.5, and PostgreSQL 16 or another compatible PostgreSQL release. Docker Compose can provide PostgreSQL and the production-like runtime when Docker is available.

### Backend

```bash
cd backend
cp .env.example .env
bun install
# Set DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, and ADMIN_PASSWORD in .env.
bun run db:setup       # generate Prisma client, apply migrations, and seed data
bun run dev            # http://localhost:3001
```

The default development seed creates the admin account `admin@antic.local` with password `admin123`. Change credentials and `JWT_SECRET` before using a shared or production environment.

### Frontend

In a second terminal:

```bash
bun install
bun run dev            # http://localhost:3000
```

The frontend proxies `/api/*` and `/uploads/*` to `BACKEND_INTERNAL_URL`, which defaults to `http://localhost:3001`. If that value changes, rebuild the frontend; it is read by Next.js configuration at build time.

### Useful URLs

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:3001/api/health`
- Swagger UI: `http://localhost:3001/api/docs`
- OpenAPI JSON: `http://localhost:3001/api/docs/json`
- Login: `http://localhost:3000/login/`
- Admin dashboard: `http://localhost:3000/admin/`

## Commands

### Frontend

```bash
bun install --frozen-lockfile
bun run dev
bun run lint
bun run typecheck
bun run build
bun test tests/functional
```

### Backend

```bash
cd backend
bun install --frozen-lockfile
bun run db:generate
bun run db:migrate
bun run db:seed
bun run typecheck
bun run build
bun run test
bun run test:database
bun run test:ai-provider-gating
```

### End-to-end tests

E2E tests require PostgreSQL, a migrated/seeded database, and Playwright Chromium. Playwright starts the backend and frontend for the test run:

```bash
# From the repository root, after backend/.env is configured and the database is seeded.
bunx playwright install chromium
bunx playwright test --workers=1 --project=chromium
```

The CI E2E job provisions PostgreSQL, applies migrations, seeds the database, installs Chromium system dependencies, and then runs the same Chromium project. E2E is intentionally kept as a separate CI job from the documentation/update job.

## CI

The `Release readiness` workflow runs on pull requests and pushes to `main`. It covers frontend checks and build, backend typecheck/build/unit/database tests, worker tests, MCP integration, Chromium E2E, and Docker runtime smoke tests.

The `Main Branch Auto-Fix & Update` workflow runs static checks and functional tests, then refreshes generated documentation when appropriate. It does not replace the dedicated E2E job or suppress failed tests.

## Configuration and secrets

Copy `.env.example` and `backend/.env.example` as starting points. Keep secrets in `backend/.env` or the deployment secret manager. Never put provider credentials, JWT secrets, database passwords, or private AI paths in `NEXT_PUBLIC_*` variables or source control.

AI providers are disabled by default. Enabling a provider requires both its server-side credential and its explicit `AI_ENABLE_*` flag. Provider quotas and billing are separate from Antic's application-level request guards; review the provider's current terms before enabling inference.

## Database rules

- PostgreSQL is the operational database and `backend/prisma/schema.prisma` is the single schema source of truth.
- Apply only `backend/prisma/migrations/` to PostgreSQL.
- `backend/prisma/migrations-sqlite-legacy/` is historical and must not be applied to production PostgreSQL.
- Keep both root `bun.lock` and `backend/bun.lock` committed.

## Documentation map

- [Backend API map](API_MAP.md)
- [Backend local runbook](backend/HOW_TO_RUN.md)
- [PostgreSQL migration and operations](docs/database-postgresql-migration.md)
- [AI provider setup](AI_WORKSPACE_PROVIDER_SETUP.md)
- [Render engine](backend/RENDER_ENGINE.md)
- [Cloudflare Workers](cloudflare/workers/nvidia-mcp-server/README.md)
- [CI workflows](.github/workflows/typescript-checks.yml)

## License

This is a private/self-hosted project. No open-source license is declared in the repository.
