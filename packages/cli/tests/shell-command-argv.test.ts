import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installedAssetRecovery } from "../src/operations/installed-assets";
import { installedAssetHelpers } from "./w36-r0-p4-installed-assets-fixture";
import { checkProjectDoctor, fixProjectDoctor } from "../src/operations/project/doctor";
import { makeDocsInvocation, makeDocsUpdateCommand } from "../src/self/invocation";
import { planToolCopies, type ToolCopy } from "../src/self/update/copies";
import { personCommand } from "../src/self/update/manager-command";
import { buildUpdatePlan, resolveStep } from "../src/self/update/plan";
import { createSearchScope } from "../src/self/update/search-scope";
import { assertNoOpenFindings, writeEvidenceCheckpoint } from "../src/store/evidence-checkpoint";
import { loadSqliteDriver, registerStoreWriteGuard, STORE_MIGRATIONS } from "../src/store/database";
import { checkTypedEvidence, recordCompatEvidence, typedEvidenceCommand } from "../src/store/evidence-events";
import { exportEvidence, importEvidence } from "../src/store/evidence-transfer";
import { getInstallationCheckoutId } from "../src/store/installation-state";

const unit = "W1 R0 P1";
const note = `it's marked "done"`;
const remote = { argv1: "/cache/_npx/id/node_modules/make-docs/dist/index.js", realpath: (s: string) => s };

