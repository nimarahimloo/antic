#!/usr/bin/env bash
# ---------------------------------------------------------------
#
#   ./scripts/build-release.sh [output-dir]
#
# ---------------------------------------------------------------
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

OUT_DIR="${1:-$ROOT/release}"
STAMP="$(date +%Y%m%d-%H%M%S)"
NAME="antic-release-${STAMP}"
WORK="$OUT_DIR/$NAME"
WEB_DIST_DIR=".next-staging-${STAMP}"
API_DIST_DIR="$ROOT/backend/.dist-release-${STAMP}"

if [[ -e "$ROOT/$WEB_DIST_DIR" || -e "$API_DIST_DIR" ]]; then
  echo "ERROR: A release staging directory already exists for $STAMP." >&2
  exit 1
fi

cleanup() {
  # Remove only the uniquely named staging outputs created by this invocation.
  if [[ "$WEB_DIST_DIR" == .next-staging-[0-9]* && -d "$ROOT/$WEB_DIST_DIR" ]]; then
    rm -rf -- "$ROOT/$WEB_DIST_DIR"
  fi
  if [[ "$API_DIST_DIR" == "$ROOT/backend/.dist-release-$STAMP" && -d "$API_DIST_DIR" ]]; then
    rm -rf -- "$API_DIST_DIR"
  fi
}
trap cleanup EXIT

echo "==> آماده‌سازی بسته"
rm -rf "$WORK"
mkdir -p "$WORK"

echo "==> build فرانت (Next.js standalone، بدون دست‌زدن به .next فعال)"
NEXT_BUILD_DIST_DIR="$WEB_DIST_DIR" NEXT_OUTPUT_STANDALONE=true NEXT_TELEMETRY_DISABLED=1 bun run build

[[ -s "$ROOT/$WEB_DIST_DIR/BUILD_ID" ]] || {
  echo "ERROR: Next.js did not produce a valid staging BUILD_ID." >&2
  exit 1
}
[[ -s "$ROOT/$WEB_DIST_DIR/standalone/server.js" ]] || {
  echo "ERROR: Next.js standalone server.js is missing." >&2
  exit 1
}
[[ -s "$ROOT/$WEB_DIST_DIR/standalone/.next/BUILD_ID" ]] || {
  echo "ERROR: Next.js standalone BUILD_ID is missing." >&2
  exit 1
}
[[ -d "$ROOT/$WEB_DIST_DIR/static" ]] || {
  echo "ERROR: Next.js staging static assets are missing." >&2
  exit 1
}

mkdir -p "$WORK/web"
cp -a "$ROOT/$WEB_DIST_DIR/standalone/." "$WORK/web/"
mkdir -p "$WORK/web/.next"
cp -a "$ROOT/$WEB_DIST_DIR/static" "$WORK/web/.next/static"
cp -a "$ROOT/public" "$WORK/web/public"
cp "$ROOT/scripts/check-next-static-assets.mjs" "$WORK/check-next-static-assets.mjs"

echo "==> build بک‌اند (خروجی staging، بدون حذف dist فعال)"
cd "$ROOT/backend"
bun install --frozen-lockfile
bunx prisma generate
bunx tsc --project tsconfig.json --outDir "$API_DIST_DIR"
[[ -s "$API_DIST_DIR/src/index.js" ]] || {
  echo "ERROR: Backend staging build did not produce src/index.js." >&2
  exit 1
}

cd "$ROOT"
mkdir -p "$WORK/api"
cp -a "$API_DIST_DIR" "$WORK/api/dist"
mkdir -p "$WORK/api/prisma"
cp backend/prisma/schema.prisma "$WORK/api/prisma/"
cp -a backend/prisma/migrations "$WORK/api/prisma/"
cp backend/prisma/seed.ts "$WORK/api/prisma/"
cp backend/package.json "$WORK/api/"
cp -a backend/node_modules "$WORK/api/node_modules"
mkdir -p "$WORK/api/uploads"

echo "==> متادیتا"
cat > "$WORK/deploy.sh" <<'EOS'
#!/usr/bin/env bash
#   tar -xzf antic-release-*.tar.gz -C /var/www/antic-release
#   cd /var/www/antic-release && ./deploy.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TARGET="${ANTIC_ROOT:-/var/www/antic}"

