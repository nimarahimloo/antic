# Production deployment contract

The VPS runs the Next.js application with the Node.js standalone server behind nginx. The apex (`pardehantic.ir`, `www.pardehantic.ir`) is served directly by nginx with a Let's Encrypt certificate and DNS-only records, so visitors avoid an extra edge hop. Cloudflare Workers remain the public edge/gateway for `worker.pardehantic.ir` (catalog API) and `mcp.pardehantic.ir`; they forward cache misses and dynamic requests directly to the same origin. They are not replaced by a Pages deployment.

## TLS, DNS, and firewall

- nginx terminates TLS for the apex with the Let's Encrypt certificate at `/etc/letsencrypt/live/pardehantic.ir/`. Certbot renews it through the webroot `.well-known/acme-challenge/` path on port 80 and reloads nginx via its installer hook.
- `pardehantic.ir` and `www.pardehantic.ir` must stay DNS-only (grey cloud) so traffic reaches nginx directly. Re-enabling the orange cloud reintroduces the extra hop and its cache layer, which this contract no longer depends on.
- The firewall must allow inbound `80/tcp` and `443/tcp` from all visitors. `3000` (web) and `3001` (API) stay loopback-only; never expose them.
- nginx serves HTTP/2 with HTTP/1.1 fallback. Do not advertise HTTP/3: Chrome probes a cached `Alt-Svc` entry before falling back to TCP, which added ~6 seconds to first load on networks where UDP 443 is filtered.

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

nginx owns caching for the directly served apex: public HTML for 5 minutes, public read-only API responses for 5 minutes, optimized images for 24 hours, immutable `/_next/static/*` for one year, and `/uploads/*` for 30 days. Authenticated, cookie-bearing, personalized, and dynamic responses must remain outside shared public caches. `worker.pardehantic.ir` keeps its 60-second Workers Cache for eligible anonymous public API responses. Workers should not chain through another Worker unless an explicit routing requirement justifies that extra hop.

## Edge cache lifetimes

- `antic-edge` keeps eligible anonymous public API responses in Workers Cache for 60 seconds. Its KV fallback is restricted to the low-cardinality category collection and also expires after 60 seconds.
- The MCP Worker caches only `list_categories` and `list_projects` results in `MCP_CATALOG_CACHE` for 300 seconds. KV reads use a 60-second edge read-cache TTL; this is deliberately separate from the record expiration.
- `search_models` is not duplicated in the MCP KV cache. Its public entity request is eligible for the `antic-edge` 60-second response cache. `get_model`, authenticated requests, detail/action paths, and private responses are not placed in the MCP catalog cache.
- KV is an optional acceleration layer: read/write failures fall through to the public API. The MCP HTTP/JSON-RPC response itself remains `no-store`; only the projected public tool result is cached internally.
