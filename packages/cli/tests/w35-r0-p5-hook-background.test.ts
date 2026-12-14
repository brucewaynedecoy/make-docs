import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GIT_HOOK_RUN_QUEUE_WAIT_MS } from "../src/store/git-hook-runs";
import { shellQuote } from "./git-hook-proof";
import {
  CLI,
  checkpoint,
  commitAll,
  createHookFixture,
  editTask,
  holdStore,
  hookRunState,
  lastHookRunSince,
  project,
  recordHookFact,
  releaseStore,
  taskText,
  waitForHookRuns,
  type HookFixture,
} from "./git-hook-setup";
import { backgroundHelpers } from "./w35-r0-p5-hook-background-fixture";

/**
 * W35 R0 P5 Stage 6 (T39 to T43): the background mode of the git hooks, which
 * the owner decided on 2026-11-28 (OD-P5-1 to OD-P5-5).
 *
 * - The start: the hook starts the checkpoint as a process of its own and
 *   returns. Git does not wait, also when a pipe or a tool reads its output.
 * - Survival: the started process is in a session of its own, so a signal to
 *   the process group of git, such as the hang-up signal of a closed terminal,
 *   does not reach it.
 * - Overlap: several commits in quick succession leave the store equal to the
 *   files, and at most one background run waits. The waiting run waits at
 *   most 5 seconds for the working run, and then it works too.
 * - The fallback: when the last background run did not end, the next hook
 *   runs the checkpoint in the foreground, and then the background again.
 *
 * Each test waits, with a bound, until no background run is left, through
 * the run files of the temporary Store. No test leaves a process behind.
 */

/**
 * The most time that a git action may take when its hook only starts a background checkpoint, with a free Store.
 * It was 900 ms at first, which a slow runner can pass with no fault. It is 4,000 ms now. The tests with a held
 * Store prove that git does not wait, with a bound that is relative to the end of the background run.
 */
const START_BOUND_MS = 4_000;

let fixture: HookFixture;

beforeEach(() => {
  fixture = createHookFixture("make-docs-w35-p5-bg-");
});

afterEach(() => {
  fixture.cleanup();
});

const { mark, isAlive, until, commitNoWait } = backgroundHelpers(() => fixture);

