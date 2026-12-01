# AGENTS.md — پرده آنتیک (local)

دستورالعمل‌های عملیاتی برای ایجنت‌های این ریپو. هر سطر فقط چیزی است که احتمالاً یک ایجنت بدون راهنمایی از دست می‌دهد، یا چیزی که باعث اشتباه می‌شود.

استک (self-hosted): Next.js 16 App Router + React 19 (`:3000`) و Express/Bun/Prisma/PostgreSQL (`:3001`). دو دامنه از هم جدا: **کاتالوگ پرده** (`CurtainCategory`) و **فروشگاه اکسسوری** (`ShopCategory`) — هرگز مخلوط نشوند.

## راه‌اندازی لوکال (دو ترمینال، اجباری قبل از تست)

```bash
# ترمینال ۱ — بک‌اند
cd backend
cp .env.example .env      # backend/.env گیت‌نوراشد و در ریپو نیست؛ نمونه فایل وجود دارد
bun install
bun run db:setup          # prisma generate + migrate deploy + seed
bun run dev               # :3001 (tsx watch src/index.ts)

# ترمینال ۲ — فرانت
bun install
bun run dev               # :3000 — /api و /uploads و /.well-known و /auth.md به بک‌اند پراکسی می‌شوند
```

- پکیج‌منیجر: **Bun** (`bun.lock` و `backend/bun.lock`). CI و Docker با Bun وابستگی‌ها را نصب و اسکریپت‌ها را اجرا می‌کنند.
- ادمین: `admin@antic.local` / `admin123` → `/login` → `/admin`
- سلامت API: `GET http://localhost:3001/api/health`
- JWT:
  - ترجیحی (Server Actions / middleware): cookie `antic_token` (httpOnly)
  - transitional (کلاینت): localStorage کلید `antic_access_token` (`src/api/token.ts`)
  تا پایان مهاجرت، هر دو مسیر باید کار کنند.

## محیط و secreto (env)

- روت `.env` / `.env.example`: فقط متغیرهای فرانت (مثل `NEXT_PUBLIC_API_BASE`), کامنت شده به پیش‌فرض. هرگز کلید/رمز در `NEXT_PUBLIC_*` نباشد.
- `backend/.env`: gitignored، نمونه `backend/.env.example`. شامل `JWT_SECRET` (۳۲+ نویسه)، `ADMIN_*`, `MCP_WORKER_TOKEN`, `AI_*`.
- `BACKEND_INTERNAL_URL` در زمان `build` Next.js در `routes-manifest.json` ثابت می‌شود؛ اگر آدرس بک‌اند عوض شد، دوباره build بگیرید (در داکر از طریق `build.args`).
- استنتاج AI فقط سمت بک‌اند؛ فایل‌های AI در `AI_PRIVATE_DIR` (معمولاً `backend/data/ai`)، هرگز زیر `/uploads` عمومی سرو نمی‌شوند و نباید commit شوند.

## دستورات (ریشه)

```bash
bun install
bun run lint      # ESLint flat config (backend/، scripts/، prisma/، my-agent/ نادیده گرفته می‌شوند)
bun run typecheck # tsc --noEmit
bun run build     # next build (Turbopack پیش‌فرض Next.js 16)

```

```bash
cd backend
bun install
bun run typecheck      # tsc --noEmit
bun run db:generate    # prisma generate
bun run db:migrate     # apply committed PostgreSQL migrations
bun run db:migrate:status # inspect migration status
bun run db:migrate:dev --name describe_change # create and apply a dev migration
bun run db:migrate:create --name describe_change # create a migration for review
bun run db:seed        # tsx prisma/seed.ts
bun run db:setup       # generate + migrate deploy + seed
bun run dev            # tsx watch src/index.ts
bun run build          # tsc → dist/ ; bun start → node dist/src/index.js
```

## تست

```bash
# فرانت (Node test runner، بدون نیاز به سرور)
node --test tests/functional/categoryTree.test.ts
node --test tests/functional/installCategories.test.ts
node --test tests/functional/curtainStyleResolve.test.ts

# بک‌اند (نیازمند سرور در حال اجرا روی :3001)
cd backend && bun run test        # smoke + functional
cd backend && bun run smoke       # فقط smoke-test.ts
cd backend && bun run test:functional  # فقط functional-test.ts

# E2E (Playwright Chromium)
bunx playwright test --workers=1 --project=chromium
```

