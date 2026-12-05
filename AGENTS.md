# AGENTS.md — پرده آنتیک

دستورالعمل‌های عملیاتی برای ایجنت‌های این ریپو. هر سطر چیزی است که احتمالاً یک ایجنت بدون راهنمایی از دست می‌دهد. **منبع حقیقت فایل‌های اجرایی** (`package.json`, `*.config.*`, `.gitignore`) است، نه این متن. سایر منابع: `README.md`, `CLAUDE.md` (→ این فایل), `.agents/skills/antic/SKILL.md`, `API_MAP.md`, `backend/HOW_TO_RUN.md`, `AI_WORKSPACE_PROVIDER_SETUP.md`, `docs/`.

## استک و چیدمان

- **Bun 1.4.5** (`packageManager`; Node ≥22). **دو پکیج جدا، نه workspace:** ریشه فرانت **Next.js 16 App Router + React 19** (`:3000`, `src/`, `@/*`→`src/*`); `backend/` **Express 4 + Prisma 6 + PostgreSQL** (`:3001`). `bun install` جدا در ریشه و `backend/`.
- `bun.lock` و `backend/bun.lock` باید commit شوند تا نصب مستقل فرانت و بک‌اند بازتولیدپذیر باشد.
- `proxy.ts`: `/admin/*`,`/account/*` با cookie `antic_token` (legacy `antic_access_token`); enforcement ادمین سمت بک‌اند (`requireAdmin`).
- `my-agent/` و `cloudflare/workers/` (`nvidia-mcp-server/`, `pardehantic-ai-workflows/`) پکیج‌های جدا؛ root lint `my-agent/` را ignore می‌کند.

### دو دامنه داده — هرگز مخلوط نکنید

| دامنه | مدل | API | UI |
|-------|-----|-----|----|
| کاتالوگ پرده | `CurtainCategory` (+`CurtainModel`) | `/api/entities/CurtainCategory` | `useCurtainCategories` |
| فروشگاه اکسسوری | `ShopCategory` + `Product.categoryId` | `/api/catalog/categories` | `store-catalog` / `useShop` |

- فروشگاه **فقط اکسسوری**؛ به `CurtainCategory` وصل نیست. `CurtainCategory` ≠ `ShopCategory`.
- سکشن‌های غیر-`/shop` از `useCurtainCategories`؛ **slug هاردکد ننویس.**
- کمک‌ها: `src/lib/categoryTree.ts` (`parseSubs`,`getRootCategories`,`getSubOptionsForParent`,`collectSubSlugs`), `src/lib/installCategories.ts` (`isInstallCategory`,`filterInstallCategories`), `src/lib/curtainStyleResolve.ts` (`resolveStyle`). `@/rest/store-catalog` (`searchProducts`,`queryCategories`).
- `inCatalog`/`in_catalog` هر دو فیلد موقتاند و همگام نگه داشته میشوند: `normalizeCurtainCategory`/`normalizeCategory` هردو را مینویسند؛ `backend/src/lib/serialize.ts::toApi` هر دو را در خروجی قرار میدهد.
- normalization کاتالوگ: `src/lib/server-data.ts` canonical (`normalizeCurtainCategory`,`parseSubcategories`); `src/hooks/useCurtainCategories.ts` (`normalizeCategory`,`parseSubs`) فقط چون client offline seed/cache دارد. single source ترجیح است.
- `backend/prisma/migrations-sqlite-legacy/` historical only; **هرگز روی PostgreSQL production اجرا نشود.**

## SSR / hydration safety

- `window`/`document`/`localStorage` در module scope یا `useState` initializer سمت سرور ممنوع. `src/lib/app-params.ts` فقط `process.env` در module scope; `clearAccessTokenIfRequested()` داخل `useEffect`.
- mute/theme/prefs: `useState(false)` + `useEffect` بعد از mount (`antic_bot_muted` در `FloatingBot`). cache دستهها browser-only (`typeof window !== "undefined"`). `isIframe()` تابع است، نه constant سطح ماژول.
- `PageTransition` / framer-motion: `initial={false}` (or reduced-motion zero duration) تا tree سرو و first client paint یکسان باشد.

## قرارداد API / Agent UI

- `api.agents.createConversation` / `api.agents.addMessage` / `api.media.upload` ترجیح; **هرگز** `api.agent` (singular) یا `api.integrations.Core.UploadFile`.
- `MessageBubble`: `onQuickReply` الزامی; `mode`/`onNavigate` اختیاری. `FloatingBot` props را حفظ کن: `mode`,`agentName`,`storageKey`,`context`,`allowImage`,`starters`,`title`,`subtitle`,`accentClass`. typo در این props هم frontend هم Docker CI را میشکند.

## راه‌اندازی لوکال (دو ترمینال قبل از تست)

```bash
# ترمینال ۱ — بک‌اند
cd backend && cp .env.example .env && bun install
bun run db:setup        # prisma generate + migrate deploy + seed
bun run dev             # :3001  bun --watch src/index.ts
# ترمینال ۲ — فرانت
bun install && bun run dev   # :3000
```

