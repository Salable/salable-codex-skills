# Salable Skills

This directory contains the installable Salable skill pack.

## Skills

- `salable-init`: read-only readiness and setup checks.
- `salable-design`: commercial model design and Test Mode catalog provisioning.
- `salable-develop`: app-side runtime integration and payment-ready implementation.

Install each skill with `$skill-installer` by using its directory path, for example `.agents/skills/salable-develop`.

## Workflow

1. Start with `salable-init`.
2. Use `salable-design` to settle owner/grantee identity, entitlements, plans, and Test Mode resources.
3. Use `salable-develop` to wire app auth, pricing, checkout, success/cancel routes, billing pages, entitlement checks, and verification.

Live Mode catalog changes still require explicit user direction.
