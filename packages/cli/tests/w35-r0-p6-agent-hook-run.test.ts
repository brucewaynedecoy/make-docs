import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { HARNESS_CALLER_IDENTITY_ENV, type HarnessId } from "../src/harness-access/contract";
import { renderHarnessHookCommand } from "../src/harness-access/native";
import type { WorkCheckpointResult } from "../src/operations/work/work-queue/checkpoint";
import { platform } from "../src/platform";
import { AGENT_HOOK_RUNS_DIR, AGENT_HOOK_RUN_ENV, agentHookMarkFile, beginAgentHookRun, findAgentHookProjectRoot, isAgentHookRun, noteAgentHookCheckpoint, renderAgentHookOutput, workFilesMark } from "../src/store/agent-hook-runs";
import { getInstallationCheckoutId } from "../src/store/installation-state";
import { getStoreDatabasePath } from "../src/store/paths";

/**
 * W35 R0 P6 (T7; A66): what the hook entry of an agent tool does when it runs. Each test runs the exact command of
 * the entry with `sh`, as each proven agent tool does, in one temporary folder with a temporary Store at a fixed,
 * checked path inside it. No test starts an agent tool, and no test reads the settings of one.
 *
 * The suite is skipped on Windows: the hook entry is POSIX shell text, and setup refuses the method there.
 */

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/index.js");

/** The built command file is absent: each suite that needs it is skipped, and its name says why. */
const BUILT = existsSync(CLI);
const NOT_BUILT = " [SKIPPED: packages/cli/dist/index.js is absent. Run `npm run prepack -w packages/cli` first.]";
function needsBuild(name: string): string { return BUILT ? name : `${name}${NOT_BUILT}`; }
const RECORD = "docs/work/2042-06-01-w1-r0-aurora";
const P1 = `${RECORD}/01-first.md`;
const INDEX_TEXT = `---\ntitle: "W1 R0 Aurora"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0"\n---\n\n# W1 R0 Aurora\n`;
const P1_TEXT = `---\ntitle: "Phase 1: First"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0 P1"\n---\n\n# Phase 1: First\n\n## Stage 1 - Build\n\n### Tasks\n\n- [ ] T1: Build the parser.\n- [ ] T2: Write the writer.\n`;

interface Fixture { root: string; store: string; marks: string; env: NodeJS.ProcessEnv; project: string }
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function write(folder: string, relative: string, text: string): void {
  mkdirSync(path.dirname(path.join(folder, relative)), { recursive: true });
  writeFileSync(path.join(folder, relative), text);
}

/** A bound Make Docs project with its first sync done, and a temporary Store. */
function fixture(options: { bound?: boolean } = {}): Fixture {
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p6-run-")));
  roots.push(root);
  const store = path.join(root, "store");
  // The marks are files in the Store folder, beside the run files of the git hooks.
  const marks = path.join(store, AGENT_HOOK_RUNS_DIR);
  const env: NodeJS.ProcessEnv = { ...process.env, MAKE_DOCS_HOME: store, [HARNESS_CALLER_IDENTITY_ENV]: "" };
  delete env[AGENT_HOOK_RUN_ENV];
  expect(store.startsWith(root)).toBe(true);
  const project = path.join(root, "aurora");
  write(project, ".make-docs/config.yaml", "projectId: aurora-w35-p6-run\nprojectName: aurora\n");
  write(project, `${RECORD}/00-index.md`, INDEX_TEXT);
  write(project, P1, P1_TEXT);
  const fixed = { root, store, marks, env, project: platform.describePath(project).canonicalPath };
  if (options.bound !== false) {
    getInstallationCheckoutId(fixed.project, store);
    expect(direct(fixed).firstSync).toBe(true);
  }
  return fixed;
}

function direct(fixed: Fixture): WorkCheckpointResult {
  expect(fixed.env.MAKE_DOCS_HOME).toBe(fixed.store);
  const result = spawnSync(process.execPath, [CLI, "project", "checkpoint", "--target-root", fixed.project, "--json"], { cwd: fixed.project, env: fixed.env, encoding: "utf8" });
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout) as WorkCheckpointResult;
}

interface Run { status: number | null; stdout: string; stderr: string; ms: number }

