import assert from "node:assert/strict";
import { describe, test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parse as parseToml } from "smol-toml";
import YAML from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS_DIR = path.join(ROOT, ".agents", "skills");
const AGENTS_DIR = path.join(ROOT, ".codex", "agents");

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function relativePath(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function listDirectories(dirPath) {
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dirPath, entry.name))
    .sort();
}

function listFiles(dirPath) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".eval-runs" || entry.name === ".git" || entry.name === "node_modules") {
        continue;
      }
      results.push(...listFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function parseFrontmatter(filePath) {
  const text = readText(filePath);
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  assert.ok(match, `${relativePath(filePath)} must start with YAML frontmatter`);
  const frontmatter = YAML.parse(match[1]);
  assert.equal(
    typeof frontmatter,
    "object",
    `${relativePath(filePath)} frontmatter must parse to an object`,
  );
  return frontmatter;
}

function skillDirs() {
  return listDirectories(SKILLS_DIR).filter((dirPath) =>
    fs.existsSync(path.join(dirPath, "SKILL.md")),
  );
}

function agentProfileFiles() {
  return fs
    .readdirSync(AGENTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".toml"))
    .map((entry) => path.join(AGENTS_DIR, entry.name))
    .sort();
}

function parseAgentProfile(filePath) {
  return parseToml(readText(filePath));
}

