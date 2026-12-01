#!/usr/bin/env bash
# ---------------------------------------------------------------
# ساخت بستهٔ انتشار (release bundle) بدون نیاز به git روی سرور
#
#   ./scripts/build-release.sh [output-dir]
#
# خروجی: antic-release-<timestamp>.tar.gz
# شامل: فرانت standalone + بک‌اند کامپایل‌شده + اسکیما + اسکریپت راه‌اندازی
# ---------------------------------------------------------------
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

OUT_DIR="${1:-$ROOT/release}"
STAMP="$(date +%Y%m%d-%H%M%S)"
NAME="antic-release-${STAMP}"
WORK="$OUT_DIR/$NAME"
STAGING_DIST_DIR=".next-staging-${STAMP}"

cleanup() {
  # Never touch the live .next directory; only remove this run's staging build.
  if [[ -d "$ROOT/$STAGING_DIST_DIR" ]]; then
    rm -rf -- "$ROOT/$STAGING_DIST_DIR"
  fi
}
trap cleanup EXIT

echo "==> پاک‌سازی"
rm -rf "$WORK"
mkdir -p "$WORK"

echo "==> build فرانت (Next.js standalone, isolated staging output)"
[[ ! -e "$ROOT/$STAGING_DIST_DIR" ]] || {
  echo "Staging directory already exists: $ROOT/$STAGING_DIST_DIR" >&2
  exit 1
}
NEXT_BUILD_DIST_DIR="$STAGING_DIST_DIR" NEXT_OUTPUT_STANDALONE=true NEXT_TELEMETRY_DISABLED=1 bun run build

[[ -s "$ROOT/$STAGING_DIST_DIR/BUILD_ID" ]] || {
  echo "Next.js build did not produce $STAGING_DIST_DIR/BUILD_ID" >&2
  exit 1
}
[[ -d "$ROOT/$STAGING_DIST_DIR/standalone" && -d "$ROOT/$STAGING_DIST_DIR/static" ]] || {
  echo "Next.js standalone build output is incomplete in $STAGING_DIST_DIR" >&2
  exit 1
}

mkdir -p "$WORK/web"
cp -r "$STAGING_DIST_DIR/standalone/." "$WORK/web/"
mkdir -p "$WORK/web/.next"
cp -r "$STAGING_DIST_DIR/static" "$WORK/web/.next/static"
cp -r public "$WORK/web/public"

echo "==> build بک‌اند (tsc → dist)"
cd "$ROOT/backend"
bun install
bunx prisma generate
rm -rf dist && bun run build

cd "$ROOT"
mkdir -p "$WORK/api"
cp -r backend/dist "$WORK/api/dist"
mkdir -p "$WORK/api/prisma"
cp backend/prisma/schema.prisma "$WORK/api/prisma/"
cp -r backend/prisma/migrations "$WORK/api/prisma/"
cp backend/prisma/seed.ts "$WORK/api/prisma/"
cp backend/package.json "$WORK/api/"
cp -r backend/node_modules "$WORK/api/node_modules"
# دیتابیس هرگز نباید داخل بستهٔ انتشار برود
mkdir -p "$WORK/api/uploads"

echo "==> متادیتا"
cat > "$WORK/deploy.sh" <<'EOS'
#!/usr/bin/env bash
# روی سرور اجرا می‌شود:
#   tar -xzf antic-release-*.tar.gz -C /var/www/antic-release
#   cd /var/www/antic-release && ./deploy.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TARGET="${ANTIC_ROOT:-/var/www/antic}"

echo "==> کپی به $TARGET"
mkdir -p "$TARGET"
rsync -a --delete "$HERE/web/" "$TARGET/web/"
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
  pm2 restart antic-api --update-env || pm2 start "$TARGET/backend/ecosystem.config.cjs"
  pm2 restart antic-web --update-env || pm2 start "$TARGET/ecosystem.config.cjs"
  pm2 save >/dev/null 2>&1 || true
} || echo "!! pm2 نصب نیست — سرویس‌ها را دستی بالا بیاورید"

echo "==> health"
sleep 2
curl -sf http://127.0.0.1:3001/api/health && echo || echo "(بک‌اند هنوز بالا نیست)"
curl -sf -o /dev/null http://127.0.0.1:3000/ && echo "فرانت OK" || echo "(فرانت هنوز بالا نیست)"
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
