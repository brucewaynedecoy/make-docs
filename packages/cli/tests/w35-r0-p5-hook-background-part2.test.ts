import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GIT_HOOK_DEBUG_ENV, GIT_HOOK_RUN_FALLBACK, GIT_HOOK_RUN_MODE, applyGitHookRemoval, listGitHookRecords, planGitHooks, renderGitHookReview } from "../src/git-hooks";
import { CHECKPOINT_GIT_HOOK_STORE_WAIT_MS } from "../src/operations/work/work-queue/checkpoint";
import {
  GIT_HOOK_RUNS_DIR,
  GIT_HOOK_RUN_ENV,
  GIT_HOOK_RUN_FILES,
  GIT_HOOK_RUN_STALE_MS,
  GIT_HOOK_RUN_EVENTS,
  beginGitHookRun,
  gitHookRunDir,
  gitHookRunMode,
  removeAllGitHookRunState,
} from "../src/store/git-hook-runs";
import { getExistingInstallationCheckoutId, withInstallationDatabase } from "../src/store/installation-state";
import { removeGlobalStore } from "../src/store/lifecycle";
import {
  CLI,
  P1,
  checkpoint,
  cli,
  commitAll,
  createHookFixture,
  editTask,
  envWithPath,
  holdStore,
  hookRunState,
  lastHookRunSince,
  project,
  recordHookFact,
  releaseStore,
  setup,
  setupRemove,
  taskText,
  waitForHookRuns,
  type HookFixture,
} from "./git-hook-setup";
import { backgroundHelpers } from "./w35-r0-p5-hook-background-fixture";

let fixture: HookFixture;

beforeEach(() => {
  fixture = createHookFixture("make-docs-w35-p5-bg-");
});

afterEach(() => {
  fixture.cleanup();
});

const { mark, isAlive, until, commitNoWait } = backgroundHelpers(() => fixture);

