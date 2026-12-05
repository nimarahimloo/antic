# MCP Tools Skill

Use this skill to invoke the Antic catalog tool bridge over Streamable HTTP. The catalog tools are intended for read-only discovery of curtain categories, curtain models, accessory products, and executed projects.

## Tools

- `list_categories` — list curtain categories
- `search_models` — search curtain models by text or category
- `get_model` — retrieve a curtain model by ID
- `list_projects` — list executed projects
- `search_shop_products` — search accessory products where the connected MCP surface exposes the shop catalog
- `get_shop_categories` — list accessory categories where exposed

## Backend endpoint

```text
POST /api/mcp/tools/:name
```

The backend executes only allowlisted tools. The externally published MCP transport is provided by the Cloudflare Worker; keep the backend/Worker shared secret private.
