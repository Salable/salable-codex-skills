# Salable Concepts

Use this as the local object-model reference before designing a catalog.

## Organization and Modes

An organization owns Salable resources. Test Mode and Live Mode are isolated environments. Keep design and development in Test Mode by default; Live Mode requires explicit user direction.

## Product

A product is the sellable application or service container. It groups plans and product-level checkout settings such as success/cancel URLs, promo code behavior, tax behavior, and past-due entitlement behavior.

Design question: "What app or service is the customer buying?"

## Plan

A plan is a purchasable package for a product. It combines entitlement grants and one or more line items. Plans can represent free trials, tiers, add-ons, one-off purchases, or hybrid packages.

Design question: "What bundle of access and billing terms should a customer choose?"

## Line Item

A line item defines what is charged inside a plan. Common price types:

- `flat_rate`: one fixed recurring or one-off charge.
- `per_seat`: quantity-based seat charge.
- `metered`: usage-based charge linked to a meter.

Use at most one per-seat line item in a plan unless Salable docs and the current API explicitly allow the intended structure.

## Price, Currency Option, and Tier

A price defines cadence, such as monthly or yearly. Currency options define amounts per currency. Tiers define graduated or volume pricing for tiered usage.

Amounts use decimal major units, for example `29.0` for USD 29.00. Always verify persisted amounts by readback to prevent unit mistakes.

## Capability and Entitlement

A capability is an app feature the user wants to gate. In Salable, model it as an entitlement. Prefer feature-based entitlement names such as `api_access`, `advanced_reports`, or `priority_support`.

Avoid tier-only names when features may later move between plans. Entitlement names should be stable and reusable across plans.

## Owner, Grantee, and Group

An owner is the payer or subscription scope, usually an organization, tenant, company, workspace, group, or user ID. A grantee is the recipient of access. Groups connect grantees to subscription access for team or seat scenarios.

Prefer stable app-owned IDs for `owner`, `grantee`, and `granteeId`. If the app lacks those IDs or the user deliberately chooses another identifier, use any consistent string the app can reproduce, including an email address. Warn before using raw emails because they can change, expose personal data, and complicate later migration.

## Subscription

A subscription is created after checkout or a Salable-only grant. It tracks plan access, status, billing cycle, subscription plans, invoices, and entitlement lifecycle.

Changing catalog prices does not automatically migrate existing subscriptions. Plan-change flows need explicit subscription item operations.

## Cart and Checkout

Carts collect one or more plans before checkout. Cart interval, interval count, and currency must be compatible with the selected plan prices. Always provide both success and cancel URLs when generating checkout.

## Usage and Meters

Metered line items need a meter slug. Usage recording must use authenticated backend code and stable grantee/owner identity. Usage events and finalization can also be observed through webhooks.

## Webhooks

Webhook destinations deliver subscription, usage, receipt, and owner events to the app. Handlers must verify signatures, return quickly, and be idempotent.
