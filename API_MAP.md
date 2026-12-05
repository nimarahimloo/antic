# Antic Backend API Map

This document maps the HTTP surface mounted by `backend/src/app.ts`. The backend listens on port 3001 by default. The frontend normally calls the same API through the Next.js `/api/*` rewrite.

## Base URLs

- Direct local backend: `http://localhost:3001`
- Frontend proxy: `http://localhost:3000/api`
- Health check: `GET /api/health`
- Swagger UI: `GET /api/docs`
- OpenAPI JSON: `GET /api/docs/json`

Production URLs are deployment-specific. Do not hard-code a production origin in client code; use `BACKEND_INTERNAL_URL`, `NEXT_PUBLIC_API_BASE`, and the deployment's public URL configuration.

## Authentication

The login and register responses include a JWT and set the HTTP-only `antic_token` cookie. API clients and tests may send the same JWT as `Authorization: Bearer <token>`. The legacy `antic_access_token` client storage key remains for compatibility but is not a replacement for backend authorization.

- `requireAuth` protects account and other user-owned resources.
- `requireAdmin` protects administrative routes.
- The frontend proxy protects `/admin/*` and `/account/*` only as an early navigation guard; backend middleware is authoritative.

## Route groups

### Health and diagnostics

Mounted directly by `backend/src/app.ts`:

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service and dependency health response |
| `POST` | `/api/diagnostic/events/ingest` | Internal/limited | Ingest sanitized diagnostic events |
| `GET`/`POST`/other | `/api/diagnostic/*` | Varies | Diagnostic problems and event operations; see `backend/src/routes/diagnostic.ts` |

### Authentication: `/api/auth`

Implemented in `backend/src/routes/auth.ts`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public, rate limited | Create a user using email or phone and password |
| `POST` | `/api/auth/login` | Public, rate limited | Authenticate by email, phone, or identifier |
| `GET` | `/api/auth/me` | User | Return the current user |
| `POST` | `/api/auth/logout` | Public/session | Clear the session cookie |
| `POST` | `/api/auth/forgot-password` | Public, rate limited | Request a one-time password reset message |
| `POST` | `/api/auth/reset-password` | Public, rate limited | Redeem a one-time reset token |
| OAuth routes | `/api/auth/google/*` | Varies | Google OAuth flow when Google credentials are configured |

Password reset responses intentionally avoid account enumeration. Email delivery is configured through the backend mailer.

### Account: `/api/account`

All account routes use `requireAuth`. Implemented in `backend/src/routes/account.ts`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/account/overview` | Account summary, request count, and recent requests |
| `PATCH` | `/api/account/profile` | Update full name, phone, or email |
| `POST` | `/api/account/password` | Change the current password |
| `GET` | `/api/account/addresses` | List the user's addresses |
| `POST` | `/api/account/addresses` | Create an address |
| `PUT` | `/api/account/addresses/:id` | Update an owned address |
| `DELETE` | `/api/account/addresses/:id` | Delete an owned address |
| `GET` | `/api/account/requests` | List consultation requests associated with the account |

### Entities: `/api/entities`

Implemented in `backend/src/routes/entities.ts`. The generic entity controller is used for public reads and protected writes according to the route policy in the source file. Common paths are:

```text
GET    /api/entities/:entity
GET    /api/entities/:entity/count
GET    /api/entities/:entity/:id
POST   /api/entities/:entity
PATCH  /api/entities/:entity/:id
DELETE /api/entities/:entity/:id
```

Supported entity names are defined by the backend allowlist, not by arbitrary Prisma model names. Frequently used entities include `CurtainCategory`, `CurtainModel`, `PortfolioCategory`, `Project`, `Collection`, `ConsultationRequest`, `RenderTemplate`, `InstallReference`, `SavedDesign`, `VirtualWindowSetting`, and `SiteSetting`.

Specialized entity paths include category projects, model related projects, and collection products/categories/projects. Check the route implementation before adding a new entity or assuming a write is public.

### Accessories and catalog: `/api/catalog`

Implemented in `backend/src/routes/catalog.ts`. This domain is for accessories and store categories; it is separate from the curtain catalog.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/catalog/categories` | List visible shop categories |
| `GET` | `/api/catalog/products` | List/filter visible products |
| `GET` | `/api/catalog/products/:slug` or slug query | Read a product detail |
| `GET` | `/api/catalog/models` | Read catalog models where supported |
| `POST` | `/api/catalog/admin/products` | Create a product; admin policy applies |
| `PATCH` | `/api/catalog/admin/products/:id` | Update a product |
| `DELETE` | `/api/catalog/admin/products/:id` | Delete a product |

Common query parameters include `limit`, `visible`, `category_slug`, `slug`, and the explicit catalog filtering options implemented by the route.

### Agents and conversations: `/api/agents`

