---
name: salable-develop
description: Implement Salable app integrations in product code. Use when Codex needs to add or modify REST API or @salable/sdk integration for pricing pages, entitlement checks, checkout, subscription management, usage recording, webhooks, caching, framework-specific routes, or frontend/backend separation using known or discoverable Salable resource IDs.
---

# Salable Develop

Implement the app integration around existing Salable design/resource IDs. Do not create live catalog resources from this skill unless the user explicitly directs Live Mode catalog work.

## References

- API and SDK usage: `references/api-usage.md`
- Framework and code patterns: `references/integration-patterns.md`
- Auth recommendations: `references/auth-options.md`
- Official source map: `references/source-map.md`

Load `references/api-usage.md` and the framework-specific portions of `references/integration-patterns.md` first, then inspect the app codebase before editing.

Do not fetch or read the full hosted OpenAPI as a first step. Use the local references and current docs pages listed in `references/source-map.md`. Fetch `https://salable.app/openapi.yaml` only when an exact field is missing, save it to `/tmp`, and inspect it with targeted `rg`/`sed` searches. Never paste or read the whole OpenAPI file into context.

## Required Gates

1. Confirm real app authentication exists before checkout, entitlement checks, subscription management, usage recording, or account pages.
2. Confirm the app can map the current session to stable Salable IDs, preferably app-owned non-email IDs:
   - `owner`: payer scope, usually organisation, tenant, or user ID.
   - `granteeId`: access recipient, usually user ID or grantee group member ID.
   - If `/salable-design` or the user selected another consistent string such as an email address, use it consistently and surface the privacy, mutability, and migration tradeoffs.
3. Keep Salable secret keys server-side only.
4. Keep pricing and plan discovery public when appropriate. Keep checkout, account, usage, webhooks, and entitlement checks server-side or authenticated.
5. For Dockerized apps, ensure the app container receives `SALABLE_API_KEY` as a runtime environment variable via Compose `environment`, `env_file`, Docker/Kubernetes secrets, or the deployment platform. Do not bake the real key into a Dockerfile, image layer, public env var, or committed file.
6. Do not simulate successful checkout, subscription, or purchase with local fallback. Local fallback may be used only for entitlement-gated UI demos or read-only POC access; checkout must use real Salable IDs or fail with a clear configuration error.
7. Never print secret values. Do not commit `.env` files with real keys.

If auth is missing and the user did not explicitly ask you to add auth in this turn, stop and recommend one primary auth option from `references/auth-options.md`. Do not build a payment-taking checkout path on top of demo identity, email-only guesses, unauthenticated browser state, or local fallback.

## Payment-Ready Baseline

When checkout or "take a payment" is in scope, treat the integration as incomplete until these pieces exist or are explicitly documented as follow-up:

1. Real authentication and session resolution:
   - The app can require sign-in before checkout, account, entitlement, subscription, and usage routes.
   - The backend can resolve stable app-owned `owner` and `granteeId` values from the session.
   - For team or organization billing, `owner` should be the payer scope and `granteeId` should be the access recipient. For individual billing, both can derive from the authenticated user ID when that matches the `/salable-design` handoff.

2. Billing identity module:
   - Centralize owner/grantee mapping in one server-side module.
   - Do not duplicate identity string construction across pricing, checkout, entitlement, usage, webhook, or account code.
   - Prefer non-email IDs. If the design selected email or another fallback string, use it consistently and surface the tradeoffs.

3. Public pricing and plan selection:
   - Add or update a pricing page that lists available plans, prices, cadence, trial notes, and primary checkout actions.
   - Pricing may be public, but it must call app-owned routes or server actions, not Salable directly from browser code.
   - Checkout buttons must have tested click behavior that posts the selected plan and redirects only to a Salable checkout URL returned by the backend.

4. Authenticated checkout creation:
   - Add a server-side checkout route or server action.
   - Validate the selected plan against configured or fetched Salable plan IDs.
   - Create the cart with `owner`, add the cart item with the chosen `planId` and `grantee`, then generate checkout.
   - Provide both success and cancel/failure return URLs. Derive them from the current request origin or a validated app base URL so local ports, Docker ports, previews, and production domains are covered by tests.

5. Payment return endpoints or pages:
   - Add success and cancel/failure routes, for example `/billing/success` and `/billing/cancelled` or equivalent account-billing routes.
   - These routes must require auth if they show account or subscription details.
   - Do not treat landing on the success route as proof of paid access. Refresh subscription/entitlement state from Salable or show a pending state until webhook/subscription readback confirms access.

6. Account and subscription surface:
   - Add or update an authenticated billing/account page that can show checkout result state, current subscription state, and plan/account management actions when available.
   - Keep subscription actions owner-scoped; users must not be able to manage another owner scope by changing request parameters.

