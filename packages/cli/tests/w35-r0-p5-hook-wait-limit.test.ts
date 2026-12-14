import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS, CHECKPOINT_GIT_HOOK_STORE_WAIT_MS, workCheckpoint } from "../src/operations/work/work-queue/checkpoint";
import { workAuthority } from "../src/operations/work/work-queue/queue";
import { spawn } from "node:child_process";
import { acquireStoreAccess, formatStoreIssue, waitedSecondsText, STORE_BUSY_TIMEOUT_MS, STORE_OWNER_WAIT_MS, storeBusyTimeoutMs, storeOwnerWaitMs, StoreUnavailableError, waitForStoreAccessToDrain, withStoreWaitLimit } from "../src/store/database";
import {
  CLI,
  P1,
  P1_TEXT,
  cli,
  commitAll,
  createHookFixture,
  editTask,
  holdLockFile,
  lastHookRunSince,
  project,
  recordHookFact,
  releaseLockFile,
  STORE_LOCK_FILES,
  taskText,
  waitForHookRuns,
  type HookFixture,
} from "./git-hook-setup";
import { BACKGROUND_COMMIT_BOUND_MS, BACKGROUND_HELD_RUN_BOUND_MS, timed, runMs, hookTimers } from "./w35-r0-p5-hook-wait-limit-fixture";

/**
 * W35 R0 P5 Stage 6 (T35 to T37): the waits for the Store of a run that a git
 * hook starts. The owner decided on 2026-11-28 (OD-P5-1 to OD-P5-5) that a git
 * hook starts the checkpoint in the background, and that the short limit of
 * 1,000 ms holds only in the foreground fallback.
 *
 * - A background run waits at most 5,000 ms at each wait for the Store, which
 *   is the normal busy time. It never waits the 30,000 ms of a live Store
 *   owner. The git action is not delayed.
 * - A run in the foreground fallback waits at most 1,000 ms at each wait. The
 *   bound of those tests is a number: the git action may take at most
 *   `HELD_STORE_ADDED_BOUND_MS` longer than the same action with a free Store.
 *   It is the limit and a margin for a shared test machine, and it is less
 *   than the busy time of the Store.
 *
 * `w35-r0-p5-hook-background*.test.ts` holds the background start, the survival
 * proof, the overlap proof, and the fallback rule.
 */
const HELD_STORE_ADDED_BOUND_MS = 3_500;

/**
 * The upper time bound of one git action with the installed hook while a live process holds a lock file of the
 * Store: the limit of 1,000 ms, the normal cost of the action with the hook, and a margin for a slow shared test
 * machine. It is 4,500 ms, far below the owner wait time of 30,000 ms that the action took before the fix.
 */
const HELD_LOCK_RUN_BOUND_MS = CHECKPOINT_GIT_HOOK_STORE_WAIT_MS + HELD_STORE_ADDED_BOUND_MS;

let fixture: HookFixture;

beforeEach(() => {
  fixture = createHookFixture("make-docs-w35-p5-wait-");
});

afterEach(() => {
  fixture.cleanup();
});

const { foregroundEnv, gitTimed } = hookTimers(() => fixture);

describe("W35 R0 P5 the wait limit of the Store code (T36, R9, R11)", () => {
  it("the limit is 1,000 ms, it is less than the busy time, and it holds only inside the call that takes it", async () => {
    expect(CHECKPOINT_GIT_HOOK_STORE_WAIT_MS).toBe(1_000);
    // A background run waits the normal busy time of the Store at each wait.
    expect(CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS).toBe(STORE_BUSY_TIMEOUT_MS);
    expect(CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS).toBe(5_000);
    expect(withStoreWaitLimit(CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS, () => [storeBusyTimeoutMs(), storeOwnerWaitMs()])).toEqual([5_000, 5_000]);
    expect(CHECKPOINT_GIT_HOOK_STORE_WAIT_MS).toBeLessThan(STORE_BUSY_TIMEOUT_MS);
    expect(HELD_STORE_ADDED_BOUND_MS).toBeLessThan(STORE_BUSY_TIMEOUT_MS);
    expect(storeBusyTimeoutMs()).toBe(STORE_BUSY_TIMEOUT_MS);
    expect(withStoreWaitLimit(1_000, () => storeBusyTimeoutMs())).toBe(1_000);
    // The limit follows the call across an await, and it never goes above the busy time.
    expect(await withStoreWaitLimit(250, async () => { await new Promise((resolve) => setTimeout(resolve, 5)); return storeBusyTimeoutMs(); })).toBe(250);
    expect(withStoreWaitLimit(60_000, () => storeBusyTimeoutMs())).toBe(STORE_BUSY_TIMEOUT_MS);
    expect(storeBusyTimeoutMs()).toBe(STORE_BUSY_TIMEOUT_MS);
  });
});

