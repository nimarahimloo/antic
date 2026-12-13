#!/usr/bin/env bash
# Production deployment for the Next.js + Bun + Prisma/PostgreSQL stack.
# Usage: bash scripts/deploy.sh [branch]
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRANCH="${1:-main}"
BACKUP_DIR="${ANTIC_BACKUP_DIR:-/var/backups/antic-deploy}"
LOCK_FILE="${ANTIC_DEPLOY_LOCK_FILE:-/var/lock/antic-deploy.lock}"
STAMP="$(date +%Y%m%d-%H%M%S)"
STAGING_DIST_DIR=".next-staging-${STAMP}"
PREVIOUS_DIST_DIR=".next-previous-${STAMP}"
LOCAL_BACKUP_DELETIONS=()
PREVIOUS_BUILD_MOVED=0
NEW_BUILD_INSTALLED=0

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

command -v flock >/dev/null || fail "flock is required (util-linux)."
mkdir -p "$(dirname "$LOCK_FILE")"
exec 9>"$LOCK_FILE"
flock -n 9 || fail "Another antic deployment is already running."

cd "$ROOT"
export PATH="$PATH:/root/.bun/bin:/root/.nvm/versions/node/v22.23.4/bin"

NEXT_ENV_BACKUP=""
TSCONFIG_BACKUP=""
BUILD_CONFIG_BACKUP_READY=0

restore_build_config() {
  [[ "$BUILD_CONFIG_BACKUP_READY" -eq 1 ]] || return 0

  local restore_failed=0
  cp -p -- "$NEXT_ENV_BACKUP" "$ROOT/next-env.d.ts" || restore_failed=1
  cp -p -- "$TSCONFIG_BACKUP" "$ROOT/tsconfig.json" || restore_failed=1

  if [[ "$restore_failed" -eq 0 ]]; then
    BUILD_CONFIG_BACKUP_READY=0
    rm -f -- "$NEXT_ENV_BACKUP" "$TSCONFIG_BACKUP"
    NEXT_ENV_BACKUP=""
    TSCONFIG_BACKUP=""
  else
    echo "CRITICAL: Could not restore Next.js-generated TypeScript configuration files." >&2
    return 1
  fi
}

cleanup() {
  # Restore tracked files that Next.js may rewrite when building with a custom distDir.
  restore_build_config || true

  # Only remove the uniquely named staging directory created by this run.
  if [[ "$STAGING_DIST_DIR" == .next-staging-[0-9]* && -d "$ROOT/$STAGING_DIST_DIR" ]]; then
    rm -rf -- "$ROOT/$STAGING_DIST_DIR"
  fi
}
trap cleanup EXIT

[[ -f "$ROOT/backend/.env" ]] || fail "Missing backend/.env"
set -a
# shellcheck disable=SC1091
source "$ROOT/backend/.env"
set +a
unset NEXT_BUILD_DIST_DIR || true

case "${DATABASE_URL:-}" in
  postgresql://*|postgres://*) ;;
  *) fail "DATABASE_URL must point to PostgreSQL. Run the approved SQLite-to-PostgreSQL migration first." ;;
esac

for required_command in bun pm2 pg_dump pg_isready curl git node df awk find; do
  command -v "$required_command" >/dev/null || fail "$required_command is required."
done


pg_isready --dbname="${DATABASE_URL%%\?*}" --quiet ||
  fail "PostgreSQL is not accepting connections; no deployment changes were made."
pm2 ping >/dev/null 2>&1 || fail "PM2 daemon is not responding."

if command -v nginx >/dev/null 2>&1; then
  nginx -t || fail "Existing Nginx configuration is invalid; refusing deployment."
fi


# Never reset, restore, stash, or overwrite server-side changes. An absent
# tracked backup artifact (*.bak*) is preserved as-is if it is the only local
# change and the remote branch has not touched it. Executable-bit differences
# are ignored for this check only; file contents are still verified.
CURRENT_BRANCH="$(git branch --show-current)"
[[ "$CURRENT_BRANCH" == "$BRANCH" ]] || {
  git status --short
  fail "Currently on '$CURRENT_BRANCH'; refusing to deploy requested branch '$BRANCH'."
}

