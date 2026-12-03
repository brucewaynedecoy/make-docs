import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { createExecutionContext } from "../src/operations/context";
import { invokeOperation } from "../src/operations/registry";
import { CLI_STORE_MAINTENANCE_VERSIONS } from "../src/operations/setup/store-ops";
import { renderStoreCheck, renderStoreClean } from "../src/run/setup-store";
import { agentHookMarkFile } from "../src/store/agent-hook-runs";
import { gitHookRunDir } from "../src/store/git-hook-runs";
import { listStoreHookRunFiles, removeStoreHookRunFiles, type FolderMissingProof } from "../src/store/hook-run-files";
import { checkStore, cleanStore, defaultStoreMaintenanceEnvironment, type StoreCheckReport, type StoreCleanReport, type StoreMaintenanceEnvironment } from "../src/store/maintenance";
import { withStoreDatabase } from "../src/store/database";
import { STORE_FIXED_RULE_IDS, type StoreFixedRuleId } from "../src/store/table-catalog";
import { FIXTURE_NOW, FIXTURE_VERSIONS, STORE_MAINTENANCE_FIXTURES, fixtureLiveness, makeFixtureEnv } from "./fixtures/store-maintenance-contract";
import { CLI, cli, commitAll, createHookFixture, editTask, project, type HookFixture } from "./git-hook-setup";

/**
 * W35 R0 P7 Stage 8 (PRD 38 R-HOOK-STATE-10; the owner's answer of 2026-11-30 to question P5-3): the hook run
 * files of a project that is gone, in `make-docs setup store check` and `make-docs setup store clean`.
 *
 * Each test uses temporary folders and a temporary Store at a checked path. No test has a time bound.
 */

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const digestOf = (folder: string) => createHash("sha256").update(folder.split(path.sep).join("/")).digest("hex");
const slash = (folder: string) => folder.split(path.sep).join("/");
const real: (folder: string) => FolderMissingProof = (folder) => (existsSync(folder) ? "refuted" : "proven");

