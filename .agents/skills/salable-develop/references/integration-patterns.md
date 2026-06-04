# Integration Patterns

Inspect the app before choosing a pattern. Prefer the existing framework conventions over adding a new structure.

## Environment Variables

Common server-side variables:

```text
SALABLE_API_KEY=
SALABLE_API_BASE_URL=https://salable.app
SALABLE_PRODUCT_ID=
SALABLE_WEBHOOK_SECRET=
```

Plan, entitlement, and meter IDs can be explicit variables when the app has a small catalog:

```text
SALABLE_PLAN_STARTER_ID=
SALABLE_PLAN_PRO_ID=
SALABLE_ENTITLEMENT_API_ACCESS=
SALABLE_METER_API_CALLS=
```

Never expose secret keys in public client variables.

## Docker and Runtime Environment

For Dockerized apps, the running application container must receive `SALABLE_API_KEY` as a server-side runtime environment variable. Prefer Compose `environment`, `env_file`, Docker/Kubernetes secrets, or the deployment platform's secret manager.

Do not bake the real Salable key into a Dockerfile, image layer, `NEXT_PUBLIC_` variable, or committed env file. In Compose, use interpolation instead of hard-coded values:

```yaml
services:
  app:
    environment:
      SALABLE_API_KEY: ${SALABLE_API_KEY:?SALABLE_API_KEY is required}
      SALABLE_API_BASE_URL: ${SALABLE_API_BASE_URL:-https://salable.app}
```

For local POCs that intentionally run without real Test Mode IDs, document any local entitlement fallback separately and wire it into the same Docker runtime surface. Limit this fallback to entitlement-gated UI or demo-only read paths. Do not use local fallback to simulate a successful checkout, subscription, or purchase; checkout must call Salable with real plan IDs or return a clear configuration error. The fallback must not replace the production requirement that `SALABLE_API_KEY` is present in the app container.

## Frontend and Backend Split

Frontend responsibilities:

- Render pricing, account state, and feature locked/unlocked UI.
- Call app-owned API routes or server actions.
- Redirect the user to a checkout URL returned by the backend.
- Render success and cancel/failure return pages without granting access from the return URL alone.

Backend responsibilities:

- Hold Salable API keys.
- Resolve authenticated user, owner, and grantee IDs.
- Fetch plans and subscriptions.
- Check entitlements.
- Create carts and checkout URLs.
- Record usage.
- Verify webhooks.

## Payment-Ready Route Set

When the app needs to take payment, implement the full route set instead of only adding a checkout endpoint:

- Public pricing page, such as `/pricing`, that lists plans, prices, cadence, trial notes, and checkout buttons.
- Authenticated checkout endpoint, such as `POST /api/billing/checkout`, that resolves session identity, validates the selected plan, creates a Salable cart, adds a cart item with `grantee`, and generates checkout.
- Success return page or endpoint, such as `/billing/success` or `/account/billing?checkout=success`.
- Cancel/failure return page or endpoint, such as `/billing/cancelled` or `/pricing?checkout=cancelled`.
- Authenticated account/billing page that shows subscription or entitlement state after readback.
- Webhook endpoint or documented subscription-readback reconciliation path for durable access changes.

Success and cancel/failure pages catch the browser redirect from checkout. They are not authoritative payment confirmation. The app should refresh subscription or entitlement state from Salable, or show a pending state until webhook processing or readback confirms access.

Use success and cancel/failure URLs derived from the current request origin or a validated configured app base URL. Tests should cover the active local or Docker port so checkout payloads do not silently fall back to stale localhost defaults.

## Next.js App Router

Recommended layout:

```text
src/lib/salable/server.ts
src/lib/billing/identity.ts
src/app/pricing/page.tsx
src/app/api/billing/plans/route.ts
src/app/api/billing/checkout/route.ts
src/app/api/billing/entitlements/route.ts
src/app/billing/success/page.tsx
src/app/billing/cancelled/page.tsx
src/app/account/billing/page.tsx
src/app/api/webhooks/salable/route.ts
```

Rules:

- Put `import 'server-only'` in Salable server modules.
- Use route handlers for checkout, entitlement checks, usage recording, and webhooks.
- Use server components or route handlers for plan listing if a secret key is required.
- Keep public pricing pages resilient when Salable fetches fail.
- Treat missing product, plan, line item, price, or currency IDs as setup errors for checkout. Do not redirect to a local success page when checkout IDs are placeholders.
- Require auth before checkout and account/billing pages. Do not use deterministic demo users for payment-taking routes.
- Success and cancel/failure pages should render based on authenticated account state or pending readback, not only on a query parameter.
- Do not edit framework-generated declarations such as `next-env.d.ts`. If Next route types add generated triple-slash references that conflict with ESLint, ignore `next-env.d.ts` in ESLint config instead of changing the generated file.