- **PostgreSQL باید در حال اجرا باشد** + `DATABASE_URL`. `db:setup` قبل از تست؛ `db:migrate` قبل از `db:seed`.
- `backend/.env` gitignored؛ `backend/.env.example`. ادمین seed: `admin@antic.local` / `admin123`. health `GET :3001/api/health`.
- JWT: **httpOnly `antic_token`** (`backend/src/lib/cookies.ts`,`src/api/constants.ts`,`proxy.ts`, ۷روز) + localStorage `antic_access_token` (`TOKEN_KEY`,`src/api/token.ts`) Bearer.

### پروکسی فرانت→بک‌اند (`next.config.mjs`)

`NEXT_PUBLIC_API_BASE=/api`; rewrite `/api/:path*`,`/uploads/:path*`→`$BACKEND_INTERNAL_URL/...`; `BACKEND_INTERNAL_URL` پیش‌فرض `http://localhost:3001`, **در build ثابت می‌شود؛ عوض شد rebuild** (Docker `build.args`,`http://backend:3001`). `/.well-known/*`,`/auth.md`,`/api/health`,`/api/mcp` backend است، frontend rewrite نمی‌کند.

## محیط (env) و نباید commit شود

- ریشه `.env`/`.env.example`: `NEXT_PUBLIC_API_BASE`,`NEXT_PUBLIC_*`,`BACKEND_INTERNAL_URL`,`NEXT_BUILD_DIST_DIR`,`NEXT_OUTPUT_STANDALONE`,`NEXT_PUBLIC_SITE_URL`,`NEXT_TELEMETRY_DISABLED`, Docker `POSTGRES_*`,`DATABASE_URL`,`JWT_SECRET`,`ADMIN_*`,`CORS_ORIGIN`,`FRONTEND_URL`,`PUBLIC_BASE_URL`,`MCP_WORKER_TOKEN`,`CLOUDFLARE_*`. **هرگز کلید/رمز در `NEXT_PUBLIC_*`.**
- `backend/.env`/`.env.example`: `PORT`,`DATABASE_URL`,**`JWT_SECRET` ۳۲+**,`ADMIN_*`,`CORS_ORIGIN`,`FRONTEND_URL`,`PUBLIC_BASE_URL`,`UPLOAD_DIR`,`AI_PRIVATE_DIR`,`MCP_WORKER_TOKEN`,`AI_*`,SMTP,`KAVENEGAR_*`,Cloudflare/NVIDIA/Google/OpenRouter + `AI_ENABLE_*`.
- **AI inference backend-only; `AI_PRIVATE_DIR` (`backend/data/ai`); هرگز زیر `/uploads`.**
- `.gitignore`: no `.env`,`backend/.env.*`,`backend/**/*.db*`,`backend/uploads/*`,`backend/data/ai/*`,`backend/data/*.sql`,`dist/`,`.next`,`backend/keploy/`,`backend/keploy.yml`,`backend/FILE`,`pnpm-lock.yaml`. `.env.example` مجاز.
- **Keploy** (`keploy.yml`, skill `keploy-mocking`): offline mocking; `keploy mock status`; artifacts commit نشوند.

## دستورات — ریشه (فرانت)

```bash
bun install
bun run lint        # eslint . flat
bun run lint:fix
bun run typecheck   # tsc --noEmit
bun run build       # next build (Turbopack)
bun run dev         # next dev --port 3000
```

`lint` ignores `backend/**`,`my-agent/**`,`scripts/**`,`prisma/**`,`.agents/**`,`.next/**`,`node_modules`,`out`,`next-env.d.ts`,`public/sw.js`,`public/workbox-*`,`public/swe-worker-*`,`**/*.bak`. **backend lint ندارد.** `tsconfig` strict/noEmit/isolatedModules/`@/*`. مسیر: **lint → typecheck → test**.

## دستورات — `backend/`

```bash
cd backend
bun run typecheck
bun run db:generate                    # prisma generate
bun run db:migrate                     # prisma migrate deploy
bun run db:migrate:status
bun run db:migrate:dev --name X        # create+apply
bun run db:migrate:create --name X     # create-only
bun run db:seed                        # bun prisma/seed.ts
bun run db:setup                       # generate + migrate deploy + seed
bun run admin:create
bun run dev                            # bun --watch src/index.ts
bun run build                          # tsc → dist/ ; bun run start → bun dist/src/index.js
```

`db:generate` قبل از typecheck/build. `db:migrate` committed PostgreSQL migrations. `db:migrate:sqlite-to-postgres` + `scripts/migrate-production-to-postgres.sh`/`migrate-sqlite-to-postgres.py` legacy SQLite→Postgres.

## کلاینت API

`src/api` barrel `src/api/index.ts`. `src/api/client.ts` re-export backward-compatible؛ **`@/api` ترجیح.**

```ts
import { api, setToken, clearToken, getToken, getAccessToken, ApiError, isApiError } from "@/api";
```

