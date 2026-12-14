import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS, CHECKPOINT_GIT_HOOK_STORE_WAIT_MS, CHECKPOINT_SHORT_COMMAND_LINE } from "../src/operations/work/work-queue/checkpoint";
import { GIT_HOOK_RUN_ENV } from "../src/store/git-hook-runs";
import { WORK_REMINDER_LINE } from "../src/operations/work/work-queue/reminder";
import { STORE_BUSY_TIMEOUT_MS } from "../src/store/database";
import { cloneOf, shellQuote } from "./git-hook-proof";
import {
  CLI,
  P1,
  P1_TEXT,
  addProjectFiles,
  bind,
  checkpoint,
  cli,
  commitAll,
  createHookFixture,
  editTask,
  goneCommand,
  holdStore,
  hookRunState,
  installHooks,
  lastHookRunSince,
  project,
  recordHookFact,
  releaseStore,
  taskText,
  waitForHookRuns,
  type HookFixture,
} from "./git-hook-setup";
import { BACKGROUND_COMMIT_BOUND_MS, BACKGROUND_HELD_RUN_BOUND_MS, timed, runMs, hookTimers } from "./w35-r0-p5-hook-wait-limit-fixture";

let fixture: HookFixture;

beforeEach(() => {
  fixture = createHookFixture("make-docs-w35-p5-wait-");
});

afterEach(() => {
  fixture.cleanup();
});

const { foregroundEnv, gitTimed } = hookTimers(() => fixture);