describe.skipIf(!existsSync(CLI))("W35 R0 P5 the background start (T39; A62w, A62x)", () => {
  it("a commit returns before the checkpoint ends and prints nothing, and the store has the edit when the background run ended", async () => {
    const root = project(fixture);
    // Another process holds the Store, so the background run cannot end before git returns.
    const holder = await holdStore(fixture);
    let commit;
    try {
      commit = commitNoWait(root, "Build the new parser.");
      // Git is back, the run still waits, and the store does not have the edit yet.
      expect(`${commit.status}:${commit.output}`).toBe("0:");
      expect(commit.ms).toBeLessThan(START_BOUND_MS);
      await until(() => mark(root, "working.json") !== null, "the working mark of the background run");
      expect(hookRunState(fixture, root).busy).toBe(true);
    } finally {
      await releaseStore(holder);
    }
    expect(taskText(fixture, root) === "Build the parser." || taskText(fixture, root) === "Build the new parser.").toBe(true);
    waitForHookRuns(fixture.store);
    const run = lastHookRunSince(fixture.store, commit.since);
    expect(run).toMatchObject({ mode: "background", outcome: "ran", event: "commit", exitCode: 0, output: "Checkpoint: 1 file imported.\n", errorOutput: "" });
    expect(taskText(fixture, root)).toBe("Build the new parser.");
    expect(fixture.proof.git(root, ["status", "--porcelain"]).stdout).toBe("");
    // The start mark is gone, so the next hook knows that this run ended.
    expect(mark(root, "started.json")).toBeNull();
    recordHookFact(fixture.proof, "background-start", { commitMs: commit.ms, output: commit.output, storeAfterRun: "has the edit" });
  }, 60_000);

  it("git returns at once also when a pipe reads its output, and when a tool captures its output", async () => {
    const root = project(fixture);
    const times: Record<string, number> = {};
    for (const step of ["plain", "piped", "captured"] as const) {
      // Each call gets its own full Store wait. No later run can hide an earlier run that held a pipe.
      editTask(fixture.proof, root, `Build parser ${step}.`);
      fixture.gitNoWait(root, ["add", "-A"]);
      const holder = await holdStore(fixture);
      const started = Date.now();
      let returnedAt: number | null = null;
      let busyAtReturn = false;
      let result: { status: number | null; output: string } | null = null;
      try {
        if (step === "plain") {
          // Files give a baseline with no output pipe between the test and git.
          const outputFile = path.join(fixture.proof.root, "plain-output");
          const fd = openSync(outputFile, "w");
          try {
            const plain = spawnSync(fixture.proof.gitPath, ["commit", "-m", step], { cwd: root, env: fixture.onPath, stdio: ["ignore", fd, fd], timeout: 30_000 });
            result = { status: plain.status, output: readFileSync(outputFile, "utf8") };
          } finally {
            closeSync(fd);
          }
        } else if (step === "piped") {
          // `cat` ends only when every writer of the pipe closed it.
          const piped = spawnSync("sh", ["-c", `${shellQuote(fixture.proof.gitPath)} commit -m piped 2>&1 | cat`], { cwd: root, env: fixture.onPath, encoding: "utf8", timeout: 30_000 });
          result = { status: piped.status, output: `${piped.stdout ?? ""}${piped.stderr ?? ""}` };
        } else {
          result = await new Promise<{ status: number | null; output: string }>((resolve, reject) => {
            const child = spawn(fixture.proof.gitPath, ["commit", "-m", step], { cwd: root, env: fixture.onPath, stdio: ["ignore", "pipe", "pipe"], timeout: 30_000 });
            let output = "";
            child.stdout.on("data", (chunk) => { output += String(chunk); });
            child.stderr.on("data", (chunk) => { output += String(chunk); });
            child.on("error", reject);
            // `close` waits for both output pipes as well as the process.
            child.on("close", (status) => resolve({ status, output }));
          });
        }
        returnedAt = Date.now();
        times[step] = returnedAt - started;
        busyAtReturn = hookRunState(fixture, root).busy;
        recordHookFact(fixture.proof, "background-start-returned", { step, startedAt: new Date(started).toISOString(), returnedAt: new Date(returnedAt).toISOString(), wallMs: times[step], busyAtReturn });
        // Keep the Store held until this run ends, so its full wait is measured even when git was slow.
        waitForHookRuns(fixture.store);
      } finally {
        const run = lastHookRunSince(fixture.store, started);
        recordHookFact(fixture.proof, "background-start-run", {
          step, wallMs: times[step] ?? null, plainMs: times.plain ?? null,
          extraMs: times[step] === undefined ? null : times[step]! - times.plain!,
          busyAtReturn, startedAt: run?.startedAt ?? null, endedAt: run?.endedAt ?? null,
          backgroundRunMs: run ? Date.parse(run.endedAt) - Date.parse(run.startedAt) : null,
          returnedBeforeRunEndMs: run && returnedAt !== null ? Date.parse(run.endedAt) - returnedAt : null,
          run,
        });
        await releaseStore(holder);
      }
      const run = lastHookRunSince(fixture.store, started);
      expect(result?.status).toBe(0);
      expect(result?.output).toContain(step);
      expect(result?.output).not.toContain("Checkpoint");
      expect(run).toMatchObject({ mode: "background", outcome: "ran", event: "commit", exitCode: 1 });
      expect(Date.parse(run!.startedAt)).toBeGreaterThanOrEqual(started);
      expect(Date.parse(run!.endedAt) - Date.parse(run!.startedAt)).toBeGreaterThanOrEqual(4900);
      // A slow start may exceed 900 ms. Waiting for the checkpoint must still fail, on every platform.
      expect(busyAtReturn).toBe(true);
      expect(Date.parse(run!.endedAt) - returnedAt!).toBeGreaterThan(1000);
    }
    checkpoint(fixture, root);
    expect(taskText(fixture, root)).toBe("Build parser captured.");
    recordHookFact(fixture.proof, "background-start-piped", times);
  }, 120_000);

  it("the hooks after a merge and a rewrite start the background run in the same way, and a branch change starts none", () => {
    const root = project(fixture);
    editTask(fixture.proof, root, "Build the new parser.");
    // A branch change: Make Docs has no hook there, so no background run starts and the store keeps its text.
    const branch = fixture.proof.git(root, ["checkout", "-q", "-b", "topic"], { env: fixture.onPath });
    expect(`${branch.status}:${branch.stdout}${branch.stderr}`).toBe("0:");
    expect(lastHookRunSince(fixture.store, 0)).toBeNull();
    expect(taskText(fixture, root)).toBe("Build the parser.");
    // An amended commit: two hooks, no line, and the store has the edit after the runs.
    commitAll(fixture, root);
    editTask(fixture.proof, root, "Build the newest parser.");
    fixture.proof.git(root, ["add", "-A"]);
    const amend = fixture.proof.git(root, ["commit", "-q", "--amend", "-m", "Amended"], { env: fixture.onPath });
    expect(`${amend.status}:${amend.stdout}${amend.stderr}`).toBe("0:");
    expect(taskText(fixture, root)).toBe("Build the newest parser.");
    expect(checkpoint(fixture, root).nothingDue).toBe(true);
  }, 60_000);
});