/** Run the exact command of the hook entry, as an agent tool does: with a shell, in the folder of the session, with JSON on its input. */
function hook(fixed: Fixture, event: "session-start" | "turn-end", options: { cwd?: string; harness?: HarnessId; node?: string; file?: string; env?: NodeJS.ProcessEnv } = {}): Run {
  const env = options.env ?? fixed.env;
  expect(String(env.MAKE_DOCS_HOME).startsWith(fixed.root)).toBe(true);
  const command = renderHarnessHookCommand(options.harness ?? "codex", options.node ?? process.execPath, options.file ?? CLI, event);
  const started = Date.now();
  const result = spawnSync("sh", ["-c", command], { cwd: options.cwd ?? fixed.project, env, encoding: "utf8", input: JSON.stringify({ hook_event_name: event, cwd: options.cwd ?? fixed.project }) });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "", ms: Date.now() - started };
}

function editTask(fixed: Fixture, text: string): void {
  write(fixed.project, P1, P1_TEXT.replace("Build the parser.", text));
}

const HOLDER = `
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(process.argv[1]);
db.exec("BEGIN IMMEDIATE");
process.stdout.write("held\\n");
process.stdin.on("end", () => { db.exec("COMMIT"); db.close(); });
process.stdin.resume();
`;

function holdStore(fixed: Fixture): Promise<ChildProcessWithoutNullStreams> {
  const holder = spawn(process.execPath, ["-e", HOLDER, getStoreDatabasePath(fixed.store)], { cwd: fixed.root, env: fixed.env });
  return new Promise((resolve, reject) => {
    holder.stdout.on("data", (chunk) => { if (String(chunk).includes("held")) resolve(holder); });
    holder.on("error", reject);
  });
}

function releaseStore(holder: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve) => { holder.on("close", () => resolve()); holder.stdin.end(); });
}

const posix = process.platform !== "win32";

describe.skipIf(!posix || !BUILT)(needsBuild("W35 R0 P6 a hook run never fails the agent tool, and it does nothing where it cannot work (T7; skipped on Windows, where setup refuses the method)"), () => {
  it.each(["session-start", "turn-end"] as const)("with no Make Docs project it prints nothing, ends with code 0, and makes no Store: %s", (event) => {
    const fixed = fixture({ bound: false });
    const elsewhere = path.join(fixed.root, "elsewhere");
    mkdirSync(elsewhere);
    const run = hook(fixed, event, { cwd: elsewhere });
    expect(run).toMatchObject({ status: 0, stdout: "", stderr: "" });
    expect(existsSync(fixed.store)).toBe(false);
    expect(existsSync(fixed.marks)).toBe(false);
  });

  it.each(["session-start", "turn-end"] as const)("with no Store it prints nothing, ends with code 0, and makes no Store: %s", (event) => {
    const fixed = fixture({ bound: false });
    const run = hook(fixed, event);
    expect(run).toMatchObject({ status: 0, stdout: "", stderr: "" });
    expect(existsSync(fixed.store)).toBe(false);
  });

  it("with no `make-docs` command file, or no `node` program, at the recorded path it prints nothing and ends with code 0", () => {
    const fixed = fixture();
    editTask(fixed, "Build the fast parser.");
    const gone = path.join(fixed.root, "gone", "index.js");
    expect(hook(fixed, "session-start", { file: gone })).toMatchObject({ status: 0, stdout: "", stderr: "" });
    expect(hook(fixed, "turn-end", { node: path.join(fixed.root, "gone", "node") })).toMatchObject({ status: 0, stdout: "", stderr: "" });
    // A PATH with no `make-docs` and no `node` changes nothing: the entry uses only the recorded paths.
    expect(hook(fixed, "turn-end", { file: gone, env: { ...fixed.env, PATH: "/usr/bin:/bin" } })).toMatchObject({ status: 0, stdout: "", stderr: "" });
    // Nothing ran, so the change still waits.
    expect(direct(fixed).imported).toEqual([P1]);
  });

  it("with a project config that cannot be read it prints nothing and ends with code 0", () => {
    const fixed = fixture();
    write(fixed.project, ".make-docs/config.yaml", "projectId: [not, a, name\n");
    editTask(fixed, "Build the fast parser.");
    for (const event of ["session-start", "turn-end"] as const) expect(hook(fixed, event)).toMatchObject({ status: 0, stdout: "", stderr: "" });
  });

  it("while another process holds the Store it gives up quietly, with code 0, after the short wait", async () => {
    const fixed = fixture();
    editTask(fixed, "Build the fast parser.");
    const holder = await holdStore(fixed);
    let held: Run[];
    try {
      held = [hook(fixed, "session-start"), hook(fixed, "turn-end")];
    } finally {
      await releaseStore(holder);
    }
    for (const run of held) {
      expect(run).toMatchObject({ status: 0, stdout: "", stderr: "" });
      // The bound is 1,000 ms at each wait for the Store. The run never waits the 30 seconds of a live Store owner.
      expect(run.ms).toBeLessThan(15_000);
    }
    // A run that gave up wrote no mark, so the next turn end runs the checkpoint, and the change arrives.
    const next = hook(fixed, "turn-end");
    expect(next.status).toBe(0);
    expect(JSON.parse(next.stdout)).toEqual({ systemMessage: "Checkpoint: 1 file imported." });
    expect(direct(fixed).nothingDue).toBe(true);
  }, 60_000);
});