validate_worktree() {
  local path status
  LOCAL_BACKUP_DELETIONS=()

  if [[ -n "$(git diff --cached --name-only)" ]]; then
    git status --short
    fail "Staged Git changes detected; refusing deployment."
  fi

  mapfile -d '' -t tracked_changes < <(git -c core.filemode=false diff --name-only -z)
  for path in "${tracked_changes[@]}"; do
    status="$(git status --porcelain=v1 -- "$path")"
    if [[ "$path" == *.bak* && "$status" == " D $path" && ! -e "$ROOT/$path" ]]; then
      LOCAL_BACKUP_DELETIONS+=("$path")
      continue
    fi
    git status --short
    fail "Tracked working-tree change detected: $path"
  done

  UNTRACKED_FILES="$(git ls-files --others --exclude-standard)"
  [[ -z "$UNTRACKED_FILES" ]] || {
    printf 'Untracked files detected:\n%s\n' "$UNTRACKED_FILES" >&2
    fail "Refusing deployment with untracked files."
  }
}

validate_worktree
echo "==> Fetch target branch"
git fetch origin "$BRANCH"
TARGET_REF="origin/$BRANCH"
git merge-base --is-ancestor HEAD "$TARGET_REF" ||
  fail "Local HEAD is not an ancestor of $TARGET_REF; refusing non-fast-forward deployment."

# If upstream changes any preserved server-only backup deletion, stop rather
# than silently restoring it or creating a checkout conflict.
for path in "${LOCAL_BACKUP_DELETIONS[@]}"; do
  if ! git diff --quiet HEAD "$TARGET_REF" -- "$path"; then
    fail "The remote branch changed locally absent backup '$path'; resolve that path explicitly before deploying."
  fi
done

echo "==> Fast-forward source checkout"
git -c core.filemode=false pull --ff-only origin "$BRANCH"

# Re-check after pull. Only the same absent backup artifacts may remain different.
PRE_PULL_BACKUP_DELETIONS=("${LOCAL_BACKUP_DELETIONS[@]}")
validate_worktree
if [[ "${#LOCAL_BACKUP_DELETIONS[@]}" -ne "${#PRE_PULL_BACKUP_DELETIONS[@]}" ]]; then
  git status --short
  fail "The set of locally absent backup artifacts changed during pull."
fi
for index in "${!PRE_PULL_BACKUP_DELETIONS[@]}"; do
  [[ "${LOCAL_BACKUP_DELETIONS[$index]}" == "${PRE_PULL_BACKUP_DELETIONS[$index]}" ]] ||
    fail "The set of locally absent backup artifacts changed during pull."
done

# Clean old build artifacts only when the currently served build is demonstrably healthy.
# This preserves the last known-good rollback build if the running frontend is already broken.
if [[ -s "$ROOT/.next/BUILD_ID" && -d "$ROOT/.next/server" ]] &&
   curl -fsS --max-time 8 http://127.0.0.1:3000/ >/dev/null; then
  find "$ROOT" -mindepth 1 -maxdepth 1 -type d \
    \( -name '.next-staging-*' -o -name '.next-previous-*' -o -name '.next-failed-*' \) \
    -exec rm -rf -- {} +
else
  find "$ROOT" -mindepth 1 -maxdepth 1 -type d \
    \( -name '.next-staging-*' -o -name '.next-failed-*' \) \
    -exec rm -rf -- {} +
  echo "WARNING: Current frontend is not healthy; preserving .next-previous-* rollback directories." >&2
fi

# Check disk space after safe cleanup so stale build artifacts cannot block recovery.
AVAILABLE_KB="$(df -Pk "$ROOT" | awk 'NR==2 {print $4}')"
MIN_FREE_KB="${ANTIC_MIN_FREE_KB:-2097152}"
[[ "$AVAILABLE_KB" =~ ^[0-9]+$ ]] || fail "Could not determine free disk space."
(( AVAILABLE_KB >= MIN_FREE_KB )) ||
  fail "Only $((AVAILABLE_KB / 1024)) MiB free; at least $((MIN_FREE_KB / 1024)) MiB is required."

