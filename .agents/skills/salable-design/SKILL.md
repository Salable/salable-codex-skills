---
name: salable-design
description: Guided Salable commercial model design and optional Test Mode catalog provisioning. Use when Codex needs to design products, plans, entitlements, capabilities, pricing, checkout packaging, metered usage, or Salable catalog resources, and when Test Mode catalog writes should be planned, executed, and verified.
---

# Salable Design

Design the commercial model first, then provision the model in Salable Test Mode when catalog work is requested. Use this skill for two connected patterns:

- Conceptual model design: name the product, define gated features, choose owner and grantee objects, classify the pricing model, and specify the plans the user wants to sell.
- Catalog implementation: translate the design into Salable products, entitlements, plans, line items, meters, prices, and related resource IDs through the Salable API or MCP tools.

## References

- Concepts and object model: `references/salable-concepts.md`
- Write workflow and MCP rules: `references/catalog-write-playbook.md`
- Pricing templates: `references/pricing-model-templates.md`
- Official source map: `references/source-map.md`

Load only the reference files needed for the user's request.

## Operating Rules

- Default all Salable mutations to Test Mode.
- For requested Test Mode catalog work, explain the intended writes, execute them through the available Salable tools, and verify by readback.
- Do not perform Live Mode mutations or copy Test Mode resources to Live Mode unless the user explicitly directs Live Mode work.
- Use Salable MCP tools for catalog writes when available. Do not silently fall back to ad hoc REST writes.
- Prefer stable app-owned IDs for `owner`, `grantee`, and `granteeId`, such as organization, tenant, workspace, team, or user IDs. If those do not exist, the user may choose any consistent string, including an email address, but explain the privacy, mutability, and migration tradeoffs before using it.
- Explain what will be written before proposing or executing writes. Match the level of detail to the size and risk of the change, and cover the relevant product, plan, entitlement, line item, price, currency option, tier, meter, grantee/group, owner, and subscription choices.
- Preserve existing IDs on updates to avoid duplicate nested records.
- If acting as a subagent, return the conceptual design, write plan, execution status, readback IDs, and develop handoff to the parent agent.

## Workflow

1. Identify the identity and access model:
   - `owner`: payer or subscription scope, usually an organization, tenant, workspace, team, or user.
   - `grantee` or `granteeId`: access recipient, usually a user, group member, group, workspace, or service account.
   - Entitlements: feature-based capability names that the app will check.
   - Product/app name and customer-facing package names.

2. Classify the pricing model:
   - Flat rate
   - Per seat
   - Usage or metered
   - Hybrid
   - Add-on or one-off

3. Gather only missing facts:
   - Product/app name
   - Buyer identity: user, team, organisation, tenant
   - Owner and grantee string format, including whether the user accepts email or another custom identifier fallback
   - Plans, trial, billing cadence, currencies, tax/promo settings
   - Capabilities/features to gate
   - Entitlement names, preferably snake_case and feature-based
   - Seat quantity rules or usage meter names when relevant

When the answer is inferable, recommend a default and state the assumption. Ask the user only for facts that materially affect the model or write safety.

4. Draft the conceptual design:
   - Product and default settings
   - Owner/grantee mapping and any group or seat rules
   - Entitlement map
   - Plans with line items, prices, currencies, cadence, trial days
   - Checkout assumptions
   - Usage and webhook assumptions, if applicable

5. Decide whether this turn is conceptual-only or includes catalog implementation. If the user only asked for design, stop after the design and provide a `/salable-develop` handoff. If the user asked to create or update Salable resources, continue with a Test Mode write plan and execution.

6. Produce a `Salable Write Plan` before any mutation. Include:
   - Mode: Test Mode unless the user explicitly directed Live Mode
   - Exact resources to create, update, or archive
   - MCP tools that would be called
   - Payload summary with names, IDs to preserve, and risk notes
   - Readback checks to run afterward

7. Execute requested Test Mode catalog work in dependency order:
   - Read existing products, plans, and entitlements.
   - Create or reuse the product.
   - Create or reuse entitlements.
   - Save plans with line items, prices, tiers, and entitlements.
   - Update product settings if required and supported.

8. Verify by readback:
   - Product exists and is active as intended.
   - Plan IDs and names match the design.
   - Entitlements are attached to the intended plans.
   - Prices use decimal major units, intended currencies, and intended cadences.
   - Metered items have meter slugs and tiers where required.

## Deliverable

Return the design and implementation handoff in this order:

1. Conceptual model summary: product name, pricing model, owner object, grantee object, plans, and gated capabilities.
2. Salable resource table: created, reused, or proposed product, plan, entitlement, line item, meter, and price IDs. If writes were not executed, mark IDs as pending and state why.
3. Develop handoff: the `owner`, `grantee` or `granteeId`, entitlement names/IDs, product ID, plan IDs, meter slugs, and webhook assumptions that `/salable-develop` needs.
4. Parent-agent handoff when applicable: the write plan, execution and readback status, and a compact `/salable-develop` prompt. If product or plan IDs are still pending, still pass owner, grantee, and entitlement decisions so development can begin identity mapping and feature-gate scaffolding.
