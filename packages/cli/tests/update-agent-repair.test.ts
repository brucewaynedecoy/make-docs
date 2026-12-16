import { spawnSync } from "node:child_process";
import { renameSync, chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import { expect, test, vi } from "vitest";
import { applyUpdate } from "../src/self/update/apply";
import * as planning from "../src/self/update/plan";
import { renderEnd } from "../src/self/update/render-end";

test.skipIf(process.platform === "win32").each(["review", "none", "mcp", "receipt failure", "stop", "upgrade"])(
  "update with stale Codex rules from HOME – %s", (scenario) => {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "update-rule-")));
  const cli = path.resolve(import.meta.dirname, "..");
  const version = JSON.parse(readFileSync(path.join(cli, "package.json"), "utf8")).version;
  const home = path.join(root, "home");
  mkdirSync(home);
  const project = path.join(root, "project");
  mkdirSync(project);
  function install(name: string) {
    const prefix = path.join(home, ".nvm/versions/node", name);
    const pkg = path.join(prefix, "lib/node_modules/@brucewaynedecoy/make-docs");
    mkdirSync(pkg, { recursive: true });
    symlinkSync(path.resolve(cli, "../docs/template"), path.join(pkg, "template"));
    cpSync(path.join(cli, "dist"), path.join(pkg, "dist"), { recursive: true });
    copyFileSync(path.join(cli, "package.json"), path.join(pkg, "package.json"));
    const program = path.join(pkg, "dist/index.js");
    chmodSync(program, 0o755);
    mkdirSync(path.join(prefix, "bin"));
    symlinkSync(program, path.join(prefix, "bin/make-docs"));
    return { prefix, program };
  }
  try {
    const old = install("v24.0.0");
    const active = install("v24.1.0");
    const second = install("v24.2.0");
    const store = path.join(home, ".make-docs");
    const settings = path.join(store, "config.json");
    const dbFile = path.join(store, "store.db");
    const rules = path.join(home, ".codex/rules/make-docs.rules");
    const config = path.join(home, ".codex/config.toml");
    const other = path.join(home, ".codex/rules/other.rules");
    const env = { HOME: home, TMPDIR: root, PATH: path.dirname(process.execPath), MAKE_DOCS_UPDATE_HANDOVER: version,
      MAKE_DOCS_UPDATE_SEARCH_LIMIT: root, MAKE_DOCS_HOME: path.join(home, ".make-docs") };
    function run(args: string[], program = active.program, answer?: "y" | "n", edit = false, switchTo?: string) {
      const preload = path.join(root, "terminal.cjs");
      if (answer) writeFileSync(preload, `
        Object.defineProperty(process, "stdin", { value: new (require("node:stream").PassThrough)() });
        process.stdin.isTTY = process.stdout.isTTY = true;
        process.stdin.setRawMode = () => process.stdin;
        let answered = false;
        process.stdin.on('newListener', name => {
          if (name !== 'keypress' || answered) return;
          answered = true;
          setImmediate(() => {
            if (${edit}) require('node:fs').appendFileSync(${JSON.stringify(rules)}, '# changed during review');
            if (${JSON.stringify(switchTo)}) require('node:fs').writeFileSync(${JSON.stringify(settings)}, ${JSON.stringify(switchTo)});
            process.stdin.emit('data', Buffer.from(${JSON.stringify(answer)}));
          });
        });
      `);
      const result = spawnSync(process.execPath, [...(answer ? ["--require", preload] : []), program, ...args],
        { env, cwd: args[0] === "setup" ? project : home, encoding: "utf8", timeout: 12000 });
      return { status: result.status, text: result.stdout + result.stderr };
    }
    const setup = run(["setup", "system", "--codex-method", "command-rules", "--no-claude-code", "--no-github-copilot", "--yes"], old.program);
    expect(setup.status, setup.text).toBe(0);
    rmSync(old.prefix, { recursive: true });
    const original = readFileSync(rules, "utf8");
    writeFileSync(config, '[mcp_servers.other]\ncommand = "keep-me"\n');
    writeFileSync(other, "# personal rule\n");
    const saved = readFileSync(settings, "utf8");
    function unchanged() {
      expect(readFileSync(settings, "utf8")).toBe(saved);
      expect(readFileSync(config, "utf8")).toBe('[mcp_servers.other]\ncommand = "keep-me"\n');
      expect(readFileSync(other, "utf8")).toBe("# personal rule\n");
    }
    if (scenario === "mcp" || scenario === "none") {
      const data = JSON.parse(saved);
      Object.assign(data.settings.harnesses.codex, { selected: scenario === "mcp", maximumMethod: scenario === "mcp" ? "mcp" : null });
      const switched = JSON.stringify(data);
      const changed = run(["update"], active.program, "y", false, switched);
      expect(changed.status, changed.text).toBe(1);
      expect(changed.text).toContain("Failed");
      const preview = JSON.parse(run(["update", "--json"]).text);
      expect(preview.agentEntries[0].replacement).toBeUndefined();
      expect(run(["update", "--dry-run"]).text).toContain("setup system");
      expect(readFileSync(settings, "utf8")).toBe(switched);
      expect(readFileSync(rules, "utf8")).toBe(original);
      return;
    }
    if (scenario === "upgrade") {
      const npm = path.join(second.prefix, "lib/node_modules/npm/bin/npm-cli.js");
      mkdirSync(path.dirname(npm), { recursive: true });
      writeFileSync(npm, "throw new Error('preview must not run npm');");
      const manifest = path.resolve(second.program, "../../package.json");
      writeFileSync(manifest, JSON.stringify({ ...JSON.parse(readFileSync(manifest, "utf8")), version: "2.2.0" }));
      const runner = install("_npx/temporary");
      const temporary = run(["update", "--dry-run"], runner.program);
      expect(temporary.text).toContain("temporary npx");
      expect(temporary.text).toContain("After the npm upgrade succeeds, run `make-docs update` from the updated npm copy");
      expect(temporary.text).toContain("setup system");
      const json = JSON.parse(run(["update", "--json"], runner.program).text);
      for (const name of ["pnpm/global/5", ".bun/install/global/1"]) {
        const unsupported = run(["update", "--dry-run"], install(name).program);
        expect(unsupported.text).toContain("Only an up-to-date copy installed with npm");
        expect(unsupported.text).toContain("setup system");
        expect(unsupported.text).not.toMatch(/temporary npx copy|After the npm upgrade|newly installed copy/);
      }
      expect(json.tools.some((tool: { from: string; result: string }) => tool.from === "2.2.0" && tool.result === "update")).toBe(true);
      expect(json.agentEntries[0].replacement).toBeUndefined();
      unchanged();
      return;
    }
    if (scenario === "receipt failure") {
      const db = new DatabaseSync(dbFile);
      db.exec(`CREATE TRIGGER refuse_receipt BEFORE INSERT ON tool_operations
        WHEN NEW.operation='setup.system.receipt' BEGIN SELECT RAISE(ABORT, 'test'); END`);
      db.close();
      const failed = run(["update"], active.program, "y");
      expect(failed.status, failed.text).toBe(1);
      expect(failed.text).toContain("Codex rules may have changed");
      expect(failed.text).toContain("setup system");
      expect(readFileSync(rules, "utf8")).toContain(active.program);
      unchanged();
      return;
    }
    if (scenario === "stop") {
      const node = path.join(active.prefix, "bin/node");
      writeFileSync(node, '#!/bin/sh\nkill -INT "$PPID"\necho ' + version + '\n', { mode: 0o755 });
      const stopped = run(["update"], active.program, "y");
      expect(stopped.status, stopped.text).toBe(1);
      expect(stopped.text).toMatch(/Not run\s+Codex command rule repair/);
      expect(stopped.text).not.toContain("Failed");
      expect(stopped.text).toContain("You stopped the run before the repair.");
      expect(stopped.text).not.toContain("The Store is not ready");
      expect(readFileSync(rules, "utf8")).toBe(original);
      unchanged();
      return;
    }
    const preview = run(["update", "--dry-run"]);
    expect(preview.text).toContain("Repair Codex command rules");
    expect(preview.text).toContain("v24.0.0");
    expect(preview.text).toContain("v24.1.0");
    const json = JSON.parse(run(["update", "--json"]).text);
    unchanged();
    expect(json.agentEntries).toEqual([expect.objectContaining({ file: rules, launch: old.program, replacement: active.program })]);
    expect(readFileSync(rules, "utf8")).toBe(original);
    const savedStore = path.join(root, "saved-store");
    renameSync(store, savedStore);
    const unowned = run(["update", "--dry-run"]);
    expect(unowned.text).toContain("ownership receipt");
    expect(unowned.text).not.toContain("Replace with:");
    expect(readFileSync(rules, "utf8")).toBe(original);
    renameSync(savedStore, store);
    const runner = install("_npx/temporary");
    const temporary = run(["update", "--dry-run"], runner.program);
    expect(temporary.text).toContain("permanent installation");
    expect(temporary.text).not.toContain("After the npm upgrade");
    expect(temporary.text).not.toContain("Replace with:");
    expect(readFileSync(rules, "utf8")).toBe(original);
    const mixed = original + original.replaceAll(old.program, path.join(root, "missing/make-docs"));
    writeFileSync(rules, mixed);
    const ambiguous = run(["update", "--dry-run"]);
    expect(ambiguous.text).toContain("ambiguous");
    expect(ambiguous.text).toContain("setup system");
    expect(readFileSync(rules, "utf8")).toBe(mixed);
    writeFileSync(rules, original + "# user edit\n");
    expect(run(["update", "--dry-run"]).text).toContain("setup system");
    expect(readFileSync(rules, "utf8")).toBe(original + "# user edit\n");
    writeFileSync(rules, original);
    const declined = run(["update"], active.program, "n");
    expect(declined.status, declined.text).toBe(1);
    expect(readFileSync(rules, "utf8")).toBe(original);
    const changed = run(["update"], active.program, "y", true);
    expect(changed.status, changed.text).toBe(1);
    expect(changed.text).toContain("setup system");
    expect(readFileSync(rules, "utf8")).toBe(original + "# changed during review");
    writeFileSync(rules, original);
    const approved = run(["update"], active.program, "y");
    expect(approved.status, approved.text).toBe(0);
    expect(approved.text).toContain("Repaired and verified");
    unchanged();
    const db = new DatabaseSync(dbFile, { readOnly: true });
    const row = db.prepare("SELECT metadata_json FROM tool_operations WHERE operation='setup.system.receipt-current'").get()!;
    const receipt = JSON.parse(String(row.metadata_json));
    expect(receipt).toMatchObject({ harnessId: "codex", connectionMethod: "command-rules", appliedVersion: version,
      verificationResult: "passed", driftState: "current", recoveryStatus: "complete" });
    expect(db.prepare("SELECT operation_id FROM tool_operations WHERE operation='setup.system.receipt' AND status='completed'").all()).toHaveLength(2);
    expect(db.prepare("SELECT status FROM tool_operations WHERE operation_id=? AND operation='setup.system.harness'").get(receipt.operationId)).toMatchObject({ status: "completed" });
    expect(db.prepare("SELECT status FROM tool_operations WHERE status='pending'").all()).toEqual([]);
    db.close();
    const updated = readFileSync(rules, "utf8");
    expect(updated).toContain(active.program);
    expect(updated).not.toContain(old.program);
    const program = JSON.parse(/^prefix_rule\(pattern = (\[.*\]), decision/m.exec(updated)![1]!)[0];
    expect(run(["--version"], program).text.trim()).toBe(version);
    expect(readFileSync(config, "utf8")).toBe('[mcp_servers.other]\ncommand = "keep-me"\n');
    expect(readFileSync(other, "utf8")).toBe("# personal rule\n");
    expect(run(["update", "--dry-run"]).text).not.toContain("Repair Codex");
  } finally { rmSync(root, { recursive: true, force: true }); }
}, 60000);

