#!/usr/bin/env bash
# Install a local-only PostgreSQL instance for the PM2/bare-metal deployment.
# Safe to run more than once: it does not drop databases or roles.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/backend/.env"
DB_NAME="${POSTGRES_DB_NAME:-antic}"
DB_USER="${POSTGRES_APP_USER:-antic_app}"

if [[ "$EUID" -ne 0 ]]; then
  exec sudo -E bash "$0" "$@"
fi

if ! command -v apt-get >/dev/null || ! command -v systemctl >/dev/null; then
  echo "This installer supports Debian/Ubuntu hosts with systemd." >&2
  exit 1
fi

echo "==> Installing PostgreSQL server and client"
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y postgresql postgresql-client python3
systemctl enable --now postgresql

DB_PASSWORD="$(openssl rand -hex 32)"
if [[ ! "$DB_NAME" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ || ! "$DB_USER" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]]; then
  echo "Database and role names must be simple SQL identifiers." >&2
  exit 1
fi

echo "==> Creating least-privilege application role and database (no drops)"
runuser -u postgres -- psql -v ON_ERROR_STOP=1 \
  --set=db_user="$DB_USER" --set=db_password="$DB_PASSWORD" --set=db_name="$DB_NAME" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'db_user', :'db_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'db_user') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', :'db_user', :'db_password') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'db_name', :'db_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'db_name') \gexec
SELECT format('ALTER DATABASE %I OWNER TO %I', :'db_name', :'db_user') \gexec
SQL

mkdir -p "$(dirname "$ENV_FILE")"
if [[ ! -f "$ENV_FILE" ]]; then
  cp "$ROOT/backend/.env.example" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi
DATABASE_URL="postgresql://$DB_USER:$DB_PASSWORD@127.0.0.1:5432/$DB_NAME?schema=public"
python3 - "$ENV_FILE" "$DATABASE_URL" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
url = sys.argv[2]
lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
lines = [line for line in lines if not line.lstrip().startswith("DATABASE_URL=")]
lines.append(f'DATABASE_URL="{url}"')
path.write_text("\n".join(lines) + "\n", encoding="utf-8")
PY
chown "$(stat -c '%U:%G' "$ROOT/backend")" "$ENV_FILE" 2>/dev/null || true
chmod 600 "$ENV_FILE"

echo "PostgreSQL is ready."
echo "Connection string written to $ENV_FILE (permissions 0600)."
echo "Do not expose PostgreSQL on a public interface; this setup binds only to localhost."
echo "Next: back up the authoritative SQLite file, then run the documented one-time import."