describe("W35 R0 P5 the wait time in a Store message", () => {
  it("names whole seconds, rounded down, so a message never names more time than passed", () => {
    expect([waitedSecondsText(5_009), waitedSecondsText(1_010), waitedSecondsText(5_000), waitedSecondsText(1_999), waitedSecondsText(30_177), waitedSecondsText(300), waitedSecondsText(0)])
      .toEqual(["5 seconds", "1 second", "5 seconds", "1 second", "30 seconds", "less than 1 second", "less than 1 second"]);
    expect(formatStoreIssue({ code: "contention-timeout", path: "/store/removal.lock", operation: "wait for Store sessions", retryable: true, attempts: 1, waitedMs: 5_009, cause: "A live process owns it." })).toContain("Make Docs waited 5 seconds to wait for Store sessions");
  });
});

/** Run `fn`, which must end with a Store contention error, and give the time that it took. */
function contentionMs(fn: () => unknown): number {
  const started = Date.now();
  let error: unknown = null;
  try { fn(); } catch (caught) { error = caught; }
  expect(error).toBeInstanceOf(StoreUnavailableError);
  expect((error as StoreUnavailableError).issue.code).toBe("contention-timeout");
  return Date.now() - started;
}

/** No fixed short bound: a wait inside a limit of 300 ms must end below this, and each wait that the limit cuts is 20,000 ms or more. */
const LIMITED_WAIT_BOUND_MS = 5_000;

describe("W35 R0 P5 the limit bounds each wait for a live Store owner, and it reaches no other caller (review finding M1)", () => {
  it("outside the limit a caller waits the owner wait time, and inside the limit each owner wait is the limit", () => {
    expect(STORE_OWNER_WAIT_MS).toBe(30_000);
    expect(storeOwnerWaitMs()).toBe(STORE_OWNER_WAIT_MS);
    expect(withStoreWaitLimit(CHECKPOINT_GIT_HOOK_STORE_WAIT_MS, () => storeOwnerWaitMs())).toBe(1_000);
    expect(storeOwnerWaitMs()).toBe(STORE_OWNER_WAIT_MS);
  });

  it.each(STORE_LOCK_FILES)("a held %s ends the wait for a Store session at the limit, and a caller with no limit waits its full time", async (name) => {
    project(fixture, "aurora", { hooks: false });
    const held = await holdLockFile(fixture, name);
    try {
      // Inside the limit: the wait ends at the limit, also when the caller gave a longer time.
      const limited = contentionMs(() => withStoreWaitLimit(300, () => acquireStoreAccess(fixture.store)));
      expect(limited).toBeGreaterThanOrEqual(250);
      // The bound is far above the limit of 300 ms, for a slow runner, and far below the two waits that the limit
      // cuts: the owner wait time of 30,000 ms and the caller time of 20,000 ms. So it still proves the cut.
      expect(limited).toBeLessThan(LIMITED_WAIT_BOUND_MS);
      expect(contentionMs(() => withStoreWaitLimit(300, () => acquireStoreAccess(fixture.store, false, 20_000)))).toBeLessThan(LIMITED_WAIT_BOUND_MS);
      // Outside the limit: the caller waits the time that it gave. Nothing cut it.
      const free = contentionMs(() => acquireStoreAccess(fixture.store, false, 2_000));
      expect(free).toBeGreaterThanOrEqual(1_900);
    } finally {
      await releaseLockFile(held);
    }
    // With the owner gone and its file removed, a session opens at once.
    acquireStoreAccess(fixture.store)();
  }, 60_000);

  it("the wait for other Store sessions to end is cut inside the limit only", async () => {
    project(fixture, "aurora", { hooks: false });
    // Another live process holds a shared session of the Store.
    const session = spawn(process.execPath, ["--input-type=module", "-e", `import { DatabaseSync } from "node:sqlite"; process.stdout.write("ready\\n"); process.stdin.on("end", () => process.exit(0)); process.stdin.resume();`], { cwd: fixture.proof.root, env: fixture.proof.env });
    await new Promise<void>((resolve) => session.stdout.on("data", () => resolve()));
    const sessionDir = path.join(fixture.store, "store-access.lock");
    const release = acquireStoreAccess(fixture.store);
    // Give this session to the helper process, as a session of another live process.
    const own = (await import("node:fs")).readdirSync(sessionDir);
    expect(own.length).toBeGreaterThan(0);
    const leaseFile = path.join(sessionDir, own[0]!);
    const lease = JSON.parse(readFileSync(leaseFile, "utf8")) as Record<string, unknown>;
    writeFileSync(leaseFile, JSON.stringify({ ...lease, pid: session.pid }));
    try {
      expect(contentionMs(() => withStoreWaitLimit(300, () => waitForStoreAccessToDrain(fixture.store)))).toBeLessThan(LIMITED_WAIT_BOUND_MS);
      expect(contentionMs(() => waitForStoreAccessToDrain(fixture.store, 2_000))).toBeGreaterThanOrEqual(1_900);
    } finally {
      writeFileSync(leaseFile, JSON.stringify(lease));
      release();
      await new Promise<void>((resolve) => { session.on("close", () => resolve()); session.stdin.end(); });
    }
  }, 60_000);
});