describe.each(process.platform === "win32" ? ["cmd.exe", "pwsh"] : ["sh"])("#91 %s", shell => {
  let cwd: string;
  beforeEach(() => {
    cwd = mkdtempSync(path.join(os.tmpdir(), "shell-argv-"));
    for (const key of ["HOME", "USERPROFILE", "CODEX_HOME", "CLAUDE_CONFIG_DIR", "COPILOT_HOME"]) {
      vi.stubEnv(key, path.join(cwd, key));
    }
    vi.stubEnv("MAKE_DOCS_HOME", path.join(cwd, "store"));
    writeFileSync(path.join(cwd, "capture.cjs"), "console.log(JSON.stringify(process.argv.slice(2)))");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(cwd, { recursive: true, force: true });
  });

  function run(line: string) {
    const args = shell === "cmd.exe" ? ["/d", "/v:off", "/s", "/c", line]
      : shell === "pwsh" ? ["-NoProfile", "-NonInteractive", "-Command", line] : ["-c", line];
    return spawnSync(shell, args, { cwd, encoding: "utf8", windowsVerbatimArguments: shell === "cmd.exe" });
  }

  // Only execute the probe. Even the runner name is captured as data.
  function capture(line: string) {
    const result = run("node capture.cjs " + line);
    expect(result.status, result.stderr).toBe(0);
    return JSON.parse(result.stdout);
  }

  // Synthetic values here contain only letters, spaces, digits and quotes.
  function quote(value: string) {
    if (shell === "cmd.exe") return '"' + value.replaceAll('"', '\\"') + '"';
    if (shell === "pwsh") return "'" + value.replaceAll("'", "''") + "'";
    return "'" + value.replaceAll("'", "'\\''") + "'";
  }

  function follow(hint: string) {
    const [command, ...notes] = hint.split("\n");
    let line = command!;
    while (notes.length) {
      const instruction = notes.shift()!;
      const value = notes.shift()!;
      const token = /^Replace (VALUE_\d+) with this value as one argument/.exec(instruction)?.[1];
      if (token) {
        expect(line.split(" ")).toContain(token);
        line = line.replace(token, () => quote(value));
      } else {
        const file = /save this JSON as (findings\.json|payload\.json) in the folder/.exec(instruction)?.[1];
        expect(file).toBeDefined();
        expect(instruction).toContain("If that name is in use");
        writeFileSync(path.join(cwd, file!), value);
      }
    }
    return capture(line);
  }

  it("reproduces the old single-quote behavior before following repeated validation flags", () => {
    const prefix = ["make-docs", "work", "evidence", "checkpoint"];
    const old = capture("make-docs work evidence checkpoint 'W1 R0 P1' --validation-command 'npm test'");
    const expected = [...prefix, unit, "--validation-command", "npm test"];
    if (shell === "cmd.exe") expect(old).not.toEqual(expected);
    else expect(old).toEqual(expected);
    const hint = typedEvidenceCommand("validation", { status: "passed", commands: ["npm test", note, "VALUE_1"] }, unit);
    expect(follow(hint)).toEqual([...prefix, unit, "--validation-status", "passed",
      "--validation-command", "npm test", "--validation-command", note, "--validation-command", "VALUE_1"]);
  });

  it("keeps review JSON from the actual refusal out of shell syntax", () => {
    const findings = [{ summary: note }];
    let message = "";
    try { checkTypedEvidence("review", { status: "raw", required: true, findings }, unit); }
    catch (error) { message = (error as Error).message; }
    expect(message).toContain("\nmake-docs work evidence checkpoint");
    expect(follow(message.slice(message.indexOf("make-docs work")).replace(/\n +Nothing was saved\.$/, ""))).toEqual([
      "make-docs", "work", "evidence", "checkpoint", unit, "--review-status", "raw", "--review-required", "--findings-json", "findings.json",
    ]);
    expect(JSON.parse(readFileSync(path.join(cwd, "findings.json"), "utf8"))).toEqual(findings);
  });

  it("reads the custom re-record command and payload from an import", () => {
    const driver = loadSqliteDriver();
    if (!driver.available) throw Error(driver.reason);
    const db = new driver.sqlite.DatabaseSync(":memory:");
    try {
      registerStoreWriteGuard(db);
      for (const migration of STORE_MIGRATIONS) for (const sql of migration.statements) db.exec(sql);
      recordCompatEvidence(db, { projectId: "p", waveSlug: "wave", phasePath: "docs/work/wave/01.md",
        targetCoordinate: unit, unitKey: "wave#" + unit, evidenceKind: "custom", payload: { note } });
      const file = exportEvidence(db, "p", { name: "fixture", version: "1" });
      const result = importEvidence(db, "p", file);
      expect(follow(result.units[0]!.command)).toEqual([
        "make-docs", "work", "evidence", "record", unit, "--kind", "custom", "--payload-json", "payload.json",
      ]);
      expect(JSON.parse(readFileSync(path.join(cwd, "payload.json"), "utf8"))).toEqual({ note });
    } finally { db.close(); }
  });

  it("quotes the scoped package for both remote invocation and update", () => {
    const pkg = "@brucewaynedecoy/make-docs@latest";
    const old = run("node capture.cjs npx -y " + pkg + " update");
    expect(old.status, old.stderr).toBe(0);
    expect(JSON.parse(old.stdout)).toEqual(["npx", "-y", pkg, "update"]);
    expect(capture(makeDocsInvocation(remote, "2.1.1"))).toEqual(["npx", "@brucewaynedecoy/make-docs@2.1.1"]);
    expect(capture(makeDocsUpdateCommand(remote))).toEqual(["npx", "-y", pkg, "update"]);
  });

  it("quotes remote update steps and package manager instructions exactly once", async () => {
    const scope = createSearchScope({ home: cwd, env: { PATH: "" }, folders: [] });
    const plan = await buildUpdatePlan({ scope, currentFolder: cwd, storeRoot: path.join(cwd, "store") });
    const pkg = "@brucewaynedecoy/make-docs";
    expect(plan.invocation.command).toBe(`npx -y "${pkg}@latest"`);
    expect(capture(plan.invocation.command)).toEqual(["npx", "-y", pkg + "@latest"]);
    const step = resolveStep(plan, { command: "setup", text: "Set up" });
    expect(step.first).toContain(`npm install --global "${pkg}@latest"`);
    const copy: ToolCopy = {
      path: cwd, packageRoot: cwd, owner: "pnpm", label: "pnpm", prefix: null, npmCli: null,
      commandFile: "unknown", nodeVersion: null, version: "2.1.1", onPath: null, usedBy: [], writable: false,
    };
    const [admin, volta] = planToolCopies([copy, { ...copy, owner: "volta" }], "2.1.2");
    expect(admin!.nextAction).toContain(`pnpm add --global "${pkg}@2.1.2"`);
    expect(volta!.nextAction).toBe(`Run: volta install "${pkg}@2.1.2"`);
    const command = personCommand(copy, "2.1.2").slice("Run: ".length);
    expect(command).toBe(`pnpm add --global "${pkg}@2.1.2"`);
    expect(capture(command)).toEqual(["pnpm", "add", "--global", pkg + "@2.1.2"]);
  });

  it("keeps a stored finding ID out of the checkpoint command syntax", () => {
    const driver = loadSqliteDriver();
    if (!driver.available) throw Error(driver.reason);
    const db = new driver.sqlite.DatabaseSync(":memory:");
    try {
      registerStoreWriteGuard(db);
      for (const migration of STORE_MIGRATIONS) for (const sql of migration.statements) db.exec(sql);
      const unitKey = "wave#" + unit;
      writeEvidenceCheckpoint(db, { projectId: "p", waveSlug: "wave", phasePath: "docs/work/wave/01.md", unitKey,
        components: [{ kind: "review", payload: { status: "defects-found",
          findings: [{ findingId: "F1", severity: "high", summary: "Fix" }] } }] });
      // Simulate a stored value outside the current typed input schema.
      db.prepare("UPDATE work_evidence_findings SET finding_id=?").run(note);
      let message = "";
      try { assertNoOpenFindings(db, "p", unitKey); }
      catch (error) { message = (error as Error).message; }
      expect(message).toContain("\nmake-docs work evidence checkpoint VALUE_1 --resolve VALUE_2 --reason VALUE_3\n");
      expect(follow(message.slice(message.indexOf("make-docs work")).replace(/\n +Nothing was saved\.$/, ""))).toEqual([
        "make-docs", "work", "evidence", "checkpoint", unit, "--resolve", note, "--reason", "<reason>",
      ]);
    } finally { db.close(); }
  });

  it("keeps a note with both kinds of quotes in one argument", () => {
    expect(follow(typedEvidenceCommand("notes", { text: note }, unit))).toEqual([
      "make-docs", "work", "evidence", "checkpoint", unit, "--note", note,
    ]);
  });

  it("keeps the remote package raw in recovery.argv and quotes it once for display", async () => {
    const { targetDir, manifest } = await installedAssetHelpers(() => cwd).fixture();
    const previous = process.argv[1];
    process.argv[1] = remote.argv1;
    try {
      const { argv, command } = installedAssetRecovery(targetDir, manifest);
      expect(argv.slice(0, 6)).toEqual(["npx", expect.stringMatching(/^@brucewaynedecoy\/make-docs@[^"]+$/),
        "setup", "reconfigure", "--target", targetDir]);
      expect(command.startsWith(`npx "${argv[1]}" setup `)).toBe(true);
      expect(capture(command)).toEqual([...argv.slice(0, 4), ...argv.slice(6)]);
    } finally { process.argv[1] = previous; }
  });

  it("restores tracked doctor edits from an unrelated folder", () => {
    const root = path.join(cwd, "Sam's project");
    const store = path.join(cwd, "store");
    const file = "docs/work/2026-01-01-w1-r0-sample/it's spaced.md";
    const original = "- [ ] t1: Example.\n";
    mkdirSync(path.join(root, ".make-docs"), { recursive: true });
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, ".make-docs/config.yaml"), "projectId: 4c1b7f0e-0d7d-4c55-9b55-31c3c5c1f0aa\n");
    writeFileSync(path.join(root, file), original);
    getInstallationCheckoutId(root, store);
    for (const args of [["init", "-q"], ["add", "--", file]]) {
      expect(spawnSync("git", ["-C", root, "-c", "core.autocrlf=false", ...args]).status).toBe(0);
    }
    const review = checkProjectDoctor(root).reviewDigest;
    const result = fixProjectDoctor({ projectRoot: root, review, storeRoot: store });
    const read = () => readFileSync(path.join(root, file), "utf8").replaceAll("\r\n", "\n");
    expect(read()).toContain("T1:");
    expect(capture(result.undo.command!)).toEqual(["git", "-C", result.targetRoot, "restore", "--", file]);
    const undo = run(result.undo.command!);
    expect(undo.status, undo.stderr).toBe(0);
    expect(read()).toBe(original);
  });
});