describe.skipIf(!existsSync(CLI))("W35 R0 P5 the foreground fallback (T42; A62aa, A62ab)", () => {
  it("after a background run that was stopped, the next hook runs the checkpoint in the foreground and prints, and the hook after it uses the background again", async () => {
    const root = project(fixture);
    const holder = await holdStore(fixture);
    let stopped = 0;
    try {
      commitNoWait(root, "Build parser 1.");
      await until(() => typeof mark(root, "working.json")?.pid === "number", "the working mark of the background run");
      stopped = mark(root, "working.json")!.pid!;
      // Something stops the run before its end, as a shell that stops each process that a command started.
      process.kill(stopped, "SIGKILL");
      await until(() => !isAlive(stopped), "the end of the stopped run");
    } finally {
      await releaseStore(holder);
    }
    // The run left its start mark, and its process is gone.
    expect(mark(root, "started.json")?.pid).toBe(stopped);
    expect(taskText(fixture, root)).toBe("Build the parser.");

    // The next hook: the foreground. Git waits, and the hook prints the short form.
    editTask(fixture.proof, root, "Build parser 2.");
    const fallback = commitAll(fixture, root);
    expect(`${fallback.status}:${fallback.output}`).toBe("0:Checkpoint: 1 file imported.\n");
    expect(taskText(fixture, root)).toBe("Build parser 2.");
    const told = JSON.parse(readFileSync(path.join(hookRunState(fixture, root).dir, "foreground.json"), "utf8")) as { event: string; reason: string; previous: { pid: number } };
    expect(told).toMatchObject({ event: "commit", previous: { pid: stopped } });
    expect(told.reason).toBe("The last background run of this checkout did not end, and its process is not running.");
    // The fallback also started a background run, and that one ended.
    expect(fallback.background).toMatchObject({ outcome: "ran", exitCode: 0, output: "" });
    expect(mark(root, "started.json")).toBeNull();

    // The hook after it: the background again, with no line.
    editTask(fixture.proof, root, "Build parser 3.");
    const again = commitAll(fixture, root);
    expect([again.output, again.hookOutput]).toEqual(["", "Checkpoint: 1 file imported.\n"]);
    expect(taskText(fixture, root)).toBe("Build parser 3.");
    recordHookFact(fixture.proof, "foreground-fallback", { first: "background run stopped, nothing synced", second: "foreground, one line, synced", third: "background again" });
  }, 60_000);

  it("while each background run is stopped, each next hook stays in the foreground", async () => {
    const root = project(fixture);
    // A start mark of a run that never ended, and whose process is gone, before each commit.
    const dir = hookRunState(fixture, root).dir;
    const leave = () => { mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, "started.json"), JSON.stringify({ token: "gone", pid: 2 ** 22 + 12345, at: new Date().toISOString(), event: "commit" })); };
    for (const text of ["Build parser 1.", "Build parser 2."]) {
      leave();
      editTask(fixture.proof, root, text);
      const commit = commitAll(fixture, root);
      expect(`${commit.status}:${commit.output}`).toBe("0:Checkpoint: 1 file imported.\n");
      expect(taskText(fixture, root)).toBe(text);
    }
  }, 60_000);

  it("a start mark that names a live process is taken as left behind after the stale time", () => {
    const root = project(fixture);
    const dir = hookRunState(fixture, root).dir;
    mkdirSync(dir, { recursive: true });
    // This test process lives, but the mark is older than the stale time, so no run of 60 seconds is assumed.
    writeFileSync(path.join(dir, "started.json"), JSON.stringify({ token: "old", pid: process.pid, at: new Date(Date.now() - GIT_HOOK_RUN_STALE_MS - 1_000).toISOString(), event: "commit" }));
    editTask(fixture.proof, root, "Build the new parser.");
    expect(commitAll(fixture, root).output).toBe("Checkpoint: 1 file imported.\n");
    // A young mark of a live process is a run that still works: the hook starts the background, and prints nothing.
    editTask(fixture.proof, root, "Build the newest parser.");
    fixture.gitNoWait(root, ["add", "-A"]);
    writeFileSync(path.join(dir, "started.json"), JSON.stringify({ token: "young", pid: process.pid, at: new Date().toISOString(), event: "commit" }));
    const since = Date.now() - 5;
    const commit = fixture.gitNoWait(root, ["commit", "-q", "-m", "Young mark"], { env: fixture.onPath });
    expect(`${commit.status}:${commit.stdout}${commit.stderr}`).toBe("0:");
    waitForHookRuns(fixture.store);
    expect(lastHookRunSince(fixture.store, since)).toMatchObject({ outcome: "ran", output: "Checkpoint: 1 file imported.\n" });
    expect(taskText(fixture, root)).toBe("Build the newest parser.");
  }, 60_000);

  it("a foreground fallback run waits the short limit for a held Store and gives up quietly, and the debug switch shows its error output", async () => {
    const root = project(fixture);
    const dir = hookRunState(fixture, root).dir;
    const leave = () => { mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, "started.json"), JSON.stringify({ token: "gone", pid: 2 ** 22 + 12345, at: new Date().toISOString(), event: "commit" })); };
    const holder = await holdStore(fixture);
    let quiet;
    let loud;
    try {
      leave();
      editTask(fixture.proof, root, "Build parser 1.");
      fixture.gitNoWait(root, ["add", "-A"]);
      let started = Date.now();
      const first = fixture.gitNoWait(root, ["commit", "-q", "-m", "Quiet"], { env: fixture.onPath, allowFailure: true });
      quiet = { ...first, ms: Date.now() - started };
      // The background run that the fallback started must not be the reason for the next foreground run.
      waitForHookRuns(fixture.store);
      leave();
      fixture.proof.write(root, "note.txt", "note\n");
      fixture.gitNoWait(root, ["add", "-A"]);
      started = Date.now();
      const second = fixture.gitNoWait(root, ["commit", "-q", "-m", "Loud"], { env: envWithPath(fixture.proof, fixture.onPath.PATH!, { [GIT_HOOK_DEBUG_ENV]: "1" }), allowFailure: true });
      loud = { ...second, ms: Date.now() - started };
      waitForHookRuns(fixture.store);
    } finally {
      await releaseStore(holder);
    }
    // Quietly: no output, exit code 0, and the git action waited about the short limit, and not the busy time.
    expect(`${quiet.status}:${quiet.stdout}${quiet.stderr}`).toBe("0:");
    expect(quiet.ms).toBeGreaterThanOrEqual(CHECKPOINT_GIT_HOOK_STORE_WAIT_MS - 100);
    expect(quiet.ms).toBeLessThan(CHECKPOINT_GIT_HOOK_STORE_WAIT_MS + 3_500);
    // With the debug switch, the foreground run shows the typed Store result on standard error.
    expect(loud.status).toBe(0);
    expect(loud.stdout).toBe("");
    expect(loud.stderr).toContain("store-unavailable");
    expect(taskText(fixture, root)).toBe("Build the parser.");
    expect(checkpoint(fixture, root).imported).toEqual([P1]);
    recordHookFact(fixture.proof, "foreground-fallback-held-store", { quietMs: quiet.ms, quiet: "no output, exit 0", debug: "error output on standard error" });
  }, 120_000);
});