describe.skipIf(!existsSync(CLI))("W35 R0 P5 a git action with the installed hooks while a live process holds a lock file of the Store (review finding M1)", () => {
  it.each(STORE_LOCK_FILES)("with a held %s, a commit returns at once and prints nothing, and its background run waits 5,000 ms and not 30,000 ms", async (name) => {
    const root = project(fixture);
    fixture.proof.write(root, "warm.txt", "warm\n");
    commitAll(fixture, root);
    editTask(fixture.proof, root, "Build the new parser.");
    fixture.proof.git(root, ["add", "-A"]);
    const held = await holdLockFile(fixture, name);
    let commit;
    let background;
    let foreground;
    try {
      commit = gitTimed(root, ["commit", "-q", "-m", "Change a work file"]);
      waitForHookRuns(fixture.store);
      background = lastHookRunSince(fixture.store, commit.since);
      // A run in the foreground fallback has the short limit: it ends after about 1,000 ms.
      foreground = timed(() => cli(fixture, root, ["project", "checkpoint", "--event", "commit", "--target-root", root], foregroundEnv()));
    } finally {
      await releaseLockFile(held);
    }
    recordHookFact(fixture.proof, "lock-file-held", { lock: name, commitMs: commit.ms, backgroundRunMs: runMs(background), foregroundRunMs: foreground.ms, backgroundBoundMs: BACKGROUND_HELD_RUN_BOUND_MS, foregroundBoundMs: HELD_LOCK_RUN_BOUND_MS });
    // The git action did not wait for the lock.
    expect(`${commit.result.status}:${commit.result.stdout}${commit.result.stderr}`).toBe("0:");
    expect(commit.ms).toBeLessThan(BACKGROUND_COMMIT_BOUND_MS);
    // The background run waited the normal time of 5,000 ms and gave up. Before the fix of the review a run waited 30,000 ms here.
    expect(background).toMatchObject({ outcome: "ran", exitCode: 1, output: "" });
    expect(background!.errorOutput).toContain("store-unavailable");
    expect(runMs(background)).toBeGreaterThanOrEqual(CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS - 100);
    expect(runMs(background)).toBeLessThan(BACKGROUND_HELD_RUN_BOUND_MS);
    // The foreground fallback run waited the short limit.
    expect(foreground.result.status).toBe(1);
    expect(foreground.ms).toBeGreaterThanOrEqual(CHECKPOINT_GIT_HOOK_STORE_WAIT_MS - 100);
    expect(foreground.ms).toBeLessThan(HELD_LOCK_RUN_BOUND_MS);
    // Nothing was imported. With the lock free, the next commit imports the file.
    expect(taskText(fixture, root)).toBe("Build the parser.");
    fixture.proof.write(root, "next.txt", "next\n");
    expect(commitAll(fixture, root).hookOutput).toBe("Checkpoint: 1 file imported.\n");
  }, 120_000);

  it("a direct run, and a trigger run with an event that no git hook gives, keep the owner wait time while a lock file is held", async () => {
    const root = project(fixture);
    const held = await holdLockFile(fixture, "removal.lock");
    const runs = [["project", "checkpoint", "--target-root", root], ["project", "checkpoint", "--event", "turn-end", "--target-root", root], ["work", "status", "--target-root", root]]
      .map((args) => {
        const child = spawn(process.execPath, [CLI, ...args], { cwd: root, env: fixture.proof.env, stdio: "ignore" });
        const done = new Promise<number | null>((resolve) => child.on("close", (status) => resolve(status)));
        return { args, child, done, ended: false };
      });
    for (const run of runs) void run.done.then(() => { run.ended = true; });
    try {
      // Well after the limit of a background run of a git hook, each of these commands still waits for the owner.
      await new Promise((resolve) => setTimeout(resolve, CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS + 1_500));
      expect(runs.map((run) => run.ended)).toEqual([false, false, false]);
    } finally {
      await releaseLockFile(held);
    }
    // The owner let go inside the wait time, so each command then ends well.
    expect(await Promise.all(runs.map((run) => run.done))).toEqual([0, 0, 0]);
  }, 120_000);
});

