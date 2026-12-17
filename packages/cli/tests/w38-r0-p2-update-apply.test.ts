import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, linkSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync, type BigIntStats } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { validateHarnessCommandRules } from "../src/harness-access/contract";
import { listDerivedMcpOperationTools, MAKE_DOCS_MCP_TOOLS } from "../src/mcp/tools";
import { resolveCliMigration } from "../src/operations/migration-aliases";
import { applyUpdate, outcomeExitCode } from "../src/self/update/apply";
import { applyCopies } from "../src/self/update/apply-copies";
import { applyStore } from "../src/self/update/apply-store";
import type { ApprovedPlan } from "../src/self/update/apply-types";
import { runUpdateCommand, runUpdatePlanCommand } from "../src/self/update/command";
import { renderBlocked, renderPlan } from "../src/self/update/render";
import { renderEnd } from "../src/self/update/render-end";
import { handOverToNewerVersion, HANDOVER_ENV } from "../src/self/update/handover";
import { buildUpdatePlan, readBlockersAgain } from "../src/self/update/plan";
import { packageManagerWorks } from "../src/self/update/manager-command";
import { runProgram, stopProgram, type ProgramResult, type RunProgram } from "../src/self/update/programs";
import { createSearchScope, type SearchScope } from "../src/self/update/search-scope";
import { migrateStoreDatabaseAtCheckpoint9, registerStoreWriteGuard, STORE_MIGRATIONS } from "../src/store/database";
import { isSameStoreFile, storeFileIdentity } from "../src/store/store-read-copy";
import * as utils from "../src/utils";
import { readPackageMeta } from "../src/utils";
import { cleanupTempDir, createTempDir } from "./helpers";

const VERSION = readPackageMeta().version;
const PACKAGE = path.join("lib", "node_modules", "@brucewaynedecoy", "make-docs");
const HOST = os.hostname();
let root: string;
let store: string;
let scope: SearchScope;
/** What the fake npm does with one prefix. The default installs the version that it gets. */
let npm: Record<string, (folder: string, version: string) => Partial<ProgramResult>>;
let calls: string[][];

const prefixOf = (name: string): string => path.join(root, "home", ".nvm", "versions", "node", name);
const setVersion = (folder: string, version: string): void => writeFileSync(path.join(folder, "package.json"), JSON.stringify({ name: "@brucewaynedecoy/make-docs", version, bin: { "make-docs": "dist/index.js" } }));

const launcher = (name: string): string => path.join(prefixOf(name), "bin", "make-docs");

function addCopy(name: string, version: string): string {
  const prefix = prefixOf(name);
  const folder = path.join(prefix, PACKAGE);
  for (const part of [path.join(folder, "dist"), path.join(prefix, "bin"), path.join(prefix, "lib", "node_modules", "npm", "bin")]) mkdirSync(part, { recursive: true });
  setVersion(folder, version);
  for (const file of [path.join(folder, "dist", "index.js"), path.join(prefix, "bin", "node"), path.join(prefix, "lib", "node_modules", "npm", "bin", "npm-cli.js")]) writeFileSync(file, "");
  symlinkSync(path.join("..", PACKAGE, "dist", "index.js"), launcher(name));
  return folder;
}

/** npm and the copies of the test. A real program never starts. */
const run: RunProgram = async (_file, args) => {
  const ok = (stdout = ""): ProgramResult => ({ exitCode: 0, stdout, stderr: "" });
  if (args.includes("install")) {
    const prefix = args[args.indexOf("--prefix") + 1]!;
    const version = args.at(-1)!.split("@").at(-1)!;
    const folder = path.join(prefix, PACKAGE);
    calls.push([...args]);
    const special = npm[path.basename(prefix)];
    if (special) return { ...ok(), ...special(folder, version) };
    setVersion(folder, version);
    return ok();
  }
  const folder = path.dirname(path.dirname(args[0]!));
  if (existsSync(path.join(folder, "says"))) return ok(`${readFileSync(path.join(folder, "says"), "utf8")}\n`);
  if (existsSync(path.join(folder, "broken"))) return { exitCode: 1, stdout: "", stderr: "broken" };
  return ok(`${(JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")) as { version: string }).version}\n`);
};

function withDb<T>(fn: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(path.join(store, "store.db"));
  registerStoreWriteGuard(db as never);
  try { return fn(db); } finally { db.close(); }
}

function makeStore(schema: 6 | 9 | 10 | 11): void {
  mkdirSync(store);
  withDb((db) => {
    for (const migration of STORE_MIGRATIONS.filter((entry) => entry.version <= schema)) for (const sql of migration.statements) db.exec(sql);
    db.exec(`PRAGMA user_version=${schema}`);
  });
}

const toolRows = (): { status: string; pid: number; operation_id: string; metadata: Record<string, unknown> }[] =>
  withDb((db) => (db.prepare("SELECT * FROM tool_operations ORDER BY started_at, operation_id").all() as { status: string; pid: number; operation_id: string; metadata_json: string }[]).map((row) => ({ ...row, metadata: JSON.parse(row.metadata_json) as Record<string, unknown> })));
const schema = (): number => withDb((db) => Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version));
const deadProcess = (): number => spawnSync(process.execPath, ["-e", ""]).pid;

const records = { managerWorks: () => false };
const plan = () => buildUpdatePlan({ scope, storeRoot: store, currentFolder: root, runningScript: "", toolRecords: records });
const approve = async (): Promise<ApprovedPlan> => ({ plan: await plan(), storeRoot: store, approvedAt: "2026-12-15T00:00:00Z" });

function addLock(options: { pid: number; host?: string; stepPath?: string }): void {
  const project = path.join(root, "project");
  mkdirSync(project, { recursive: true });
  withDb((db) => {
    db.prepare("INSERT INTO installation_checkouts (checkout_id, project_id, root_path, root_path_key, created_at) VALUES ('c','p',?,?,'2026-12-15')").run(project, project);
    db.prepare("INSERT INTO installation_operations (operation_id,checkout_id,operation,status,created_at) VALUES ('o','c','setup','pending','2026-12-15')").run();
    db.prepare("INSERT INTO installation_steps VALUES ('o',1,?,'{\"kind\":\"missing\"}','{\"kind\":\"missing\"}',1)").run(options.stepPath ?? "AGENTS.md");
    db.prepare("INSERT INTO installation_locks VALUES (?,?,?,?,?)").run(project, "t", options.pid, options.host ?? HOST, "2026-12-15");
  });
}