mkdir -p "$BACKUP_DIR"

# Verify production prerequisites and take backups before database/schema work.
echo "==> Pre-deploy PostgreSQL backup"
umask 077
pg_dump --format=custom --no-owner --no-acl "${DATABASE_URL%%\?*}" > "$BACKUP_DIR/postgres-$STAMP.dump"
[[ -s "$BACKUP_DIR/postgres-$STAMP.dump" ]] || fail "PostgreSQL backup is empty."

echo "==> Backup deployment metadata and uploads"
mkdir -p "$BACKUP_DIR/uploads-$STAMP"
if [[ -d "$ROOT/backend/uploads" ]]; then
  rsync -a "$ROOT/backend/uploads/" "$BACKUP_DIR/uploads-$STAMP/" 2>/dev/null ||
    cp -a "$ROOT/backend/uploads/." "$BACKUP_DIR/uploads-$STAMP/"
fi
cp -a "$ROOT/backend/.env" "$BACKUP_DIR/backend.env.$STAMP"
pm2 save >/dev/null 2>&1 || true
[[ ! -f /root/.pm2/dump.pm2 ]] || cp -a /root/.pm2/dump.pm2 "$BACKUP_DIR/dump.pm2.$STAMP"

# The 077 above protects backup files only; builds must produce world-readable
# output or the nginx worker (www-data) gets EACCES on .next/static.
umask 022

# Build Next.js into a separate directory. The currently served .next stays
# intact until the new build and backend build both finish successfully.
echo "==> Install and build frontend in staging directory"
export BACKEND_INTERNAL_URL="${BACKEND_INTERNAL_URL:-http://127.0.0.1:3001}"
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://pardehantic.ir}"
export NEXT_TELEMETRY_DISABLED=1
[[ ! -e "$ROOT/$STAGING_DIST_DIR" ]] || fail "Staging directory already exists: $STAGING_DIST_DIR"
[[ ! -e "$ROOT/$PREVIOUS_DIST_DIR" ]] || fail "Previous-build directory already exists: $PREVIOUS_DIST_DIR"
bun install --frozen-lockfile

# Next.js 16 may rewrite these tracked files to reference the temporary distDir.
# Snapshot the post-pull source versions and restore them on both success and failure.
NEXT_ENV_BACKUP="$(mktemp "${TMPDIR:-/tmp}/antic-next-env.XXXXXX")"
TSCONFIG_BACKUP="$(mktemp "${TMPDIR:-/tmp}/antic-tsconfig.XXXXXX")"
cp -p -- "$ROOT/next-env.d.ts" "$NEXT_ENV_BACKUP"
cp -p -- "$ROOT/tsconfig.json" "$TSCONFIG_BACKUP"
BUILD_CONFIG_BACKUP_READY=1

NEXT_BUILD_DIST_DIR="$STAGING_DIST_DIR" NEXT_OUTPUT_STANDALONE=true bun run build
restore_build_config || fail "Could not restore Next.js-generated TypeScript configuration files."
git diff --quiet -- next-env.d.ts tsconfig.json ||
  fail "Next.js build left tracked TypeScript configuration changes behind."
[[ -s "$ROOT/$STAGING_DIST_DIR/BUILD_ID" ]] ||
  fail "Next.js build did not produce $STAGING_DIST_DIR/BUILD_ID; live build was not replaced."
[[ -d "$ROOT/$STAGING_DIST_DIR/server" ]] ||
  fail "Next.js build is missing its server output; live build was not replaced."

[[ -s "$ROOT/$STAGING_DIST_DIR/standalone/server.js" ]] ||
  fail "Next.js build is missing standalone/server.js; live build was not replaced."
[[ -s "$ROOT/$STAGING_DIST_DIR/standalone/$STAGING_DIST_DIR/BUILD_ID" ]] ||
  fail "Next.js standalone output is missing its BUILD_ID."
