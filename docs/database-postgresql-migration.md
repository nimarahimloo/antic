# PostgreSQL setup and production cutover

The application uses **PostgreSQL + Prisma**. SQLite is retained only as a legacy source format during the one-time production cutover.

## Local development

1. Copy the root Compose environment and set a strong local password:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL:

   ```bash
   docker compose up -d postgres
   ```

3. Configure the backend environment. Copy `backend/.env.example` to `backend/.env`, then set `DATABASE_URL` to the host-side connection URL:

   ```text
   postgresql://antic:<your-password>@127.0.0.1:5432/antic
   ```

4. Install and prepare the schema:

   ```bash
   cd backend
   bun install
   bun run db:setup  # generate client, migrate deploy, seed
   ```

The PostgreSQL Compose port is bound to localhost only. Do not expose port 5432 publicly.

## Production on Ubuntu with PM2

Do not run the cutover until the authoritative SQLite database file has been identified. A project can contain more than one SQLite file from development, old deployments, Docker volumes or backups. The active file must be determined from the running process configuration and verified data—not selected by filename alone.

### 1. Provision PostgreSQL

From the repository root:

```bash
sudo ./scripts/setup-postgres.sh
```

This installs PostgreSQL and its client tools, creates a least-privilege application role/database, generates a random password, and writes the connection URL to `backend/.env` with restrictive permissions. PostgreSQL remains local to the server.

### 2. Identify the live SQLite database

Inspect the PM2 process environment/configuration and the running Backend's effective `DATABASE_URL`. Confirm the actual database path, owner, size, and recent modification time. Do not assume `backend/prisma/dev.db` is the live database.

Before migration, independently preserve the SQLite database and its WAL/SHM state. Do not stop, rename, or delete the source until its identity and backup have been confirmed.

### 3. Run the one-time cutover

The script requires the absolute path to the verified source database:

```bash
sudo ./scripts/migrate-production-to-postgres.sh /absolute/path/to/authoritative.db
```

The script:
- requires the production API to be registered in PM2;
- validates SQLite integrity and PostgreSQL connectivity;
- creates SQLite and PostgreSQL safety backups;
- stops the API during the import window;
- applies the versioned PostgreSQL baseline using `prisma migrate deploy`;
- requires the target application tables to be empty before importing rows;
- refuses to silently omit populated source-only tables or required target columns without source/default values;
- imports rows in foreign-key dependency order and verifies row counts;
- restarts the API and checks its health.

If the importer reports unmapped legacy tables or a schema mismatch, stop and resolve the mapping before retrying. Do not bypass the guard by dropping tables or editing the source database.

### 4. Post-cutover verification

Verify all of the following before considering the migration complete:

- Backend health and database connectivity;
- admin login and role permissions;
- curtain categories, models and projects;
- collections, media records and upload file access;
- create/update/delete flows in the admin panel;
- MCP catalog reads;
- application logs for Prisma/PostgreSQL errors.

Keep the original SQLite database, its online backup, and the PostgreSQL pre-cutover dump until all checks pass and a separate verified PostgreSQL backup exists.

## PostgreSQL restore

A custom-format PostgreSQL dump can be restored only with an explicit confirmation. The restore script first creates a safety dump of the current database and uses a single transaction:

```bash
sudo ./scripts/restore-postgres.sh /absolute/path/to/postgres.dump --confirm
```

The generic `full-restore.sh` intentionally does not restore a SQLite file into a PostgreSQL deployment.

## Operational rules

- Create every schema change as a reviewed, committed Prisma migration.
- Use `prisma migrate deploy` in CI, Docker, release bundles and production; never use `prisma db push` in production.
- An existing db-push schema is adopted only after Prisma confirms zero drift; mismatches stop the cutover.
- Keep PostgreSQL credentials in `backend/.env` or the deployment secret manager; never commit them.
- Use a separate disposable PostgreSQL database for integration tests.
- Do not remove SQLite backups until the production cutover has been verified and the retention window has elapsed.
- Prisma remains the ORM; PostgreSQL is the database engine.


## Bun dependency lockfiles

The repository has two independent Bun packages, so both `bun.lock` and `backend/bun.lock` are committed. Use `bun install --frozen-lockfile` in CI and release builds to reproduce the reviewed dependency graph. Update the relevant lockfile deliberately when changing dependencies; do not delete it or generate a third package-manager lockfile.