test("update help limits agent changes to a planned and approved Codex repair", () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "update-help-"));
  try {
    const program = path.resolve(import.meta.dirname, "../dist/index.js");
    const result = spawnSync(process.execPath, [program, "update", "--help"], {
      cwd: home, encoding: "utf8",
      env: { HOME: home, USERPROFILE: home, MAKE_DOCS_HOME: path.join(home, ".make-docs") },
    });
    expect(result.status, result.stderr).toBe(0);
    const help = result.stdout.replace(/\s+/g, " ");
    expect(help).toContain("never commits, and it never changes your own text or your Skill files.");
    expect(help).toContain("It can repair Codex command rules only if the plan shows the repair and you approve it.");
    expect(help).toContain("It changes no other agent settings.");
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("a late blocker explains the skipped repair and keeps its recovery step", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "late-rule-"));
  const replacement = path.join(root, "new-command");
  const plan: planning.UpdatePlan = {
    schemaVersion: 1,
    version: "2.2.0", invocation: { command: "make-docs", installed: true }, homes: [root],
    copies: [{
      path: replacement, packageRoot: root, owner: "npm", label: "npm", prefix: root, npmCli: null,
      commandFile: "ok", nodeVersion: "24.1.0", version: "2.2.0", onPath: 0, writable: true,
      usedBy: ["Claude Code"], action: "current", target: "2.2.0", reason: null, nextAction: null,
    }],
    projects: [], agentEntryProblems: [], unreadableAgentFiles: [], toolRecords: [],
    missingFolders: [], disconnectedDrives: [], unlistedWorktrees: 0,
    store: {
      root, identity: null, action: "current", from: 10, to: 10, blockers: [],
      waitsForChange: false, unfinishedToolUpdates: 0,
    },
    agentRepair: {
      file: path.join(root, "make-docs.rules"), launch: path.join(root, "old-command"),
      replacement, fingerprint: "fixture", sha256: "0".repeat(64), limit: root,
    },
  };
  const check = vi.spyOn(planning, "readBlockersAgain").mockResolvedValue([{
    kind: "tool-update", text: "Another update started.", nextAction: "Let it finish.",
  }]);
  try {
    const outcome = await applyUpdate({ plan, storeRoot: root, approvedAt: new Date().toISOString() }, () => {}, {
      copies: async () => [], projects: async () => [],
      store: async () => ({ result: "current", schemaVersion: 10, backupPath: null, reason: null, nextAction: null }),
    });
    const end = renderEnd(outcome);
    expect(end.replaceAll("\\", "/")).toMatch(/Not run\s+Codex command rule repair\s+Settings file: ~\/make-docs.rules\s+Missing: ~\/old-command/);
    expect(end).toContain("Another update started.");
    expect(end).toContain("Let it finish.");
    expect(end).not.toMatch(/may have changed|Replace with|Repaired and verified|You stopped/);
    const blocked = renderEnd({ ...outcome, agentRepairBlockers: [], store: { ...outcome.store, result: "blocked", nextAction: "Finish setup." } });
    expect(blocked).toContain("The Store is not ready.");
    expect(blocked).toContain("Finish setup.");
    expect(renderEnd({ ...outcome, agentRepair: "verified" })).toContain("Restart your agent apps (Claude Code and Codex)");
  } finally {
    check.mockRestore();
    rmSync(root, { recursive: true, force: true });
  }
});