beforeEach(() => {
  root = createTempDir("make-docs-w38-p2-");
  store = path.join(root, "store");
  mkdirSync(path.join(root, "home"));
  npm = {};
  calls = [];
  scope = createSearchScope({ env: { MAKE_DOCS_UPDATE_SEARCH_LIMIT: root, PATH: path.join(prefixOf("v24.1.0"), "bin") }, home: path.join(root, "home"), platform: "linux" });
});
afterEach(() => { vi.unstubAllEnvs(); cleanupTempDir(root); });

describe.skipIf(process.platform === "win32")("W38 R0 P2: copies of the tool", () => {
  test.each([9, 10, 11] as const)("schema %i: the intent is saved before npm, and the result after it", async (version) => {
    makeStore(version);
    const folder = addCopy("v24.1.0", "2.1.2");
    let during: ReturnType<typeof toolRows> = [];
    npm["v24.1.0"] = (place, target) => { during = toolRows(); setVersion(place, target); return {}; };
    const results = await applyCopies(await approve(), { scope, run } as never);

    expect(during).toMatchObject([{ status: "pending", pid: process.pid, metadata: { manager: "npm", folder: expect.stringContaining(PACKAGE), versionBefore: "2.1.2", targetVersion: VERSION } }]);
    expect(during[0]!.metadata.program).toContain(path.join("v24.1.0", "lib", "node_modules", "npm", "bin", "npm-cli.js"));
    expect(toolRows()).toMatchObject([{ status: "completed", metadata: { exitCode: 0, versionAfter: VERSION } }]);
    expect(schema()).toBe(version);
    expect(results).toMatchObject([{ result: "updated", versionNow: VERSION }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(expect.arrayContaining(["--prefix", path.resolve(folder, "../../../.."), `@brucewaynedecoy/make-docs@${VERSION}`]));
  });

  test("no Store: no record and no Store are made, and the copy is updated", async () => {
    addCopy("v24.1.0", "2.1.2");
    expect(await applyCopies(await approve(), { scope, run } as never)).toMatchObject([{ result: "updated" }]);
    expect(existsSync(store)).toBe(false);
  });

  test("a failed copy is named with its command, and the next copy still runs", async () => {
    makeStore(11);
    addCopy("v24.1.0", "2.1.2");
    addCopy("v24.2.0", "2.1.2");
    npm["v24.1.0"] = () => ({ exitCode: 7, stderr: "npm error code EACCES\nnpm error Your folder refused it." });
    const results = await applyCopies(await approve(), { scope, run } as never);
    expect(results).toMatchObject([{ result: "failed", versionNow: "2.1.2", reason: expect.stringContaining("exit code 7"), nextAction: expect.stringContaining("npm install --global --prefix .") }, { result: "updated" }]);
    expect(toolRows().map((row) => row.status).sort()).toEqual(["completed", "failed"]);
  });

  test("a killed npm and a copy that does not answer: the record stays open, and npm never runs again", async () => {
    makeStore(11);
    const folder = addCopy("v24.1.0", "2.1.2");
    addCopy("v24.2.0", "2.1.2");
    npm["v24.1.0"] = (place) => { writeFileSync(path.join(place, "broken"), ""); return { exitCode: null }; };
    expect(await applyCopies(await approve(), { scope, run } as never)).toMatchObject([{ result: "unknown" }, { result: "not-run" }]);
    expect(toolRows()).toMatchObject([{ status: "pending" }]);

    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(deadProcess()));
    // The files still say 2.1.2, and the plan may not start the copy. So only the Yes shows that it is broken.
    const next = await approve();
    expect(next.plan.store.blockers).toEqual([]);
    expect(next.plan.toolRecords).toMatchObject([{ result: "unchanged", versionInFiles: "2.1.2" }]);
    const rows = toolRows();
    expect(await applyCopies(next, { scope, run } as never)).toMatchObject([
      { result: "unknown", versionNow: null, reason: expect.stringContaining("does not answer"), nextAction: expect.stringContaining("npm install --global") },
      { result: "not-run" },
    ]);
    expect(toolRows()).toEqual(rows);
    expect(calls).toHaveLength(1);

    // The person ran the command. Now the copy answers with the target version.
    setVersion(folder, VERSION);
    spawnSync("rm", [path.join(folder, "broken")]);
    const last = await approve();
    expect(last.plan.toolRecords).toMatchObject([{ result: "finished", versionInFiles: VERSION }]);
    expect(await applyCopies(last, { scope, run } as never)).toMatchObject([{ result: "current" }, { result: "updated" }]);
    expect(toolRows().map((row) => row.status)).toEqual(["completed", "completed"]);
    expect(calls).toHaveLength(2);
  });

  test("files that give no version stop the run before the question", async () => {
    makeStore(11);
    const folder = addCopy("v24.1.0", "2.1.2");
    npm["v24.1.0"] = (place) => { writeFileSync(path.join(place, "broken"), ""); return { exitCode: null }; };
    await applyCopies(await approve(), { scope, run } as never);
    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(deadProcess()));
    spawnSync("rm", [path.join(folder, "package.json")]);
    expect((await plan()).store.blockers).toMatchObject([{ kind: "tool-update", text: expect.stringContaining("Its files give no version"), nextAction: expect.stringContaining("npm install --global") }]);
  });

  test("schema 6: a copy that does not answer after the Yes stops npm for every copy", async () => {
    makeStore(6);
    for (const name of ["v24.1.0", "v24.2.0"]) addCopy(name, "2.1.2");
    writeFileSync(path.join(prefixOf("v24.1.0"), PACKAGE, "broken"), "");
    const approved = await approve();
    expect(approved.plan.store.blockers).toEqual([]);
    expect(await applyCopies(approved, { scope, run } as never)).toMatchObject([{ result: "unknown" }, { result: "not-run" }]);
    expect(calls).toEqual([]);
  });

  test.each([["after npm finished", VERSION, "finished", "completed", 0], ["before npm changed a file", "2.1.2", "unchanged", "failed", 1]])("a stop %s", async (_name, now, result, status, runs) => {
    makeStore(9);
    const folder = addCopy("v24.1.0", "2.1.2");
    npm["v24.1.0"] = () => { throw new Error("the process ended here"); };
    await expect(applyCopies(await approve(), { scope, run } as never)).rejects.toThrow("ended here");
    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(deadProcess()));
    setVersion(folder, now);
    npm = {};
    calls = [];

    const approved = await approve();
    expect(approved.plan.store.blockers).toEqual([]);
    expect(approved.plan.toolRecords).toMatchObject([{ result, versionInFiles: now }]);
    expect(toolRows()[0]!.status).toBe("pending");
    await applyCopies(approved, { scope, run } as never);
    expect(toolRows().some((row) => row.status === status && row.metadata.versionBefore === "2.1.2")).toBe(true);
    expect(toolRows().every((row) => row.status !== "pending")).toBe(true);
    expect(calls).toHaveLength(runs);
  });

  test("before the Yes no copy starts: --json, --dry-run, the screen, and No (R-UPDATE-2)", async () => {
    makeStore(11);
    const folder = addCopy("v24.1.0", "2.1.2");
    npm["v24.1.0"] = () => { throw new Error("the process ended here"); };
    await expect(applyCopies(await approve(), { scope, run } as never)).rejects.toThrow("ended here");
    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(deadProcess()));
    // A real program: each start of this copy leaves a file.
    const mark = path.join(root, "started");
    writeFileSync(path.join(folder, "dist", "index.js"), `require("node:fs").writeFileSync(${JSON.stringify(mark)}, ""); console.log("2.1.2");\n`);
    spawnSync("rm", [path.join(prefixOf("v24.1.0"), "bin", "node")]);
    const build = { scope, storeRoot: store, currentFolder: root, runningScript: "", toolRecords: records, write: () => {} };
    expect(await runUpdatePlanCommand({ ...build, dryRun: false, json: true })).toBe(2);
    expect(await runUpdatePlanCommand({ ...build, dryRun: true, json: false })).toBe(0);
    expect(await runUpdateCommand({ ...build, terminal: false })).toBe(2);
    expect(await runUpdateCommand({ ...build, terminal: true, ask: async () => false, handover: { run: async () => ({ exitCode: 1, stdout: "", stderr: "" }) } })).toBe(1);
    expect(existsSync(mark)).toBe(false);
    npm = {};
    const real: RunProgram = (file, args, options) => args.includes("install") ? run(file, args, options) : runProgram(file, args, options);
    await applyCopies(await approve(), { scope, run: real } as never);
    expect(existsSync(mark)).toBe(true);
  });

  test("the plan loads no code that starts a copy", () => {
    const source = path.resolve(import.meta.dirname, "../src");
    const seen = new Set<string>();
    const visit = (file: string): void => {
      if (seen.has(file)) return;
      seen.add(file);
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/^(?:import|export)(?! type\b)[^;]*?["'](\.[^"']+)["'];|\bimport\(\s*["'](\.[^"']+)["']\s*\)/gm)) {
        const target = path.resolve(path.dirname(file), match[1] ?? match[2]!);
        const found = [`${target}.ts`, path.join(target, "index.ts"), target].find((entry) => /\.ts$/.test(entry) && existsSync(entry));
        if (found) visit(found);
      }
    };
    visit(path.join(source, "self/update/plan.ts"));
    const loaded = [...seen].map((file) => path.relative(source, file).split(path.sep).join("/"));
    expect(loaded).toContain("self/update/manager-command.ts");
    expect(loaded.filter((file) => /^self\/update\/(?:programs|apply|handover|command)/.test(file))).toEqual([]);
  });

  test("a program that is stopped is the leader of its own group, and an ended one gets no signal", async () => {
    const mark = path.join(root, "child");
    const script = `const c = require("node:child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" }); require("node:fs").writeFileSync(process.argv[1], JSON.stringify({ pid: process.pid, child: c.pid })); setInterval(() => {}, 1000);`;
    const ended = runProgram(process.execPath, ["-e", script, mark], { timeoutMs: 3_000 });
    const facts = await vi.waitFor(() => JSON.parse(readFileSync(mark, "utf8")) as { pid: number; child: number }, { timeout: 2_500 });
    // Only the leader gives its number to a group, so a signal to this group proves it.
    expect(process.kill(-facts.pid, 0)).toBe(true);
    expect(() => process.kill(-facts.child, 0)).toThrow("ESRCH");
    expect(await ended).toMatchObject({ exitCode: null });
    const lives = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };
    await vi.waitFor(() => expect([facts.pid, facts.child].filter(lives)).toEqual([]));

    const signal = vi.fn((): true => true);
    for (const state of [{ exitCode: 0, signalCode: null }, { exitCode: null, signalCode: "SIGTERM" as const }, { pid: undefined, exitCode: null, signalCode: null }]) stopProgram({ pid: 4242, kill: () => true, ...state }, "linux", signal);
    expect(signal).not.toHaveBeenCalled();
    stopProgram({ pid: 4242, kill: () => true, exitCode: null, signalCode: null }, "linux", signal);
    expect(signal).toHaveBeenCalledExactlyOnceWith(-4242, "SIGKILL");
  });

  test("only a run that installs or removes Make Docs counts as a working package manager", () => {
    expect(packageManagerWorks(["npm install @brucewaynedecoy/make-docs@2.2.2"])).toBe(true);
    expect(packageManagerWorks(["pnpm -g --silent add @brucewaynedecoy/make-docs"])).toBe(true);
    expect(packageManagerWorks(["bun --global remove @brucewaynedecoy/make-docs"])).toBe(true);
    expect(packageManagerWorks(["npm --silent view @brucewaynedecoy/make-docs"])).toBe(false);
    expect(packageManagerWorks(["/n/node /n/npm-cli.js install --global --prefix /a b/c @brucewaynedecoy/make-docs@2.2.2"])).toBe(true);
    expect(packageManagerWorks(["npm exec @brucewaynedecoy/make-docs@latest update", "npm install left-pad", "node /x/make-docs mcp"])).toBe(false);
    expect(packageManagerWorks(null)).toBeNull();
  });
});