echo "==> کپی به $TARGET"
mkdir -p "$TARGET"
mkdir -p "$TARGET/.next/standalone" "$TARGET/.next/server"
rsync -a --delete "$HERE/web/" "$TARGET/.next/standalone/"
cp "$TARGET/.next/standalone/.next/BUILD_ID" "$TARGET/.next/BUILD_ID"
rsync -a --delete "$TARGET/.next/standalone/.next/server/" "$TARGET/.next/server/"
rsync -a --delete "$HERE/api/dist/" "$TARGET/backend/dist/"
cp "$HERE/api/prisma/schema.prisma" "$TARGET/backend/prisma/schema.prisma"
rm -rf "$TARGET/backend/prisma/migrations"
cp -a "$HERE/api/prisma/migrations" "$TARGET/backend/prisma/migrations"
cp "$HERE/api/prisma/seed.ts" "$TARGET/backend/prisma/seed.ts"
cp "$HERE/api/package.json" "$TARGET/backend/"
rsync -a "$HERE/api/node_modules/" "$TARGET/backend/node_modules/"
mkdir -p "$TARGET/backend/uploads"

echo "==> اسکیمای دیتابیس"
cd "$TARGET/backend"
if [[ ! -f "$TARGET/backend/.env" ]]; then
  echo "Missing $TARGET/backend/.env" >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
source "$TARGET/backend/.env"
set +a
# Production must already be provisioned and migrated to PostgreSQL.
case "${DATABASE_URL:-}" in
  postgresql://*|postgres://*) ;;
  *) echo "DATABASE_URL must point to PostgreSQL; refusing to create a SQLite production database." >&2; exit 1 ;;
esac
bunx prisma validate --schema=prisma/schema.prisma
bunx prisma migrate deploy --schema=prisma/schema.prisma

echo "==> nginx"
if [ -f "$HERE/nginx/antic.conf" ]; then
  cp /etc/nginx/sites-available/antic "$HERE/nginx/antic.conf.bak" 2>/dev/null || true
  cp "$HERE/nginx/antic.conf" /etc/nginx/sites-available/antic
  ln -sf /etc/nginx/sites-available/antic /etc/nginx/sites-enabled/antic
  nginx -t && systemctl reload nginx && echo "    nginx reload OK" || echo "    !! nginx reload failed — دستی بررسی کنید"
fi

echo "==> ری‌استارت pm2"
command -v pm2 >/dev/null 2>&1 && {
  pm2 restart "$TARGET/backend/ecosystem.config.cjs" --only antic-api --update-env || pm2 start "$TARGET/backend/ecosystem.config.cjs"
  pm2 restart "$TARGET/ecosystem.config.cjs" --only antic-web --update-env || pm2 start "$TARGET/ecosystem.config.cjs"
  pm2 save >/dev/null 2>&1 || true
} || echo "!! pm2 نصب نیست — سرویس‌ها را دستی بالا بیاورید"

echo "==> health"
sleep 2
curl -sf http://127.0.0.1:3001/api/health && echo || echo "(بک‌اند هنوز بالا نیست)"
if ! curl -sf -o /dev/null http://127.0.0.1:3000/; then
  echo "ERROR: frontend root page did not respond after release." >&2
  exit 1
fi
if ! node "$HERE/check-next-static-assets.mjs" http://127.0.0.1:3000 / /login; then
  echo "ERROR: frontend references missing or unreadable Next.js static assets." >&2
  exit 1
fi
echo "Frontend pages and static assets verified."
EOS
chmod +x "$WORK/deploy.sh"

mkdir -p "$WORK/nginx"
cp deploy/nginx/antic.conf "$WORK/nginx/antic.conf"

echo "==> فشرده‌سازی"
cd "$OUT_DIR"
tar -czf "${NAME}.tar.gz" "$NAME"
rm -rf "$WORK"
ls -lh "${NAME}.tar.gz"
echo "==> آماده: $OUT_DIR/${NAME}.tar.gz"
