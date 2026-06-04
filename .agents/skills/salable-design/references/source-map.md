# Salable Source Map

Use these sources to verify commercial model and catalog behavior.

## Official Sources

- Docs: https://salable.app/docs
- Products and pricing: https://salable.app/docs/products-and-pricing
- Flat-rate quick start: https://salable.app/docs/flat-rate-quick-start
- Per-seat quick start: https://salable.app/docs/per-seat-quick-start
- Usage quick start: https://salable.app/docs/usage-quick-start
- Hybrid pricing quick start: https://salable.app/docs/hybrid-pricing-quick-start
- Entitlements: https://salable.app/docs/understanding-entitlements
- Cart and checkout: https://salable.app/docs/cart-and-checkout
- Testing and development: https://salable.app/docs/testing-and-development
- API reference UI: https://salable.app/docs/openapi/scalar
- OpenAPI: https://salable.app/openapi.yaml
- MCP docs: https://salable.app/docs/mcp
- GitHub organization: https://github.com/Salable
- Support: support@salable.app

Network reachability was checked against `salable.app/docs`, `salable.app/openapi.yaml`, and `github.com/Salable` on 2026-05-28.

## Current MCP Tool Families

When available, use Salable MCP for catalog reads and writes:

- Products: create, list, update, archive
- Plans: create, list, get, update, save, archive
- Entitlements: create, list, get, update, delete
- Line items: list, get, archive
- Prices: list, get, archive
- Currency options: list, get
- Tiers: list
- Subscriptions: list, get

Use `plans_save` as the preferred plan write path when line items, prices, tiers, and entitlements must be saved together.
