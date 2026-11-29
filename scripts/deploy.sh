#!/usr/bin/env bash
# Production deployment for the Next.js + Bun + Prisma/PostgreSQL stack.
# Usage: ./scripts/deploy.sh [branch]
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRANCH="${1:-main}"
BACKUP_DIR="${ANTIC_BACKUP_DIR:-/var/backups/antic-deploy}"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
cd "$ROOT"

export PATH="$PATH:/root/.bun/bin:/root/.nvm/versions/node/v22.23.4/bin"
[[ -f "$ROOT/backend/.env" ]] || { echo "Missing backend/.env" >&2; exit 1; }
set -a
# shellcheck disable=SC1091
source "$ROOT/backend/.env"
set +a

case "${DATABASE_URL:-}" in
  postgresql://*|postgres://*) ;;
  *) echo "DATABASE_URL must point to PostgreSQL. Run the approved SQLite→PostgreSQL migration first." >&2; exit 1 ;;
esac
command -v bun >/dev/null || { echo "Bun is required" >&2; exit 1; }
command -v pm2 >/dev/null || { echo "PM2 is required" >&2; exit 1; }
command -v pg_dump >/dev/null || { echo "postgresql-client (pg_dump) is required" >&2; exit 1; }

echo "==> Pre-deploy PostgreSQL backup"
umask 077
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > "$BACKUP_DIR/postgres-$STAMP.dump"
[[ -s "$BACKUP_DIR/postgres-$STAMP.dump" ]] || { echo "PostgreSQL backup is empty" >&2; exit 1; }

echo "==> Backup deployment metadata and uploads"
mkdir -p "$BACKUP_DIR/uploads-$STAMP"
if [[ -d "$ROOT/backend/uploads" ]]; then
  rsync -a "$ROOT/backend/uploads/" "$BACKUP_DIR/uploads-$STAMP/" 2>/dev/null || cp -a "$ROOT/backend/uploads/." "$BACKUP_DIR/uploads-$STAMP/"
fi
cp -a "$ROOT/backend/.env" "$BACKUP_DIR/backend.env.$STAMP"
pm2 save >/dev/null 2>&1 || true
[[ ! -f /root/.pm2/dump.pm2 ]] || cp -a /root/.pm2/dump.pm2 "$BACKUP_DIR/dump.pm2.$STAMP"

echo "==> Fetch target branch before reconciling local Git state"
git fetch origin "$BRANCH"
TARGET_REF="origin/$BRANCH"
CURRENT_BRANCH="$(git branch --show-current)"

if [[ -n "$(git status --porcelain)" ]]; then
  # A server-side edit is only safe to reconcile when it is byte-for-byte
  # identical to the requested remote commit. Never discard staged changes.
  if [[ "$CURRENT_BRANCH" != "$BRANCH" ]]; then
    echo "Working tree is dirty on '$CURRENT_BRANCH', not target branch '$BRANCH'; refusing to switch branches." >&2
    git status --short
    exit 1
  fi

  if [[ -n "$(git diff --cached --name-only)" ]]; then
    echo "Staged changes detected; refusing to reconcile the working tree." >&2
    git status --short
    exit 1
  fi

  if ! git merge-base --is-ancestor HEAD "$TARGET_REF"; then
    echo "Local branch is not behind $TARGET_REF; refusing a non-fast-forward reconciliation." >&2
    git status --short
    exit 1
  fi

  mapfile -t tracked_changes < <(git diff --name-only)
  mapfile -t untracked_files < <(git ls-files --others --exclude-standard)

  for file in "${tracked_changes[@]}"; do
    if [[ ! -f "$ROOT/$file" ]] ||
      ! git cat-file -e "$TARGET_REF:$file" 2>/dev/null ||
      ! cmp -s -- "$ROOT/$file" <(git show "$TARGET_REF:$file"); then
      echo "Local tracked file differs from $TARGET_REF: $file" >&2
      git status --short
      exit 1
    fi
  done

  for file in "${untracked_files[@]}"; do
    if [[ ! -f "$ROOT/$file" ]] ||
      ! git cat-file -e "$TARGET_REF:$file" 2>/dev/null ||
      ! cmp -s -- "$ROOT/$file" <(git show "$TARGET_REF:$file"); then
      echo "Untracked file is not identical to a file in $TARGET_REF: $file" >&2
      git status --short
      exit 1
    fi
  done

  echo "Local changes exactly match $TARGET_REF; aligning Git metadata without changing working files."
  git reset --mixed "$TARGET_REF"
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree is still not clean after safe reconciliation; refusing deployment." >&2
  git status --short
  exit 1
fi

echo "==> Checkout and update $BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

echo "==> Install and build frontend"
export BACKEND_INTERNAL_URL="${BACKEND_INTERNAL_URL:-http://127.0.0.1:3001}"
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://pardehantic.ir}"
export NEXT_TELEMETRY_DISABLED=1
bun install --frozen-lockfile
bun run build

echo "==> Install, generate Prisma client, validate and build backend"
cd "$ROOT/backend"
bun install --frozen-lockfile
bunx prisma validate --schema=prisma/schema.prisma
bunx prisma generate --schema=prisma/schema.prisma
# Apply reviewed, version-controlled migrations only. Production must already
# have completed the one-time SQLite -> PostgreSQL cutover.
bunx prisma migrate deploy --schema=prisma/schema.prisma
bun run build
cd "$ROOT"

echo "==> Restart services"
if pm2 describe antic-api >/dev/null 2>&1; then
  pm2 restart antic-api --update-env
else
  pm2 start "$ROOT/backend/ecosystem.config.cjs"
fi
if pm2 describe antic-web >/dev/null 2>&1; then
  pm2 restart antic-web --update-env
else
  pm2 start "$ROOT/ecosystem.config.cjs"
fi
pm2 save

echo "==> Nginx validation and reload"
if command -v nginx >/dev/null && [[ -f "$ROOT/deploy/nginx/antic.conf" ]]; then
  install -m 0644 "$ROOT/deploy/nginx/antic.conf" /etc/nginx/sites-available/antic
  ln -sfn /etc/nginx/sites-available/antic /etc/nginx/sites-enabled/antic
  nginx -t
  systemctl reload nginx
fi

echo "==> Health checks"
for attempt in {1..20}; do
  if curl -fsS http://127.0.0.1:3001/api/health >/dev/null &&
     curl -fsS http://127.0.0.1:3000/ >/dev/null; then
    echo "Deployment successful."
    exit 0
  fi
  sleep 2
done

echo "Health checks failed. PostgreSQL backup: $BACKUP_DIR/postgres-$STAMP.dump" >&2
pm2 status
exit 1