Implemented in `backend/src/routes/agents.ts`. The frontend API contract uses the plural `api.agents` namespace.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/agents/conversations` | List conversations for the authenticated user |
| `POST` | `/api/agents/conversations` | Create a conversation |
| `GET` | `/api/agents/conversations/:id` | Read an owned conversation |
| `POST` | `/api/agents/conversations/:id/messages` | Add a message and run the agent flow |

The exact streaming and tool behavior belongs to the route and agent service implementation.

### AI workspace: `/api/ai`

Implemented in `backend/src/routes/ai.ts`. The router is admin-protected. It covers provider discovery, conversations, usage, private files, image generation, circuit breakers, and memory.

| Area | Representative paths |
| --- | --- |
| Providers | `GET /api/ai/providers`, `GET /api/ai/breakers` |
| Conversations | `GET/POST/PATCH/DELETE /api/ai/conversations[/:id]` |
| Usage | `GET /api/ai/usage`, `/api/ai/provider-usage` |
| Private files | `GET /api/ai/files`, `POST /api/ai/files`, `GET/DELETE /api/ai/files/:id` |
| Images | `GET /api/ai/images`, `POST /api/ai/images/generate` |
| Chat | `POST /api/ai/chat` |
| Memory | `GET /api/ai/memory/types`, `GET/POST /api/ai/memory`, `GET/PATCH/DELETE /api/ai/memory/:id` |

All provider keys and private files stay server-side. See `AI_WORKSPACE_PROVIDER_SETUP.md`.

### Media: `/api/media` and `/api/upload`

`/api/media` is implemented in `backend/src/routes/media.ts`; `/api/upload` is implemented in `backend/src/routes/upload.ts`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/media/upload` | Upload validated media for the private/media library flow |
| `POST` | `/api/media/public` | Upload public media where the route policy permits it |
| `DELETE` | `/api/media/:path` | Delete an uploaded media path |
| `GET` | `/api/media/gallery/:category` | List gallery assets |
| `GET` | `/api/media/:id/usages` | List media usage records |
| `POST` | `/api/upload/` | Legacy/admin upload entry point |
| `POST` | `/api/upload/public` | Public upload entry point where allowed |

Uploaded files are served separately under `/uploads/*`. Private AI files must never be stored under public uploads.

### Search: `/api/search`

Implemented in `backend/src/routes/search.ts`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/search/products?query=` | Search products |
| `GET` | `/api/search/categories?query=` | Search categories |
| `GET` | `/api/search/suggestions?query=` | Return search suggestions |

### Functions: `/api/functions`

Implemented in `backend/src/routes/functions.ts`. Named functions are invoked with:

```text
POST /api/functions/:name
```

The route is administrative and only the allowlisted function names in the backend may be executed.

### MCP: `/api/mcp`

Implemented in `backend/src/routes/mcp.ts`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/mcp` | Discover available MCP tools |
| `POST` | `/api/mcp/tools/:name` | Execute an allowlisted MCP tool |

The public Cloudflare Worker provides the externally published MCP transport. Keep the backend/Worker shared secret private.

### Rendering: `/api/render`

Implemented in `backend/src/routes/render.ts`; administrative operations require admin authorization.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/render/install/:modelId` | Read install render data |
| `GET` | `/api/render/styles` | List render styles |
| `POST` | `/api/render/one` | Render one model/item |
| `POST` | `/api/render/batch` | Start a batch render |
| `GET` | `/api/render/batch/status` | Read batch status |
| `GET` | `/api/render/stats` | Read render statistics |
| `GET` | `/api/render/categories-coverage` | Read category template coverage |
| `POST` | `/api/render/template/from-category` | Create a template from one category |
| `POST` | `/api/render/template/all-categories` | Create templates for categories |

### API documentation: `/api/docs`

Swagger UI and the raw OpenAPI document are served by the backend:

```text
GET /api/docs
GET /api/docs/json
```

## Frontend integration

- `src/api/index.ts` is the preferred client entry point.
- `src/lib/server-data.ts` contains server-side data helpers and normalizers.
- `src/rest/store-catalog.ts` contains accessory/catalog REST helpers.
- Next.js rewrites `/api/*` and `/uploads/*` to `BACKEND_INTERNAL_URL`.

## Error handling

The backend centralizes errors in `backend/src/lib/errors.ts`. Responses include a stable HTTP status, application error code, safe user-facing message, and request ID where applicable. Internal stack traces, credentials, and private paths must not be returned to clients.

## Database and deployment

The API is backed by PostgreSQL through Prisma. Apply committed migrations with:

```bash
cd backend
bunx prisma migrate deploy --schema=prisma/schema.prisma
```

Do not apply `backend/prisma/migrations-sqlite-legacy/` to PostgreSQL production. See `docs/database-postgresql-migration.md` for operational migration and restore procedures.