describe.skipIf(!posix || !BUILT)(needsBuild("W35 R0 P6 a hook run is a trigger run with the short form (T5; skipped on Windows, where setup refuses the method)"), () => {
  it("at session start it imports a changed work file and prints one plain line, and with nothing due it prints nothing", () => {
    const fixed = fixture();
    expect(hook(fixed, "session-start", { harness: "claude-code" })).toMatchObject({ status: 0, stdout: "", stderr: "" });
    editTask(fixed, "Build the fast parser.");
    const before = readFileSync(path.join(fixed.project, P1), "utf8");
    const run = hook(fixed, "session-start", { harness: "claude-code" });
    expect(run).toMatchObject({ status: 0, stdout: "Checkpoint: 1 file imported.\n", stderr: "" });
    // The run imported, and it wrote no project file.
    expect(readFileSync(path.join(fixed.project, P1), "utf8")).toBe(before);
    expect(direct(fixed)).toMatchObject({ nothingDue: true, imported: [] });
    // The short form holds no file path, no claim ID, and no list of ready work.
    expect(run.stdout).not.toMatch(/docs\/work|claim|Ready work|Checkout:/i);
  });

  it("at the end of a turn it prints one JSON line with the message for the person, and it runs only when a work file changed", () => {
    const fixed = fixture();
    editTask(fixed, "Build the fast parser.");
    const first = hook(fixed, "turn-end");
    expect(first.status).toBe(0);
    expect(first.stdout.endsWith("\n")).toBe(true);
    expect(first.stdout.trim().split("\n")).toHaveLength(1);
    expect(JSON.parse(first.stdout)).toEqual({ systemMessage: "Checkpoint: 1 file imported." });
    // The mark of this checkout is one file in the folder of the marks. It is no file of the project or the Store.
    const mark = agentHookMarkFile(fixed.project, fixed.env)!;
    expect(path.dirname(mark)).toBe(fixed.marks);
    expect(existsSync(mark)).toBe(true);
    expect(readdirSync(fixed.marks)).toHaveLength(1);
    // Only the person can read and write the folder and the file, where the platform has such modes.
    if (process.platform !== "win32") {
      expect(statSync(fixed.marks).mode & 0o777).toBe(0o700);
      expect(statSync(mark).mode & 0o777).toBe(0o600);
    }

    // No work file changed: the next turn end starts no checkpoint. A held Store proves it, because the run ends at once.
    const again = hook(fixed, "turn-end");
    expect(again).toMatchObject({ status: 0, stdout: "", stderr: "" });

    // A changed file, a new file, and a removed file each make the next turn end run.
    editTask(fixed, "Build the faster parser.");
    expect(JSON.parse(hook(fixed, "turn-end").stdout)).toEqual({ systemMessage: "Checkpoint: 1 file imported." });
    expect(hook(fixed, "turn-end").stdout).toBe("");
    const markBefore = workFilesMark(fixed.project);
    write(fixed.project, `${RECORD}/notes.txt`, "a note\n");
    expect(workFilesMark(fixed.project)).not.toBe(markBefore);
    // The run after the new file writes a new mark, and the turn end after it starts no checkpoint again.
    expect(hook(fixed, "turn-end").stdout).toBe("");
    expect(beginAgentHookRun(["project", "checkpoint", "--event", "turn-end"], { ...fixed.env, [AGENT_HOOK_RUN_ENV]: "codex" }, fixed.project)).toEqual({ kind: "skip" });
  });

  it("no turn end starts a checkpoint while no work file changed: a held Store does not slow it", async () => {
    const fixed = fixture();
    expect(hook(fixed, "turn-end").stdout).toBe("");
    // The time of a skip on this machine, with a free Store. A run that waits for the held Store takes at least
    // 1,000 ms longer, so the bound is relative to this time and holds on a slow runner too.
    const free = hook(fixed, "turn-end");
    expect(free).toMatchObject({ status: 0, stdout: "", stderr: "" });
    const holder = await holdStore(fixed);
    try {
      const run = hook(fixed, "turn-end");
      expect(run).toMatchObject({ status: 0, stdout: "", stderr: "" });
      expect(run.ms).toBeLessThan(free.ms + 900);
    } finally {
      await releaseStore(holder);
    }
  }, 30_000);

  it("a session in a folder below the project finds the project", () => {
    const fixed = fixture();
    const below = path.join(fixed.project, "packages", "cli", "src");
    mkdirSync(below, { recursive: true });
    editTask(fixed, "Build the fast parser.");
    expect(hook(fixed, "session-start", { cwd: below }).stdout).toBe("Checkpoint: 1 file imported.\n");
    expect(findAgentHookProjectRoot(below)).toBe(fixed.project);
    expect(findAgentHookProjectRoot(fixed.root)).toBeNull();
  });

  it("the variable changes only a hook call: a call with `--json`, and a call with an event of a git hook, run as without it", () => {
    const fixed = fixture();
    const env = { ...fixed.env, [AGENT_HOOK_RUN_ENV]: "codex" };
    editTask(fixed, "Build the fast parser.");
    const json = spawnSync(process.execPath, [CLI, "project", "checkpoint", "--event", "turn-end", "--json", "--target-root", fixed.project], { cwd: fixed.project, env, encoding: "utf8" });
    expect(json.status).toBe(0);
    const value = JSON.parse(json.stdout) as WorkCheckpointResult;
    expect(value).toMatchObject({ run: "trigger", event: "turn-end", imported: [P1] });
    // The JSON result keeps each detail. Only the plain output of a hook run is the short form.
    expect(value.lines.join("\n")).toContain("Imported:");
    expect(beginAgentHookRun(["project", "checkpoint", "--event", "commit"], env, fixed.project)).toEqual({ kind: "none" });
    expect(beginAgentHookRun(["work", "status"], env, fixed.project)).toEqual({ kind: "none" });
    expect(beginAgentHookRun(["project", "checkpoint", "--event", "turn-end"], fixed.env, fixed.project)).toEqual({ kind: "none" });
    expect(isAgentHookRun("turn-end", env)).toBe(true);
    expect(isAgentHookRun("commit", env)).toBe(false);
    expect(isAgentHookRun("turn-end", fixed.env)).toBe(false);
  });

  it("a trigger run with the same event and no hook variable keeps the full form", () => {
    const fixed = fixture();
    editTask(fixed, "Build the fast parser.");
    const plain = spawnSync(process.execPath, [CLI, "project", "checkpoint", "--event", "session-start", "--target-root", fixed.project], { cwd: fixed.project, env: fixed.env, encoding: "utf8" });
    expect(plain.status).toBe(0);
    expect(plain.stdout).toContain("Checkpoint: 1 file imported.");
    expect(plain.stdout).toContain(`Imported: ${P1}`);
  });
});

