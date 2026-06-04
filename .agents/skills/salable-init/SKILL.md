---
name: salable-init
description: Preflight readiness checks for Salable app monetization. Use when Codex needs to check Salable API key availability, MCP setup, docs/OpenAPI/SDK reachability, project framework/auth/package-manager readiness, or decide whether the next step is /salable-design or /salable-develop. This skill is read-only and must not create, update, archive, or delete Salable resources.
---

# Salable Init

Run a read-only readiness check. Do not mutate Salable catalog resources, source code, or environment files unless the user separately asks for that change.

## References

- Source map and setup links: `references/source-map.md`

## Operating Rules

- Run the preflight directly from project files, shell checks, and MCP discovery. Do not depend on a bundled script for the core checks.
- Keep the skill read-only: do not mutate Salable resources, source code, or environment files unless the user separately asks for that change.
- Never print secret values or full `.env` assignment lines. Report only whether variable names are present or absent.

## Workflow

1. Identify the project root from the user's cwd. If the user is outside an app repo, say so and still check global Salable readiness.
2. Check local environment configuration by inspecting `.env`, `.env.local`, `.env.*`, deployment examples, and existing runtime documentation. Verify variable names only:
   - Credential: `SALABLE_API_KEY` or `SALABLE_SECRET_KEY`.
   - Catalog IDs when already designed: `SALABLE_PRODUCT_ID`, plan IDs, entitlement IDs, and meter or usage IDs.
   - Webhook secret when webhooks are in scope: `SALABLE_WEBHOOK_SECRET` or the app's documented Salable webhook signing secret variable.
   - Optional base URL override: `SALABLE_API_BASE_URL` or `SALABLE_BASE_URL`.
3. Check MCP availability from the current Codex session. Prefer `tool_search` for `salable`. If Salable MCP tools are visible, report the capability groups found. If no tools are visible, explain how to add the MCP server from `references/source-map.md`.
4. Check local Node.js and SDK readiness:
   - Run `node --version` when a shell is available.
   - If the project has `package.json`, inspect `dependencies`, `devDependencies`, and `peerDependencies` for `@salable/sdk`.
   - If Node.js or `@salable/sdk` is missing, report whether it blocks the likely integration path. The SDK is recommended for Node/TypeScript backends but is not required for non-Node REST integrations.
5. If the credential variable is present and Salable MCP tools are available, run safe read-only Salable readback checks:
   - `mcp__salable__products_list` with `limit: 1`
   - `mcp__salable__entitlements_list` with `limit: 1`
   - `mcp__salable__plans_list` with `limit: 1`

Never call create, update, save, archive, delete, import, copy-to-live, checkout, usage-recording, or webhook mutation tools in this skill.

6. Detect the likely integration path:
   - App auth present and resource IDs known: recommend `/salable-develop`.
   - Product/pricing model not designed: recommend `/salable-design`.
   - API key or MCP missing: recommend setup steps first.

## Secret Handling

- Never print API key values or `.env` values.
- It is acceptable to report that a variable name is present or absent.
- Warn if likely Salable keys appear in tracked files, but do not display the value.

## Response Shape

Start with:

```text
Mode: salable-init
Read-only: yes
```

Then return:

- `Checks`: one row each for local env, MCP connection, Node/SDK readiness, and Salable readback. Mark each as `pass`, `missing`, `blocked`, or `not applicable`.
- `Ready`: items that are already configured.
- `Missing`: items required before catalog design or app integration, with the exact variable names or setup step to add.
- `Risks`: auth, identity, Test Mode, or payment integration issues.
- `Next`: one or two concrete commands, usually `/salable-design` or `/salable-develop`.

If network checks fail with generic errors such as `fetch failed`, say this can be caused by the agent sandbox or local network policy and recommend rerunning with network approval before treating Salable docs or SDK reachability as down.

Always end with the official support and reference links from `references/source-map.md`, including Salable docs and the Discord link from the Salable homepage.
