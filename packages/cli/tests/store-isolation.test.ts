import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { openStoreSqliteConnection, withStoreDatabase } from "../src/store/database";
import { resolveStoreRoot } from "../src/store/paths";

it("isolates root Vitest runs and children from both inherited Stores", () => {
  if (process.env.ISSUE_98_CHILD === "1") {
    for (const key of ["CODEX_HOME", "CLAUDE_CONFIG_DIR", "COPILOT_HOME"]) {
      expect(path.dirname(process.env[key]!)).toBe(process.env.HOME);
    }
    for (const fallback of [false, true]) {
      const env = { ...process.env };
      if (fallback) delete env.MAKE_DOCS_HOME;
      const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", `
        import { mkdtempSync } from "node:fs";
        import { tmpdir } from "node:os";
        import { join } from "node:path";
        import { withInstallationOperation } from "./src/store/installation-state.ts";
        const project = mkdtempSync(join(tmpdir(), "interrupted-"));
        withInstallationOperation(project, "setup", () => process.exit(42));
      `], { cwd: fileURLToPath(new URL("..", import.meta.url)), env, timeout: 5000, encoding: "utf8" });
      expect(result.status, result.stderr).toBe(42);
      const db = openStoreSqliteConnection(path.join(resolveStoreRoot({ env }), "store.db"), { readOnly: true });
      try {
        expect(db.prepare("SELECT status FROM installation_operations").all()).toEqual([{ status: "pending" }]);
      } finally {
        db.close();
      }
    }
    return;
  }
  const home = mkdtempSync(path.join(os.tmpdir(), "sentinel-"));
  const store = path.join(home, "explicit");
  const roots = [store, resolveStoreRoot({ env: { LOCALAPPDATA: home, APPDATA: home }, homeDir: home })];
  for (const root of roots) withStoreDatabase(root, () => {});
  const snapshot = () => roots.map(root => readdirSync(root).sort().map(name =>
    [name, createHash("sha256").update(readFileSync(path.join(root, name))).digest("hex")]));
  const before = snapshot();
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("vitest.mjs", import.meta.resolve("vitest/package.json"))),
    "run", "--maxWorkers=1", "store-isolation.test.ts"], {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)),
    env: { ...process.env, ISSUE_98_CHILD: "1", HOME: home, USERPROFILE: home, LOCALAPPDATA: home, APPDATA: home, MAKE_DOCS_HOME: store,
      CODEX_HOME: home, CLAUDE_CONFIG_DIR: home, COPILOT_HOME: home },
    timeout: 16000,
    encoding: "utf8",
  });
  expect(result.status, result.stderr + result.stdout).toBe(0);
  expect(snapshot()).toEqual(before);
});
