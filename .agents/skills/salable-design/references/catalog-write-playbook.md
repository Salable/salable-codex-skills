# Catalog Write Playbook

Use this playbook only after the user asks for catalog work.

## Write Safety

- Default to Test Mode.
- Read first, write second.
- Prepare the full write plan before any mutation.
- Execute requested Test Mode catalog work directly and verify by readback.
- Do not perform Live Mode writes unless the user explicitly asks for Live Mode.

## Discovery Checklist

Collect or infer:

- Product name and buyer scope.
- Plan names, trial days, billing intervals, currencies, and amounts.
- Capabilities to gate and entitlement names.
- Seat minimums/maximums for per-seat plans.
- Meter slugs and tier rules for usage plans.
- Success and cancel URLs for checkout.
- Product settings for tax, promo codes, card prefill, billing address, and past-due entitlements if relevant.

## Write Plan Shape

Return a plan with:

- Mode: Test Mode or Live Mode.
- Read operations to identify existing resources.
- Create/update/archive operations in order.
- Exact MCP tools to call.
- Payload summaries with names, slugs, IDs, and relationships.
- Verification reads after each write group.
- Rollback or follow-up notes, usually archive rather than delete.

## Dependency Order

1. List products by search/name.
2. List entitlements by search/name.
3. Create missing product if needed.
4. Create missing entitlements.
5. Save each plan with line items, prices, tiers, and entitlement IDs.
6. Update product settings if needed and supported.
7. Read back products and plans with expansions.

## MCP Tool Guidance

Preferred catalog tools:

- `mcp__salable__products_list`
- `mcp__salable__products_create`
- `mcp__salable__products_update`
- `mcp__salable__entitlements_list`
- `mcp__salable__entitlements_create`
- `mcp__salable__plans_list`
- `mcp__salable__plans_get`
- `mcp__salable__plans_save`
- `mcp__salable__plans_update`

Use archive tools for retirement when deliberate:

- `mcp__salable__products_archive`
- `mcp__salable__plans_archive`
- `mcp__salable__line_items_archive`
- `mcp__salable__prices_archive`

Avoid delete tools unless the user explicitly requests permanent deletion and the target is safe test data.

## `plans_save` Guardrails

- Omit `id` to create; include `id` to update an existing plan.
- Preserve existing nested IDs on update: line items, prices, currency options, and tiers.
- Keep `lineItems` as object arrays, not JSON strings.
- Use snake_case slugs that match `^[a-z0-9_]+$`.
- Use decimal major units for amounts.
- For tiered billing, provide tiers on every relevant currency option.
- Keep cart-compatible plans on the same interval, interval count, and currency.
- Re-read persisted plans to confirm prices, cadence, entitlement IDs, and meter slugs.

## Readback Checklist

- Product ID, name, active status, and settings.
- Plan ID, name, active status, trial days, and product ID.
- Entitlements attached to each plan.
- Line item price type and billing scheme.
- Price interval and interval count.
- Currency options and decimal amounts.
- Tiers and meter slugs for usage.
- No accidental duplicate line items or prices after update.
