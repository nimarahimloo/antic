#!/usr/bin/env bash
# بازیابی آسان از بک‌آپ کامل یا نسخه سبک بله
#
# مثال‌ها:
#   ./scripts/full-restore.sh
#       → آخرین antic-full روی سرور
#   ./scripts/full-restore.sh /var/backups/antic/antic-full-....zip
#   ./scripts/full-restore.sh ~/antic-light-....zip
#       → فایلی که از بله دانلود کردی و روی سرور کپی کردی
#   ./scripts/full-restore.sh --yes /path/to.zip
#       → بدون سؤال تأیید
#
set -euo pipefail

ROOT="${ANTIC_ROOT:-/var/www/antic}"
BACKUP_DIR="${ANTIC_BACKUP_DIR:-/var/backups/antic}"
STAMP="$(date +%Y%m%d-%H%M%S)"
SAFETY="${BACKUP_DIR}/pre-restore-${STAMP}"
YES=0
ZIP=""

for arg in "$@"; do
  case "$arg" in
    -y|--yes) YES=1 ;;
    -h|--help)
      sed -n '2,12p' "$0"
      exit 0
      ;;
    *) ZIP="$arg" ;;
  esac
done

if [[ -z "$ZIP" ]]; then
  ZIP="$(ls -t "$BACKUP_DIR"/antic-full-*.zip 2>/dev/null | head -1 || true)"
fi

if [[ -z "$ZIP" || ! -f "$ZIP" ]]; then
  echo "فایل بک‌آپ پیدا نشد."
  echo
  echo "روی سرور:"
  ls -lt "$BACKUP_DIR"/antic-full-*.zip 2>/dev/null | head -5 || echo "  (full نیست)"
  ls -lt "$BACKUP_DIR"/antic-light-*.zip 2>/dev/null | head -5 || echo "  (light نیست)"
  echo
  echo "از بله: فایل light را دانلود کن، بعد:"
  echo "  scp antic-light-....zip root@SERVER:/var/backups/antic/"
  echo "  $0 /var/backups/antic/antic-light-....zip"
  exit 1
fi

BASE="$(basename "$ZIP")"
echo "========================================"
echo " بازیابی آنتیک"
echo " فایل: $ZIP"
echo " ریشه: $ROOT"
echo "========================================"

if [[ "$BASE" == antic-light-* ]]; then
  echo "نوع: نسخه سبک بله (دیتابیس + env + تنظیمات)"
  echo "توجه: uploads داخل این فایل نیست — عکس‌ها عوض نمی‌شوند."
elif [[ "$BASE" == antic-full-* ]]; then
  echo "نوع: بک‌آپ کامل (db + uploads + env + nginx + pm2)"
else
  echo "نوع: ناشناخته — هرچه داخل zip باشد بازیابی می‌شود"
fi
echo

if [[ "$YES" -ne 1 ]]; then
  read -r -p "ادامه بدهم؟ [y/N] " ans
  [[ "${ans:-}" == "y" || "${ans:-}" == "Y" ]] || { echo "لغو شد"; exit 0; }
fi

mkdir -p "$SAFETY/db" "$SAFETY/uploads" "$SAFETY/env" "$BACKUP_DIR"

echo "==> توقف API"
API_WAS_RUNNING=0
if command -v pm2 >/dev/null 2>&1 && pm2 describe antic-api >/dev/null 2>&1; then
  API_WAS_RUNNING=1
  pm2 stop antic-api
fi
restart_api_on_exit() {
  if [[ "$API_WAS_RUNNING" == "1" ]]; then
    pm2 restart antic-api --update-env || pm2 start "$ROOT/backend/ecosystem.config.cjs" || true
    pm2 save >/dev/null 2>&1 || true
  fi
}
trap restart_api_on_exit EXIT
fuser -k 3001/tcp 2>/dev/null || true
sleep 1

echo "==> کپی ایمنی وضعیت فعلی → $SAFETY"
[[ -f "$ROOT/backend/prisma/dev.db" ]] && cp -a "$ROOT/backend/prisma/dev.db" "$SAFETY/db/" || true
[[ -f "$ROOT/backend/.env" ]] && cp -a "$ROOT/backend/.env" "$SAFETY/env/" || true
if [[ -d "$ROOT/backend/uploads" ]]; then
  rsync -a "$ROOT/backend/uploads/" "$SAFETY/uploads/" 2>/dev/null || true
fi

WORKDIR="$(mktemp -d /tmp/antic-restore-XXXXXX)"
cleanup() {
  rm -rf "$WORKDIR"
  restart_api_on_exit
}
trap cleanup EXIT

echo "==> باز کردن zip"
if ! command -v unzip >/dev/null 2>&1; then
  echo "ERROR: unzip نصب نیست → apt install -y unzip"
  exit 1
fi
unzip -q "$ZIP" -d "$WORKDIR"

