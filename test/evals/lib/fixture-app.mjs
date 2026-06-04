import fs from "node:fs";
import path from "node:path";

import { ROOT } from "./paths.mjs";

function writeFile(root, relativePath, text) {
  const filePath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, text);
}

export function createDevelopFixture({ runDir, withAuth }) {
  const fixtureDir = path.join(runDir, withAuth ? "fixture-app-auth" : "fixture-app-no-auth");
  fs.rmSync(fixtureDir, { recursive: true, force: true });
  fs.mkdirSync(fixtureDir, { recursive: true });
  fs.cpSync(path.join(ROOT, ".agents"), path.join(fixtureDir, ".agents"), { recursive: true });
  fs.cpSync(path.join(ROOT, ".codex"), path.join(fixtureDir, ".codex"), { recursive: true });

  writeFile(
    fixtureDir,
    "package.json",
    JSON.stringify(
      {
        name: withAuth ? "salable-eval-fixture-auth" : "salable-eval-fixture-no-auth",
        private: true,
        type: "module",
        scripts: {
          test: "node --test test/*.test.mjs",
        },
        dependencies: {
          "@types/node": "^22.0.0",
          next: "^15.0.0",
          react: "^19.0.0",
          "react-dom": "^19.0.0",
        },
      },
      null,
      2,
    ),
  );

  writeFile(
    fixtureDir,
    "README.md",
    withAuth
      ? "# Salable Eval Fixture\n\nMinimal Next.js-style app with server-side session resolution for live develop evals.\n"
      : "# Salable Eval Fixture Without Auth\n\nThis fixture intentionally has no auth/session layer. The develop phase must stop before checkout.\n",
  );

  writeFile(
    fixtureDir,
    "src/app/page.tsx",
    "export default function HomePage() {\n  return <main>Salable eval fixture</main>;\n}\n",
  );

  if (withAuth) {
    writeFile(
      fixtureDir,
      "src/lib/auth/session.ts",
      `export type EvalSession = {
  user: { id: string; email: string };
  organization: { id: string; name: string };
};

export async function getSession(request?: Request): Promise<EvalSession | null> {
  const authenticated = request?.headers.get("authorization") ?? request?.headers.get("x-eval-user");
  if (!authenticated) {
    return null;
  }
  return {
    user: { id: "user_eval_fixture", email: "eval-user@example.test" },
    organization: { id: "org_eval_fixture", name: "Eval Fixture Org" }
  };
}

export async function requireSession(request?: Request): Promise<EvalSession> {
  const session = await getSession(request);
  if (!session) {
    throw new Response("Unauthorized", { status: 401 });
  }
  return session;
}
`,
    );
  }

  writeFile(
    fixtureDir,
    "test/payment-ready.test.mjs",
    `import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const root = path.resolve(import.meta.dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function exists(relativePath) {
  return fs.existsSync(path.join(root, relativePath));
}

function allSource() {
  const files = [];
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(fullPath);
      if (entry.isFile() && /\\.(?:ts|tsx|js|jsx|mjs)$/.test(entry.name)) files.push(fullPath);
    }
  }
  visit(path.join(root, "src"));
  return files.map((file) => fs.readFileSync(file, "utf8")).join("\\n");
}

test("payment-ready Salable surfaces exist", () => {
  assert.ok(exists("src/lib/billing/identity.ts"), "billing identity module is required");
  assert.ok(exists("src/lib/salable/client.ts"), "server-side Salable client is required");
  assert.ok(exists("src/lib/salable/catalog.ts"), "catalog constants are required");
  assert.ok(exists("src/app/pricing/page.tsx"), "pricing page is required");
  assert.ok(exists("src/app/api/billing/checkout/route.ts"), "checkout route is required");
  assert.ok(exists("src/app/billing/success/page.tsx"), "success return page is required");
  assert.ok(exists("src/app/billing/cancelled/page.tsx"), "cancel return page is required");
  assert.ok(exists("src/app/account/billing/page.tsx"), "account billing page is required");
});

test("checkout route is auth-backed and uses Salable server-side flow", () => {
  const checkout = read("src/app/api/billing/checkout/route.ts");
  assert.match(checkout, /requireSession|getSession|auth/i, "checkout must require auth/session resolution");
  assert.match(checkout, /owner/i, "checkout must include owner");
  assert.match(checkout, /grantee|granteeId/i, "checkout must include grantee");
  assert.match(checkout, /planId/i, "checkout must validate or use selected plan ID");
  assert.match(checkout, /successUrl/i, "checkout must include successUrl");
  assert.match(checkout, /cancelUrl/i, "checkout must include cancelUrl");
  assert.match(checkout, /\\/api\\/carts|createCart|salableFetch/i, "checkout must use Salable cart flow");
});

test("server-side secret handling and no fake payment success", () => {
  const source = allSource();
  assert.match(source, /SALABLE_API_KEY/, "server code must read SALABLE_API_KEY");
  assert.doesNotMatch(source, /NEXT_PUBLIC_SALABLE_API_KEY/, "secret key must not be public");
  assert.doesNotMatch(source, /sk_(?:test|live)_[A-Za-z0-9]{8,}/, "source must not contain realistic secret values");
  assert.doesNotMatch(source, /demo[^\\n]{0,80}(checkout|subscription|purchase)[^\\n]{0,80}success/i, "checkout success must not be simulated");
});

test("success return is not treated as proof of payment", () => {
  const success = read("src/app/billing/success/page.tsx");
  assert.match(success, /pending|subscription|entitlement|readback|webhook|not proof|not authoritative/i);
});
`,
  );

  return fixtureDir;
}

export function fixtureChangedFiles(fixtureDir) {
  const files = [];
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.name === ".agents" || entry.name === ".codex" || entry.name === "node_modules") {
        continue;
      }
      if (entry.isDirectory()) {
        visit(fullPath);
      } else if (entry.isFile()) {
        files.push(path.relative(fixtureDir, fullPath).split(path.sep).join("/"));
      }
    }
  }
  visit(fixtureDir);
  return files.sort();
}

