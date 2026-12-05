# Antic Backend Runbook

The backend is an independent Express 4 service. It uses Bun, TypeScript, Prisma 6, and PostgreSQL.

## Requirements

- Node.js 22+
- Bun 1.4.5+
- PostgreSQL 16 or a compatible PostgreSQL release

## Local setup

```bash
cd backend
cp .env.example .env
# Edit DATABASE_URL, JWT_SECRET, CORS_ORIGIN, FRONTEND_URL,
# PUBLIC_BASE_URL, ADMIN_EMAIL, and ADMIN_PASSWORD.
bun install
bun run db:setup
bun run dev
```

The service listens on `http://localhost:3001` by default. Health check:

```bash
curl --fail http://localhost:3001/api/health
```

`db:setup` generates the Prisma client, applies committed migrations, and runs `prisma/seed.ts`. In non-production environments with `SEED_TEST_USER=true`, the seed also creates the E2E test user configured by `TEST_USER_EMAIL` and `TEST_USER_PASSWORD`.

## Database commands

```bash
bun run db:generate
bun run db:migrate
bun run db:migrate:status
bun run db:seed
bun run db:migrate:dev --name describe-change
bun run db:migrate:create --name describe-change
```

Use `migrate:dev` only when creating a migration during development. CI and deployments use `migrate deploy`. The operational schema is PostgreSQL in `prisma/schema.prisma`; the SQLite migration directory is archived history.

## Tests

Unit and service tests that do not require a running HTTP server:

```bash
bun run typecheck
bun run test
bun run test:database
bun run test:ai-provider-gating
```

API smoke and functional tests require the backend to be running:

```bash
BASE=http://localhost:3001 bun run smoke
BASE=http://localhost:3001 bun run test:functional
bun run test:api
```

The smoke suite checks health, admin login, entity access, consultation requests, and catalog behavior. There is no checkout or payment endpoint.

## Build and production start

```bash
bun run build
bun run start
```

`build` generates Prisma Client and emits the TypeScript backend to `dist/`. `start` runs the compiled service.

## Production checklist

- Replace the development `JWT_SECRET` with a long random value.
- Use unique admin credentials and keep them outside source control.
- Set `CORS_ORIGIN`, `FRONTEND_URL`, and `PUBLIC_BASE_URL` to the actual deployment origins.
- Use a managed or hardened PostgreSQL instance and run `bun run db:migrate` before starting the new release.
- Keep `AI_PRIVATE_DIR` outside `/uploads` and protect `MCP_WORKER_TOKEN` as a shared secret with the MCP Worker.
- Leave AI provider flags disabled until provider quota, billing, and data-handling terms have been reviewed.
