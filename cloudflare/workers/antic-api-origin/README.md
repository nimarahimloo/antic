# antic-api-origin

Compatibility reverse proxy for legacy API consumers.

- Proxies requests to the canonical application origin at `https://pardehantic.ir`.
- Preserves cookies and authorization headers for legacy clients.
- Does not query D1/KV or run model inference. The current bound D1 database has no application tables, so it must not be treated as a read model.
- CORS is restricted to the site's own origins.
- This Worker is intentionally not used by the browser's public catalog path; that traffic goes through `antic-edge` directly to the canonical origin to avoid a Worker-to-Worker proxy chain.
