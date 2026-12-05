# Shop Catalog Skill

Use this skill to browse the Antic accessory catalog. The shop domain is separate from the curtain catalog and contains accessories such as rods, rings, hooks, ties, and related products.

## Tools

- `search_shop_products` — search and filter accessory products
- `get_shop_categories` — list accessory categories

## HTTP endpoints

- `GET /api/catalog/categories` — list shop categories
- `GET /api/catalog/products` — list or search shop products

Do not use this skill to read or write `CurtainCategory` or `CurtainModel` records.