function extractLocalMarkdownTargets(text) {
  const targets = [];
  const markdownLinkPattern = /\[[^\]]+\]\(([^)]+)\)/g;
  const codePathPattern = /`([^`\n]+\.md(?:#[^`\n]+)?)`/g;

  for (const match of text.matchAll(markdownLinkPattern)) {
    targets.push(match[1]);
  }
  for (const match of text.matchAll(codePathPattern)) {
    targets.push(match[1]);
  }

  return targets
    .map((target) => target.trim().replace(/^<|>$/g, "").split(/\s+/)[0])
    .filter((target) => target && !/^(?:https?:|mailto:|#)/i.test(target))
    .map((target) => target.split("#")[0])
    .filter(Boolean);
}

function assertContains(filePath, patterns) {
  const text = readText(filePath);
  const relPath = relativePath(filePath);
  for (const [label, pattern] of Object.entries(patterns)) {
    assert.match(text, pattern, `${relPath} must contain policy language for ${label}`);
  }
}

function allTextFiles() {
  const textExtensions = new Set([
    ".js",
    ".json",
    ".md",
    ".mjs",
    ".toml",
    ".yaml",
    ".yml",
    "",
  ]);
  return listFiles(ROOT).filter((filePath) => textExtensions.has(path.extname(filePath)));
}

describe("skill manifests", () => {
  test("every skill has valid frontmatter, required headings, and resolvable local references", () => {
    const dirs = skillDirs();
    assert.ok(dirs.length > 0, "expected at least one skill directory");

    for (const dirPath of dirs) {
      const skillName = path.basename(dirPath);
      const manifestPath = path.join(dirPath, "SKILL.md");
      const text = readText(manifestPath);
      const frontmatter = parseFrontmatter(manifestPath);

      assert.equal(frontmatter.name, skillName, `${skillName} frontmatter name must match directory`);
      assert.equal(
        typeof frontmatter.description,
        "string",
        `${skillName} must have a description`,
      );
      assert.ok(frontmatter.description.trim(), `${skillName} description must not be empty`);

      for (const heading of ["# ", "## References", "## Workflow"]) {
        assert.ok(text.includes(heading), `${skillName} must include ${heading}`);
      }

      const localTargets = extractLocalMarkdownTargets(text);
      assert.ok(localTargets.length > 0, `${skillName} must reference at least one local markdown file`);
      for (const target of localTargets) {
        const resolved = path.resolve(dirPath, target);
        assert.ok(
          fs.existsSync(resolved),
          `${skillName} references missing local file ${target}`,
        );
      }
    }
  });

  test("every OpenAI skill metadata file parses and points at the matching skill", () => {
    for (const dirPath of skillDirs()) {
      const skillName = path.basename(dirPath);
      const metadataPath = path.join(dirPath, "agents", "openai.yaml");
      assert.ok(fs.existsSync(metadataPath), `${skillName} must include agents/openai.yaml`);

      const metadata = YAML.parse(readText(metadataPath));
      const iface = metadata?.interface;
      assert.equal(typeof iface?.display_name, "string", `${skillName} needs interface.display_name`);
      assert.ok(iface.display_name.trim(), `${skillName} display_name must not be empty`);
      assert.equal(
        typeof iface?.short_description,
        "string",
        `${skillName} needs interface.short_description`,
      );
      assert.ok(iface.short_description.trim(), `${skillName} short_description must not be empty`);
      assert.equal(
        typeof iface?.default_prompt,
        "string",
        `${skillName} needs interface.default_prompt`,
      );
      assert.match(
        iface.default_prompt,
        new RegExp(`\\$${skillName}\\b`),
        `${skillName} default_prompt must reference $${skillName}`,
      );
    }
  });
});

describe("Codex agent profiles", () => {
  test("every agent profile parses and includes required fields", () => {
    const profiles = agentProfileFiles();
    assert.ok(profiles.length > 0, "expected at least one Codex agent profile");

    for (const profilePath of profiles) {
      const relPath = relativePath(profilePath);
      const profile = parseAgentProfile(profilePath);

      for (const field of [
        "name",
        "description",
        "model_reasoning_effort",
        "sandbox_mode",
        "developer_instructions",
      ]) {
        assert.equal(typeof profile[field], "string", `${relPath} must include string ${field}`);
        assert.ok(profile[field].trim(), `${relPath} ${field} must not be empty`);
      }

      assert.ok(Array.isArray(profile.nickname_candidates), `${relPath} needs nickname_candidates`);
      assert.ok(profile.nickname_candidates.length > 0, `${relPath} nickname_candidates must not be empty`);
    }
  });
});

describe("README coverage", () => {
  test("top-level and scoped READMEs list all shipped skills and agents", () => {
    const rootReadme = readText(path.join(ROOT, "README.md"));
    const skillsReadme = readText(path.join(SKILLS_DIR, "README.md"));
    const agentsReadme = readText(path.join(AGENTS_DIR, "README.md"));

    for (const dirPath of skillDirs()) {
      const skillName = path.basename(dirPath);
      assert.match(rootReadme, new RegExp(`\\b${skillName}\\b`), `README.md must list ${skillName}`);
      assert.match(
        skillsReadme,
        new RegExp(`\\b${skillName}\\b`),
        `.agents/skills/README.md must list ${skillName}`,
      );
    }

    for (const profilePath of agentProfileFiles()) {
      const profile = parseAgentProfile(profilePath);
      const fileName = path.basename(profilePath);
      assert.match(rootReadme, new RegExp(`\\b${profile.name}\\b`), `README.md must list ${profile.name}`);
      assert.match(
        agentsReadme,
        new RegExp(`\\b${fileName}\\b`),
        `.codex/agents/README.md must list ${fileName}`,
      );
    }
  });
});

describe("behavior and policy fixtures", () => {
  test("salable-init remains read-only", () => {
    const skillPath = path.join(SKILLS_DIR, "salable-init", "SKILL.md");
    const text = readText(skillPath);

    assertContains(skillPath, {
      "read-only mode": /\bread-only\b/i,
      "no Salable mutation": /must not create, update, archive, or delete Salable resources/i,
      "safe readback only": /safe read-only Salable readback checks/i,
      "forbidden mutation tools": /Never call create, update, save, archive, delete, import, copy-to-live, checkout, usage-recording, or webhook mutation tools/i,
    });

    const mutationLanguage =
      /\b(?:create|update|save|archive|delete|import|copy-to-live|checkout|usage-recording|webhook mutation|write|writes|mutate|mutation)\b/i;
    const allowedGuardrail =
      /\b(?:do not|never|must not|read-only|safe read-only|warn if|whether|unless the user separately asks)\b/i;
    const unsafeLines = text
      .split(/\r?\n/)
      .filter((line) => mutationLanguage.test(line) && !allowedGuardrail.test(line))
      .map((line) => line.trim())
      .filter(Boolean);

    assert.deepEqual(unsafeLines, [], "salable-init must not include unguarded mutation instructions");
  });

  test("salable-design keeps Test Mode, write-plan, Live Mode, and readback rules", () => {
    assertContains(path.join(SKILLS_DIR, "salable-design", "SKILL.md"), {
      "Test Mode default": /Default all Salable mutations to Test Mode/i,
      "explicit Live Mode": /Do not perform Live Mode mutations.*unless the user explicitly directs Live Mode work/is,
      "write plan before mutation": /Produce a `Salable Write Plan` before any mutation/i,
      "readback verification": /Verify by readback/i,
    });
  });

  test("salable-develop keeps payment/auth safety baseline", () => {
    assertContains(path.join(SKILLS_DIR, "salable-develop", "SKILL.md"), {
      "real auth before payment work": /Confirm real app authentication exists before checkout, entitlement checks, subscription management, usage recording, or account pages/i,
      "server-side secrets": /Keep Salable secret keys server-side only/i,
      "no fake checkout success": /Do not simulate successful checkout, subscription, or purchase with local fallback/i,
      "owner and grantee mapping": /stable Salable IDs.*owner.*granteeId/is,
      "success and cancel routes": /success and cancel\/failure return routes/i,
      "success page is not payment proof": /Do not treat landing on the success route as proof of paid access/i,
    });
  });

  test("design agent remains catalog-only and avoids app-source edits", () => {
    assertContains(path.join(AGENTS_DIR, "salable-design-agent.toml"), {
      "catalog-only scope": /Own the Salable commercial model and catalog implementation scope only/i,
      "no app source or secrets": /Do not edit application source code, environment files, or committed secrets/i,
    });
  });

  test("develop agent avoids catalog mutation and requires auth-backed checkout", () => {
    assertContains(path.join(AGENTS_DIR, "salable-develop-agent.toml"), {
      "no catalog writes": /Do not create, update, archive, or delete Salable catalog resources/i,
      "auth before checkout": /Stop before checkout, entitlement checks, subscription management, usage recording, or account pages if real app authentication is absent/i,
      "no fake checkout": /Never simulate a successful checkout, subscription, or purchase with local fallback/i,
    });
  });
});

describe("repository guardrails", () => {
  test("no Salable-looking secret values are committed", () => {
    const secretPatterns = [
      { label: "generic secret key", pattern: new RegExp("\\bsk_(?:test|live)_[A-Za-z0-9]{16,}\\b", "g") },
      {
        label: "Salable secret key",
        pattern: new RegExp("\\bsalable_(?:test|live)_[A-Za-z0-9]{16,}\\b", "gi"),
      },
      {
        label: "Salable short secret key",
        pattern: new RegExp("\\bsal_(?:test|live)_[A-Za-z0-9]{16,}\\b", "gi"),
      },
    ];

    const findings = [];
    for (const filePath of allTextFiles()) {
      const relPath = relativePath(filePath);
      const lines = readText(filePath).split(/\r?\n/);
      lines.forEach((line, index) => {
        for (const { label, pattern } of secretPatterns) {
          pattern.lastIndex = 0;
          if (pattern.test(line)) {
            findings.push(`${relPath}:${index + 1} ${label}`);
          }
        }
      });
    }

    assert.deepEqual(findings, [], "committed files must not contain realistic Salable secret values");
  });

  test("old monolithic skill paths are not reintroduced", () => {
    const stalePath = ["skills", "salable-monetization"].join("/");
    const findings = [];

    for (const filePath of allTextFiles()) {
      const relPath = relativePath(filePath);
      const lines = readText(filePath).split(/\r?\n/);
      lines.forEach((line, index) => {
        if (!line.includes(stalePath)) {
          return;
        }
        const allowedMigrationNote =
          relPath === "README.md" && /\b(?:old single|replaced|migration|history)\b/i.test(line);
        if (!allowedMigrationNote) {
          findings.push(`${relPath}:${index + 1}`);
        }
      });
    }

    assert.deepEqual(findings, [], `do not reference stale ${stalePath} paths`);
  });

  test("shipped skill, reference, and agent docs have no unresolved placeholders", () => {
    const shippedDocs = [
      path.join(ROOT, "README.md"),
      ...listFiles(SKILLS_DIR).filter((filePath) => filePath.endsWith(".md")),
      ...listFiles(AGENTS_DIR).filter((filePath) => /\.(?:md|toml)$/.test(filePath)),
    ];
    const findings = [];

    for (const filePath of shippedDocs) {
      const relPath = relativePath(filePath);
      const lines = readText(filePath).split(/\r?\n/);
      lines.forEach((line, index) => {
        if (/\b(?:TODO|FIXME)\b/.test(line)) {
          findings.push(`${relPath}:${index + 1} unresolved TODO/FIXME`);
        }
        if (/^#{1,6}\s*(?:TODO|FIXME|TBD|Placeholder)\b/i.test(line)) {
          findings.push(`${relPath}:${index + 1} placeholder heading`);
        }
      });
    }

    assert.deepEqual(findings, [], "shipped docs must not contain unresolved placeholders");
  });
});
