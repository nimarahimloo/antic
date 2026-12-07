# Production deployment contract

The VPS runs the Next.js application with the Node.js standalone server. Cloudflare Workers remain the public edge/gateway layer and forward cache misses and dynamic requests directly to the configured origin; they are not replaced by a Pages deployment.

## Frontend artifact

Both supported deployment paths must produce the same runtime layout:

- Next.js build uses `NEXT_OUTPUT_STANDALONE=true`.
- The executable is `.next/standalone/server.js`.
- `.next/static` is copied into `.next/standalone/.next/static`.
- `public/` is copied into `.next/standalone/public`.
- PM2 runs one `antic-web` process from `/var/www/antic`, binding to `127.0.0.1:3000`.

`scripts/deploy.sh` builds in a staging directory and atomically swaps the completed build into `.next`. The release archive produced by `scripts/build-release.sh` installs the standalone payload at `.next/standalone` and synchronizes its build ID and server output for deployment checks.

## Backend process

The API process is defined only in `backend/ecosystem.config.cjs`. It runs as one Bun fork on `127.0.0.1:3001`. The root PM2 ecosystem file must not define a second `antic-api` process.

## Cache and request boundaries

Cloudflare Workers own edge routing and public-response caching. Public immutable Next.js assets may use a one-year cache lifetime. Authenticated, cookie-bearing, personalized, and dynamic responses must remain outside shared public caches. Cache misses and dynamic requests use the direct Worker-to-origin path; they should not chain through another Worker unless an explicit routing requirement justifies that extra hop.

## Edge cache lifetimes

- `antic-edge` keeps eligible anonymous public API responses in Workers Cache for 60 seconds. Its KV fallback is restricted to the low-cardinality category collection and also expires after 60 seconds.
- The MCP Worker caches only `list_categories` and `list_projects` results in `MCP_CATALOG_CACHE` for 300 seconds. KV reads use a 60-second edge read-cache TTL; this is deliberately separate from the record expiration.
- `search_models` is not duplicated in the MCP KV cache. Its public entity request is eligible for the `antic-edge` 60-second response cache. `get_model`, authenticated requests, detail/action paths, and private responses are not placed in the MCP catalog cache.
- KV is an optional acceleration layer: read/write failures fall through to the public API. The MCP HTTP/JSON-RPC response itself remains `no-store`; only the projected public tool result is cached internally.