describe.skipIf(!existsSync(CLI))("W35 R0 P5 a git action with the installed hooks while another process holds the Store (T36, T37; A62l, A62r, A62s, A62t)", () => {
  it("a commit returns at once and prints nothing, its background run waits 5,000 ms and gives up, and the next commit imports the file", async () => {
    const root = project(fixture);
    // The normal time of a commit with the hook, with a free Store and nothing due.
    fixture.proof.write(root, "warm.txt", "warm\n");
    commitAll(fixture, root);
    fixture.proof.write(root, "normal.txt", "normal\n");
    fixture.proof.git(root, ["add", "-A"]);
    const normal = gitTimed(root, ["commit", "-q", "-m", "Normal"]);
    waitForHookRuns(fixture.store);
    expect(`${normal.result.status}:${normal.result.stdout}${normal.result.stderr}`).toBe("0:");

    editTask(fixture.proof, root, "Build the new parser.");
    fixture.proof.git(root, ["add", "-A"]);
    const holder = await holdStore(fixture);
    let held;
    let background;
    try {
      held = gitTimed(root, ["commit", "-q", "-m", "Change a work file"]);
      waitForHookRuns(fixture.store);
      background = lastHookRunSince(fixture.store, held.since);
    } finally {
      await releaseStore(holder);
    }
    recordHookFact(fixture.proof, "store-held-commit", { exit: held.result.status, output: `${held.result.stdout}${held.result.stderr}`, normalMs: normal.ms, heldMs: held.ms, backgroundRunMs: runMs(background), commitBoundMs: BACKGROUND_COMMIT_BOUND_MS });
    expect(`${held.result.status}:${held.result.stdout}${held.result.stderr}`).toBe("0:");
    // The commit was not delayed by the held Store.
    expect(held.ms).toBeLessThan(BACKGROUND_COMMIT_BOUND_MS);
    // The background run waited the normal busy time of the Store, and then it gave up.
    expect(background).toMatchObject({ outcome: "ran", exitCode: 1, output: "" });
    expect(runMs(background)).toBeGreaterThanOrEqual(CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS - 100);
    expect(runMs(background)).toBeLessThan(BACKGROUND_HELD_RUN_BOUND_MS);
    // The commit is done, the work tree is as git left it, and the file was not imported.
    expect(fixture.proof.git(root, ["status", "--porcelain"]).stdout).toBe("");
    expect(taskText(fixture, root)).toBe("Build the parser.");
    // Until the next checkpoint, `work status` and the reminder line count the file as waiting.
    const status = JSON.parse(cli(fixture, root, ["work", "status", "--target-root", root, "--json"]).stdout) as { filesWaitingForImport: string[] };
    expect(status.filesWaitingForImport).toEqual([P1]);
    expect(cli(fixture, root, ["project", "state", "status", "--target-root", root]).stderr).toContain(WORK_REMINDER_LINE);
    // The next commit imports the file.
    fixture.proof.write(root, "next.txt", "next\n");
    const next = commitAll(fixture, root);
    expect([next.output, next.hookOutput]).toEqual(["", "Checkpoint: 1 file imported.\n"]);
    expect(taskText(fixture, root)).toBe("Build the new parser.");
  }, 120_000);

  it("when the other process frees the Store inside the wait, the background run waits and then syncs, and the commit is not delayed", async () => {
    const root = project(fixture);
    editTask(fixture.proof, root, "Build the new parser.");
    fixture.proof.git(root, ["add", "-A"]);
    const holder = await holdStore(fixture);
    let held;
    try {
      held = gitTimed(root, ["commit", "-q", "-m", "Change a work file"]);
      // The Store stays held for a time that is longer than the short limit and shorter than the normal wait.
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    } finally {
      await releaseStore(holder);
    }
    waitForHookRuns(fixture.store);
    const background = lastHookRunSince(fixture.store, held.since);
    recordHookFact(fixture.proof, "store-held-then-free", { commitMs: held.ms, backgroundRunMs: runMs(background), output: background?.output });
    expect(`${held.result.status}:${held.result.stdout}${held.result.stderr}`).toBe("0:");
    expect(held.ms).toBeLessThan(BACKGROUND_COMMIT_BOUND_MS);
    expect(background).toMatchObject({ outcome: "ran", exitCode: 0, output: "Checkpoint: 1 file imported.\n" });
    expect(runMs(background)).toBeGreaterThanOrEqual(1_500);
    expect(taskText(fixture, root)).toBe("Build the new parser.");
  }, 120_000);

  it("after a commit whose background run gave up, a direct run of the checkpoint imports the file", async () => {
    const root = project(fixture);
    editTask(fixture.proof, root, "Build the new parser.");
    fixture.proof.git(root, ["add", "-A"]);
    const holder = await holdStore(fixture);
    let held;
    try {
      held = fixture.proof.git(root, ["commit", "-q", "-m", "Change a work file"], { env: fixture.onPath, allowFailure: true });
    } finally {
      await releaseStore(holder);
    }
    expect(`${held.status}:${held.stdout}${held.stderr}`).toBe("0:");
    expect(taskText(fixture, root)).toBe("Build the parser.");
    expect(checkpoint(fixture, root).imported).toEqual([P1]);
    expect(taskText(fixture, root)).toBe("Build the new parser.");
  }, 120_000);

  it("a true merge returns at once and prints nothing, its background run gives up, and the next checkpoint imports the pulled file", async () => {
    const origin = fixture.proof.bare("origin.git");
    const seed = fixture.proof.repo("seed");
    addProjectFiles(fixture.proof, seed);
    fixture.proof.git(seed, ["remote", "add", "origin", origin]);
    fixture.proof.git(seed, ["push", "-q", "origin", "main"]);
    const mine = bind(fixture, cloneOf(fixture.proof, origin, "mine"));
    expect(checkpoint(fixture, mine).firstSync).toBe(true);
    installHooks(fixture, mine);
    const other = cloneOf(fixture.proof, origin, "other");
    const push = (text: string, file: string) => {
      fixture.proof.git(other, ["pull", "-q", "--no-rebase", "--no-edit"]);
      if (file === P1) editTask(fixture.proof, other, text); else fixture.proof.write(other, file, text);
      fixture.proof.git(other, ["add", "-A"]);
      fixture.proof.git(other, ["commit", "-q", "-m", `Change ${file}`]);
      fixture.proof.git(other, ["push", "-q", "origin", "main"]);
    };
    // The normal time of a true merge with the hook, with a free Store and nothing due.
    push("one\n", "one.txt");
    fixture.proof.commit(mine, "mine-1.txt", "mine\n", "A local commit");
    const normal = gitTimed(mine, ["pull", "-q", "--no-rebase", "--no-edit"]);
    waitForHookRuns(fixture.store);
    expect(`${normal.result.status}:${normal.result.stdout}${normal.result.stderr}`).toBe("0:");

    push("Build the pulled parser.", P1);
    fixture.proof.commit(mine, "mine-2.txt", "mine\n", "A second local commit");
    const holder = await holdStore(fixture);
    let held;
    let background;
    try {
      held = gitTimed(mine, ["pull", "-q", "--no-rebase", "--no-edit"]);
      waitForHookRuns(fixture.store);
      background = lastHookRunSince(fixture.store, held.since);
    } finally {
      await releaseStore(holder);
    }
    recordHookFact(fixture.proof, "store-held-merge", { exit: held.result.status, output: `${held.result.stdout}${held.result.stderr}`, normalMs: normal.ms, heldMs: held.ms, backgroundRunMs: runMs(background) });
    expect(`${held.result.status}:${held.result.stdout}${held.result.stderr}`).toBe("0:");
    // A pull also fetches, so its bound is the normal time of the same pull and the bound of a hook start.
    expect(held.ms - normal.ms).toBeLessThan(BACKGROUND_COMMIT_BOUND_MS);
    expect(background).toMatchObject({ outcome: "ran", exitCode: 1 });
    expect(readFileSync(path.join(mine, P1), "utf8")).toContain("Build the pulled parser.");
    expect(taskText(fixture, mine)).toBe("Build the parser.");
    expect(checkpoint(fixture, mine).imported).toEqual([P1]);
    expect(taskText(fixture, mine)).toBe("Build the pulled parser.");
  }, 180_000);

  it("a direct run waits the busy time of the Store, a foreground run for a commit waits the short limit, a background run waits the normal time, and a run for a branch change does not wait", async () => {
    const root = project(fixture);
    editTask(fixture.proof, root, "Build the new parser.");
    const holder = await holdStore(fixture);
    let direct;
    let branchChange;
    let trigger;
    let fallback;
    let background;
    try {
      trigger = timed(() => cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root]));
      fallback = timed(() => cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root], foregroundEnv()));
      // The process of a background run, started here by hand with the value that the start code gives it.
      background = timed(() => cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root], { ...fixture.proof.env, [GIT_HOOK_RUN_ENV]: "background:a-test-token" }));
      branchChange = timed(() => cli(fixture, root, ["project", "checkpoint", "--event", "branch-change", "--target-root", root]));
      direct = timed(() => cli(fixture, root, ["project", "checkpoint", "--target-root", root]));
    } finally {
      await releaseStore(holder);
    }
    const round = (ms: number) => Math.round(ms / 100) * 100;
    recordHookFact(fixture.proof, "store-held-direct-run", { directExit: direct.result.status, directMs: round(direct.ms), triggerExit: trigger.result.status, triggerMs: round(trigger.ms), fallbackMs: round(fallback.ms), backgroundMs: round(background.ms), branchChangeMs: round(branchChange.ms) });
    const waited = (run: { result: { stderr: string } }) => (JSON.parse(run.result.stderr.trim()) as { details: { issue: { code: string; waitedMs: number } } }).details.issue;
    // The direct run keeps the busy time of the Store.
    expect(direct.result.status).toBe(1);
    expect(direct.ms).toBeGreaterThanOrEqual(STORE_BUSY_TIMEOUT_MS - 100);
    expect(waited(direct).waitedMs).toBe(STORE_BUSY_TIMEOUT_MS);
    // A trigger run for a commit in the foreground keeps its typed Store result and its exit code 1. The hook block hides both.
    for (const run of [trigger, fallback]) {
      expect(run.result.status).toBe(1);
      expect(run.result.stdout).toBe("");
      expect(waited(run)).toMatchObject({ code: "contention-timeout", waitedMs: CHECKPOINT_GIT_HOOK_STORE_WAIT_MS });
      expect(run.ms).toBeLessThan(direct.ms);
    }
    // A background run waits the normal busy time, and not the short limit.
    expect(background.result.status).toBe(1);
    expect(waited(background)).toMatchObject({ code: "contention-timeout", waitedMs: CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS });
    expect(background.ms).toBeGreaterThanOrEqual(CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS - 100);
    // The check of a branch change only reads, so it does not wait for the write lock.
    expect(branchChange.result.status).toBe(0);
    expect(branchChange.result.stdout).toBe(`Checkpoint: 1 file waits.\n${CHECKPOINT_SHORT_COMMAND_LINE}\n`);
    expect(taskText(fixture, root)).toBe("Build the parser.");
  }, 120_000);

  it("a first sync that has the Store is not cut by a limit: a commit whose hook run is the first sync imports every work file", () => {
    const repo = fixture.proof.repo("many");
    addProjectFiles(fixture.proof, repo);
    // More work files, so the first sync does real work.
    for (let index = 2; index <= 60; index += 1) {
      const number = String(index).padStart(2, "0");
      fixture.proof.write(repo, `docs/work/2042-06-01-w1-r0-aurora/${number}-phase.md`, P1_TEXT.replace("Phase 1: First", `Phase ${index}: More`).replace("W1 R0 P1", `W1 R0 P${index}`).replace("# Phase 1: First", `# Phase ${index}: More`));
    }
    const root = bind(fixture, repo);
    installHooks(fixture, root);
    const result = commitAll(fixture, root);
    expect(result.status).toBe(0);
    expect([result.output, result.hookOutput]).toEqual(["", "Checkpoint: 61 files imported.\n"]);
    expect(taskText(fixture, root)).toBe("Build the parser.");
  }, 120_000);
});

