# Pardehantic Catalog Refresh Workflow

This Cloudflare Workflow periodically refreshes the public catalog MCP read-through cache. It is limited to public, read-only catalog and project listing tools; it does not run model inference or access private AI files.

## Runtime

- Worker: `pardehantic-ai-workflows`
- Workflow: `pardehantic-catalog-refresh`
- Entrypoint: `index.js`
- Schedule: every 15 minutes (`*/15 * * * *`)
- Steps per run: 3 (MCP health, categories, projects)
- MCP endpoint: `https://mcp.pardehantic.ir/mcp`

## Cache behavior

The MCP Worker is the single owner of catalog cache writes. It caches category and project list results for 60 seconds. The Workflow runs every 15 minutes, after the prior cache entry has expired, then calls the public MCP tools to fetch current Backend data and repopulate the cache. It does not write duplicate entries or hold a second copy of catalog data.

Search and model-detail calls remain uncached. The Backend remains the source of truth.

## Cost envelope

At a 15-minute cadence, the Workflow creates 96 instances and runs 288 successful steps per day before retries. This is below the documented 3,000 Workflows steps/day Free allocation, subject to account-wide usage and retry volume. Each run makes three HTTP requests and two cache writes through the MCP Worker. No paid inference provider is invoked.
