# Pardehantic Catalog Refresh Workflow

This Cloudflare Workflow refreshes the public catalog MCP cache through the deployed MCP server. It is deliberately limited to the read-only category and project list tools; it does not run model inference or access private AI files.

## Runtime

- Worker: `pardehantic-ai-workflows`
- Workflow: `pardehantic-catalog-refresh`
- Entrypoint: `index.js`
- Schedule: every 15 minutes (`*/15 * * * *`)
- Steps per run: 3 (MCP health, categories, projects)
- MCP endpoint: `https://mcp.pardehantic.ir/mcp`

## Secret

Configure `MCP_CACHE_REFRESH_TOKEN` as a Cloudflare Worker secret on this Worker and on `nvidia-mcp-server`. Both scripts must have the identical value. The Workflow sends it only as the internal `x-mcp-cache-refresh-token` header; it must never be committed or exposed to browsers.

The MCP Worker validates the token in constant time, bypasses KV only for the two refreshable list tools, and publishes the fresh Backend response to the shared KV namespace for 900 seconds. Search and model-detail calls never bypass the cache.

## Cost envelope

At a 15-minute cadence, the Workflow starts 96 instances per day and executes 288 successful steps per day before retries. This is below the documented 3,000 Workflows steps/day Free allocation, subject to account-wide usage and retry volume. No paid inference provider is invoked.
