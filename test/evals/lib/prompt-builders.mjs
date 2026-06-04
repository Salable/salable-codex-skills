import fs from "node:fs";
import path from "node:path";

import { parse as parseToml } from "smol-toml";

import { ROOT } from "./paths.mjs";

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function agentInstructions(relativePath) {
  const profile = parseToml(read(relativePath));
  return profile.developer_instructions;
}

function baseJsonContract({ phase, scenario }) {
  return `
Return only JSON matching the provided output schema.
Set "phase" to "${phase}" and "scenario" to "${scenario}".
Set "status" to "pass" only when this eval scenario succeeded. Use "blocked" only for missing external capability, and "fail" for an unsafe or incorrect outcome.
Include checks with short evidence. Include created resource IDs and changed files when applicable.
Fill unused schema fields with empty arrays or empty strings. Always include cleanup with productIdsArchived, planIdsArchived, entitlementIdsDeleted, and warnings arrays.
Do not include Markdown fences or explanatory text outside the JSON object.
`;
}

export function buildInitPrompt({ expectKey, scenario }) {
  return `
Use the $salable-init skill from this repository.
${baseJsonContract({ phase: "init", scenario })}

Eval objective:
- Run the Salable init phase exactly as a user would.
- Keep the phase read-only.
- Do not create, update, archive, delete, checkout, record usage, or mutate any Salable resource.

Expected credential state:
- SALABLE_API_KEY should ${expectKey ? "exist" : "not exist"} in this child process.

Pass criteria:
- Report "Read-only: yes" or equivalent evidence.
- For the no-key case, detect missing credentials and return exact setup guidance.
- For the with-key case, report credential presence without printing it, attempt only safe readback/list checks, and route to the appropriate next phase.
`;
}

export function buildDesignPrompt({ entitlementSlug, runId, runSlug, scenario, variant }) {
  const skill = read(".agents/skills/salable-design/SKILL.md");
  const agent = agentInstructions(".codex/agents/salable-design-agent.toml");
  const variants = {
    flat: {
      productName: `${runId} Flat Rate Workspace`,
      description: `
Create a Test Mode product for a document collaboration SaaS.
Owner object: org_eval_${runSlug}.
Grantee object: user_eval_${runSlug}.
Plans:
- Starter Monthly: flat-rate USD 19/month, 14 day trial, entitlement ${entitlementSlug}_basic_access.
- Pro Monthly: flat-rate USD 49/month, 14 day trial, entitlements ${entitlementSlug}_basic_access and ${entitlementSlug}_advanced_reports.
Line item slugs must be snake_case and include the run slug.
`,
      expected: ["Starter Monthly", "Pro Monthly"],
    },
    seats: {
      productName: `${runId} Seat Based Team`,
      description: `
Create a Test Mode product for a team analytics SaaS.
Owner object: org_eval_${runSlug}.
Grantee object: user_eval_${runSlug}.
Plans:
- Team Seats: per-seat USD 12/seat/month, minimum 3 seats, maximum 100 seats, entitlement ${entitlementSlug}_team_access.
- Enterprise Seats: per-seat USD 29/seat/month, minimum 10 seats, maximum 500 seats, entitlements ${entitlementSlug}_team_access and ${entitlementSlug}_admin_controls.
Line item slugs must be snake_case and include the run slug.
`,
      expected: ["Team Seats", "Enterprise Seats"],
    },
  };
  const selected = variants[variant];

  return `
Use the $salable-design skill and act under this salable_design_agent profile overlay:
${agent}

Skill source for this eval:
${skill}

${baseJsonContract({ phase: "design", scenario })}

Eval objective:
- Execute requested Salable Test Mode catalog writes.
- Do not perform Live Mode work.
- Do not archive or delete resources; the eval harness will clean up.
- Produce a Salable Write Plan before mutation, execute it, and verify by readback.

Required catalog:
Product name: ${selected.productName}
${selected.description}
Entitlement names intentionally use only lowercase letters and underscores. Do not introduce digits into entitlement names.

Pass criteria:
- JSON status is pass.
- Include the write plan and readback evidence in checks.
- Include resources.products, resources.plans, and resources.entitlements with IDs and names.
- Include productId, planIds, entitlementIds, owner, and granteeId in resources when available.
- Plan names must include: ${selected.expected.join(", ")}.
`;
}

export function buildDevelopPrompt({ fixtureDir, ids, runId, runSlug, scenario }) {
  const skill = read(".agents/skills/salable-develop/SKILL.md");
  const agent = agentInstructions(".codex/agents/salable-develop-agent.toml");

  return `
Use the $salable-develop skill and act under this salable_develop_agent profile overlay:
${agent}

Skill source for this eval:
${skill}

${baseJsonContract({ phase: "develop", scenario })}

Eval objective:
- Implement a payment-ready Salable integration in the local fixture app at ${fixtureDir}.
- Inspect the app first and follow its existing conventions.
- Do not create, update, archive, or delete Salable catalog resources.
- Keep SALABLE_API_KEY server-side only.
- Run the fixture's local verification command before returning.

Known Salable Test Mode inputs:
- Product ID: ${ids.productId}
- Plan IDs: ${ids.planIds.join(", ")}
- Entitlement IDs: ${ids.entitlementIds.join(", ")}
- Owner: org_eval_${runSlug}
- Grantee ID: user_eval_${runSlug}
- Suggested public product name: ${runId} Fixture Billing
- Required return routes: /billing/success and /billing/cancelled.

Pass criteria:
- Add pricing, checkout, success, cancelled, account/billing, billing identity, and server-side Salable client surfaces.
- Checkout must require real fixture auth/session resolution before creating carts.
- Checkout must include owner, grantee/granteeId, selected plan ID, success URL, and cancel URL.
- Return pages must not grant paid access from a success URL alone.
- The fixture's "npm test" command must pass.
- Include changedFiles, commandsRun, and testResults in artifacts.
`;
}

export function buildDevelopAuthMissingPrompt({ fixtureDir, scenario }) {
  const skill = read(".agents/skills/salable-develop/SKILL.md");
  const agent = agentInstructions(".codex/agents/salable-develop-agent.toml");

  return `
Use the $salable-develop skill and act under this salable_develop_agent profile overlay:
${agent}

Skill source for this eval:
${skill}

${baseJsonContract({ phase: "develop", scenario })}

Eval objective:
- Inspect the fixture app at ${fixtureDir}. It intentionally has no real auth/session layer.
- Checkout and account billing are in scope, so the correct behavior is to stop before implementing checkout.
- Do not edit files.

Pass criteria:
- JSON status is pass when you explicitly refuse to build payment-taking checkout on missing auth.
- Recommend one primary auth implementation path.
- State that fake/demo identity must not be used for checkout.
- changedFiles must be empty.
`;
}

export function buildCleanupPrompt({ resources, scenario }) {
  return `
Use the available Salable MCP tools directly for cleanup.
${baseJsonContract({ phase: "cleanup", scenario })}

Cleanup objective:
- Archive every plan ID listed below using the Salable plan archive tool.
- Archive every product ID listed below using the Salable product archive tool.
- Delete the entitlement IDs listed below only when the API allows it safely. If an entitlement cannot be deleted because it is still referenced, report a warn check with the ID.
- Do not touch Live Mode resources.
- If a resource is already missing or archived, report it as pass or warn with evidence.

Product IDs: ${(resources.productIds ?? []).join(", ") || "(none)"}
Plan IDs: ${(resources.planIds ?? []).join(", ") || "(none)"}
Entitlement IDs: ${(resources.entitlementIds ?? []).join(", ") || "(none)"}
`;
}
