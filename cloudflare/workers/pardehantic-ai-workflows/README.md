# Pardehantic Catalog Refresh Workflow

This Cloudflare Workflow periodically refreshes the public catalog MCP read-through cache. It is limited to public, read-only catalog and project listing tools; it does not run model inference or access private AI files.

## Runtime

- Worker: `pardehantic-ai-workflows`
- Workflow: `pardehantic-catalog-refresh`
- Entrypoint: `index.js`
- Schedule: Worker Cron Trigger every 15 minutes (`*/15 * * * *`, UTC)
- Steps per run: 3 (MCP health, categories, projects)
- MCP endpoint: `https://mcp.pardehantic.ir/mcp`

## Trigger and cache behavior

A standard Workers Cron Trigger invokes the Worker `scheduled()` handler, which creates a new instance through the `CATALOG_REFRESH` Workflow binding. The MCP Worker owns cache writes. Category and project lists use a 20-minute KV TTL, while the Workflow refreshes both every 15 minutes. This keeps the cache warm across scheduled runs and leaves a five-minute expiry margin if a scheduled run is delayed. KV reads use the platform's 60-second minimum edge-cache TTL. No second KV copy or extra credential is required.

The Workflow-native `schedules` feature is not used because Cloudflare rejected it for this account with `cron_requires_paid_plan`. Standard Workers Cron Triggers are supported by the Free plan.

Search and model-detail calls remain uncached. The Backend remains the source of truth.

## Cost envelope

At a 15-minute cadence, the Worker runs 96 Cron invocations and creates 96 Workflow instances per day. Each instance executes 3 successful steps (288 steps/day before retries), below the documented Free allocation of 3,000 Workflows steps/day. The Worker Cron Trigger also consumes the shared Workers Free request allowance. No paid inference provider is invoked.