CI (`.github/workflows/typescript-checks.yml`): typecheck فرانت و بک‌اند، تست گیت ارائه‌دهنده AI، تست Worker MCP، یکپارچگی MCP، و runtime داکر.

## دیتابیس

اسکیمای واحد: `backend/prisma/schema.prisma`. دیتابیس توسعه و تولید PostgreSQL است؛ `DATABASE_URL` را فقط در `backend/.env` نگه دارید. برای تست، PostgreSQL مجزا لازم است. مهاجرت SQLite تولیدی فقط با `scripts/migrate-production-to-postgres.sh` و پس از شناسایی فایل authoritative انجام می‌شود؛ منبع SQLite تا پایان اعتبارسنجی حذف نشود. پوشه `backend/prisma/migrations-sqlite-legacy/` فقط تاریخی است و نباید روی Postgres production اجرا شود.

## دو دامنه دسته (هرگز مخلوط نکنید)

| دامنه | مدل | API | UI |
| کاتالوگ پرده | `CurtainCategory` | `/api/entities/CurtainCategory` | `useCurtainCategories` / `server-data` |
| فروشگاه اکسسوری | `ShopCategory` + `Product.categoryId` | `/api/catalog/categories` | `store-catalog` / `useShop` |

- فروشگاه فقط اکسسوری؛ به `CurtainCategory` وصل نیست.
- سکشن‌های غیر-`/shop` دسته را از `useCurtainCategories` یا `getCurtainCategories` بخوانند — **لیست slug هاردکد ننویسید.**
- کمک‌ها: `src/lib/categoryTree.ts`، `src/lib/installCategories.js`، `src/lib/curtainStyleResolve.ts`.

## کلاینت API

منبع اصلی: `src/api/index.ts` (barrel).

```ts
import { api, setToken, clearToken } from "@/api";
import { useCurtainCategories } from "@/hooks/useCurtainCategories";
import { useShop } from "@/hooks/useShop";
import { searchProducts, queryCategories } from "@/rest/store-catalog";
```

- `src/api/client.ts` **حذف نشده**؛ فقط re-export نازک برای deep importهای قدیمی `@/api/client` است. کد جدید همیشه از `@/api` import کند.
- Agents: `api.agents` (جمع) — `createConversation` / `getConversation` / `addMessage`.
- آپلود رسانه: `api.media.upload` (نه integrations.Core.UploadFile).
- همه ماژول‌های فرانت `.ts`/`.tsx` — فایل `.js` همنام با `.ts` نسازید (Next.js `.js` را زودتر resolve می‌کند).
- UI فارسی، شناسه‌های کد انگلیسی.
- پس از تغییر معنادار: `bun run lint` در روت.
- Hydration: هرگز `localStorage` / `window` را در initializerی `useState` یا module scope نخوانید؛ از `useState(false)` + `useEffect` استفاده کنید.

## سفارش (تماس با ادمین)

- هیچ سبد خرید، پرداخت آنلاین، درگاه مالی یا checkout در محصول وجود ندارد؛ ثبت سفارش فقط از طریق تماس تلفنی با ادمین انجام می‌شود.
- محصولات فقط از طریق تماس با ادمین سفارش می‌شوند (صفحه `/contact` و دکمه‌های «تماس بگیرید» در کارت محصول).

## اینها را انجام ندهید

- `CurtainCategory` را با `ShopCategory` مخلوط نکنید.
- `backend/**/*.db`، `backend/data/ai/**`، یا هر `.env` را commit نکنید.
- برای کد جدید از `@/api/client` import نکنید؛ از `@/api` استفاده کنید.
- فایل `.js` همنام با `.ts` موجود نسازید.
- هیچ درگاه پرداخت، سبد خرید، checkout، مبلغ یا فیلد مالی را به محصول اضافه نکنید.
- `api.agent` (singular) اختراع نکنید؛ `api.agents` است.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
