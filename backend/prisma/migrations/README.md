# PostgreSQL migration history

The previous checked-in migration files were generated for SQLite and have been moved
to `../migrations-sqlite-legacy/`. They must never be applied to PostgreSQL.

The first PostgreSQL deployment is provisioned from the authoritative Prisma schema
using the guarded command `bun run db:push` (without `--accept-data-loss`). The
one-time SQLite data transfer is handled by
`backend/scripts/migrate-sqlite-to-postgres.py`.

Before adopting `prisma migrate deploy` for future releases, generate and review a
PostgreSQL baseline from the schema:

```bash
bunx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script \
  > prisma/migrations/20261129_postgresql_baseline/migration.sql
```

For a database already created with `db push`, mark that baseline as applied after
verifying the schema matches; do not execute it against the populated database.
