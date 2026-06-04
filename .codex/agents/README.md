# Salable Codex Agents

These optional Codex agent profiles split Salable work by responsibility.

| Agent | Scope |
| --- | --- |
| `salable-design-agent.toml` | Salable commercial model, Test Mode catalog writes, readback verification, and develop handoff. |
| `salable-develop-agent.toml` | App-side auth, billing identity, pricing, checkout, return routes, account/billing pages, entitlement checks, Docker/runtime wiring, and verification. |

Copy these TOML files into `~/.codex/agents` for global use, or keep the `.codex` directory project-scoped in an app repository.