describe("W35 R0 P5 the start code (T39, T42)", () => {
  it("only the variable of the hook block with a checkpoint call of a hook changes how the CLI starts", () => {
    const root = project(fixture, "aurora", { hooks: false });
    const call = ["project", "checkpoint", "--event", "commit", "--target-root", root];
    const env = (value?: string): NodeJS.ProcessEnv => ({ ...fixture.proof.env, ...(value === undefined ? {} : { [GIT_HOOK_RUN_ENV]: value }) });
    // No variable: each command starts as before.
    expect(beginGitHookRun(call, env(), root)).toEqual({ kind: "none" });
    // The variable with another command, with a direct run, or with an unknown value changes nothing.
    expect(beginGitHookRun(["work", "status"], env("start"), root)).toEqual({ kind: "none" });
    expect(beginGitHookRun(["project", "checkpoint", "--target-root", root], env("start"), root)).toEqual({ kind: "none" });
    expect(beginGitHookRun(call, env("something"), root)).toEqual({ kind: "none" });
    expect(beginGitHookRun(call, env("foreground"), root)).toEqual({ kind: "none" });
    // Only the two events of a git hook can start in the background. Each other event ignores the variable.
    for (const event of ["session-start", "files-changed", "turn-end", "phase-closed", "not-an-event"]) {
      expect(beginGitHookRun(["project", "checkpoint", "--event", event, "--target-root", root], env("start"), root), event).toEqual({ kind: "none" });
    }
    expect(GIT_HOOK_RUN_EVENTS).toEqual(["commit", "branch-change"]);
    // A call that asks for JSON never starts in the background, with each event and at each place of the option.
    expect(beginGitHookRun([...call, "--json"], env("start"), root)).toEqual({ kind: "none" });
    expect(beginGitHookRun(["project", "checkpoint", "--json", "--event", "branch-change", "--target-root", root], env("start"), root)).toEqual({ kind: "none" });
    // No call above made a run file.
    expect(existsSync(gitHookRunDir(fixture.store, root))).toBe(false);
    // The run mode that the checkpoint reads.
    expect([gitHookRunMode(env()), gitHookRunMode(env("start")), gitHookRunMode(env("foreground")), gitHookRunMode(env("background:x"))]).toEqual([null, null, "foreground", "background"]);
  });

  it("with no usable Store, and in a folder that is no Make Docs project, the start code runs the checkpoint in the foreground and starts no process", () => {
    const root = project(fixture, "aurora", { hooks: false });
    const call = ["project", "checkpoint", "--event", "commit", "--target-root", root];
    const noStore: NodeJS.ProcessEnv = { ...fixture.noStore, [GIT_HOOK_RUN_ENV]: "start" };
    const first = beginGitHookRun(call, noStore, root);
    expect(first.kind).toBe("foreground");
    expect(noStore[GIT_HOOK_RUN_ENV]).toBe("foreground");
    expect(existsSync(fixture.noStoreDir)).toBe(false);
    const plain = fixture.proof.folder("plain-folder");
    const other: NodeJS.ProcessEnv = { ...fixture.proof.env, [GIT_HOOK_RUN_ENV]: "start" };
    expect(beginGitHookRun(["project", "checkpoint", "--event", "commit", "--target-root", plain], other, plain).kind).toBe("foreground");
    // No run folder was made for a folder that is no project.
    expect(existsSync(gitHookRunDir(fixture.store, plain))).toBe(false);
  });

  it.skipIf(!existsSync(CLI))("with the variable, a call with another event and a call with --json print what they print without it, and start no background run", () => {
    const root = project(fixture, "aurora", { hooks: false });
    editTask(fixture.proof, root, "Build the new parser.");
    const withVariable = { ...fixture.proof.env, [GIT_HOOK_RUN_ENV]: "start" };
    // Another event: the full trigger output, in the foreground, as without the variable.
    const session = cli(fixture, root, ["project", "checkpoint", "--event", "session-start", "--target-root", root], withVariable);
    expect(session.status).toBe(0);
    expect(session.stdout.split("\n")[0]).toBe("Checkpoint: 1 file imported.");
    expect(session.stdout.split("\n").length).toBeGreaterThan(2);
    expect(taskText(fixture, root)).toBe("Build the new parser.");
    // The event of a git hook with --json: the JSON result, in the foreground.
    editTask(fixture.proof, root, "Build the newest parser.");
    const json = cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root, "--json"], withVariable);
    expect(json.status).toBe(0);
    expect(JSON.parse(json.stdout)).toMatchObject({ run: "trigger", event: "commit", imported: [P1] });
    expect(taskText(fixture, root)).toBe("Build the newest parser.");
    // Neither call made a run file or started a process.
    expect(existsSync(hookRunState(fixture, root).dir)).toBe(false);
  });

  it.skipIf(!existsSync(CLI))("setup remove takes out the run folder of a checkout that is not in the hook record", () => {
    const repo = fixture.proof.repo("plain-setup");
    expect(setup(fixture, repo, ["--yes"]).gitHooks).toMatchObject({ status: "none" });
    const root = fixture.proof.git(repo, ["rev-parse", "--show-toplevel"]).stdout.trim();
    // A hook of the clone, which another checkout selected, started a run here: this checkout has a run folder.
    const result = cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root], { ...fixture.proof.env, [GIT_HOOK_RUN_ENV]: "start" });
    expect(`${result.status}:${result.stdout}${result.stderr}`).toBe("0:");
    waitForHookRuns(fixture.store);
    const dir = hookRunState(fixture, root).dir;
    expect(readdirSync(dir)).toEqual(["last.json"]);
    setupRemove(fixture, root);
    expect(existsSync(dir)).toBe(false);
  });

  it.skipIf(!existsSync(CLI))("a person who gives the variable by hand with a checkpoint call gets no output and exit code 0, and the store has the edit after the run", () => {
    const root = project(fixture, "aurora", { hooks: false });
    editTask(fixture.proof, root, "Build the new parser.");
    const result = cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root], { ...fixture.proof.env, [GIT_HOOK_RUN_ENV]: "start" });
    expect(`${result.status}:${result.stdout}${result.stderr}`).toBe("0:");
    waitForHookRuns(fixture.store);
    expect(taskText(fixture, root)).toBe("Build the new parser.");
  });
});

