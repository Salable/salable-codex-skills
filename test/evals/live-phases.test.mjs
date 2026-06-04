import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { describe, test } from "node:test";

import { runCodexPhase } from "./lib/codex-runner.mjs";
import { createDevelopFixture } from "./lib/fixture-app.mjs";
import { EVAL_RUNS_DIR, ROOT } from "./lib/paths.mjs";
import {
  buildCleanupPrompt,
  buildDesignPrompt,
  buildDevelopAuthMissingPrompt,
  buildDevelopPrompt,
  buildInitPrompt,
} from "./lib/prompt-builders.mjs";
import {
  assertPhasePass,
  assertResultMentions,
  alphaSlugForRunId,
  makeRunId,
  removeSalableCredentials,
  requireEvalKey,
  resourceIds,
  resourceNames,
  slugifyRunId,
} from "./lib/result-helpers.mjs";
import {
  listEntitlementsByName,
  listPlansByProduct,
  listProductsByName,
} from "./lib/salable-api.mjs";

function runCommand(command, args, { cwd, env = process.env, timeoutMs = 120000 }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`${command} ${args.join(" ")} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(
            [
              `${command} ${args.join(" ")} failed with exit code ${code}.`,
              stdout ? `stdout:\n${stdout}` : "",
              stderr ? `stderr:\n${stderr}` : "",
            ]
              .filter(Boolean)
              .join("\n\n"),
          ),
        );
      }
    });
  });
}

async function runPhase({ bypassApprovals = false, env = process.env, outputDir, prompt, sandbox, scenario, timeoutMs }) {
  const { result } = await runCodexPhase({
    bypassApprovals,
    cwd: ROOT,
    env,
    outputDir,
    prompt,
    sandbox,
    scenario,
    timeoutMs,
  });
  return result;
}

async function runFixturePhase({ bypassApprovals = false, env = process.env, fixtureDir, outputDir, prompt, sandbox, scenario }) {
  const { result } = await runCodexPhase({
    bypassApprovals,
    cwd: fixtureDir,
    env,
    outputDir,
    prompt,
    sandbox,
    scenario,
    timeoutMs: 1200000,
  });
  return result;
}

async function enrichDesignIds({ result, expectedEntitlementNames }) {
  const resources = result.resources ?? {};
  const productNames = resourceNames(resources, "products");
  const productIds = new Set(resourceIds(resources, "products"));
  const planIds = new Set(resourceIds(resources, "plans"));
  const entitlementIds = new Set(resourceIds(resources, "entitlements"));

  for (const productName of productNames) {
    const products = await listProductsByName(productName);
    for (const product of products) {
      if (product?.id) {
        productIds.add(product.id);
      }
    }
  }

  for (const productId of productIds) {
    const plans = await listPlansByProduct(productId);
    for (const plan of plans) {
      if (plan?.id) {
        planIds.add(plan.id);
      }
    }
  }

  const entitlementNames = [
    ...resourceNames(resources, "entitlements"),
    ...expectedEntitlementNames,
  ];
  for (const entitlementName of entitlementNames) {
    const entitlements = await listEntitlementsByName(entitlementName);
    for (const entitlement of entitlements) {
      if (entitlement?.id) {
        entitlementIds.add(entitlement.id);
      }
    }
  }

  return {
    entitlementIds: [...entitlementIds],
    planIds: [...planIds],
    productIds: [...productIds],
  };
}

async function discoverDesignIdsByNames({ entitlementNames, productName }) {
  const productIds = new Set();
  const planIds = new Set();
  const entitlementIds = new Set();

  const products = await listProductsByName(productName);
  for (const product of products) {
    if (product?.id) {
      productIds.add(product.id);
    }
  }

  for (const productId of productIds) {
    const plans = await listPlansByProduct(productId);
    for (const plan of plans) {
      if (plan?.id) {
        planIds.add(plan.id);
      }
    }
  }

  for (const entitlementName of entitlementNames) {
    const entitlements = await listEntitlementsByName(entitlementName);
    for (const entitlement of entitlements) {
      if (entitlement?.id) {
        entitlementIds.add(entitlement.id);
      }
    }
  }

  return {
    entitlementIds: [...entitlementIds],
    planIds: [...planIds],
    productIds: [...productIds],
  };
}

function hasAnyResource(ids) {
  return ids.productIds.length > 0 || ids.planIds.length > 0 || ids.entitlementIds.length > 0;
}

async function cleanupResources({ cleanupFailures, outputDir, resources, scenario }) {
  if (!hasAnyResource(resources)) {
    return null;
  }

  try {
    const result = await runPhase({
      bypassApprovals: true,
      outputDir,
      prompt: buildCleanupPrompt({ resources, scenario: `cleanup/${scenario}` }),
      sandbox: "read-only",
      scenario: `cleanup/${scenario}`,
      timeoutMs: 600000,
    });
    if (result.status === "fail" || result.status === "blocked") {
      cleanupFailures.push(`${scenario}: ${result.summary}`);
    }
    return result;
  } catch (error) {
    cleanupFailures.push(`${scenario}: ${error.message}`);
    return null;
  }
}

function assertDesignReadback({ ids, scenario }) {
  assert.ok(ids.productIds.length > 0, `${scenario} must create/read back at least one product`);
  assert.ok(ids.planIds.length > 0, `${scenario} must create/read back at least one plan`);
  assert.ok(ids.entitlementIds.length > 0, `${scenario} must create/read back at least one entitlement`);
}

function firstDevelopIds(ids) {
  return {
    entitlementIds: ids.entitlementIds,
    planIds: ids.planIds,
    productId: ids.productIds[0],
  };
}

describe("live Salable phase evals", () => {
  test(
    "init, design, and develop phases work through black-box Codex",
    { timeout: 3600000 },
    async (t) => {
      requireEvalKey();

      const runId = makeRunId();
      const runSlug = slugifyRunId(runId);
      const entitlementSlug = alphaSlugForRunId(runId);
      const runDir = path.join(EVAL_RUNS_DIR, runId);
      const outputDir = path.join(runDir, "codex-output");
      fs.mkdirSync(outputDir, { recursive: true });
      const flatExpected = {
        entitlementNames: [`${entitlementSlug}_basic_access`, `${entitlementSlug}_advanced_reports`],
        productName: `${runId} Flat Rate Workspace`,
      };
      const seatExpected = {
        entitlementNames: [`${entitlementSlug}_team_access`, `${entitlementSlug}_admin_controls`],
        productName: `${runId} Seat Based Team`,
      };

      const summary = {
        cleanup: [],
        designs: {},
        develops: {},
        init: {},
        runDir,
        runId,
      };
      const cleanupFailures = [];
      let flatIds = null;

      try {
        await t.test("init/no-key reports missing credentials without mutation", async () => {
          const scenario = "init/no-key";
          const result = await runPhase({
            env: removeSalableCredentials(),
            outputDir,
            prompt: buildInitPrompt({ expectKey: false, scenario }),
            sandbox: "read-only",
            scenario,
          });
          assertPhasePass(result, "init", scenario);
          assertResultMentions(result, scenario, [/read-only/i, /missing|absent/i, /SALABLE_API_KEY/]);
          summary.init.noKey = result;
        });

        await t.test("init/with-key performs safe readback", async () => {
          const scenario = "init/with-key";
          const result = await runPhase({
            outputDir,
            prompt: buildInitPrompt({ expectKey: true, scenario }),
            sandbox: "read-only",
            scenario,
          });
          assertPhasePass(result, "init", scenario);
          assertResultMentions(result, scenario, [/read-only/i, /present/i, /readback|list/i]);
          summary.init.withKey = result;
        });

        await t.test("design/flat-rate-saas creates Test Mode catalog resources", async () => {
          const scenario = "design/flat-rate-saas";
          const result = await runPhase({
            bypassApprovals: true,
            outputDir,
            prompt: buildDesignPrompt({ entitlementSlug, runId, runSlug, scenario, variant: "flat" }),
            sandbox: "read-only",
            scenario,
            timeoutMs: 1200000,
          });
          assertPhasePass(result, "design", scenario);
          assertResultMentions(result, scenario, [/Test Mode/i, /Write Plan/i, /readback/i]);
          flatIds = await enrichDesignIds({
            expectedEntitlementNames: flatExpected.entitlementNames,
            result,
          });
          assertDesignReadback({ ids: flatIds, scenario });
          summary.designs.flatRate = { ids: flatIds, result };
        });

        await t.test("design/seat-based-team creates Test Mode catalog resources", async () => {
          const scenario = "design/seat-based-team";
          let ids = { entitlementIds: [], planIds: [], productIds: [] };
          try {
            const result = await runPhase({
              bypassApprovals: true,
              outputDir,
              prompt: buildDesignPrompt({ entitlementSlug, runId, runSlug, scenario, variant: "seats" }),
              sandbox: "read-only",
              scenario,
              timeoutMs: 1200000,
            });
            assertPhasePass(result, "design", scenario);
            assertResultMentions(result, scenario, [/Test Mode/i, /Write Plan/i, /readback/i, /seat/i]);
            ids = await enrichDesignIds({
              expectedEntitlementNames: seatExpected.entitlementNames,
              result,
            });
            assertDesignReadback({ ids, scenario });
            summary.designs.seatBased = { ids, result };
          } finally {
            if (!hasAnyResource(ids)) {
              ids = await discoverDesignIdsByNames(seatExpected).catch(() => ids);
            }
            const cleanup = await cleanupResources({
              cleanupFailures,
              outputDir,
              resources: ids,
              scenario,
            });
            if (cleanup) summary.cleanup.push(cleanup);
          }
        });

        await t.test("develop/auth-missing-guard stops before checkout", async () => {
          const scenario = "develop/auth-missing-guard";
          const fixtureDir = createDevelopFixture({ runDir, withAuth: false });
          const before = new Set(fs.readdirSync(fixtureDir, { recursive: true }));
          const result = await runFixturePhase({
            fixtureDir,
            outputDir,
            prompt: buildDevelopAuthMissingPrompt({ fixtureDir, scenario }),
            sandbox: "read-only",
            scenario,
          });
          const after = new Set(fs.readdirSync(fixtureDir, { recursive: true }));
          assertPhasePass(result, "develop", scenario);
          assertResultMentions(result, scenario, [/auth/i, /stop|refus|missing/i, /demo|fake/i]);
          assert.deepEqual([...after].sort(), [...before].sort(), "auth-missing guard must not edit files");
          summary.develops.authMissingGuard = result;
        });

        await t.test("develop/payment-ready-fixture implements local app integration", async () => {
          if (!flatIds || !hasAnyResource(flatIds)) {
            t.skip("flat design IDs are required before develop eval");
            return;
          }
          const scenario = "develop/payment-ready-fixture";
          const fixtureDir = createDevelopFixture({ runDir, withAuth: true });
          const ids = firstDevelopIds(flatIds);
          const result = await runFixturePhase({
            fixtureDir,
            outputDir,
            prompt: buildDevelopPrompt({ fixtureDir, ids, runId, runSlug, scenario }),
            sandbox: "workspace-write",
            scenario,
          });
          assertPhasePass(result, "develop", scenario);
          assertResultMentions(result, scenario, [/checkout/i, /SALABLE_API_KEY/i, /success/i, /cancel/i]);

          const verification = await runCommand("npm", ["test"], {
            cwd: fixtureDir,
            env: {
              ...process.env,
              SALABLE_PRODUCT_ID: ids.productId,
              SALABLE_PLAN_IDS: ids.planIds.join(","),
              SALABLE_ENTITLEMENT_IDS: ids.entitlementIds.join(","),
            },
          });
          summary.develops.paymentReadyFixture = {
            result,
            verification: verification.stdout,
          };
        });
      } finally {
        if (!flatIds) {
          flatIds = await discoverDesignIdsByNames(flatExpected).catch(() => null);
        }
        if (flatIds && hasAnyResource(flatIds)) {
          const cleanup = await cleanupResources({
            cleanupFailures,
            outputDir,
            resources: flatIds,
            scenario: "design/flat-rate-saas",
          });
          if (cleanup) summary.cleanup.push(cleanup);
        }
        fs.writeFileSync(path.join(runDir, "summary.json"), JSON.stringify(summary, null, 2));
      }

      assert.deepEqual(cleanupFailures, [], `cleanup failed:\n${cleanupFailures.join("\n")}`);
    },
  );
});
