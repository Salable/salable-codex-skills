import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const EVAL_RUNS_DIR = path.join(ROOT, ".eval-runs");
export const PHASE_RESULT_SCHEMA = path.join(
  ROOT,
  "test",
  "evals",
  "schemas",
  "phase-result.schema.json",
);

