#!/usr/bin/env bash
# One-time production cutover from the authoritative SQLite file to PostgreSQL.
# Usage: sudo ./scripts/migrate-production-to-postgres.sh /absolute/path/to/dev.db
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="${1:-}"
BACKUP_DIR="${ANTIC_BACKUP_DIR:-/var/backups/antic-migration}"
STAMP="$(date +%Y%m%d-%H%M%S)"
API_WAS_RUNNING=0
MIGRATION_OK=0

if [[ -z "$SOURCE" || ! -f "$SOURCE" ]]; then
  echo "Usage: $0 /absolute/path/to/the-authoritative-SQLite-file" >&2
  exit 2
fi
SOURCE="$(realpath "$SOURCE")"
[[ "$SOURCE" != "$ROOT/backend/prisma/dev.db-wal" ]] || { echo "Pass the main SQLite DB file, not a WAL file." >&2; exit 2; }
[[ -f "$ROOT/backend/.env" ]] || { echo "Missing backend/.env; provision PostgreSQL first." >&2; exit 1; }

set -a
# shellcheck disable=SC1091
source "$ROOT/backend/.env"
set +a
case "${DATABASE_URL:-}" in
  postgresql://*|postgres://*) ;;
  *) echo "backend/.env DATABASE_URL must point to PostgreSQL." >&2; exit 1 ;;
esac

command -v bun >/dev/null || { echo "Bun is required." >&2; exit 1; }
command -v pm2 >/dev/null || { echo "PM2 is required for a safe cutover." >&2; exit 1; }
command -v pg_dump >/dev/null || { echo "Install postgresql-client (pg_dump)." >&2; exit 1; }
command -v psql >/dev/null || { echo "Install postgresql-client (psql)." >&2; exit 1; }

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077
if ! pm2 describe antic-api >/dev/null 2>&1; then
  echo "antic-api is not registered in PM2. Start and verify the production API before cutover." >&2
  exit 1
fi
API_WAS_RUNNING=1

restart_api() {
  if [[ "$API_WAS_RUNNING" == "1" ]]; then
    pm2 restart antic-api --update-env || pm2 start "$ROOT/backend/ecosystem.config.cjs"
    pm2 save >/dev/null 2>&1 || true
  fi
}
cleanup() {
  if [[ "$MIGRATION_OK" != "1" ]]; then
    echo "Migration did not complete. The original SQLite file and its backup were retained." >&2
    restart_api || true
  fi
}
trap cleanup EXIT

echo "==> Verifying source and destination"
python3 - "$SOURCE" <<'PY'
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    result = db.execute("PRAGMA integrity_check").fetchone()[0]
    if result != "ok":
        raise SystemExit(f"SQLite integrity check failed: {result}")
PY
psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -Atqc "SELECT 1" >/dev/null

echo "==> Creating independent pre-cutover backups"
python3 - "$SOURCE" "$BACKUP_DIR/sqlite-source-$STAMP.db" <<'PY'
import sqlite3, sys
source_path, backup_path = sys.argv[1:3]
with sqlite3.connect(source_path) as source:
    with sqlite3.connect(backup_path) as backup:
        source.backup(backup)
with sqlite3.connect(backup_path) as backup:
    result = backup.execute("PRAGMA integrity_check").fetchone()[0]
    if result != "ok":
        raise SystemExit(f"Pre-cutover SQLite backup integrity check failed: {result}")
PY
pg_dump --format=custom --no-owner --no-acl "${DATABASE_URL%%\?*}" > "$BACKUP_DIR/postgres-before-$STAMP.dump"
[[ -s "$BACKUP_DIR/postgres-before-$STAMP.dump" ]] || { echo "PostgreSQL safety dump is empty." >&2; exit 1; }

echo "==> Stopping API before taking the authoritative SQLite snapshot"
if [[ "$API_WAS_RUNNING" == "1" ]]; then pm2 stop antic-api; fi

# The importer must read a stable post-stop snapshot, never the live SQLite file.
# SQLite's online backup API also captures committed WAL content correctly.
SNAPSHOT="$BACKUP_DIR/sqlite-cutover-$STAMP.db"
python3 - "$SOURCE" "$SNAPSHOT" <<'PY'
import sqlite3, sys
source_path, snapshot_path = sys.argv[1:3]
with sqlite3.connect(source_path) as source:
    result = source.execute("PRAGMA integrity_check").fetchone()[0]
    if result != "ok":
        raise SystemExit(f"SQLite integrity check failed after API stop: {result}")
    with sqlite3.connect(snapshot_path) as snapshot:
        source.backup(snapshot)
with sqlite3.connect(snapshot_path) as snapshot:
    result = snapshot.execute("PRAGMA integrity_check").fetchone()[0]
    if result != "ok":
        raise SystemExit(f"SQLite snapshot integrity check failed: {result}")
PY

echo "==> Preparing the PostgreSQL schema (no --accept-data-loss)"
cd "$ROOT/backend"
bun install --frozen-lockfile
bunx prisma validate --schema=prisma/schema.prisma
bunx prisma generate --schema=prisma/schema.prisma
# Adopt a schema previously created by db push only if Prisma confirms exact parity.
# Fresh PostgreSQL targets are initialized by migrate deploy below.
APP_TABLE_COUNT="$(psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -Atqc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations';")"
MIGRATION_TABLE_EXISTS="$(psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -Atqc \
  "SELECT to_regclass(format('%I.%I', current_schema(), '_prisma_migrations')) IS NOT NULL;")"
if [[ "$APP_TABLE_COUNT" -gt 0 && "$MIGRATION_TABLE_EXISTS" == "f" ]]; then
  echo "==> Existing PostgreSQL schema found; verifying exact Prisma schema parity"
  bunx prisma migrate diff --from-url "$DATABASE_URL" --to-schema prisma/schema.prisma --exit-code
  bunx prisma migrate resolve --applied 20261129150000_postgresql_baseline --schema=prisma/schema.prisma
fi

echo "==> Applying versioned PostgreSQL migrations"
bunx prisma migrate deploy --schema=prisma/schema.prisma

echo "==> Importing SQLite rows into the empty PostgreSQL schema"
python3 scripts/migrate-sqlite-to-postgres.py --source "$SNAPSHOT"

echo "==> Verifying PostgreSQL connectivity and core table counts"
psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -Atqc \
  "SELECT 'users=' || count(*) FROM \"User\"; SELECT 'curtain_models=' || count(*) FROM \"CurtainModel\"; SELECT 'projects=' || count(*) FROM \"Project\";"

restart_api
for attempt in {1..20}; do
  if curl -fsS http://127.0.0.1:3001/api/health >/dev/null; then
    MIGRATION_OK=1
    trap - EXIT
    echo "PostgreSQL cutover data copy completed."
    break
  fi
  sleep 2
done
if [[ "$MIGRATION_OK" != "1" ]]; then
  echo "Backend health check failed after cutover; inspect pm2 logs antic-api." >&2
  exit 1
fi
echo "SQLite source retained at: $SOURCE"
echo "SQLite backup: $BACKUP_DIR/sqlite-source-$STAMP.db"
echo "PostgreSQL safety dump: $BACKUP_DIR/postgres-before-$STAMP.dump"
echo "Now verify admin login, catalog, uploads and API health before changing any cleanup/retention policy."