Checkout route sketch:

```typescript
export async function POST(request: Request) {
  const session = await requireSession();
  const { planId, interval, intervalCount, currency } = await request.json();
  const owner = billingOwnerId(session);
  const granteeId = billingGranteeId(session);
  const origin = validatedReturnOrigin(request);

  const cart = await createCart({ owner, interval, intervalCount, currency });
  await addCartItem({ cartId: cart.id, planId, granteeId });
  const checkout = await createCheckout({
    cartId: cart.id,
    successUrl: `${origin}/billing/success`,
    cancelUrl: `${origin}/billing/cancelled`
  });

  return Response.json({ url: checkout.url });
}
```

## Express or Fastify

Create a Salable client module, an auth middleware that attaches `ownerId` and `granteeId`, and routes under `/api/billing`.

```text
src/salable/client.ts
src/billing/identity.ts
src/routes/billing.ts
src/routes/webhooks/salable.ts
```

Keep route handlers small and push Salable request logic into services for testability.

## React SPA With Separate Backend

Do not use Salable directly from the SPA. Add backend endpoints:

- `GET /billing/plans`
- `POST /billing/checkout`
- `GET /billing/entitlements`
- `GET /billing/subscriptions`
- `GET /billing/success`
- `GET /billing/cancelled`
- `POST /webhooks/salable`

The SPA receives display-safe data and checkout URLs only.

## Feature Gates

Map app features to entitlement names in one module:

```typescript
export const entitlements = {
  apiAccess: 'api_access',
  advancedReports: 'advanced_reports'
} as const;
```

Use server-side checks for sensitive operations. Client-side gates are presentation only.

## Runtime and UI Verification

Default checks do not require browser automation:

- Use build, typecheck, lint, and available tests.
- Use HTTP smoke checks against app-owned routes: anonymous redirect, public pricing, plans API, unauthenticated checkout rejection, checkout payload construction, success and cancel/failure return routes, entitlement route behavior, and webhook/usage routes when present.
- For Dockerized apps, inspect app and database logs after startup and after a smoke request.

When browser control is available in the runtime, add visual interaction checks:

- Open the pricing page and confirm product name, plan names, prices, and checkout buttons render.
- Sign in or create a test account through the app UI when safe.
- Click a pricing checkout button and confirm it calls the app checkout route and redirects only to the returned Salable checkout URL.
- Confirm checkout payloads use the active origin for success and cancel/failure URLs.
- Confirm gated UI shows the locked state when access is absent and the enabled state when local/Test Mode entitlement access is present.
- Check browser console and network errors if the browser tool exposes them.

If browser control is unavailable or fails, record that limitation and rely on host-side HTTP checks plus server logs. The important result is evidence that the user-facing route renders, the feature gate changes state under known entitlement inputs, and no secret values appear in browser-delivered output.

## Subscription Management

Billing account pages usually need:

- Current subscriptions filtered by owner.
- Plan names and status.
- Invoice links or invoice summaries.
- Billing portal URL from Salable.
- Cancel and auto-renew actions if product policy allows them.

Validate ownership before allowing subscription actions.

## Webhook Handler

For Next.js, read the raw body with `await request.text()` before JSON parsing. Verify signature with the signing secret, then parse JSON and enqueue work.

Events to account for:

- `subscription.created`
- `subscription.updated`
- `subscription.cancelled`
- `usage.recorded`
- `usage.finalised`
- `receipt.created`
- `owner.updated`

## Verification Checklist

- Typecheck and build pass.
- Routes reject unauthenticated checkout/account requests.
- Pricing page lists real configured or fetched plans and checkout buttons have tested behavior.
- Authenticated checkout uses real Salable IDs and returns a Salable checkout URL, or fails loudly with a missing-ID configuration error.
- Checkout creates a cart with `owner` and adds a cart item with the selected `planId` and `grantee`.
- Checkout includes success and cancel/failure URLs derived from the current request origin or a validated app base URL.
- Success and cancel/failure return routes exist and do not grant access from query parameters alone.
- Browser bundle does not contain Salable secret variable names with values.
- Dockerized apps pass `SALABLE_API_KEY` to the app container at runtime without baking it into the image.
- Framework-generated files are ignored or handled through config rather than hand-edited.
- Public pages, auth redirects, checkout route protection, and entitlement gate states have either browser or HTTP smoke-test evidence.
- Pricing page degrades gracefully when Salable is unavailable.
- Entitlement checks use the chosen grantee ID format consistently, preferably app-owned non-email IDs.
- Webhook signature verification uses raw body and constant-time comparison.
