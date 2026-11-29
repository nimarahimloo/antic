# PostgreSQL migration history

The active migration history is PostgreSQL-only. Historical SQLite migration files are
preserved under `../migrations-sqlite-legacy/` and must never be applied to PostgreSQL.

## Baseline

`20261129150000_postgresql_baseline` creates the current schema in
`../schema.prisma`, including mapped diagnostic columns, SEO fields, media and
collection relations. It intentionally excludes legacy product price/stock columns
that are no longer present in the Prisma model.

The one-time SQLite data transfer remains separate and is performed by
`backend/scripts/migrate-sqlite-to-postgres.py`.

## Creating future migrations

For schema changes, update `schema.prisma`, then create and review a migration against
a disposable PostgreSQL development database:

```bash
cd backend
bunx prisma migrate dev --name describe_the_change --schema=prisma/schema.prisma
```

For a migration that must be reviewed before it is applied to the development database:

```bash
bunx prisma migrate dev --create-only --name describe_the_change --schema=prisma/schema.prisma
```

Commit the generated migration directory with the schema change. Do not edit an
already-applied migration; add a new migration instead.

## Applying migrations

Use the same command in CI, Docker startup, release deployment and production:

```bash
bunx prisma migrate deploy --schema=prisma/schema.prisma
bunx prisma migrate status --schema=prisma/schema.prisma
```

`migrate deploy` applies only pending migrations and never generates migrations from
the live schema. `prisma db push` is reserved for disposable schema prototyping and
must not be used by production deployment paths.

The production cutover script applies the baseline to a fresh PostgreSQL database
before importing SQLite rows. If it detects an existing PostgreSQL schema without
Prisma migration history, it first requires an exact schema match using
`prisma migrate diff`; only then does it mark the baseline as applied. A mismatch
aborts the cutover.

Prisma migrations are forward-only. For rollback after a production migration, restore
a verified PostgreSQL backup with `scripts/restore-postgres.sh`; do not attempt to
reverse an applied migration by editing its SQL.
