#!/usr/bin/env bash
# Explicit PostgreSQL restore. Destructive by design; requires --confirm.
# Usage: ./scripts/restore-postgres.sh /path/to/postgres.dump --confirm
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DUMP="${1:-}"
CONFIRM="${2:-}"
BACKUP_DIR="${ANTIC_BACKUP_DIR:-/var/backups/antic-restore}"
STAMP="$(date +%Y%m%d-%H%M%S)"

[[ -f "$DUMP" ]] || { echo "Usage: $0 /path/to/postgres.dump --confirm" >&2; exit 2; }
[[ "$CONFIRM" == "--confirm" ]] || { echo "Restore replaces objects/data in the target database. Pass --confirm." >&2; exit 2; }
[[ -f "$ROOT/backend/.env" ]] || { echo "Missing backend/.env" >&2; exit 1; }
set -a
# shellcheck disable=SC1091
source "$ROOT/backend/.env"
set +a
case "${DATABASE_URL:-}" in
  postgresql://*|postgres://*) ;;
  *) echo "DATABASE_URL must point to PostgreSQL." >&2; exit 1 ;;
esac

command -v pg_dump >/dev/null || { echo "Install postgresql-client." >&2; exit 1; }
command -v pg_restore >/dev/null || { echo "Install postgresql-client." >&2; exit 1; }
command -v pm2 >/dev/null || { echo "PM2 is required." >&2; exit 1; }

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077
echo "==> Safety backup of current PostgreSQL database"
pg_dump --format=custom --no-owner --no-acl "${DATABASE_URL%%\?*}" > "$BACKUP_DIR/pre-restore-$STAMP.dump"
[[ -s "$BACKUP_DIR/pre-restore-$STAMP.dump" ]] || { echo "Safety backup failed." >&2; exit 1; }

API_WAS_RUNNING=0
if [[ "${ANTIC_RESTORE_SUPPRESS_RESTART:-0}" != "1" ]] && pm2 describe antic-api >/dev/null 2>&1; then
  API_WAS_RUNNING=1
  pm2 stop antic-api
fi

restore_ok=0
cleanup() {
  if [[ "$API_WAS_RUNNING" == "1" ]]; then
    pm2 restart antic-api --update-env || pm2 start "$ROOT/backend/ecosystem.config.cjs" || true
    pm2 save >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "==> Restoring $DUMP"
pg_restore --clean --if-exists --no-owner --no-acl --exit-on-error --single-transaction \
  --dbname "${DATABASE_URL%%\?*}" "$DUMP"

echo "==> Validating restored schema and adopting the PostgreSQL baseline when safe"
cd "$ROOT/backend"
command -v bunx >/dev/null || { echo "Bun is required to validate Prisma migrations." >&2; exit 1; }
bunx prisma validate --schema=prisma/schema.prisma
bunx prisma generate --schema=prisma/schema.prisma

APP_TABLE_COUNT="$(psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -Atqc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations';")"
MIGRATION_TABLE_EXISTS="$(psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -Atqc \
  "SELECT to_regclass(format('%I.%I', current_schema(), '_prisma_migrations')) IS NOT NULL;")"
if [[ "$APP_TABLE_COUNT" -gt 0 && "$MIGRATION_TABLE_EXISTS" == "f" ]]; then
  echo "==> Existing db-push schema found; verifying exact parity before adopting baseline"
  bunx prisma migrate diff --from-url "$DATABASE_URL" --to-schema prisma/schema.prisma --exit-code
  bunx prisma migrate resolve --applied 20261129150000_postgresql_baseline --schema=prisma/schema.prisma
fi

bunx prisma migrate deploy --schema=prisma/schema.prisma
bunx prisma migrate status --schema=prisma/schema.prisma

if [[ "$API_WAS_RUNNING" == "1" ]]; then
  pm2 restart antic-api --update-env
  for attempt in {1..20}; do
    if curl -fsS http://127.0.0.1:3001/api/health >/dev/null; then
      restore_ok=1
      break
    fi
    sleep 2
  done
  [[ "$restore_ok" == "1" ]] || { echo "Health check failed after restore." >&2; exit 1; }
fi

trap - EXIT
echo "PostgreSQL restore completed. Safety backup: $BACKUP_DIR/pre-restore-$STAMP.dump"
