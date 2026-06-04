# Salable Source Map

Use these sources for runtime app integration.

## Official Sources

- Docs: https://salable.app/docs
- API reference UI: https://salable.app/docs/openapi/scalar
- OpenAPI: https://salable.app/openapi.yaml
- Cart and checkout: https://salable.app/docs/cart-and-checkout
- Entitlements: https://salable.app/docs/understanding-entitlements
- Subscriptions and billing: https://salable.app/docs/subscriptions-and-billing
- Metered usage: https://salable.app/docs/metered-usage
- Webhooks: https://salable.app/docs/webhooks
- Caching strategies: https://salable.app/docs/caching-strategies-for-entitlements
- Testing and development: https://salable.app/docs/testing-and-development
- Node SDK repo: https://github.com/Salable/sdk
- Node SDK package: `@salable/sdk`
- Support: support@salable.app

Network reachability was checked against these sources on 2026-05-28. `@salable/sdk` latest was `1.0.13` on npm at that time.

Many docs pages are also available as markdown by appending `.md`, for example `https://salable.app/docs/cart-and-checkout.md`.

## Runtime Boundary

Use Salable from trusted backend code with a secret key. Browser code should call your own app routes, never Salable directly with a secret.
