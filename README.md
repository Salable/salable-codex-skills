# Salable Codex Skills And Agents

This repo packages Salable guidance for Codex as three focused skills plus two optional Codex agent profiles.

The old single `salable-monetization` skill has been replaced by a staged workflow:

| Skill | Purpose |
| --- | --- |
| `salable-init` | Read-only readiness checks for API keys, MCP availability, project stack, SDK readiness, and next-step routing. |
| `salable-design` | Commercial model design and Test Mode catalog provisioning for products, plans, entitlements, pricing, meters, and checkout settings. |
| `salable-develop` | App-side integration for pricing pages, auth-backed checkout, entitlement checks, billing pages, usage, webhooks, Docker/runtime env wiring, and verification. |

| Agent | Purpose |
| --- | --- |
| `salable_design_agent` | Catalog/design specialist for model definition and Test Mode Salable catalog writes. |
| `salable_develop_agent` | Application integration specialist for payment-ready product code. |

## Key Behavior

- Test Mode catalog work can be executed directly when requested, then verified by readback.
- Live Mode mutations or Test-to-Live promotion still require explicit user direction.
- Runtime payment integrations require real app authentication before checkout, entitlement checks, subscription management, or account pages.
- Checkout work is considered incomplete until the app has owner/grantee mapping, a pricing page, an authenticated checkout route, success and cancel/failure return routes, and an authenticated account/billing surface.
- Secret keys stay server-side and must not be printed, committed, or exposed to browser code.

## Local Tests

Run the offline static harness from this directory:

```bash
npm test
```

Use `npm run test:verbose` for the Node test spec reporter.

## Live Evals

Run the credentialed phase eval harness only when you want black-box Codex checks against Salable Test Mode:

```bash
SALABLE_API_KEY="your_test_mode_secret_key" npm run eval
```

The live harness runs `/salable-init`, `/salable-design`, and `/salable-develop` style prompts through `codex exec`, creates uniquely named Test Mode catalog resources for design scenarios, verifies readback, tests a local fixture app for develop scenarios, and archives/deletes eval-created resources where supported. Because live design and cleanup phases must execute non-interactive Test Mode writes, run this only from a trusted local checkout. Use `npm run eval:verbose` for the Node test spec reporter.

Live eval coverage:

- `init/no-key`: confirms missing credentials are reported without mutation.
- `init/with-key`: confirms the key is detected without printing it and safe readback/list checks run.
- `design/flat-rate-saas` and `design/seat-based-team`: create Test Mode products, plans, and entitlements, verify readback, then clean up.
- `develop/auth-missing-guard`: confirms checkout work stops when auth is missing.
- `develop/payment-ready-fixture`: asks the develop phase to wire a generated fixture app and pass its local payment-readiness checks.

Run artifacts are written under `.eval-runs/<run-id>/`, including `summary.json` and each Codex phase's structured final response. The directory is ignored by git.

## Prerequisites

Use a Salable secret key in the environment that runs Codex:

```bash
export SALABLE_API_KEY="your_test_mode_secret_key"
```

Add the Salable MCP server:

```bash
codex mcp add salable \
  --url https://salable.app/api/mcp \
  --bearer-token-env-var SALABLE_API_KEY
```

## Install From GitHub

Use the Codex skill installer once per skill:

```text
Use the $skill-installer to install:
- Repo: Salable/salable-codex-skills
- Path: .agents/skills/salable-init

Use the $skill-installer to install:
- Repo: Salable/salable-codex-skills
- Path: .agents/skills/salable-design

Use the $skill-installer to install:
- Repo: Salable/salable-codex-skills
- Path: .agents/skills/salable-develop
```

Or install the skills manually:

```bash
git clone https://github.com/Salable/salable-codex-skills.git
cd salable-codex-skills
mkdir -p ~/.agents/skills
cp -R .agents/skills/salable-* ~/.agents/skills/
```

Codex agent profiles are local configuration files, so install them manually:

```bash
git clone https://github.com/Salable/salable-codex-skills.git
cd salable-codex-skills
mkdir -p ~/.codex/agents
cp .codex/agents/*.toml ~/.codex/agents/
```

If your Codex config does not already include agent runtime settings, merge `.codex/config.toml` into your local Codex config rather than overwriting existing settings.

## Project-Scoped Install

For a single app repo, copy the whole skill and agent layout into that project:

```bash
git clone https://github.com/Salable/salable-codex-skills.git /tmp/salable-codex-skills
cd /path/to/your/app
cp -R /tmp/salable-codex-skills/.agents .
cp -R /tmp/salable-codex-skills/.codex .
```

Restart Codex if the new skills or agents do not appear automatically.

## Recommended Flow

1. Run `/salable-init` to confirm credentials, MCP setup, stack readiness, and current project state.
2. Run `/salable-design` to define the owner/grantee model, entitlement map, pricing model, plans, and Test Mode catalog resources.
3. Run `/salable-develop` to integrate the app with auth-backed checkout, return routes, account/billing pages, entitlement checks, and verification.

For larger implementation work, delegate the design/catalog portion to `salable_design_agent` and the application integration portion to `salable_develop_agent`.
