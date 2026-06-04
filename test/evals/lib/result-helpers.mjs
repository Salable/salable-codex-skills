import assert from "node:assert/strict";

export function makeRunId() {
  const now = new Date();
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\..+$/, "")
    .replace("T", "-");
  const random = Math.random().toString(36).slice(2, 8);
  return `salable-eval-${stamp}-${random}`;
}

export function slugifyRunId(runId) {
  return runId.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function alphaSlugForRunId(runId) {
  const source = runId.toLowerCase().replace(/^salable-eval-/, "");
  const mapped = [...source]
    .map((char) => {
      if (char >= "a" && char <= "z") return char;
      if (char >= "0" && char <= "9") return "abcdefghij"[Number(char)];
      return "_";
    })
    .join("")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `salable_eval_${mapped}`;
}

export function requireEvalKey() {
  if (!process.env.SALABLE_API_KEY) {
    throw new Error(
      [
        "SALABLE_API_KEY is required for live Salable phase evals.",
        "Run `SALABLE_API_KEY=<test-mode-key> npm run eval`.",
        "`npm test` remains the offline static harness and does not require credentials.",
      ].join(" "),
    );
  }
}

export function removeSalableCredentials(env = process.env) {
  const nextEnv = { ...env };
  delete nextEnv.SALABLE_API_KEY;
  delete nextEnv.SALABLE_SECRET_KEY;
  return nextEnv;
}

export function flattenResultText(result) {
  return JSON.stringify(result, null, 2);
}

export function assertPhasePass(result, expectedPhase, scenario) {
  assert.equal(result.phase, expectedPhase, `${scenario} must report phase ${expectedPhase}`);
  assert.equal(result.scenario, scenario, `${scenario} must report its scenario name`);
  assert.equal(result.status, "pass", `${scenario} failed or blocked:\n${flattenResultText(result)}`);
}

export function assertResultMentions(result, scenario, patterns) {
  const text = flattenResultText(result);
  for (const pattern of patterns) {
    assert.match(text, pattern, `${scenario} result did not include ${pattern}:\n${text}`);
  }
}

export function resourceIds(resources = {}, key) {
  const directKey = `${key.slice(0, -1)}Ids`;
  const direct = Array.isArray(resources[directKey]) ? resources[directKey] : [];
  const listed = Array.isArray(resources[key])
    ? resources[key].map((resource) => resource?.id).filter(Boolean)
    : [];
  return [...new Set([...direct, ...listed])];
}

export function resourceNames(resources = {}, key) {
  return Array.isArray(resources[key])
    ? resources[key].map((resource) => resource?.name).filter(Boolean)
    : [];
}