`API_BASE`=`NEXT_PUBLIC_API_BASE||"/api"`. `AUTH_EVENT`=`antic:auth:unauthorized`. **`.ts`/`.tsx` فقط؛ `.js` هم‌نام با `.ts` بساز نه** (Next `.js` را زودتر resolve می‌کند). **UI فارسی؛ کد انگلیسی.** `OptimizedImage` (`src/components/ui/image.tsx`) `unoptimized={false}`؛ parent `fill` `relative`+ابعاد.

## دیتابیس

**اسکیمای واحد `backend/prisma/schema.prisma`.** PostgreSQL dev&prod. `DATABASE_URL`. seed `backend/prisma/seed.ts`. `db:migrate` (`migrate deploy`).

## تست

```bash
# فرانت — Node test runner، بدون سرور
node --test tests/functional/categoryTree.test.ts tests/functional/installCategories.test.ts tests/functional/curtainStyleResolve.test.ts
# بک‌اند واحد — PostgreSQL لازم؛ بدون server
cd backend && bun run test                 # NOT smoke+functional
cd backend && bun run test:database && bun run test:ai-provider-gating
cd backend && bun run test:mcp:integration
# بک‌اند API — سرور seeded :3001 (`BASE`,`ADMIN_*`)
cd backend && bun run test:api             # smoke + test:functional
cd backend && bun run smoke && bun run test:functional
# E2E
bunx playwright test --workers=1 --project=chromium
```

Playwright `webServer` backend+frontend start می‌کند (`reuseExistingServer` محلی); PostgreSQL seeded لازم. `scripts/auto-fix-and-update.sh`: lint→typecheck→test→E2E→**`scripts/update-agents-md.js` no-op (AGENTS.md manual; not regenerated/reverted); `scripts/update-readme-md.js` regenerate README.** `nextjs-agent-rules` block `next dev` re-add.

## Cloudflare Workers

- `cloudflare/workers/nvidia-mcp-server/`: public MCP transport at `mcp.pardehantic.ir/mcp` (read-only catalog/project tools). Bindings: `MCP_PUBLIC_API_URL`, `MCP_BACKEND_URL`, `MCP_CATALOG_CACHE` (KV).
- `cloudflare/workers/pardehantic-ai-workflows/`: Workflow `pardehantic-catalog-refresh` scheduled every 15 min via Workers Cron Trigger; refreshes MCP Worker cache.
- Deploy via Wrangler; **not** part of `bun run build`/`dev`.

## AI Workspace

- Chat priority (fail-over order): Cloudflare Workers AI → NVIDIA NIM → Google Gemini → Groq → OpenRouter → Vercel AI Gateway. Every route is opt-in and limited by the static free-model allowlists in `backend/src/services/aiProviders.ts`.
- All providers/gateways disabled by default (`AI_ENABLE_*`). Verify current account-specific quota and billing before enabling. A free gateway does not make inference free: OpenRouter permits only `:free` variants; Vercel permits only its verified zero-priced allowlisted model, and free Gateway credits require a valid team payment method.
- Cloudflare Workers AI has a limited daily Free allocation; the connected account's Gateway is postpaid. Keep it disabled until the Cloudflare plan and billing exposure are reviewed; a local quota guard is not a provider billing cap.
- Groq Free Plan limits are model- and organization-specific. Vercel, Groq, and all provider credentials stay backend-only. No paid model or paid fallback may be silently activated.
- Circuit breakers: trip after 3 failures, auto-recover after 5 min. Returns 503 if no provider available — never silent paid fallback.
- `AI_PRIVATE_DIR` (`backend/data/ai`) for private AI files; never under `/uploads`.
- See `AI_WORKSPACE_PROVIDER_SETUP.md` for setup steps and `backend/src/services/aiRouting.ts` for routing logic.

## سفارش (تماس با ادمین)

**هیچ سبد خرید، پرداخت آنلاین، درگاه مالی، checkout، مبلغ یا فیلد مالی.** ثبت سفارش فقط **تماس تلفنی با ادمین**. `/contact`. کارت محصول «ثبت سفارش تلفنی»/«تماس بگیرید».

## اینها را انجام ندهید

- `CurtainCategory` با `ShopCategory` مخلوط نکن.
- `.env`,`.env.*`,`backend/**/*.db*`,`backend/uploads/*`,`backend/data/ai/*`,`backend/keploy*`,`backend/FILE`,`dist/`,`.next` commit نکن؛ lockfileهای `bun.lock` و `backend/bun.lock` را نگه دار.
- `@/api/client` ترجیح نه؛ `@/api`. `.js` هم‌نام `.ts` بساز نه.
- پرداخت/سبد/checkout/مبلغ/فیلد مالی به محصول اضافه نکن. Base44 SDK/Wix REST بازنشانی نکن.
- `BACKEND_INTERNAL_URL` بدون rebuild عوض نکن. راز در `NEXT_PUBLIC_*`/`.env.example` نگذار.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