/** A Store folder with no database, and helpers that write run files as a hook run writes them. */
function storeFolder() {
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p7-run-files-")));
  roots.push(root);
  const store = path.join(root, "store");
  mkdirSync(store);
  const projectFolder = (name: string, exists: boolean) => { const folder = path.join(root, name); if (exists) mkdirSync(folder); return folder; };
  const gitRun = (folder: string, files: Record<string, unknown>, name = digestOf(folder)) => {
    const dir = path.join(store, "git-hook-runs", name);
    mkdirSync(dir, { recursive: true });
    for (const [file, value] of Object.entries(files)) writeFileSync(path.join(dir, file), typeof value === "string" ? value : JSON.stringify(value));
    return dir;
  };
  const last = (folder: string) => ({ schemaVersion: 1, mode: "background", outcome: "ran", event: "commit", root: slash(folder), pid: 1, startedAt: "2026-11-30T00:00:00.000Z", endedAt: "2026-11-30T00:00:01.000Z", exitCode: 0, output: "", errorOutput: "" });
  const agentMark = (folder: string) => {
    const file = path.join(store, "agent-hook-runs", `${digestOf(folder)}.json`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ schemaVersion: 1, mark: "m", at: "2026-11-30T00:00:00.000Z" })}\n`);
    return file;
  };
  return { root, store, projectFolder, gitRun, last, agentMark };
}

describe("W35 R0 P7 which hook run files are proven to be of a project that is gone (T29; A79v, A79w)", () => {
  it("a run folder of the git hooks goes only when its own file names a project folder that is missing", () => {
    const fixed = storeFolder();
    const here = fixed.projectFolder("here", true);
    const gone = fixed.projectFolder("gone", false);
    const hereDir = fixed.gitRun(here, { "last.json": fixed.last(here) });
    const goneDir = fixed.gitRun(gone, { "last.json": fixed.last(gone), "foreground.json": { schemaVersion: 1, at: "2026-11-30T00:00:00.000Z", event: "commit", root: slash(gone), reason: "r", previous: { pid: null, at: null } } });
    // A run folder with marks only: no file names its project folder.
    const unnamed = fixed.gitRun(fixed.projectFolder("unnamed", false), { "started.json": { token: "t", pid: 2 ** 22 + 12345, at: "2020-01-01T00:00:00.000Z" } });
    // A file that names another folder than the folder of the digest proves nothing.
    const wrong = fixed.gitRun(fixed.projectFolder("wrong", false), { "last.json": fixed.last(gone) }, digestOf(path.join(fixed.root, "wrong")));
    const entries = Object.fromEntries(listStoreHookRunFiles(fixed.store, real).map((entry) => [entry.path, entry]));
    expect(entries[hereDir]).toMatchObject({ kind: "git-hook-runs", outcome: "keep", projectFolder: slash(here), reason: `Its project folder ${slash(here)} is there.` });
    expect(entries[goneDir]).toMatchObject({ outcome: "act", projectFolder: slash(gone), reason: `Its project folder ${slash(gone)} is not there now, and the folder ${slash(fixed.root)} that held it is there.` });
    expect(entries[goneDir]!.bytes).toBeGreaterThan(0);
    expect(entries[unnamed]).toMatchObject({ outcome: "keep", projectFolder: null });
    expect(entries[wrong]).toMatchObject({ outcome: "keep", projectFolder: null });
  });

  it("a run folder stays while a run can be live, when its folder cannot be checked, and when it holds a file of another owner", () => {
    const fixed = storeFolder();
    const gone = fixed.projectFolder("gone", false);
    // A working mark of a process that runs now: this test process.
    const live = fixed.gitRun(gone, { "last.json": fixed.last(gone), "working.json": { token: "t", pid: process.pid, at: "2020-01-01T00:00:00.000Z" } });
    expect(listStoreHookRunFiles(fixed.store, real).find((entry) => entry.path === live)).toMatchObject({ outcome: "skip", reason: "A background run of a git hook can be live in this run folder." });
    // A mark file that cannot be read counts as live too.
    writeFileSync(path.join(live, "working.json"), "{");
    expect(listStoreHookRunFiles(fixed.store, real)[0]!.outcome).toBe("skip");
    rmSync(path.join(live, "working.json"));
    expect(listStoreHookRunFiles(fixed.store, real)[0]!.outcome).toBe("act");
    // The folder check has no answer, as for a folder on a drive that this computer cannot read.
    expect(listStoreHookRunFiles(fixed.store, () => "unknown")[0]).toMatchObject({ outcome: "skip", reason: `Its project folder ${slash(gone)} cannot be checked from this computer.` });
    writeFileSync(path.join(live, "notes.txt"), "mine");
    expect(listStoreHookRunFiles(fixed.store, real)[0]).toMatchObject({ outcome: "skip", reason: "This run folder holds a file that Make Docs did not put there, or an entry that is no plain file." });
  });

  it("a project folder counts as gone only when the folder that held it is there: a project on a drive that is not connected keeps its run files", () => {
    const fixed = storeFolder();
    // The parent folder is missing too, as for a drive that is not connected, or a project that went with its parent.
    const away = path.join(fixed.root, "no-such-drive", "proj");
    const awayDir = fixed.gitRun(away, { "last.json": fixed.last(away) });
    const awayMark = fixed.agentMark(away);
    // The parent folder is there, and only the project folder is missing.
    const gone = fixed.projectFolder("gone", false);
    const goneDir = fixed.gitRun(gone, { "last.json": fixed.last(gone) });
    const planned = listStoreHookRunFiles(fixed.store, real);
    const entries = Object.fromEntries(planned.map((entry) => [entry.path, entry]));
    const reason = `Its project folder ${slash(away)} cannot be checked from this computer: the folder ${slash(path.dirname(away))} that held it is not there either, as for a drive that is not connected.`;
    expect(entries[awayDir]).toMatchObject({ outcome: "skip", reason });
    expect(entries[awayMark]).toMatchObject({ outcome: "skip", reason });
    expect(entries[goneDir]!.outcome).toBe("act");
    const done = removeStoreHookRunFiles(fixed.store, planned, real);
    expect(done.removed.map((entry) => entry.path)).toEqual([goneDir]);
    expect(existsSync(path.join(awayDir, "last.json"))).toBe(true);
    expect(existsSync(awayMark)).toBe(true);
  });

  it("with no checkout of the Store, the run folder names the folder of the mark file, and the clean removes both", () => {
    const fixed = storeFolder();
    const gone = fixed.projectFolder("gone", false);
    const dir = fixed.gitRun(gone, { "last.json": fixed.last(gone) });
    const mark = fixed.agentMark(gone);
    // No checkout folder is given: the Store has no row for this project.
    const planned = listStoreHookRunFiles(fixed.store, real, []);
    expect(planned.map((entry) => [entry.path, entry.outcome])).toEqual([[dir, "act"], [mark, "act"]]);
    // The run folder goes first. The mark file still has its folder, from the plan.
    const done = removeStoreHookRunFiles(fixed.store, planned, real, []);
    expect(done.removed.map((entry) => entry.path)).toEqual([dir, mark]);
    expect(done.kept).toEqual([]);
    expect(readdirSync(fixed.store)).toEqual([]);
  });

  it("a run folder with an entry that is no plain file stays whole: no file of it is removed", () => {
    const fixed = storeFolder();
    const gone = fixed.projectFolder("gone", false);
    const dir = fixed.gitRun(gone, { "foreground.json": { schemaVersion: 1, at: "2026-11-30T00:00:00.000Z", event: "commit", root: slash(gone), reason: "r", previous: { pid: null, at: null } } });
    // `last.json` is a folder here, and no file.
    mkdirSync(path.join(dir, "last.json"));
    const planned = listStoreHookRunFiles(fixed.store, real);
    expect(planned).toEqual([expect.objectContaining({ path: dir, outcome: "skip", reason: "This run folder holds a file that Make Docs did not put there, or an entry that is no plain file." })]);
    expect(removeStoreHookRunFiles(fixed.store, planned, real)).toEqual({ removed: [], kept: [] });
    expect(readdirSync(dir).sort()).toEqual(["foreground.json", "last.json"]);
  });

  it("a mark file of an agent tool hook holds no path: it goes only when a fact of the Store names its folder and that folder is missing", () => {
    const fixed = storeFolder();
    const here = fixed.projectFolder("here", true);
    const gone = fixed.projectFolder("gone", false);
    const other = fixed.projectFolder("other", false);
    const hereMark = fixed.agentMark(here);
    const goneMark = fixed.agentMark(gone);
    const otherMark = fixed.agentMark(other);
    // No fact names a folder: each mark stays.
    for (const entry of listStoreHookRunFiles(fixed.store, real)) {
      expect(entry).toMatchObject({ kind: "agent-hook-runs", outcome: "keep", projectFolder: null });
      expect(entry.reason).toContain("The mark file holds no path");
    }
    // The Store names two folders as checkouts. A run folder of the git hooks names a folder too.
    fixed.gitRun(other, { "last.json": fixed.last(other) });
    const entries = Object.fromEntries(listStoreHookRunFiles(fixed.store, real, [slash(here), slash(gone)]).map((entry) => [entry.path, entry]));
    expect(entries[hereMark]).toMatchObject({ outcome: "keep", projectFolder: slash(here) });
    expect(entries[goneMark]).toMatchObject({ outcome: "act", projectFolder: slash(gone) });
    expect(entries[otherMark]).toMatchObject({ outcome: "act", projectFolder: slash(other) });
  });

  it("the removal checks each entry again, removes only what is proven then, and never follows a link", () => {
    const fixed = storeFolder();
    const gone = fixed.projectFolder("gone", false);
    const back = fixed.projectFolder("back", false);
    const goneDir = fixed.gitRun(gone, { "last.json": fixed.last(gone), "last.json.123.tmp": "{" });
    const backDir = fixed.gitRun(back, { "last.json": fixed.last(back) });
    const goneMark = fixed.agentMark(gone);
    const planned = listStoreHookRunFiles(fixed.store, real, [slash(gone)]);
    expect(planned.filter((entry) => entry.outcome === "act")).toHaveLength(3);
    // The folder of one project comes back between the check and the clean.
    mkdirSync(back);
    const done = removeStoreHookRunFiles(fixed.store, planned, real, [slash(gone)]);
    expect(done.removed.map((entry) => entry.path).sort()).toEqual([goneMark, goneDir].sort());
    expect(done.kept).toEqual([expect.objectContaining({ path: backDir, outcome: "keep" })]);
    expect(existsSync(goneDir)).toBe(false);
    expect(existsSync(goneMark)).toBe(false);
    expect(readFileSync(path.join(backDir, "last.json"), "utf8")).toContain("\"root\"");
    // The empty base folder of the marks is gone, and the base folder with the kept run folder stays.
    expect(readdirSync(fixed.store).sort()).toEqual(["git-hook-runs"]);
    // A base folder that is a link is never read.
    if (process.platform !== "win32") {
      const linked = storeFolder();
      const outside = path.join(linked.root, "outside");
      mkdirSync(path.join(outside, digestOf(gone)), { recursive: true });
      writeFileSync(path.join(outside, digestOf(gone), "last.json"), JSON.stringify(linked.last(gone)));
      symlinkSync(outside, path.join(linked.store, "git-hook-runs"));
      expect(listStoreHookRunFiles(linked.store, real)).toEqual([]);
    }
  });
});

describe.skipIf(!existsSync(CLI))("W35 R0 P7 the hook run files in store check and store clean (T29, T30; A79v to A79y)", () => {
  let fixture: HookFixture;
  afterEach(() => { fixture?.cleanup(); });

  const env = () => defaultStoreMaintenanceEnvironment(CLI_STORE_MAINTENANCE_VERSIONS, new Date());

  /** A project whose git hook ran one time, with a mark file of an agent tool hook for the same checkout. */
  function projectWithRunFiles(): { root: string; runDir: string; mark: string } {
    fixture = createHookFixture("make-docs-w35-p7-store-run-files-");
    const root = project(fixture);
    editTask(fixture.proof, root, "Build the new parser.");
    commitAll(fixture, root);
    const runDir = gitHookRunDir(fixture.store, root);
    expect(existsSync(path.join(runDir, "last.json"))).toBe(true);
    const mark = agentHookMarkFile(root, { MAKE_DOCS_HOME: fixture.store })!;
    mkdirSync(path.dirname(mark), { recursive: true });
    writeFileSync(mark, `${JSON.stringify({ schemaVersion: 1, mark: "m", at: new Date().toISOString() })}\n`);
    return { root, runDir, mark };
  }

  it("the run files of a project that is there are kept, and check says so", () => {
    const { runDir, mark } = projectWithRunFiles();
    const report = checkStore(fixture.store, env());
    expect(report.hookRunFiles.map((entry) => [entry.path, entry.outcome])).toEqual([[runDir, "keep"], [mark, "keep"]]);
    expect(report.totals.hookRunFiles).toBe(0);
    expect(renderStoreCheck(report)).toContain(`  Keep: ${runDir}`);
    const clean = cleanStore(fixture.store, env());
    expect(clean.hookRunFiles).toEqual({ removed: [], kept: [] });
    expect(existsSync(path.join(runDir, "last.json"))).toBe(true);
    expect(existsSync(mark)).toBe(true);
  });

  it("after the project folder is deleted, check lists the run files, a dry run removes nothing, and clean removes them", () => {
    const { root, runDir, mark } = projectWithRunFiles();
    // On Windows the background run of the hook can still hold the folder for a short time.
    rmSync(root, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 });
    const report = checkStore(fixture.store, env());
    expect(report.hookRunFiles.map((entry) => [entry.kind, entry.path, entry.outcome])).toEqual([["git-hook-runs", runDir, "act"], ["agent-hook-runs", mark, "act"]]);
    expect(report.totals.hookRunFiles).toBe(2);
    expect(report.summary).toContain("Clean would remove 2 hook run file entries of projects that are gone");
    // The summary does not say two things: with run files to remove and no row, it says "no row".
    expect(report.summary.startsWith("Clean would remove no row. ")).toBe(true);
    expect(report.summary).not.toContain("Clean would remove nothing.");
    const text = renderStoreCheck(report);
    expect(text).toContain("Hook run files (clean removes one only when its project folder is gone):");
    expect(text).toContain(`  Remove: ${runDir}`);
    expect(text).toContain(`  Remove: ${mark}`);
    // A dry run shows the same and removes nothing.
    const dry = cleanStore(fixture.store, env(), { dryRun: true });
    expect(dry.hookRunFiles).toEqual({ removed: [], kept: [] });
    expect(renderStoreClean(dry)).toContain(`  Remove: ${runDir}`);
    expect(existsSync(path.join(runDir, "last.json"))).toBe(true);
    expect(existsSync(mark)).toBe(true);
    // The clean removes both, and it says which.
    const clean = cleanStore(fixture.store, env());
    expect(clean.hookRunFiles.removed.map((entry) => entry.path)).toEqual([runDir, mark]);
    expect(clean.summary).toContain("Clean removed 2 hook run file entries of projects that are gone.");
    expect(renderStoreClean(clean)).toContain("Hook run files that clean removed:");
    // After a real clean the plan of the check is not shown again above the list of what clean removed.
    expect(renderStoreClean(clean)).not.toContain("  Remove: ");
    expect(renderStoreClean(clean)).not.toContain("Hook run files (clean removes one only when its project folder is gone):");
    expect(existsSync(runDir)).toBe(false);
    expect(existsSync(mark)).toBe(false);
    expect(checkStore(fixture.store, env()).hookRunFiles).toEqual([]);
  });

  it("a clean that stops after its plan removed no run file, and the next clean removes the rows first and the run files last", () => {
    const { root, runDir, mark } = projectWithRunFiles();
    // On Windows the background run of the hook can still hold the folder for a short time.
    rmSync(root, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 });
    // One row that a fixed rule proves, so that the clean has a plan with a backup and a write.
    const rowFixture = STORE_MAINTENANCE_FIXTURES.find((candidate) => candidate.id === "SMF-007")!;
    const fixtureEnv: StoreMaintenanceEnvironment = {
      ...defaultStoreMaintenanceEnvironment(FIXTURE_VERSIONS, FIXTURE_NOW),
      liveness: fixtureLiveness,
      processList: () => [],
      activeRules: new Set<StoreFixedRuleId>(STORE_FIXED_RULE_IDS),
    };
    withStoreDatabase(fixture.store, (db) => { db.exec("BEGIN IMMEDIATE"); rowFixture.seed(db, makeFixtureEnv(fixture.proof.root)); db.exec("COMMIT"); });
    const check = checkStore(fixture.store, fixtureEnv);
    expect(check.totals.actRows).toBeGreaterThan(0);
    expect(check.totals.hookRunFiles).toBe(2);
    // The clean stops after its plan, before the backup and the write.
    expect(() => cleanStore(fixture.store, fixtureEnv, { testHooks: { afterPlan() { throw new Error("The clean stopped after its plan."); } } })).toThrow("The clean stopped after its plan.");
    expect(existsSync(path.join(runDir, "last.json"))).toBe(true);
    expect(existsSync(mark)).toBe(true);
    expect(checkStore(fixture.store, fixtureEnv).totals.actRows).toBe(check.totals.actRows);
    // The next clean removes the rows, and then the run files.
    const clean = cleanStore(fixture.store, fixtureEnv);
    expect(clean.totals.changedRows).toBe(check.totals.actRows);
    expect(clean.backup).not.toBeNull();
    expect(clean.hookRunFiles.removed.map((entry) => entry.path)).toEqual([runDir, mark]);
    expect(existsSync(runDir)).toBe(false);
    expect(existsSync(mark)).toBe(false);
  });

  it("the command line and the MCP form give the same result, and the command line needs --yes with no terminal", async () => {
    const { root, runDir, mark } = projectWithRunFiles();
    // On Windows the background run of the hook can still hold the folder for a short time.
    rmSync(root, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 });
    const cwd = fixture.proof.folder("elsewhere");
    const checked = cli(fixture, cwd, ["setup", "store", "check", "--json"]);
    expect(checked.status, checked.stderr).toBe(0);
    const fromCli = JSON.parse(checked.stdout) as StoreCheckReport;
    const context = () => createExecutionContext({ surface: "test", storeRoot: fixture.store, cwd, now: () => fromCli.checkedAt, storeSession: async (_access, _operation, _declared, _root, run) => run() });
    const fromMcp = (await invokeOperation("setup.store.check", {}, context())).value as unknown as StoreCheckReport;
    expect(fromMcp.hookRunFiles).toEqual(fromCli.hookRunFiles);
    expect(fromCli.hookRunFiles.map((entry) => entry.outcome)).toEqual(["act", "act"]);
    // With no terminal and no --yes, the clean refuses and removes nothing.
    const refused = cli(fixture, cwd, ["setup", "store", "clean"]);
    expect(refused.status).not.toBe(0);
    expect(existsSync(path.join(runDir, "last.json"))).toBe(true);
    expect(existsSync(mark)).toBe(true);
    const cleaned = cli(fixture, cwd, ["setup", "store", "clean", "--yes", "--json"]);
    expect(cleaned.status, cleaned.stderr).toBe(0);
    expect((JSON.parse(cleaned.stdout) as StoreCleanReport).hookRunFiles.removed.map((entry) => entry.path)).toEqual([runDir, mark]);
    expect(existsSync(runDir)).toBe(false);
    expect(existsSync(mark)).toBe(false);
  });
});