describe.skipIf(process.platform === "win32")("W38 R0 P2: what changed or disagrees after the screen", () => {
  const steps = (approved: ApprovedPlan) => applyUpdate(approved, () => {}, {
    copies: (value, options) => applyCopies(value, { ...options, scope, run } as never), store: applyStore, projects: async () => [],
  });
  const stopInNpm = async (): Promise<void> => {
    npm["v24.1.0"] = () => { throw new Error("the process ended here"); };
    await expect(applyCopies(await approve(), { scope, run } as never)).rejects.toThrow("ended here");
    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(deadProcess()));
    npm = {};
    calls = [];
  };
  const addMachineSetup = (pid: number, host = HOST): void => withDb((db) => { db.prepare("INSERT INTO tool_operations (operation_id,operation,status,pid,hostname,metadata_json,started_at,finished_at) VALUES ('m','setup.system.harness','pending',?,?,'{}','2026-12-15',NULL)").run(pid, host); });

  test.each([
    ["is gone", () => rmSync(store, { recursive: true }), "The Store is not there any more."],
    ["is another one", () => { renameSync(store, `${store}-away`); makeStore(9); }, "Another Store is in the Store folder now."],
    ["has another schema", async (approved: ApprovedPlan) => { await applyStore(approved, []); }, "The Store has schema 11 now, and the screen showed schema 9."],
  ] as [string, (approved: ApprovedPlan) => unknown, string][])("a Store that %s after the screen stops the run before npm", async (_name, change, text) => {
    makeStore(9);
    addCopy("v24.1.0", "2.1.2");
    const approved = await approve();
    await change(approved);
    const again = await readBlockersAgain(approved.plan, store);
    expect(again).toMatchObject([{ kind: "store-changed", text }]);
    const outcome = await steps(approved);
    expect(outcome.copies).toMatchObject([{ result: "not-run" }]);
    expect(outcome.store).toMatchObject({ result: "failed" });
    expect(calls).toEqual([]);
  });

  test("a Store that goes away between two copies stops the second one", async () => {
    makeStore(11);
    for (const name of ["v24.1.0", "v24.2.0"]) addCopy(name, "2.1.2");
    const approved = await approve();
    npm["v24.1.0"] = (folder, version) => { setVersion(folder, version); renameSync(store, `${store}-away`); return {}; };
    const outcome = await steps(approved);
    expect(outcome.copies.map((entry) => entry.result)).toEqual(["updated", "not-run"]);
    expect(outcome.store.result).toBe("failed");
    expect(calls).toHaveLength(1);
    expect(existsSync(store)).toBe(false);
  });

  test.each([
    ["npm", 'npm install --global --prefix . "@brucewaynedecoy/make-docs@2.1.2"'],
    ["homebrew", "If Homebrew offers 2.1.2, run `brew upgrade make-docs`"],
    ["pnpm", 'pnpm add --global "@brucewaynedecoy/make-docs@2.1.2"'],
    ["bun", 'bun add --global "@brucewaynedecoy/make-docs@2.1.2"'],
    ["volta", 'volta install "@brucewaynedecoy/make-docs@2.1.2"'],
    ["project", 'install "@brucewaynedecoy/make-docs@2.1.2" with the project\'s package manager'],
    ["link", "Leave the source link in place."],
    ["unknown", "put its bin folder first on PATH"],
  ] as const)("schema 9: stopped setup with 2.0.5 uses the exact reader for %s", async (owner, instruction) => {
    makeStore(9);
    addCopy("v24.1.0", "2.0.5");
    addMachineSetup(deadProcess());
    const review = await plan();
    const first = review.copies.find((copy) => copy.onPath !== null)!;
    expect(first.version).toBe("2.0.5");
    // Recheck uses the approved inventory. Vary only ownership to isolate the recovery decision.
    const copies = review.copies.map((copy) => copy === first ? { ...copy, owner } : copy);
    const blockers = await readBlockersAgain({ ...review, copies }, store);
    const step = blockers.find((entry) => entry.kind === "setup-running")!.nextAction;
    expect(step).toContain(instruction);
    if (owner === "npm") {
      expect(step).toContain(prefixOf("v24.1.0"));
      expect(review.store.blockers).toMatchObject([{ nextAction: step }]);
    }
    if (["homebrew", "project", "link", "unknown"].includes(owner)) {
      expect(step).toContain('npm install --global "@brucewaynedecoy/make-docs@2.1.2"');
      expect(step).toContain("separate Node.js 24 or newer installation");
    }
    expect(step).toContain("Verify that `make-docs --version` prints 2.1.2. Then run `make-docs setup system`");
    expect(step).not.toMatch(/@latest|@2\.2\.|make-docs setup`/);
    expect(schema()).toBe(9);
    expect(toolRows()).toMatchObject([{ status: "pending" }]);
  });

  test.each(["v20.19.0", "v23.1.0"])("stopped setup leaves incompatible npm prefix %s alone", async (node) => {
    makeStore(9);
    addCopy(node, "2.0.5");
    scope = createSearchScope({ env: { MAKE_DOCS_UPDATE_SEARCH_LIMIT: root, PATH: path.join(prefixOf(node), "bin") }, home: path.join(root, "home"), platform: "linux" });
    addMachineSetup(deadProcess());
    const review = await plan();
    const step = review.store.blockers.find((entry) => entry.kind === "setup-running")!.nextAction;
    expect(step).toContain("Leave the Node.js");
    expect(step).toContain('npm install --global "@brucewaynedecoy/make-docs@2.1.2"');
    expect(step).toContain("separate Node.js 24 or newer installation");
    expect(step).toContain("put its bin folder first on PATH");
    expect(step).toContain("Verify that `make-docs --version` prints 2.1.2");
    expect(step).not.toMatch(/--prefix|admin rights|@latest/);
    expect(await readBlockersAgain(review, store)).toContainEqual(expect.objectContaining({ kind: "setup-running", nextAction: step }));
  });

  test("a locked compatible prefix requires admin rights for the pinned reader", async () => {
    makeStore(10);
    addCopy("v24.1.0", "2.1.2");
    scope.canWrite = () => false;
    addMachineSetup(deadProcess());
    const review = await plan();
    const step = review.store.blockers.find((entry) => entry.kind === "setup-running")!.nextAction;
    expect(step).toContain('In a terminal with admin rights, go to the npm folder and run `npm install --global --prefix . "@brucewaynedecoy/make-docs@2.2.2"`');
    expect(step).toContain(prefixOf("v24.1.0"));
    expect(step).toContain("Verify that `make-docs --version` prints 2.2.2");
  });

  test("the 2.2.3 planner repairs a stopped schema 10 setup with a schema 10 reader", async () => {
    makeStore(10);
    addCopy("v24.1.0", "2.1.2");
    addMachineSetup(deadProcess());
    const meta = { ...readPackageMeta(), version: "2.2.3" };
    const mock = vi.spyOn(utils, "readPackageMeta").mockReturnValue(meta);
    try {
      const result = await plan();
      expect(result.version).toBe("2.2.3");
      const step = "The first copy on PATH is too old for this Store. In the npm folder, run " +
        '`npm install --global --prefix . "@brucewaynedecoy/make-docs@2.2.2"`. Npm folder: ' +
        prefixOf("v24.1.0") + "\nVerify that `make-docs --version` prints 2.2.2. Then run `make-docs setup system` to finish or repair it. Then run this command again.";
      expect(result.store.blockers).toMatchObject([{ nextAction: step }]);
      expect(await readBlockersAgain(result, store)).toMatchObject([{ nextAction: step }]);
    } finally {
      mock.mockRestore();
    }
  });

  test.each([
    [6, "2.0.9", "Run `make-docs setup system` to finish or repair it."],
    [11, "2.2.3", "Run `make-docs setup system` to finish or repair it."],
    [11, "2.2.2", "The first copy on PATH is too old for this Store."],
    [9, "2.1.2", "Run `make-docs setup system` to finish or repair it."],
    [9, "2.2.0", "Run `make-docs setup` in the folder of one of your projects."],
    [10, "2.2.0", "Run `make-docs setup system` to finish or repair it."],
    [10, "2.1.2", "The first copy on PATH is too old for this Store."],
  ] as const)("schema %i, first copy %s: a stopped setup of the agent tools stops the run with a step for that state", async (version, copy, step) => {
    makeStore(version);
    addCopy("v24.1.0", copy);
    if (version === 11) addCopy("v24.2.0", "2.1.2");
    const approved = await approve();
    addMachineSetup(deadProcess());
    expect((await plan()).store.blockers).toMatchObject([{ kind: "setup-running", text: expect.stringContaining("agent tools stopped"), nextAction: expect.stringContaining(step) }]);
    expect(await readBlockersAgain(approved.plan, store)).toMatchObject([{ kind: "setup-running" }]);
    if (version === 9) expect(await applyStore(approved, [])).toMatchObject({ result: "blocked", schemaVersion: 9 });
    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(process.pid));
    expect((await plan()).store.blockers).toMatchObject([{ text: "A setup of the agent tools runs now.", nextAction: expect.stringContaining("Let that setup finish") }]);
  });

  test("a stopped copy in a folder that PATH lost comes back as work", async () => {
    makeStore(9);
    addCopy("v24.1.0", "2.1.2");
    const custom = path.join(root, "custom");
    renameSync(prefixOf("v24.1.0"), custom);
    scope = createSearchScope({ env: { MAKE_DOCS_UPDATE_SEARCH_LIMIT: root, PATH: path.join(custom, "bin") }, home: path.join(root, "home"), platform: "linux" });
    npm.custom = () => { throw new Error("the process ended here"); };
    await expect(applyCopies(await approve(), { scope, run } as never)).rejects.toThrow("ended here");
    withDb((db) => db.prepare("UPDATE tool_operations SET pid=?").run(deadProcess()));
    npm = {};
    calls = [];
    scope = createSearchScope({ env: { MAKE_DOCS_UPDATE_SEARCH_LIMIT: root, PATH: path.join(root, "home") }, home: path.join(root, "home"), platform: "linux" });
    const approved = await approve();
    expect(approved.plan.copies).toMatchObject([{ packageRoot: path.join(custom, PACKAGE), action: "update" }]);
    const outcome = await steps(approved);
    expect(outcome).toMatchObject({ copies: [{ result: "updated", versionNow: VERSION }], store: { result: "converted" } });
    expect(calls).toHaveLength(1);
  });

  test("a new package with no command file is work, and npm that leaves it out is a failure", async () => {
    makeStore(9);
    addCopy("v24.1.0", VERSION);
    rmSync(launcher("v24.1.0"));
    const approved = await approve();
    expect(approved.plan.copies).toMatchObject([{ action: "update", version: VERSION, reason: expect.stringContaining("no working command file") }]);
    expect(await steps(approved)).toMatchObject({ copies: [{ result: "failed", reason: expect.stringContaining("command file") }], store: { result: "blocked" } });
    expect(schema()).toBe(9);
    npm["v24.1.0"] = () => { symlinkSync(path.join("..", PACKAGE, "dist", "index.js"), launcher("v24.1.0")); return {}; };
    expect(await steps(await approve())).toMatchObject({ copies: [{ result: "updated" }], store: { result: "converted" } });
  });

  test("a command file that starts another program is named, and nothing runs", async () => {
    makeStore(9);
    addCopy("v24.1.0", "2.1.2");
    rmSync(launcher("v24.1.0"));
    writeFileSync(launcher("v24.1.0"), "#!/bin/sh\n");
    const now = await plan();
    expect(now.copies[0]).toMatchObject({ action: "named-only", nextAction: expect.stringContaining("Move the file") });
    expect(now.store.blockers).toMatchObject([{ kind: "old-copy" }]);
  });

  test.each([["no Store", null], ["schema 9", 9]] as const)("%s: a broken copy with the new version in its files does not count as done", async (_name, version) => {
    if (version) makeStore(version);
    const folder = addCopy("v24.1.0", VERSION);
    addCopy("v24.2.0", "2.1.2");
    writeFileSync(path.join(folder, "broken"), "");
    const outcome = await steps(await approve());
    expect(outcome.copies).toMatchObject([{ result: "failed", versionNow: null, reason: expect.stringContaining("the copy does not answer"), nextAction: expect.stringContaining(`@${VERSION}`) }, { result: "updated" }]);
    expect(outcomeExitCode(outcome)).toBe(1);
    if (version) expect(outcome.store.result).toBe("blocked");
  });

  test("a copy that prints a newer version than its files never gets an older one", async () => {
    makeStore(9);
    const folder = addCopy("v24.1.0", "2.1.2");
    writeFileSync(path.join(folder, "says"), "99.0.0");
    const outcome = await steps(await approve());
    expect(calls).toEqual([]);
    expect(outcome.copies).toMatchObject([{ result: "failed", versionNow: "99.0.0", reason: expect.stringContaining("Its files say 2.1.2, and the copy says 99.0.0"), nextAction: expect.stringContaining("@99.0.0") }]);
    // What it really prints can open the new Store.
    expect(outcome.store.result).toBe("converted");
  });

  test("the repair command of a stopped run never names a version below the saved target", async () => {
    makeStore(11);
    const folder = addCopy("v24.1.0", "2.1.2");
    await stopInNpm();
    withDb((db) => db.prepare("UPDATE tool_operations SET metadata_json=json_set(metadata_json, '$.targetVersion', '99.0.0')").run());
    setVersion(folder, "2.1.0");
    expect((await plan()).store.blockers).toMatchObject([{ kind: "tool-update", nextAction: expect.stringContaining("@99.0.0") }]);
    setVersion(folder, "99.0.0");
    writeFileSync(path.join(folder, "broken"), "");
    expect((await steps(await approve())).copies).toMatchObject([{ result: "unknown", nextAction: expect.stringContaining("@99.0.0") }]);
  });

  test("a newer program behind a missing command file never gets an older version", async () => {
    makeStore(9);
    const folder = addCopy("v24.1.0", "2.1.2");
    rmSync(launcher("v24.1.0"));
    writeFileSync(path.join(folder, "says"), "99.0.0");
    const outcome = await steps(await approve());
    expect(calls).toEqual([]);
    expect(outcome.copies).toMatchObject([{ result: "failed", versionNow: "99.0.0", nextAction: expect.stringContaining("@99.0.0") }]);
  });

  test("another Store that appears while a copy answers gets no result of a stopped run", async () => {
    makeStore(11);
    addCopy("v24.1.0", "2.1.2");
    await stopInNpm();
    const approved = await approve();
    const away = `${store}-away`;
    const slow: RunProgram = async (...call) => {
      if (!existsSync(away)) { cpSync(store, away, { recursive: true }); rmSync(store, { recursive: true }); cpSync(away, store, { recursive: true }); }
      return run(...call);
    };
    calls = [];
    const results = await applyCopies(approved, { scope, run: slow } as never);
    expect(results).toMatchObject([{ result: "not-run" }]);
    expect(calls).toEqual([]);
    expect(toolRows()).toMatchObject([{ status: "pending" }]);
  });

  test("a new Store file that gets the number of the deleted one is another Store", () => {
    const file = (birthtimeNs: bigint, ctimeNs: bigint) => storeFileIdentity({ dev: 1n, ino: 7n, birthtimeNs, ctimeNs } as BigIntStats);
    expect(isSameStoreFile(file(10n, 90n), file(10n, 50n))).toBe(true);
    expect(isSameStoreFile(file(60n, 90n), file(10n, 50n))).toBe(false);
    expect(isSameStoreFile(file(60n, 60n), file(10n, 50n))).toBe(false);
    // A disk without a creation time: the system gives the time of the last change, and each write moves it.
    expect(isSameStoreFile(file(90n, 90n), file(50n, 50n))).toBe(true);
    expect(isSameStoreFile(null, file(10n, 50n))).toBe(false);
  });

  test("a copy that only the person can update gets the saved newer version in its step", async () => {
    makeStore(11);
    addCopy("v24.1.0", "2.1.2");
    await stopInNpm();
    withDb((db) => db.prepare("UPDATE tool_operations SET metadata_json=json_set(metadata_json, '$.targetVersion', '99.0.0')").run());
    rmSync(path.join(prefixOf("v24.1.0"), "lib", "node_modules", "npm"), { recursive: true });
    expect((await plan()).copies).toMatchObject([{ action: "named-only", nextAction: expect.stringContaining("@99.0.0") }]);
  });

  test("the end screen shows what the change of the Store did", async () => {
    makeStore(9);
    const outcome = await steps(await approve());
    const text = renderEnd(outcome);
    expect(text).toContain(`Checksum: ${outcome.store.change!.backupDigest}`);
    expect(outcome.store.change!.backupDigest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(text).toContain("0 saved work results have the new format.");
    expect(text).toContain("cannot come back");
  });
});

describe.skipIf(process.platform === "win32")("W38 R0 P2: the Store", () => {
  test.each([[9, "2.1.2"], [10, "2.2.2"]] as const)("schema %i: a running assignment without a claim blocks setup and update", async (version, reader) => {
    makeStore(version);
    const approved = await approve();
    const now = new Date().toISOString();
    withDb((db) => {
      db.exec("INSERT INTO factory_workflow_bindings VALUES ('p','flow','{}','git',NULL,'person',NULL,'[]',NULL,'draft',1)");
      db.prepare(`INSERT INTO factory_assignments
        (assignment_id,project_id,workflow_name,checkout_id,unit_store_id,role,part_label,tool_id,task_handle,run_id,status,
         checked_at,round_count,plan_revision,plan_digest,history_json,entry_version)
        VALUES ('fa-test00001','p','flow','checkout','wu-test00001','builder','part','tool','task','run','running',?,1,1,?,'[{}]',7)`)
        .run(now, "a".repeat(64));
    });
    const state = () => withDb((db) => ({
      assignments: db.prepare("SELECT * FROM factory_assignments").all(),
      claims: db.prepare("SELECT * FROM work_claims").all(),
      journal: db.prepare("SELECT * FROM store_schema_journal").all(),
    }));
    const before = state();
    const review = await plan();
    const step = review.store.blockers.find((entry) => entry.kind === "agent-work")!.nextAction;
    const commands = [...step.matchAll(/`(npx [^`]+)`/g)].map((match) => match[1]!);
    expect(commands).toHaveLength(12);
    for (const command of commands) {
      expect(command).not.toMatch(/['<>]/);
      expect(command.startsWith(`npx -y "@brucewaynedecoy/make-docs@${reader}" `)).toBe(true);
      expect(command.endsWith(" --json")).toBe(true);
    }
    expect(commands[0]).toContain("work status --json");
    expect(commands[1]).toContain("factory assignment list --json");
    expect(commands[2]).toContain("work next --level LEVEL");
    expect(commands[3]).toContain("work sync --json");
    expect(step).toContain("coordinate in doneByFallback");
    expect(step).toContain("all-tasks-checked, claim refuses unit-closed");
    expect(step).toContain("wave, revision, phase, stage");
    expect(step).toContain("stage in waiting with ancestor-closed");
    expect(step).toContain("--level phase");
    expect(step).toContain("sync.imported to list the phase sourcePath");
    expect(step).toContain("same stage and parent by storeId, coordinate and sourcePath");
    expect(step).toContain("Keep the original assignment");
    expect(step).toContain("Claim the stage, never its parent");
    expect(step).toContain("explicit permission to reopen");
    expect(step).toContain("no repo copy, stop");
    expect(step).toContain("missing or ambiguous, stop");
    expect(step).toContain('top-level status: "active" in YAML front matter');
    expect(step).toContain("same storeId and coordinate in ready or waiting");
    expect(step).toContain("work next shows no claim");
    expect(step).toContain("owner confirms fallback is still correct and nothing else changed");
    expect(step).toContain("remove only your temporary status");
    expect(step).toContain("verify the same phase in doneByFallback");
    expect(step).toContain("select an entry with status running for this checkoutId");
    expect(step).toContain("Keep the original running assignment’s history");
    for (const outcome of ["failed with tool-failed", "cancelled with stopped-by-person"]) {
      expect(step).toContain(outcome);
    }
    const verify = `npx -y "@brucewaynedecoy/make-docs@${reader}" factory assignment list --all --json`;
    expect([commands[8], commands[10], commands[11]]).toEqual([verify, verify, verify]);
    const [beforeCheck, saved, released, restored] = step.split(verify);
    expect(beforeCheck).toContain("When the save result is updated");
    expect(saved).toContain("default list omits failed and cancelled");
    expect(saved).toContain("match the original assignmentId and require status to equal STATUS");
    expect(saved).toContain("original entries in order followed by the new entry with status STATUS and reason REASON");
    expect(saved).toContain("only the newest 20 entries");
    expect(saved).toContain("After release or verified expiry");
    expect(released).toContain("verify the same phase in doneByFallback");
    for (const check of [released, restored]) {
      expect(check).toContain("original assignmentId, saved status and unchanged saved history");
    }
    expect(commands[4]).toContain('--takeover-from "OLD_CLAIMANT" --handle SEEN');
    expect(commands[5]).toContain('work release "UNIT" --expected-version UNIT_REVISION --handle no-handle');
    expect(commands[6]).toContain('work claim "UNIT" --claimant "YOUR_NAME" --expected-version UNIT_REVISION --json');
    expect(commands[7]).toContain('factory assignment save "ASSIGNMENT_ID" --target-root . --expected-version ASSIGNMENT_VERSION --claim-id "CLAIM_ID"');
    expect(commands[7]).toContain("--status STATUS --reason REASON");
    expect(commands[7]!.includes("--request-id")).toBe(version === 10);
    expect(commands[9]).toContain('work release "UNIT" --expected-version UNIT_REVISION --claim-id "CLAIM_ID"');
    expect(step).toContain("assignmentId (ASSIGNMENT_ID), version (ASSIGNMENT_VERSION)");
    expect(step).toContain("Only the live claim holder");
    expect(step).toContain("Stop if it is active or you cannot tell");
    expect(step).toContain("verified outcome");
    expect(step).toContain("claimId private");
    expect(renderBlocked(review)).toContain(step);
    expect(await readBlockersAgain(approved.plan, store)).toMatchObject([{ kind: "agent-work", nextAction: step }]);
    expect(await applyStore(approved, [])).toMatchObject({ result: "blocked", schemaVersion: version });
    expect(() => migrateStoreDatabaseAtCheckpoint9(store, {
      receiptId: `sha256:${"a".repeat(64)}`, checkpoint: 9, projectRootDigest: "0".repeat(64),
      snapshotId: `sha256:${"b".repeat(64)}`, committedAt: now, receiptJson: "{}",
    })).toThrow(step);
    expect(schema()).toBe(version);
    expect(state()).toEqual(before);
  });

  test.each([[9, "2.1.2"], [10, "2.2.2"], [11, VERSION === "2.2.2" ? "2.2.3" : VERSION]] as const)("schema %i: stopped setup outside the project uses reader %s", async (version, reader) => {
    makeStore(version);
    addCopy("v24.1.0", "2.1.2");
    addLock({ pid: deadProcess(), stepPath: path.join(root, "skills", "SKILL.md") });
    const review = await plan();
    expect(review.store.blockers[0].nextAction).toContain(`npx -y "@brucewaynedecoy/make-docs@${reader}" project state status`);
    if (version < 11) expect(renderPlan(review)).toContain("before 2.2.3");
  });

  test("schema 9: a setup lock that is proven dead does not stop the change, and it stays", async () => {
    makeStore(9);
    addLock({ pid: deadProcess() });
    const approved = await approve();
    expect(approved.plan.store.blockers).toEqual([]);
    const result = await applyStore(approved, []);
    expect(result).toMatchObject({ result: "converted", schemaVersion: 11, backupPath: expect.stringContaining("store.db.") });
    expect(existsSync(result.backupPath!)).toBe(true);
    expect(withDb((db) => [db.prepare("SELECT count(*) AS n FROM installation_locks").get(), db.prepare("SELECT status FROM installation_operations").get()])).toMatchObject([{ n: 1 }, { status: "pending" }]);
  });

  test.each([
    ["a live process", { pid: process.pid }],
    ["another computer", { pid: 1, host: "another-computer.invalid" }],
    ["files outside the project", { pid: 0, stepPath: "/somewhere/skills/SKILL.md" }],
  ])("schema 9: a lock of %s stops the run before the question, and the change refuses it too", async (_name, lock) => {
    makeStore(9);
    const approved = await approve();
    addLock({ ...lock, pid: lock.pid || deadProcess() });
    expect((await plan()).store.blockers).toMatchObject([{ kind: "setup-running" }]);
    expect(await applyStore(approved, [])).toMatchObject({ result: "blocked", schemaVersion: 9 });
    expect(schema()).toBe(9);
  });

  test("a Store file with a second name stops the run, and the step on the screen works", async () => {
    makeStore(9);
    const file = path.join(store, "store.db");
    const other = path.join(root, "other.db");
    linkSync(file, other);
    const before = readFileSync(other);
    expect((await plan()).store.blockers).toMatchObject([{ kind: "hard-link", text: expect.stringContaining("store.db"), nextAction: expect.stringContaining("copy each of these files") }]);
    copyFileSync(file, `${file}.copy`);
    rmSync(file);
    renameSync(`${file}.copy`, file);
    const approved = await approve();
    expect(approved.plan.store.blockers).toEqual([]);
    linkSync(file, path.join(root, "again.db"));
    expect(await readBlockersAgain(approved.plan, store)).toMatchObject([{ kind: "hard-link" }]);
    rmSync(path.join(root, "again.db"));
    expect(await applyStore(approved, [])).toMatchObject({ result: "converted" });
    expect(readFileSync(other)).toEqual(before);
  });

  test("a copy that stays too old keeps the Store and the projects as they are", async () => {
    makeStore(9);
    addCopy("v24.1.0", "2.1.2");
    npm["v24.1.0"] = () => ({ exitCode: 1 });
    const outcome = await applyUpdate(await approve(), () => {}, { copies: (approved, options) => applyCopies(approved, { ...options, scope, run } as never), store: applyStore, projects: async () => { throw new Error("no project may run"); } });
    expect(outcome.store).toMatchObject({ result: "blocked", reason: expect.stringContaining("is still version 2.1.2") });
    expect(schema()).toBe(9);
    expect(outcomeExitCode(outcome)).toBe(1);
  });
});

describe("W38 R0 P2: the handover", () => {
  const answer = (latest: string | null): RunProgram => async (_file, args) => {
    if (args.includes("view")) return latest === null ? { exitCode: 1, stdout: "", stderr: "" } : { exitCode: 0, stdout: JSON.stringify(latest), stderr: "" };
    return { exitCode: 0, stdout: `${latest}\n`, stderr: "" };
  };
  const hand = async (latest: string | null, env: NodeJS.ProcessEnv = {}) => {
    const started: { args: readonly string[]; env: NodeJS.ProcessEnv }[] = [];
    let text = "";
    const code = await handOverToNewerVersion({
      version: "2.2.2", scope: createSearchScope({ env: { PATH: process.env.PATH, ...env }, home: root }), args: ["--target", "/p"], write: (part) => { text += part; },
      run: answer(latest), start: async (_file, args, next) => { started.push({ args, env: next }); return 5; },
    });
    return { code, started, text };
  };

  test("a newer stable version starts one time, with the exact version and the same options", async () => {
    const { code, started } = await hand("2.2.3");
    expect(code).toBe(5);
    expect(started).toHaveLength(1);
    expect(started[0]!.args).toEqual(expect.arrayContaining(["exec", "--yes", "--package=@brucewaynedecoy/make-docs@2.2.3"]));
    expect(started[0]!.args.slice(-4)).toEqual(["make-docs", "update", "--target", "/p"]);
    expect((await hand("2.2.4", { [HANDOVER_ENV]: started[0]!.env[HANDOVER_ENV] })).code).toBeNull();
  });

  test.each([["the same version", "2.2.2"], ["a lower version", "2.2.1"], ["a preview", "2.3.0-beta.1"]])("%s never takes over", async (_name, latest) => {
    expect(await hand(latest)).toMatchObject({ code: null, started: [] });
  });

  test("no answer from npm: it says so and continues", async () => {
    expect(await hand(null)).toMatchObject({ code: null, started: [], text: expect.stringContaining("npm did not answer") });
  });
});

describe.skipIf(process.platform === "win32")("W38 R0 P2: the command", () => {
  const command = async (options: Partial<Parameters<typeof runUpdateCommand>[0]> & object) => {
    let text = "";
    const questions: string[] = [];
    const code = await runUpdateCommand({
      scope, storeRoot: store, currentFolder: root, runningScript: "", toolRecords: records, terminal: true, write: (part) => { text += part; },
      ask: async (question) => { questions.push(question); return false; }, handover: { run: async () => ({ exitCode: 1, stdout: "", stderr: "" }) }, ...options,
    });
    return { code, text, questions };
  };

  test("--yes does not approve: the question still comes, and No changes nothing", async () => {
    makeStore(11);
    addCopy("v24.1.0", "2.1.2");
    expect(await command({ yes: true })).toMatchObject({ code: 1, questions: ["Update 1 copy of Make Docs now?"], text: expect.stringContaining("Nothing changed.") });
    expect(calls).toEqual([]);
    expect(toolRows()).toEqual([]);
  });

  test("no terminal and a known agent get the plan only, with exit code 2", async () => {
    makeStore(11);
    addCopy("v24.1.0", "2.1.2");
    expect(await command({ terminal: false, yes: true })).toMatchObject({ code: 2, questions: [], text: expect.stringContaining("A person must approve") });
    const agent = createSearchScope({ env: { ...scope.env, CLAUDECODE: "1" }, home: scope.home, platform: "linux" });
    expect(await command({ scope: agent })).toMatchObject({ code: 2, questions: [], text: expect.stringContaining("An agent started this command") });
  });

  test("no access rule, MCP tool, or alias can run update, also with --dry-run (A52)", () => {
    for (const commandPrefix of [["update"], ["update", "--dry-run"], ["update", "--json"]]) {
      const rule = { id: "make-docs.update", commandPrefix, operationIds: ["update"], access: { store: "none", project: "read", hostConfig: "none" } } as const;
      expect(() => validateHarnessCommandRules([rule], {} as never)).toThrow(/too broad|cannot approve update/);
    }
    expect([...MAKE_DOCS_MCP_TOOLS, ...listDerivedMcpOperationTools()].map((tool) => tool.name).filter((name) => /(?:^|_)update(?:_|$)/.test(name))).toEqual([]);
    for (const argv of [["update"], ["update", "--dry-run"]]) expect(resolveCliMigration(argv)).toBeNull();
  });

  test("nothing is left: it says so and asks nothing", async () => {
    makeStore(11);
    addCopy("v24.1.0", VERSION);
    expect(await command({})).toMatchObject({ code: 0, questions: [], text: expect.stringContaining("Everything is up to date.") });
  });
});