[[ -d "$ROOT/$STAGING_DIST_DIR/static" ]] ||
  fail "Next.js build is missing static assets."
[[ -d "$ROOT/$STAGING_DIST_DIR/standalone/$STAGING_DIST_DIR" ]] ||
  fail "Next.js standalone output is missing its dist directory."
mkdir -p "$ROOT/$STAGING_DIST_DIR/standalone/$STAGING_DIST_DIR/static" "$ROOT/$STAGING_DIST_DIR/standalone/public"
cp -a "$ROOT/$STAGING_DIST_DIR/static/." "$ROOT/$STAGING_DIST_DIR/standalone/$STAGING_DIST_DIR/static/"
cp -a "$ROOT/public/." "$ROOT/$STAGING_DIST_DIR/standalone/public/"

echo "==> Install, generate Prisma client, validate and build backend"
cd "$ROOT/backend"
bun install --frozen-lockfile
bunx prisma validate --schema=prisma/schema.prisma
bunx prisma generate --schema=prisma/schema.prisma
# Apply reviewed, version-controlled migrations only. Production must already
# have completed the one-time SQLite -> PostgreSQL cutover.
bunx prisma migrate deploy --schema=prisma/schema.prisma
bun run build

# Validate the deployed data/upload references before touching live processes.
(bun run postdeploy) || fail "Backend post-deploy integrity check failed; live services were not restarted."
cd "$ROOT"

# Swap the validated build atomically on the same filesystem.
chmod -R a+rX "$ROOT/$STAGING_DIST_DIR"
echo "==> Activate validated frontend build"
if [[ -e "$ROOT/.next" ]]; then
  mv -- "$ROOT/.next" "$ROOT/$PREVIOUS_DIST_DIR"
  PREVIOUS_BUILD_MOVED=1
fi
if ! mv -- "$ROOT/$STAGING_DIST_DIR" "$ROOT/.next"; then
  if [[ "$PREVIOUS_BUILD_MOVED" -eq 1 ]]; then
    mv -- "$ROOT/$PREVIOUS_DIST_DIR" "$ROOT/.next" || true
    PREVIOUS_BUILD_MOVED=0
  fi
  fail "Could not activate the new Next.js build."
fi
NEW_BUILD_INSTALLED=1

# Preserve the Next.js image-optimizer cache across deploys. The runtime
# cache lives under standalone/<distDir>/cache/images and the distDir name
# changes every release, so without this the optimizer regenerates every
# image cold (1-2s each) for the first visitors after each deploy.
if [[ "$PREVIOUS_BUILD_MOVED" -eq 1 && -d "$ROOT/$PREVIOUS_DIST_DIR/standalone" ]]; then
  prev_image_cache="$(find "$ROOT/$PREVIOUS_DIST_DIR/standalone" -maxdepth 3 -type d -path "*/cache/images" | head -n 1)"
  if [[ -n "$prev_image_cache" && -d "$prev_image_cache" ]]; then
    new_image_cache="$ROOT/.next/standalone/$STAGING_DIST_DIR/cache/images"
    mkdir -p "$new_image_cache"
    if cp -a "$prev_image_cache/." "$new_image_cache/"; then
      echo "Preserved $(find "$new_image_cache" -type f | wc -l) cached optimized images from the previous build."
    else
      echo "WARNING: could not copy the image cache from the previous build." >&2
    fi
  fi
fi

# Update the running processes only after both builds are ready. Keep failures
# in the script's control flow so the rollback block below always gets a chance.
DEPLOY_FAILURE=""
echo "==> Restart services"
if pm2 describe antic-api >/dev/null 2>&1; then
  pm2 restart "$ROOT/backend/ecosystem.config.cjs" --only antic-api --update-env || DEPLOY_FAILURE="Could not restart antic-api from its ecosystem config."
else
  pm2 start "$ROOT/backend/ecosystem.config.cjs" || DEPLOY_FAILURE="Could not start antic-api."
fi