describe.skipIf(!existsSync(CLI))("W35 R0 P5 the background run survives the end of what started it (T40; A62y)", () => {
  it.skipIf(process.platform === "win32")("the run is the leader of its own process group, and a hang-up signal to the group of git does not stop it", async () => {
    const root = project(fixture);
    const holder = await holdStore(fixture);
    let pid = 0;
    let shell;
    try {
      editTask(fixture.proof, root, "Build the new parser.");
      fixture.gitNoWait(root, ["add", "-A"]);
      // A shell in a process group of its own, as the shell of a terminal has one. It commits and then stays.
      shell = spawn("sh", ["-c", `${shellQuote(fixture.proof.gitPath)} commit -q -m hang-up; sleep 30`], { cwd: root, env: fixture.onPath, detached: true, stdio: "ignore" });
      const ended = new Promise<NodeJS.Signals | null>((resolve) => shell!.on("close", (_status: number | null, signal: NodeJS.Signals | null) => resolve(signal)));
      await until(() => typeof mark(root, "working.json")?.pid === "number", "the working mark of the background run");
      pid = mark(root, "working.json")!.pid!;
      // The run leads a process group of its own: a signal 0 to that group finds it. It is not in the group of the shell.
      expect(() => process.kill(-pid, 0)).not.toThrow();
      expect(pid).not.toBe(shell.pid);
      // The terminal closes: the hang-up signal goes to each process of the group of the shell.
      process.kill(-shell.pid!, "SIGHUP");
      expect(await ended).toBe("SIGHUP");
      await new Promise((resolve) => setTimeout(resolve, 300));
      // The background run still runs, and it still waits for the Store.
      expect(isAlive(pid)).toBe(true);
      expect(hookRunState(fixture, root).busy).toBe(true);
    } finally {
      if (shell?.pid) { try { process.kill(-shell.pid, "SIGKILL"); } catch { /* It is gone. */ } }
      await releaseStore(holder);
    }
    waitForHookRuns(fixture.store);
    // The process ends a moment after it removed its start mark.
    await until(() => !isAlive(pid), "the end of the background process");
    expect(lastHookRunSince(fixture.store, 0)).toMatchObject({ pid, outcome: "ran", exitCode: 0, output: "Checkpoint: 1 file imported.\n" });
    expect(taskText(fixture, root)).toBe("Build the new parser.");
    recordHookFact(fixture.proof, "background-survives-hang-up", { ownProcessGroup: true, afterHangUp: "runs to its end and imports" });
  }, 60_000);

  it("the run goes on after the process that ran git ended, and it leaves no process behind", async () => {
    const root = project(fixture);
    const holder = await holdStore(fixture);
    let pid = 0;
    try {
      editTask(fixture.proof, root, "Build the new parser.");
      fixture.gitNoWait(root, ["add", "-A"]);
      const parent = spawn(fixture.proof.gitPath, ["commit", "-q", "-m", "parent ends"], { cwd: root, env: fixture.onPath, stdio: "ignore" });
      expect(await new Promise<number | null>((resolve) => parent.on("close", (status) => resolve(status)))).toBe(0);
      await until(() => typeof mark(root, "working.json")?.pid === "number", "the working mark of the background run");
      pid = mark(root, "working.json")!.pid!;
      // Git and the hook shell are gone, and the run is there.
      expect(isAlive(pid)).toBe(true);
    } finally {
      await releaseStore(holder);
    }
    waitForHookRuns(fixture.store);
    await until(() => !isAlive(pid), "the end of the background process");
    expect(taskText(fixture, root)).toBe("Build the new parser.");
    // No run file of a live run is left: only the file of the last run.
    expect(readdirSync(hookRunState(fixture, root).dir).sort()).toEqual(["last.json"]);
  }, 60_000);
});