describe.skipIf(!existsSync(CLI))("W35 R0 P5 the run of each hook of a git action (T35; A62q, A62u)", () => {
  it("a commit, a rewrite, and a true merge print nothing, and the store holds each edit after the background run ended", () => {
    const origin = fixture.proof.bare("origin.git");
    const seed = fixture.proof.repo("seed");
    addProjectFiles(fixture.proof, seed);
    fixture.proof.git(seed, ["remote", "add", "origin", origin]);
    fixture.proof.git(seed, ["push", "-q", "origin", "main"]);
    const mine = bind(fixture, cloneOf(fixture.proof, origin, "mine"));
    checkpoint(fixture, mine);
    installHooks(fixture, mine);
    const other = cloneOf(fixture.proof, origin, "other");

    // A commit: git prints nothing from the hook, and the background run imported the file.
    editTask(fixture.proof, mine, "Build parser A.");
    const commit = commitAll(fixture, mine);
    expect([commit.output, commit.hookOutput]).toEqual(["", "Checkpoint: 1 file imported.\n"]);
    expect(taskText(fixture, mine)).toBe("Build parser A.");

    // A rewrite: an amended commit with another change of the work file.
    editTask(fixture.proof, mine, "Build parser B.");
    fixture.proof.git(mine, ["add", "-A"]);
    const amend = fixture.proof.git(mine, ["commit", "-q", "--amend", "-m", "Amended"], { env: fixture.onPath });
    expect(`${amend.stdout}${amend.stderr}`).toBe("");
    expect(taskText(fixture, mine)).toBe("Build parser B.");
    fixture.proof.git(mine, ["push", "-q", "origin", "main"]);

    // A true merge: another clone pushed an edit of the work file, and this clone has a local commit.
    fixture.proof.git(other, ["pull", "-q", "--no-rebase", "--no-edit"]);
    fixture.proof.write(other, P1, P1_TEXT.replace("Build the parser.", "Build parser C."));
    fixture.proof.git(other, ["add", "-A"]);
    fixture.proof.git(other, ["commit", "-q", "-m", "Edit in the other clone"]);
    fixture.proof.git(other, ["push", "-q", "origin", "main"]);
    fixture.proof.commit(mine, "mine.txt", "mine\n", "A local commit");
    const merge = fixture.proof.git(mine, ["pull", "-q", "--no-rebase", "--no-edit"], { env: fixture.onPath });
    expect(`${merge.stdout}${merge.stderr}`).toBe("");
    expect(taskText(fixture, mine)).toBe("Build parser C.");
    expect(fixture.proof.git(mine, ["status", "--porcelain"]).stdout).toBe("");
    // Each background run ended: no run file names a live process, and a direct run finds nothing due.
    expect(hookRunState(fixture, mine).busy).toBe(false);
    expect(checkpoint(fixture, mine).nothingDue).toBe(true);
    recordHookFact(fixture.proof, "background-run", { commit: "no line; the store has the edit after the run", rewrite: "no line; the store has the edit after the run", merge: "no line; the store has the edit after the run" });
  }, 120_000);

  it("an amended commit runs two hooks, and each one starts the checkpoint, because the hook after a rewrite does not skip the amend case", () => {
    // The recorded command file is gone, so each hook uses the command on PATH, which records each call.
    const root = project(fixture, "aurora", { hooks: false });
    installHooks(fixture, root, goneCommand(fixture));
    // A command file on PATH that records each call and then runs the built CLI.
    const calls = path.join(fixture.proof.root, "calls.log");
    writeFileSync(path.join(fixture.binDir, "make-docs"), `#!/bin/sh\nprintf '%s\\n' "$*" >> ${shellQuote(calls)}\nexec ${shellQuote(process.execPath)} ${shellQuote(CLI)} "$@"\n`, { mode: 0o755 });
    editTask(fixture.proof, root, "Build the new parser.");
    commitAll(fixture, root);
    writeFileSync(calls, "");
    editTask(fixture.proof, root, "Build the newest parser.");
    fixture.proof.git(root, ["add", "-A"]);
    const amend = fixture.proof.git(root, ["commit", "-q", "--amend", "-m", "Amended"], { env: fixture.onPath });
    expect(amend.status).toBe(0);
    const seen = readFileSync(calls, "utf8").trim().split("\n");
    expect(seen).toHaveLength(2);
    for (const call of seen) expect(call.startsWith("project checkpoint --event commit --target-root ")).toBe(true);
    // Neither hook printed a line. After the background runs, the store holds the amended text.
    expect(`${amend.stdout}${amend.stderr}`).toBe("");
    expect(taskText(fixture, root)).toBe("Build the newest parser.");
    recordHookFact(fixture.proof, "amend-starts-two-checkpoints", { calls: seen.length, output: "no line" });
  });
});
