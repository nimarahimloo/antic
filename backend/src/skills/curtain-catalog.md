# Curtain Catalog Skill

Use this skill to browse the Antic curtain catalog. It exposes curtain categories, mechanisms, subcategories, public settings, and curtain models.

## Tools

- `list_categories` — list curtain categories and their category metadata
- `get_curtain_models` — list models, optionally filtered by category
- `get_public_settings` — read public site settings

## HTTP endpoints

- `GET /.well-known/mcp/server-card.json` — MCP server card
- `GET /api/entities/CurtainCategory` — curtain categories
- `GET /api/entities/CurtainModel` — curtain models
- `GET /api/app/public-settings` — public settings when exposed by the active integration

Use read-only access for catalog discovery. Do not expose private admin data or modify catalog records through this skill.