describe.skipIf(!existsSync(CLI))("W35 R0 P5 the run mode in setup, in the record, and the run files (T43; A62ac)", () => {
  it("the hook review, the setup JSON result, and the Store record state the background mode and the foreground fallback", () => {
    const repo = fixture.proof.repo("fresh");
    const done = setup(fixture, repo, ["--yes", "--git-hooks"]);
    expect(done.gitHooks).toMatchObject({ status: "installed", runMode: "background", runFallback: "foreground" });
    const root = fixture.proof.git(repo, ["rev-parse", "--show-toplevel"]).stdout.trim();
    expect((done.gitHooks as unknown as { runStateDir: string }).runStateDir.endsWith(path.basename(gitHookRunDir(fixture.store, root)))).toBe(true);
    expect([GIT_HOOK_RUN_MODE, GIT_HOOK_RUN_FALLBACK]).toEqual(["background", "foreground"]);
    const record = withInstallationDatabase(root, (db) => listGitHookRecords(db), { storeRoot: fixture.store, readOnly: true })[0]!.record;
    expect([record.blockVersion, record.runMode, record.runFallback]).toEqual([2, "background", "foreground"]);
    const review = renderGitHookReview(planGitHooks({ projectRoot: root, storeRoot: fixture.store, command: fixture.command }));
    // The mode, what the person sees, and where the person finds the result.
    expect(review).toContain("Run mode: background.");
    expect(review).toContain("so git does not wait");
    expect(review).toContain("it prints nothing");
    expect(review).toContain("`make-docs work status`");
    expect(review).toContain("the reminder line of the next Make Docs command");
    expect(review).toContain("Fallback: foreground.");
    expect(review).toContain("waits at most 5 seconds at each wait for the Store");
    expect(review).toContain("waits at most 1 second at each wait for the Store");
    expect(review).toContain(`in ${(done.gitHooks as unknown as { runStateDir: string }).runStateDir}`);
    expect(review).not.toContain("runs the checkpoint in the foreground after the git action");
  });

  it("the run files are in the Store folder and not in the project, each work tree has its own folder, and setup remove takes the files of its checkout out", () => {
    const root = project(fixture);
    editTask(fixture.proof, root, "Build the new parser.");
    commitAll(fixture, root);
    const dir = hookRunState(fixture, root).dir;
    expect(dir.startsWith(path.join(fixture.store, GIT_HOOK_RUNS_DIR))).toBe(true);
    expect(readdirSync(dir)).toEqual(["last.json"]);
    // The hook wrote nothing into the project: git sees no change, and no ignored file.
    expect(fixture.proof.git(root, ["status", "--porcelain", "--ignored"]).stdout).toBe("");
    // Another folder has another run folder.
    expect(gitHookRunDir(fixture.store, path.join(fixture.proof.root, "elsewhere"))).not.toBe(dir);
    const removed = applyGitHookRemoval(root, fixture.store, getExistingInstallationCheckoutId(root, fixture.store));
    expect(removed.status).toBe("last");
    expect(existsSync(dir)).toBe(false);
    expect(existsSync(path.join(fixture.store, GIT_HOOK_RUNS_DIR))).toBe(false);
  });

  it("the removal of the Store takes the folder of the run files out, and keeps it when a file there is not a run file", () => {
    const store = fixture.proof.folder("a-store");
    const digest = "a".repeat(64);
    const dir = path.join(store, GIT_HOOK_RUNS_DIR, digest);
    mkdirSync(dir, { recursive: true });
    for (const name of GIT_HOOK_RUN_FILES) writeFileSync(path.join(dir, name), "{}\n");
    writeFileSync(path.join(dir, "note.txt"), "a file of a person\n");
    expect(removeAllGitHookRunState(store)).toBe(false);
    expect(readdirSync(dir)).toEqual(["note.txt"]);
    rmSync(path.join(dir, "note.txt"));
    for (const name of GIT_HOOK_RUN_FILES) writeFileSync(path.join(dir, name), "{}\n");
    // A file that a stopped write left behind goes with the run files.
    writeFileSync(path.join(dir, "last.json.4242.tmp"), "{}\n");
    writeFileSync(path.join(store, "store.db"), "");
    const result = removeGlobalStore({ storeRoot: store });
    expect(result.removedFiles).toContain(GIT_HOOK_RUNS_DIR);
    expect(existsSync(path.join(store, GIT_HOOK_RUNS_DIR))).toBe(false);
  });
});