describe.skipIf(!existsSync(CLI))("W35 R0 P5 overlapping background runs (T41; A62z)", () => {
  it("ten commits in a loop, and then one direct checkpoint: the store agrees with the files, and no outcome is lost", () => {
    const root = project(fixture);
    const started = Date.now();
    for (let index = 1; index <= 10; index += 1) {
      const commit = commitNoWait(root, `Build parser ${index}.`);
      expect(`${commit.status}:${commit.output}`).toBe("0:");
    }
    const loopMs = Date.now() - started;
    waitForHookRuns(fixture.store);
    expect(taskText(fixture, root)).toBe("Build parser 10.");
    // A direct run finds nothing due: the hook runs lost no edit, and no file waits.
    const direct = checkpoint(fixture, root);
    expect([direct.nothingDue, direct.imported, direct.waiting, direct.conflicts]).toEqual([true, [], [], []]);
    expect(fixture.proof.git(root, ["status", "--porcelain"]).stdout).toBe("");
    expect(readdirSync(hookRunState(fixture, root).dir).sort()).toEqual(["last.json"]);
    recordHookFact(fixture.proof, "ten-commits-in-a-loop", { loopMs, store: "equal to the files", direct: "nothing due" });
  }, 120_000);

  it("at most one background run of a checkout waits, and a run that finds a waiting run ends at once", async () => {
    const root = project(fixture);
    const holder = await holdStore(fixture);
    const pids: number[] = [];
    let alive: number[] = [];
    let covered = 0;
    try {
      // Six commits while the Store is held. The first run works, and it waits for the Store.
      for (let index = 1; index <= 6; index += 1) {
        const commit = commitNoWait(root, `Build parser ${index}.`);
        expect(`${commit.status}:${commit.output}`).toBe("0:");
        const pid = mark(root, "started.json")?.pid;
        if (typeof pid === "number") pids.push(pid);
        if (index === 1) await until(() => mark(root, "working.json") !== null, "the working mark of the first run");
        if (index === 2) await until(() => mark(root, "pending.json") !== null, "the pending mark of the second run");
      }
      expect(new Set(pids).size).toBe(6);
      // The third to the sixth run found the waiting run, so each one ended at once.
      await until(() => pids.slice(2).every((pid) => !isAlive(pid)), "the end of each covered run");
      alive = pids.filter(isAlive);
      covered = pids.length - alive.length;
      expect(alive).toEqual(pids.slice(0, 2));
      expect(mark(root, "working.json")?.pid).toBe(pids[0]);
      expect(mark(root, "pending.json")?.pid).toBe(pids[1]);
    } finally {
      await releaseStore(holder);
    }
    waitForHookRuns(fixture.store);
    // The waiting run read the files after the last commit, so the store holds the last edit.
    expect(taskText(fixture, root)).toBe("Build parser 6.");
    expect(checkpoint(fixture, root).nothingDue).toBe(true);
    expect(pids.some(isAlive)).toBe(false);
    recordHookFact(fixture.proof, "pile-up-bound", { started: pids.length, aliveWhileHeld: alive.length, endedAtOnce: covered, queueWaitMs: GIT_HOOK_RUN_QUEUE_WAIT_MS });
  }, 120_000);
});

