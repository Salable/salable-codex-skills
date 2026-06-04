# Salable API and SDK Usage

Use this reference when implementing app runtime code.

## Authentication

Use a Salable secret key as a Bearer token from backend code only.

```http
Authorization: Bearer ${SALABLE_API_KEY}
```

Keep browser code behind app-owned API routes or server actions.

## Node SDK

Install the official SDK when appropriate:

```bash
npm install @salable/sdk
```

Initialize once in server-only code:

```typescript
import { Salable } from '@salable/sdk';

export const salable = new Salable(process.env.SALABLE_API_KEY!);
```

The SDK uses a fluent CRUD pattern:

```typescript
await salable.api.products.get();
await salable.api.products.byId(productId).get();
await salable.api.products.post({ name: 'My Product' });
await salable.api.products.byId(productId).put({ name: 'My Product' });
```

Use `requestConfiguration.queryParameters` for list filters:

```typescript
await salable.api.plans.get({
  queryParameters: {
    productId,
    limit: '20'
  }
});
```

Wrap SDK calls in `try/catch`; non-2xx responses throw an API error body.

## REST Endpoints

Validate exact request and response shapes against https://salable.app/openapi.yaml.

Do not load the whole OpenAPI file into context. If these local payload notes are insufficient, download the spec to `/tmp/salable-openapi.yaml` and inspect only the relevant schema names with `rg` and small `sed` ranges.

| Surface | Endpoint |
| --- | --- |
| Products | `GET /api/products` |
| Plans | `GET /api/plans` |
| Entitlement check | `GET /api/entitlements/check` |
| Carts | `POST /api/carts` |
| Cart items | `POST /api/cart-items` |
| Checkout URL | `POST /api/carts/{id}/checkout` |
| Subscriptions | `GET /api/subscriptions` |
| Subscription detail | `GET /api/subscriptions/{id}` |
| Subscription invoices | `GET /api/subscriptions/{id}/invoices` |
| Billing portal | `POST /api/subscriptions/{id}/portal` |
| Subscription item changes | `PUT /api/subscriptions/{id}/items` |
| Cancel subscription | `POST /api/subscriptions/{id}/cancel` |
| Auto-renew | `PUT /api/subscriptions/{id}/auto-renew` |
| Usage record | `POST /api/usage/record` |
| Usage records | `GET /api/usage-records` |
| Webhooks | `GET /api/webhooks`, `POST /api/webhooks` |

## Runtime Payload Notes

Current docs expose markdown pages at paths such as `https://salable.app/docs/cart-and-checkout.md`, `https://salable.app/docs/understanding-entitlements.md`, and `https://salable.app/docs/metered-usage.md`. Prefer those for implementation examples before using the full OpenAPI file.

Create a cart:

```json
{
  "owner": "org_123",
  "currency": "USD",
  "interval": "month",
  "intervalCount": 1
}
```

For geolocation-based currency selection, omit `currency`. For one-off-only carts, use `null` for `interval` and `intervalCount`.

Add a cart item:

```json
{
  "cartId": "cart_123",
  "planId": "plan_123",
  "interval": "month",
  "intervalCount": 1,
  "metadata": {
    "team_seat": { "quantity": 5 }
  },
  "grantee": "user_123"
}
```

Only include `metadata` for line item quantities above the configured minimum. Do not include metered line items in metadata. Current cart docs use `grantee` for cart items; entitlement checks use `granteeId`.

Generate checkout:

```json
{
  "successUrl": "https://app.example.com/account/billing?checkout=success",
  "cancelUrl": "https://app.example.com/pricing?checkout=cancelled"
}
```

Record usage:

```json
{
  "owner": "org_123",
  "meterSlug": "api_calls",
  "increment": 1
}
```

List current usage:

```text
GET /api/usage-records?owner=org_123&meterSlug=api_calls&status=current
```

Check entitlements:

```text
GET /api/entitlements/check?granteeId=user_123
```

Add `owner` to the entitlement check when access must be scoped to a payer or tenant.

## Fetch Helper Pattern

```typescript
type SalableResponse<T> = { type?: string; data?: T } | T;

export async function salableFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const baseUrl = process.env.SALABLE_API_BASE_URL ?? 'https://salable.app';
  const apiKey = process.env.SALABLE_API_KEY;

  if (!apiKey) {
    throw new Error('SALABLE_API_KEY is not configured');
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
      ...(init.headers ?? {})
    },
    cache: 'no-store'
  });

  const body = (await response.json().catch(() => ({}))) as SalableResponse<T> & {
    title?: string;
    detail?: string;
  };

  if (!response.ok) {
    throw new Error(body.detail ?? body.title ?? `Salable ${response.status}`);
  }

  return 'data' in body && body.data !== undefined ? body.data : (body as T);
}
```

## Entitlement Checks

Use authenticated backend code and the stable grantee ID selected by the app design. Prefer non-email app IDs, but preserve a chosen fallback string consistently when one was selected.

```typescript
const params = new URLSearchParams({ granteeId });
if (ownerId) params.set('owner', ownerId);
const entitlements = await salableFetch(`/api/entitlements/check?${params}`);
```

Cache short-lived entitlement results when the app checks frequently. Invalidate or reduce TTL around checkout success, subscription changes, and webhook events.

## Checkout Flow

Use backend code:

1. Create a cart for the owner and chosen interval/currency.
2. Add selected plan IDs as cart items.
3. Generate checkout with both `successUrl` and `cancelUrl`.
4. Return only the checkout URL to the browser.

Use the selected `owner` and `granteeId` values consistently. Prefer non-email app IDs, but preserve a chosen fallback string when one was selected. Ensure the selected plan supports the cart interval, interval count, and currency.

Checkout requires real app authentication. Resolve `owner` and `granteeId` from the authenticated session in backend code before creating the cart. Do not create payment-taking checkout URLs from unauthenticated requests, deterministic demo users, or browser-supplied owner/grantee values.

`successUrl` and `cancelUrl` should point back to app-owned routes that exist in the current environment, for example `/billing/success` and `/billing/cancelled`. Derive the origin from the current request or a validated `APP_BASE_URL`, and test local, Docker, preview, and production URL construction when those environments are in scope.

The success route is a browser return target, not an authoritative payment signal. After a success redirect, refresh subscription or entitlement state from Salable, or display a pending state until webhook processing or subscription readback confirms access. Never grant durable access only because a request contains `checkout=success`.

## Usage Recording

Record usage from trusted backend events, not from browser clicks alone. Include stable owner/grantee identifiers and the meter or usage identifier required by the current API schema.

Use idempotency keys if the same business event can be retried.

## Webhooks

Webhook handlers should:

- Accept only POST.
- Verify `x-salable-signature` and `x-salable-timestamp`.
- Parse the raw request body for signature verification.
- Be idempotent by event ID.
- Return a 2xx response quickly.
- Defer long-running work to a queue or background job.
