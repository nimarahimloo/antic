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