if [[ -z "$DEPLOY_FAILURE" ]]; then
  if pm2 describe antic-web >/dev/null 2>&1; then
    pm2 restart "$ROOT/ecosystem.config.cjs" --only antic-web --update-env || DEPLOY_FAILURE="Could not restart antic-web from its ecosystem config."
  else
    pm2 start "$ROOT/ecosystem.config.cjs" || DEPLOY_FAILURE="Could not start antic-web."
  fi
fi

# Validate Nginx before reloading it; a failed test must fail the deployment.
if [[ -z "$DEPLOY_FAILURE" ]] && command -v nginx >/dev/null && [[ -f "$ROOT/deploy/nginx/antic.conf" ]]; then
  echo "==> Nginx validation and reload"
  if ! install -m 0644 "$ROOT/deploy/nginx/antic.conf" /etc/nginx/sites-available/pardehantic ||
     ! rm -f /etc/nginx/sites-enabled/antic /etc/nginx/sites-available/antic ||
     ! ln -sfn /etc/nginx/sites-available/pardehantic /etc/nginx/sites-enabled/pardehantic ||
     ! nginx -t ||
     ! systemctl reload nginx; then
    DEPLOY_FAILURE="Nginx validation or reload failed."
  fi
fi

EXPECTED_BUILD_ID="$(cat "$ROOT/.next/BUILD_ID")"

health_check() {
  local api_state web_state current_build_id
  api_state="$(pm2 jlist | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const a=JSON.parse(s);const p=a.find(x=>x.name==="antic-api");process.stdout.write(p?.pm2_env?.status||"missing")}catch{process.stdout.write("invalid")}})')"
  web_state="$(pm2 jlist | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const a=JSON.parse(s);const p=a.find(x=>x.name==="antic-web");process.stdout.write(p?.pm2_env?.status||"missing")}catch{process.stdout.write("invalid")}})')"
  current_build_id="$(cat "$ROOT/.next/BUILD_ID" 2>/dev/null || true)"

  [[ "$api_state" == "online" && "$web_state" == "online" ]] &&
    [[ "$current_build_id" == "$EXPECTED_BUILD_ID" ]] &&
    curl -fsS --max-time 8 http://127.0.0.1:3001/api/health >/dev/null &&
    curl -fsS --max-time 10 http://127.0.0.1:3000/ >/dev/null &&
    curl -fsS --max-time 10 http://127.0.0.1:3000/login >/dev/null
}

HEALTH_OK=0
if [[ -z "$DEPLOY_FAILURE" ]]; then
  echo "==> Health checks"
  for attempt in {1..20}; do
    if health_check; then
      HEALTH_OK=1
      break
    fi
    sleep 2
  done
fi


if [[ "$HEALTH_OK" -eq 1 ]]; then
  echo "==> Verify Next.js assets referenced by live pages"
  if ! node "$ROOT/scripts/check-next-static-assets.mjs" http://127.0.0.1:3000 / /login; then
    HEALTH_OK=0
    DEPLOY_FAILURE="A live page references a missing or unreadable Next.js static asset."
  fi
fi