describe.skipIf(!posix || !BUILT)(needsBuild("W35 R0 P6 a hook run with no usable Store writes no mark (PRD 52 R-WORK-CHECKPOINT-16)"), () => {
  const turnEnd = ["project", "checkpoint", "--event", "turn-end"];
  const hookEnv = (fixed: Fixture) => ({ ...fixed.env, [AGENT_HOOK_RUN_ENV]: "codex" });

  it("with no Store: no output, exit code 0, no mark, and no Store folder, at each turn end", () => {
    const fixed = fixture({ bound: false });
    editTask(fixed, "Build the fast parser.");
    for (let turn = 0; turn < 2; turn += 1) {
      expect(hook(fixed, "turn-end")).toMatchObject({ status: 0, stdout: "", stderr: "" });
      expect(existsSync(fixed.store)).toBe(false);
      expect(agentHookMarkFile(fixed.project, fixed.env)).toBeNull();
    }
    // When a Store exists later and the project is bound, the first turn end imports the file that waited.
    getInstallationCheckoutId(fixed.project, fixed.store);
    const run = hook(fixed, "turn-end");
    expect(run.status).toBe(0);
    expect(JSON.parse(run.stdout)).toMatchObject({ systemMessage: expect.stringContaining("Checkpoint:") });
    expect(direct(fixed).nothingDue).toBe(true);
    expect(readdirSync(fixed.marks)).toHaveLength(1);
  });

  it("in a copy of the project that is not bound: no output, exit code 0, and no mark, so each turn end runs again", () => {
    const fixed = fixture();
    const copy = path.join(fixed.root, "aurora-copy");
    cpSync(fixed.project, copy, { recursive: true });
    write(copy, P1, P1_TEXT.replace("Build the parser.", "Build the fast parser."));
    for (let turn = 0; turn < 2; turn += 1) {
      expect(hook(fixed, "turn-end", { cwd: copy })).toMatchObject({ status: 0, stdout: "", stderr: "" });
      expect(existsSync(agentHookMarkFile(copy, fixed.env)!)).toBe(false);
      expect(beginAgentHookRun(turnEnd, hookEnv(fixed), copy).kind).toBe("run");
    }
    expect(existsSync(fixed.marks) ? readdirSync(fixed.marks) : []).toEqual([]);
  });

  it("with a Store database that cannot be read: no output, exit code 0, and no mark, so each turn end runs again", () => {
    const fixed = fixture();
    editTask(fixed, "Build the fast parser.");
    const database = getStoreDatabasePath(fixed.store);
    for (const suffix of ["-wal", "-shm"]) rmSync(`${database}${suffix}`, { force: true });
    writeFileSync(database, "this is not a database\n".repeat(200));
    for (let turn = 0; turn < 2; turn += 1) {
      expect(hook(fixed, "turn-end")).toMatchObject({ status: 0, stdout: "", stderr: "" });
      expect(existsSync(fixed.marks) ? readdirSync(fixed.marks) : []).toEqual([]);
      expect(beginAgentHookRun(turnEnd, hookEnv(fixed), fixed.project).kind).toBe("run");
    }
  });
});

