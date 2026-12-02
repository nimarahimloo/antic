# پرده آنتیک (antic)

فرانت **Next.js 16 (App Router) + React 19 + Tailwind** و بک‌اند **Express + Bun + Prisma + PostgreSQL** — **بدون Base44 / Wix / CDN خارجی.**

## دامنه داده

| دامنه | مدل‌ها | صفحه |
|--------|--------|------|
| **کاتالوگ پرده** | `CurtainCategory` + `CurtainModel` | `/catalog` |
| **فروشگاه** | `ShopCategory` + `Product` — **فقط اکسسوری** | `/shop` |

فروشگاه به دسته‌های پرده وصل نیست؛ فقط اکسسوری و زیردسته‌هایش.

## قابلیت‌ها

- کاتالوگ محصولات اکسسوری؛ بدون سبد خرید، پرداخت آنلاین یا ثبت سفارش اینترنتی
- **پنل ادمین:** مدیریت محصولات کاتالوگ، تصاویر، دسته‌ها، مجموعه‌ها و درخواست‌های تماس
- **فضای کاری هوش مصنوعی (`/admin/workspace`):** گفتگوی streaming و پایدار، ابزار کاتالوگ/پروژه، فایل خصوصی و تولید/ویرایش تصویر
- **بازیابی رمز عبور** با توکن یک‌بارمصرف (`/forgot-password` → `/reset-password`)
- **سرور MCP** برای کلاینت‌های هوش مصنوعی (`/connect` → `https://mcp.pardehantic.ir/mcp`)

## راه‌اندازی

```bash
git pull origin main

# ترمینال ۱ — بک‌اند
cd backend
cp .env.example .env
bun install --frozen-lockfile
# PostgreSQL must be running; configure DATABASE_URL in backend/.env
bun run db:setup   # prisma generate + migrate deploy + seed
bun run dev        # http://localhost:3001

# ترمینال ۲ — فرانت
cd ..
bun install --frozen-lockfile
bun run dev        # http://localhost:3000  →  پروکسی /api و /uploads
```

ادمین: `admin@antic.local` / `admin123` → `/login` → `/admin`

> دیتابیس عملیاتی PostgreSQL است و از طریق Prisma مدیریت می‌شود. اسکیمای یکتا: `backend/prisma/schema.prisma`.
> هیچ کپی دومی از اسکیما در روت وجود ندارد.

### بررسی سلامت

```bash
bun run lint        # ESLint (flat config)
bun run typecheck   # tsc --noEmit
bun run build       # production Next.js build
bun test tests/functional
cd backend && bun run typecheck && bun run build
cd backend && bun run test  # backend unit/security/provider tests
bunx playwright test --workers=1 --project=chromium  # E2E tests (seeded PostgreSQL required)
```

## تست

```bash
# فرانت (بدون نیاز به سرور)
bun test tests/functional

# بک‌اند (برای unit/security/provider، Prisma Client باید generate شده باشد)
cd backend && bunx prisma generate --schema=prisma/schema.prisma
cd backend && bun run test

# E2E (Playwright Chromium؛ PostgreSQL باید migrate و seed شده باشد)
bunx playwright test --workers=1 --project=chromium
```

## اسکریپت به‌روزرسانی خودکار

در هر دفعه که شاخه `main` آپدیت شود، اسکریپت `scripts/auto-fix-and-update.sh` اجرا می‌شود:
- نصب وابستگی‌ها (bun)
- اجرای ESLint (lint)
- اجرای typecheck فرانت و بک‌اند
- اجرای تست‌های بک‌اند (smoke + functional)
- اجرای تست‌های فرانت (functional)
- اجرای تست‌های E2E (Playwright Chromium)
- به‌روزرسانی AGENTS.md و README.md

```bash
bash scripts/auto-fix-and-update.sh
```

## مجوز

مجازی — پروژه شخصی /_self-hosted_.