SRC="$(find "$WORKDIR" -maxdepth 2 -type d \( -name 'antic-full-*' -o -name 'antic-light-*' -o -name 'antic-backup-*' \) | head -1 || true)"
if [[ -z "$SRC" ]]; then
  # شاید محتویات مستقیم db/ env/ باشد
  if [[ -d "$WORKDIR/db" || -f "$WORKDIR/db/dev.db" ]]; then
    SRC="$WORKDIR"
  else
    SRC="$(find "$WORKDIR" -type d -name 'db' -printf '%h\n' | head -1 || true)"
  fi
fi
if [[ -z "$SRC" ]]; then
  echo "ERROR: ساختار بک‌آپ شناخته نشد"
  find "$WORKDIR" -maxdepth 3 -type d | head -30
  exit 1
fi
echo "    منبع داخل zip: $SRC"

RESTORED_DB=0
RESTORED_UPLOADS=0
RESTORED_ENV=0

echo "==> دیتابیس"
mkdir -p "$ROOT/backend/prisma"
if [[ -f "$ROOT/backend/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/backend/.env"
  set +a
fi
case "${DATABASE_URL:-}" in
  postgresql://*|postgres://*)
    if [[ ! -s "$SRC/db/postgres.dump" ]]; then
      echo "ERROR: This PostgreSQL deployment requires db/postgres.dump; refusing a partial restore." >&2
      exit 1
    fi
    POSTGRES_DUMP="$SRC/db/postgres.dump"
    RESTORED_DB=1
    if [[ -f "$SRC/db/dev.db" ]]; then
      echo "    SQLite backup ignored; PostgreSQL is the active database."
    fi
    ;;
  *)
    echo "ERROR: This application now requires PostgreSQL. SQLite restore is not supported." >&2
    exit 1
    ;;
esac

echo "==> uploads"
if [[ -d "$SRC/uploads" ]] && [[ -n "$(ls -A "$SRC/uploads" 2>/dev/null || true)" ]]; then
  mkdir -p "$ROOT/backend/uploads"
  if command -v rsync >/dev/null 2>&1; then
    rsync -a --delete "$SRC/uploads/" "$ROOT/backend/uploads/"
  else
    rm -rf "$ROOT/backend/uploads"
    mkdir -p "$ROOT/backend/uploads"
    cp -a "$SRC/uploads/." "$ROOT/backend/uploads/"
  fi
  RESTORED_UPLOADS=1
  echo "    OK uploads"
else
  echo "    رد شد (نسخه بله معمولاً uploads ندارد — عکس‌های فعلی سرور دست نخورده ماند)"
fi

echo "==> env"
echo "    backend/.env retained from the current PostgreSQL deployment; archived credentials are not restored."
RESTORED_ENV=0

if [[ -n "${POSTGRES_DUMP:-}" ]]; then
  echo "==> PostgreSQL restore with pre-restore safety backup"
  ANTIC_RESTORE_SUPPRESS_RESTART=1 "$ROOT/scripts/restore-postgres.sh" "$POSTGRES_DUMP" --confirm
fi

# nginx / cron اختیاری — فقط کپی گزارش، اعمال خودکار خطرناک است
if [[ -d "$SRC/nginx" ]]; then
  echo "==> nginx در بک‌آپ هست → برای احتیاط فقط در $SAFETY/nginx کپی شد"
  mkdir -p "$SAFETY/nginx"
  cp -a "$SRC/nginx/." "$SAFETY/nginx/" 2>/dev/null || true
fi
if [[ -f "$SRC/cron/root.crontab" ]]; then
  mkdir -p "$SAFETY/cron"
  cp -a "$SRC/cron/root.crontab" "$SAFETY/cron/" 2>/dev/null || true
  echo "==> crontab بک‌آپ در $SAFETY/cron (دستی: crontab $SAFETY/cron/root.crontab)"
fi

echo "==> Prisma + وابستگی"
cd "$ROOT/backend"
bun install --frozen-lockfile
bunx prisma validate --schema=prisma/schema.prisma
bunx prisma generate --schema=prisma/schema.prisma
bunx prisma migrate deploy --schema=prisma/schema.prisma

echo "==> روشن کردن API"
if [[ -f "$ROOT/backend/ecosystem.config.cjs" ]]; then
  pm2 delete antic-api 2>/dev/null || true
  pm2 start "$ROOT/backend/ecosystem.config.cjs"
  pm2 save >/dev/null 2>&1 || true
else
  pm2 restart antic-api 2>/dev/null || true
fi

sleep 2
HEALTH="$(curl -sf http://127.0.0.1:3001/api/health || true)"
echo
echo "========================================"
echo " نتیجه"
echo "  دیتابیس:  $([ $RESTORED_DB -eq 1 ] && echo بله || echo خیر)"
echo "  uploads:  $([ $RESTORED_UPLOADS -eq 1 ] && echo بله || echo خیر)"
echo "  env:      $([ $RESTORED_ENV -eq 1 ] && echo بله || echo خیر)"
echo "  health:   ${HEALTH:-ناموفق}"
echo "  ایمنی:    $SAFETY"
echo "========================================"
if [[ $RESTORED_DB -eq 1 && -n "$HEALTH" ]]; then
  echo "بازیابی موفق."
else
  echo "بخشی انجام شد یا health خطا داد — pm2 logs antic-api را ببین."
fi
trap - EXIT