7. Webhook or reconciliation plan:
   - Add a Salable webhook handler with signature verification when production-grade subscription state is in scope.
   - If webhooks are not in scope, document that checkout return pages are non-authoritative and that the app still needs subscription readback or webhook reconciliation before granting durable access.

8. Verification:
   - Test anonymous checkout rejection.
   - Test pricing page rendering and button behavior.
   - Test checkout payloads include owner, grantee, plan ID, success URL, and cancel/failure URL.
   - Test success and cancel/failure return routes.
   - Test that entitlement/account state is not granted solely from a success URL query parameter.

## Workflow

1. Discover the stack:
   - Package manager and framework
   - Existing API routes/server handlers
   - Auth/session provider
   - Environment variable pattern
   - Docker, Compose, or deployment runtime env pattern
   - Existing pricing, billing, account, webhook, or feature-gating code

2. Gather Salable inputs:
   - `SALABLE_API_KEY` or secret key variable name
   - API base URL, if the app uses one
   - Product ID
   - Plan IDs and plan names
   - Entitlement names or IDs
   - Meter slugs or usage IDs, if metered
   - Webhook signing secret variable name, if webhooks are in scope

3. Choose integration style:
   - Prefer `@salable/sdk` in Node/TypeScript backends when the project already uses Node package dependencies or asks for SDK usage.
   - Use REST fetch when the app has a non-Node backend, already centralizes HTTP clients, or needs endpoint-level control.
   - If `@salable/sdk` is declared but `node_modules` is absent or SDK internals are not locally inspectable, use the REST helper pattern from `references/api-usage.md` instead of stalling on SDK discovery.
   - Do not call Salable directly from browser code with a secret key.

4. Implement the requested surface:
   - Authentication prerequisite or auth integration handoff
   - Billing identity mapping for `owner` and `granteeId`
   - Pricing/plan visibility
   - Entitlement checks and feature gates
   - Checkout cart flow
   - Success and cancel/failure return routes
   - Subscription and billing portal views
   - Usage recording and metered views
   - Webhook handler with signature verification
   - Caching for entitlement checks

5. Verify:
   - Run format, lint, typecheck, tests, or build commands that exist.
   - Exercise route handlers with safe local checks when practical.
   - For Dockerized apps, inspect the Dockerfile/Compose/deployment config and confirm `SALABLE_API_KEY` is supplied to the running app container without exposing its value.
   - Confirm no secret values were written to tracked files.

For a minimal app integration, prioritize small server-side wrappers and app-owned route handlers over exhaustive schema discovery. Use conservative payloads from `references/api-usage.md`, then leave exact production tuning as follow-up when credentials and real catalog data are available.

## Minimal Next.js Fast Path

When the app is a small Next.js project and the user already supplied product, plan, entitlement, and meter IDs, implement this minimal REST path without further source discovery:

- `src/lib/billing/identity.ts`: map session to chosen Salable `owner` and `granteeId` values.
- `src/lib/salable/client.ts`: server-only `salableFetch` helper using `SALABLE_API_KEY`.
- `src/lib/salable/catalog.ts`: product, plan, entitlement, and meter constants.
- `src/app/pricing/page.tsx`: public plan list with checkout buttons that call app-owned routes.
- `src/app/api/billing/plans/route.ts`: return configured plan display data or fetched plan data.
- `src/app/api/billing/checkout/route.ts`: create cart, add cart item, generate checkout URL.
- `src/app/api/billing/entitlements/route.ts`: authenticated entitlement check.
- `src/app/billing/success/page.tsx` and `src/app/billing/cancelled/page.tsx`, or equivalent account-billing routes: catch checkout returns without treating query params as proof of payment.
- `src/app/account/billing/page.tsx`: authenticated billing state and subscription/account actions when available.
- Add usage or webhook routes only if explicitly in scope.
- Update the existing page or add a pricing page that calls the app routes, not Salable directly.

Use this fast path before attempting a broader billing portal, webhook, or subscription-management implementation. If the project lacks auth, start by adding or handing off auth rather than creating a fake identity for checkout.

## Salable Writes

This skill can read Salable resources to discover IDs when credentials and MCP tools are present. For catalog writes, coordinate with `/salable-design` unless the user explicitly requested the write from this skill. Do not perform Live Mode writes from this skill unless explicitly directed.

## Deliverable

Summarize changed files, env vars required, Docker/runtime env wiring for `SALABLE_API_KEY` when applicable, verification run, and the remaining manual steps such as adding Test Mode keys, configuring webhook destinations, or running a Test Mode checkout.