describe.skipIf(!existsSync(CLI))("W35 R0 P5 a working run that lasts longer than the wait of the waiting run (T41; A62z)", () => {
  it("the waiting run waits about 5 seconds for a working run that still lives, then it works too, and the store agrees with the files at the end", async () => {
    const root = project(fixture);
    const dir = hookRunState(fixture, root).dir;
    mkdirSync(dir, { recursive: true });
    // A working run that lasts longer than the wait: a live process that the test controls holds the working mark.
    const long = spawn(process.execPath, ["-e", "process.stdin.on('end', () => process.exit(0)); process.stdin.resume();"], { cwd: fixture.proof.root, env: fixture.proof.env, stdio: ["pipe", "ignore", "ignore"] });
    const longEnded = new Promise<void>((resolve) => long.on("close", () => resolve()));
    let run;
    let both = false;
    try {
      const refresh = () => writeFileSync(path.join(dir, "working.json"), JSON.stringify({ token: "a-long-working-run", pid: long.pid, at: new Date().toISOString() }));
      refresh();
      const commit = commitNoWait(root, "Build the new parser.");
      expect(`${commit.status}:${commit.output}`).toBe("0:");
      // The new run waits: it holds the pending mark, and the store does not have the edit.
      await until(() => typeof mark(root, "pending.json")?.pid === "number", "the pending mark of the waiting run");
      const waiting = mark(root, "pending.json")!.pid!;
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      expect(mark(root, "pending.json")?.pid).toBe(waiting);
      expect(taskText(fixture, root)).toBe("Build the parser.");
      // After the wait the run works too: the working mark is its own now, while the long run still lives.
      await until(() => mark(root, "working.json")?.pid === waiting, "the working mark of the run that waited", 20_000);
      both = isAlive(long.pid!);
      waitForHookRuns(fixture.store);
      run = lastHookRunSince(fixture.store, commit.since);
    } finally {
      long.stdin.end();
      await longEnded;
    }
    expect(both).toBe(true);
    // The run waited the bound for the working run, and not longer, and then it imported.
    const ms = Date.parse(run!.endedAt) - Date.parse(run!.startedAt);
    expect(ms).toBeGreaterThanOrEqual(GIT_HOOK_RUN_QUEUE_WAIT_MS - 200);
    expect(ms).toBeLessThan(GIT_HOOK_RUN_QUEUE_WAIT_MS + 5_000);
    expect(run).toMatchObject({ outcome: "ran", exitCode: 0, output: "Checkpoint: 1 file imported.\n" });
    // The store agrees with the files: a direct run finds nothing due.
    expect(taskText(fixture, root)).toBe("Build the new parser.");
    const direct = checkpoint(fixture, root);
    expect([direct.nothingDue, direct.imported, direct.waiting, direct.conflicts]).toEqual([true, [], [], []]);
    expect(fixture.proof.git(root, ["status", "--porcelain"]).stdout).toBe("");
    recordHookFact(fixture.proof, "working-run-longer-than-the-wait", { waitedMs: ms, bothAtTheSameTime: both, store: "equal to the files" });
  }, 60_000);
});