describe("W35 R0 P5 the short output of a trigger run for a git event (T3, T26; A50, A62g)", () => {
  it("a caller with read access only gets the one line with the count of waiting files and the command", () => {
    const root = project(fixture, "aurora", { hooks: false });
    editTask(fixture.proof, root, "Build the new parser.");
    const authority = workAuthority(root, fixture.store, null);
    expect(authority.mode).toBe("store");
    for (const event of ["commit", "branch-change"] as const) {
      const result = workCheckpoint(root, { storeRoot: fixture.store, now: new Date() }, { event, access: "read", readReason: "read-access-only", authority });
      expect(result.lines).toEqual(["Checkpoint: 1 file waits. This caller has read access only, so a caller with write access must run make-docs project checkpoint."]);
      expect(result.summary.includes("\n")).toBe(false);
      expect([result.quiet, result.syncRan]).toEqual([false, false]);
    }
    // With nothing due, the same caller gets no line.
    fixture.proof.write(root, P1, P1_TEXT);
    expect(workCheckpoint(root, { storeRoot: fixture.store, now: new Date() }, { event: "commit", access: "read", readReason: "read-access-only", authority }).quiet).toBe(true);
    // A trigger run with another event, and a direct run, keep the full output.
    editTask(fixture.proof, root, "Build the new parser.");
    expect(workCheckpoint(root, { storeRoot: fixture.store, now: new Date() }, { event: "turn-end", access: "read", readReason: "read-access-only", authority }).lines.length).toBeGreaterThan(2);
    expect(workCheckpoint(root, { storeRoot: fixture.store, now: new Date() }, { event: null, access: "read", readReason: "read-access-only", authority }).lines.length).toBeGreaterThan(2);
  });

  it("the short form never holds a claim ID, a file path, or a list of ready work", () => {
    const root = project(fixture, "aurora", { hooks: false });
    editTask(fixture.proof, root, "Build the new parser.");
    const authority = workAuthority(root, fixture.store, null);
    const result = workCheckpoint(root, { storeRoot: fixture.store, now: new Date() }, { event: "commit", access: "write", readReason: null, authority });
    expect(result.lines).toEqual(["Checkpoint: 1 file imported."]);
    expect(result.next.length).toBeGreaterThan(0);
    expect(result.summary).not.toMatch(/claim|Ready work|docs\/work/);
  });
});