if [[ "$HEALTH_OK" -eq 1 ]]; then
  # Purge the edge + origin caches after a release so replaced assets and
  # pages are served fresh instead of lingering for the whole cache TTL.
  echo "==> Purge caches"
  if [[ -d /var/cache/nginx ]]; then
    find /var/cache/nginx -mindepth 1 -maxdepth 1 -exec rm -rf -- {} + 2>/dev/null || true
  fi
  # Warm the image optimizer for key pages (best-effort; never fails deploy).
  echo "==> Warm image optimizer cache"
  node "$ROOT/scripts/warm-next-images.mjs" http://127.0.0.1:3000 ||
    echo "WARNING: image warm-up failed; continuing." >&2
  # Optional Cloudflare edge purge. Prefer a dedicated zone token
  # (CLOUDFLARE_ZONE_API_TOKEN with Zone.Read + Zone.Cache Purge on this zone,
  # optionally pinned via CLOUDFLARE_ZONE_ID); fall back to CLOUDFLARE_API_TOKEN.
  # The Workers AI token normally has no zone access, and this site's DNS is
  # DNS-only, so an inaccessible zone simply skips the purge — the nginx
  # origin cache cleared above is the cache that actually serves traffic.
  zone_token="${CLOUDFLARE_ZONE_API_TOKEN:-${CLOUDFLARE_API_TOKEN:-}}"
  if [[ -n "$zone_token" || -n "${CLOUDFLARE_ZONE_ID:-}" ]]; then
    zone_name="$(printf '%s' "${NEXT_PUBLIC_SITE_URL:-https://pardehantic.ir}" | sed -E 's#^https?://##; s#[:/].*$##')"
    zone_id="${CLOUDFLARE_ZONE_ID:-}"
    if [[ -z "$zone_id" && -n "$zone_token" ]]; then
      zone_id="$(curl -sS --max-time 20 -H "Authorization: Bearer $zone_token" "https://api.cloudflare.com/client/v4/zones?name=$zone_name" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const d=JSON.parse(s);process.stdout.write((d.result&&d.result[0]&&d.result[0].id)||"")}catch{process.stdout.write("")}})' 2>/dev/null || true)"
    fi
    if [[ -n "$zone_id" && -n "$zone_token" ]]; then
      purge_response="$(curl -sS --max-time 30 -X POST \
        -H "Authorization: Bearer $zone_token" \
        -H 'Content-Type: application/json' \
        --data '{"purge_everything":true}' \
        "https://api.cloudflare.com/client/v4/zones/$zone_id/purge_cache" 2>&1 || true)"
      if printf '%s' "$purge_response" | grep -q '"success":true'; then
        echo "Cloudflare edge cache purged for $zone_name"
      else
        echo "WARNING: Cloudflare cache purge failed; the token needs Zone.Cache Purge permission on $zone_name. Response: $(printf '%s' "$purge_response" | head -c 200)" >&2
      fi
    else
      echo "INFO: No Cloudflare zone accessible with the configured token; skipping edge purge (origin cache already cleared)."
    fi
  fi

  pm2 save || echo "WARNING: PM2 process list could not be saved." >&2

  # Healthy release: discard every rollback/staging artifact. .next is canonical.
  find "$ROOT" -mindepth 1 -maxdepth 1 -type d \
    \( -name '.next-staging-*' -o -name '.next-previous-*' -o -name '.next-failed-*' \) \
    -exec rm -rf -- {} +

  echo "Deployment successful. Active Next.js BUILD_ID: $EXPECTED_BUILD_ID"
  exit 0
fi

# Restore the previous frontend build if the new version is not healthy.
if [[ -z "$DEPLOY_FAILURE" ]]; then
  DEPLOY_FAILURE="Local health checks did not pass within 40 seconds."
fi
echo "ERROR: $DEPLOY_FAILURE Attempting frontend build rollback." >&2
if [[ "$NEW_BUILD_INSTALLED" -eq 1 && "$PREVIOUS_BUILD_MOVED" -eq 1 && -d "$ROOT/$PREVIOUS_DIST_DIR" ]]; then
  FAILED_DIST_DIR=".next-failed-${STAMP}"
  if mv -- "$ROOT/.next" "$ROOT/$FAILED_DIST_DIR"; then
    if mv -- "$ROOT/$PREVIOUS_DIST_DIR" "$ROOT/.next"; then
      PREVIOUS_BUILD_MOVED=0
      NEW_BUILD_INSTALLED=0
      if pm2 describe antic-web >/dev/null 2>&1; then
        pm2 restart antic-web --update-env || true
      fi
      echo "Previous frontend build restored. Failed build retained at: $ROOT/$FAILED_DIST_DIR" >&2
    else
      mv -- "$ROOT/$FAILED_DIST_DIR" "$ROOT/.next" || true
      echo "CRITICAL: Could not restore previous frontend build automatically." >&2
    fi
  else
    echo "CRITICAL: Could not move the failed frontend build aside for rollback." >&2
  fi
else
  echo "No previous frontend build is available for automatic rollback." >&2
fi

pm2 status
printf 'PostgreSQL backup: %s\n' "$BACKUP_DIR/postgres-$STAMP.dump" >&2
exit 1
