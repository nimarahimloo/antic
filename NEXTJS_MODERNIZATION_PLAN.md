# Next.js 16 Modernization Plan

## Phase 1: Unified server data layer — DONE
- [x] Canonical reads in `src/lib/server-data.ts` (React `cache`, absolute backend URL, revalidate tags)
- [x] Shared types: `CurtainCategory`, `Collection`, `SiteContact`
- [x] Single normalization for categories (`normalizeCurtainCategory` / `parseSubcategories`)
- [x] `src/actions/catalog.ts` thin wrappers over server-data
- [x] `ServerCatalog` + `InteractiveCatalogClient` consume normalized data
- [x] Auth cookie unified to `antic_token` (middleware + server actions + backend)

## Phase 2: Server Components & Data Fetching — largely DONE
- [x] Home, catalog, shop, product, curtain detail, projects list — RSC + Suspense
- [x] About — static RSC
- [x] Contact — `getSiteContact()` + form island with Server Action
- [x] Public `loading.tsx` / `error.tsx`
- [ ] Ensure all public links use `next/link` with prefetch (audit)
- [ ] `generateStaticParams` for high-traffic dynamic routes when slug lists are stable

## Phase 3: Navigation & Routing
- [x] Middleware for `/admin` and `/account` (accepts `antic_token` + legacy key)
- [ ] Audit remaining client-only navigations
- [ ] Parallel routes for dashboard layouts (optional)

## Phase 4: Forms & Mutations
- [x] Auth login/register/logout as Server Actions (`antic_token`)
- [x] Contact form → `submitConsultationAction` → `ConsultationRequest`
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