describe("W35 R0 P6 the output form of a hook run", () => {
  it("is plain lines at session start, one JSON object at the end of a turn, and nothing when nothing is due", () => {
    const two = "Checkpoint: 1 file imported, 1 file waits.\nRun make-docs project checkpoint to see and settle what waits.\n";
    expect(renderAgentHookOutput("session-start", two)).toBe(two);
    expect(renderAgentHookOutput("turn-end", two)).toBe(`${JSON.stringify({ systemMessage: two.trim() })}\n`);
    expect(renderAgentHookOutput("turn-end", "a \"quoted\" \\ line")).toBe("{\"systemMessage\":\"a \\\"quoted\\\" \\\\ line\"}\n");
    for (const event of ["session-start", "turn-end"]) expect(renderAgentHookOutput(event, "  \n")).toBe("");
  });

  it("a run that ended with an error, or whose checkpoint did not do the work, gives no mark", () => {
    const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p6-run-")));
    roots.push(root);
    write(root, ".make-docs/config.yaml", "projectId: x\n");
    write(root, "docs/work/a.md", "a\n");
    const store = path.join(root, "store");
    const marks = path.join(store, AGENT_HOOK_RUNS_DIR);
    const env = { [AGENT_HOOK_RUN_ENV]: "codex", MAKE_DOCS_HOME: store };
    const turnEnd = ["project", "checkpoint", "--event", "turn-end"];
    // With no Store database the run ends at once: the checkpoint could import nothing. It makes no Store.
    expect(beginAgentHookRun(turnEnd, env, root)).toEqual({ kind: "skip" });
    expect(beginAgentHookRun(["project", "checkpoint", "--event", "session-start"], env, root)).toEqual({ kind: "skip" });
    expect(agentHookMarkFile(root, env)).toBeNull();
    expect(existsSync(store)).toBe(false);
    // The start of a hook run reads only that the Store database file exists. This test needs no real database.
    write(root, "store/store.db", "");
    const begun = beginAgentHookRun(turnEnd, env, root);
    expect(begun.kind).toBe("run");
    if (begun.kind !== "run") return;
    expect(begun.argv).toEqual([...turnEnd, "--target-root", root]);
    expect(begun.finish(1, "Some long error text\n")).toBe("");
    expect(existsSync(marks)).toBe(false);
    // Exit code 0 alone writes no mark (PRD 52 R-WORK-CHECKPOINT-16). The checkpoint must say that the work store
    // was in charge and that the sync step ran.
    expect(begun.finish(0, "")).toBe("");
    expect(existsSync(marks)).toBe(false);
    for (const result of [null, undefined, {}, { authority: "files", syncRan: false }, { authority: "store", syncRan: false }, { authority: "not-a-project", syncRan: true }, { authority: "store", syncRan: "yes" }]) {
      noteAgentHookCheckpoint(result);
      expect(begun.finish(0, "")).toBe("");
      expect(existsSync(marks)).toBe(false);
      expect(beginAgentHookRun(turnEnd, env, root).kind).toBe("run");
    }
    const again = beginAgentHookRun(turnEnd, env, root);
    if (again.kind !== "run") throw new Error("The run did not start.");
    noteAgentHookCheckpoint({ authority: "store", syncRan: true });
    expect(again.finish(0, "Checkpoint: 1 file imported.\n")).toBe("{\"systemMessage\":\"Checkpoint: 1 file imported.\"}\n");
    expect(readdirSync(marks)).toHaveLength(1);
    expect(beginAgentHookRun(turnEnd, env, root)).toEqual({ kind: "skip" });
    // The start of a run forgets the result of the run before it.
    write(root, "docs/work/a.md", "a changed line\n");
    const third = beginAgentHookRun(turnEnd, env, root);
    if (third.kind !== "run") throw new Error("The run did not start.");
    expect(third.finish(0, "")).toBe("");
    expect(beginAgentHookRun(turnEnd, env, root).kind).toBe("run");
    // A session start always runs, also with an unchanged mark.
    noteAgentHookCheckpoint({ authority: "store", syncRan: true });
    expect(third.finish(0, "")).toBe("");
    expect(beginAgentHookRun(turnEnd, env, root)).toEqual({ kind: "skip" });
    expect(beginAgentHookRun(["project", "checkpoint", "--event", "session-start"], env, root).kind).toBe("run");
  });

  it.skipIf(process.platform === "win32")("the folder of the marks is used only when it is a real folder that only the person can write, and a link is never followed", () => {
    const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p6-run-")));
    roots.push(root);
    write(root, ".make-docs/config.yaml", "projectId: x\n");
    write(root, "docs/work/a.md", "a\n");
    write(root, "store/store.db", "");
    const store = path.join(root, "store");
    const marks = path.join(store, AGENT_HOOK_RUNS_DIR);
    const env = { [AGENT_HOOK_RUN_ENV]: "codex", MAKE_DOCS_HOME: store };
    const turnEnd = ["project", "checkpoint", "--event", "turn-end"];
    const finishGood = () => {
      const begun = beginAgentHookRun(turnEnd, env, root);
      if (begun.kind !== "run") throw new Error("The run did not start.");
      noteAgentHookCheckpoint({ authority: "store", syncRan: true });
      begun.finish(0, "");
    };
    // A link in the place of the folder: nothing is written through it.
    const elsewhere = path.join(root, "elsewhere");
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, marks);
    finishGood();
    expect(readdirSync(elsewhere)).toEqual([]);
    expect(beginAgentHookRun(turnEnd, env, root).kind).toBe("run");
    rmSync(marks);
    // A folder that the group or others can write: nothing is written, and a mark in it is not read.
    mkdirSync(marks);
    chmodSync(marks, 0o777);
    finishGood();
    expect(readdirSync(marks)).toEqual([]);
    chmodSync(marks, 0o700);
    finishGood();
    expect(readdirSync(marks)).toHaveLength(1);
    expect(beginAgentHookRun(turnEnd, env, root)).toEqual({ kind: "skip" });
    chmodSync(marks, 0o770);
    expect(beginAgentHookRun(turnEnd, env, root).kind).toBe("run");
    chmodSync(marks, 0o700);
    // A link in the place of the mark file is not read, and a write replaces the link and leaves its target.
    const file = agentHookMarkFile(root, env)!;
    const planted = path.join(elsewhere, "planted.json");
    writeFileSync(planted, readFileSync(file));
    const plantedBytes = readFileSync(planted, "utf8");
    rmSync(file);
    symlinkSync(planted, file);
    expect(beginAgentHookRun(turnEnd, env, root).kind).toBe("run");
    finishGood();
    expect(readFileSync(planted, "utf8")).toBe(plantedBytes);
    expect(beginAgentHookRun(turnEnd, env, root)).toEqual({ kind: "skip" });
    // No temporary file stays.
    expect(readdirSync(marks)).toEqual([path.basename(file)]);
  });
});

describe("W35 R0 P6 the built command file", () => {
  it.skipIf(!process.env.CI)("is present in a CI run, so no suite of this file is skipped there for a missing build", () => {
    expect(existsSync(CLI), "packages/cli/dist/index.js is absent. The workflow must build before the tests.").toBe(true);
  });
});
