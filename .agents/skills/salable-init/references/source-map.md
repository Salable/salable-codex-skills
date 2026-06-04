# Salable Source Map

Use these sources for `/salable-init` setup checks and next-step links.

## Official Sources

- Docs: https://salable.app/docs
- Homepage: https://salable.app
- API reference UI: https://salable.app/docs/openapi/scalar
- OpenAPI: https://salable.app/openapi.yaml
- MCP docs: https://salable.app/docs/mcp
- Testing and development: https://salable.app/docs/testing-and-development
- API keys: https://salable.app/docs/api-keys
- GitHub organization: https://github.com/Salable
- Node SDK repo: https://github.com/Salable/sdk
- Node SDK package: `@salable/sdk`
- Discord: https://discord.com/invite/ddemxcdThC
- Support: support@salable.app

Network reachability was checked against these sources on 2026-05-28.

## Codex MCP Setup

Export a Salable secret key in the shell that launches Codex:

```bash
export SALABLE_API_KEY="your_test_mode_secret_key"
```

Add the MCP server:

```bash
codex mcp add salable \
  --url https://salable.app/api/mcp \
  --bearer-token-env-var SALABLE_API_KEY
```

Restart Codex after changing MCP configuration.

## Test Mode Notes

Use Test Mode keys for development. Test Mode data is isolated from Live Mode data: products, plans, entitlements, carts, subscriptions, usage records, and webhooks are separate.

Do not copy Test Mode resources to Live Mode unless the user explicitly asks for a production migration.
