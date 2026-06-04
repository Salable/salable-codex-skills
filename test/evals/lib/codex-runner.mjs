import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

import { PHASE_RESULT_SCHEMA } from "./paths.mjs";

function parseJsonResult(text, outputFile) {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFence);
  } catch {
    const firstBrace = withoutFence.indexOf("{");
    const lastBrace = withoutFence.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(withoutFence.slice(firstBrace, lastBrace + 1));
    }
    throw new Error(`Could not parse Codex JSON result from ${outputFile}:\n${text}`);
  }
}

export async function runCodexPhase({
  bypassApprovals = false,
  cwd,
  env = process.env,
  outputDir,
  prompt,
  sandbox = "workspace-write",
  scenario,
  timeoutMs = 900000,
}) {
  fs.mkdirSync(outputDir, { recursive: true });
  const outputFile = path.join(outputDir, `${scenario.replace(/[^a-z0-9_.-]+/gi, "_")}.last.json`);

  const args = [
    ...(bypassApprovals ? ["--dangerously-bypass-approvals-and-sandbox"] : ["-a", "never"]),
    "exec",
    "-c",
    'mcp_servers.salable.url="https://salable.app/api/mcp"',
    "-c",
    'mcp_servers.salable.bearer_token_env_var="SALABLE_API_KEY"',
    "--json",
    "--ephemeral",
    "--color",
    "never",
    "--output-schema",
    PHASE_RESULT_SCHEMA,
    "--output-last-message",
    outputFile,
    "-C",
    cwd,
    "--skip-git-repo-check",
    "-",
  ];
  if (!bypassApprovals) {
    args.splice(args.length - 2, 0, "-s", sandbox);
  }

  const child = spawn("codex", args, {
    cwd,
    env,
    stdio: ["pipe", "pipe", "pipe"],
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

  child.stdin.end(prompt);

  const exitCode = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`${scenario} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });

  if (exitCode !== 0) {
    throw new Error(
      [
        `codex exec failed for ${scenario} with exit code ${exitCode}.`,
        stderr ? `stderr:\n${stderr}` : "",
        stdout ? `stdout:\n${stdout.slice(-4000)}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    );
  }

  const lastMessage = fs.existsSync(outputFile) ? fs.readFileSync(outputFile, "utf8") : "";
  if (!lastMessage.trim()) {
    throw new Error(`codex exec did not write a final message for ${scenario} at ${outputFile}`);
  }

  return {
    outputFile,
    result: parseJsonResult(lastMessage, outputFile),
    stderr,
    stdout,
  };
}
