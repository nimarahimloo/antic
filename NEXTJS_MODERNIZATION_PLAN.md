# Next.js 16 Modernization Plan

## Phase 1: Unified server data layer — DONE
- [x] Canonical reads in `src/lib/server-data.ts` (React `cache`, absolute backend URL, revalidate tags)
- [x] Shared types: `CurtainCategory`, `Collection`, `SiteContact`
- [x] Single normalization for categories (`normalizeCurtainCategory` / `parseSubcategories`)
- [x] `src/actions/catalog.ts` thin wrappers over server-data
- [x] `ServerCatalog` + `InteractiveCatalogClient` consume normalized data
- [x] Auth cookie unified to `antic_token` (middleware + server actions + backend)

## Phase 2: Server Components & Data Fetching (IN PROGRESS)
- [x] Home, catalog, shop, product, curtain detail, projects list — RSC + Suspense
- [x] About — static RSC
- [ ] Contact — pass `getSiteContact()` into form island
- [ ] Ensure all public links use `next/link` with prefetch
- [ ] Add `loading.tsx` / `error.tsx` where missing under route segments
- [ ] Use `generateStaticParams` for high-traffic dynamic routes when slug lists are stable

## Phase 3: Navigation & Routing
- [x] Middleware for `/admin` and `/account`
- [ ] Audit remaining client-only navigations
- [ ] Parallel routes for dashboard layouts (optional)

## Phase 4: Forms & Mutations
- [x] Auth login/register/logout as Server Actions
- [ ] Convert contact form to Server Action + progressive enhancement
- [ ] Admin CRUD → Server Actions + `useOptimistic` where valuable

## Phase 5: Admin Dashboard Modernization
- [ ] Server Component shells + client islands for interactive tables
- [ ] Shared loading/error states per admin segment
- [ ] Reduce module-level client caches in favor of RSC `initialData`

---

## Conventions (post Phase 1)

| Concern | Location |
|--------|----------|
| Public reads | `@/lib/server-data` only |
| Mutations / forms | `@/actions/*` (`"use server"`) |
| Session cookie | `antic_token` (httpOnly) |
| Legacy client token | `antic_access_token` in localStorage (transitional) |
| Interactive UI | Client islands with optional `initialData` from RSC |
