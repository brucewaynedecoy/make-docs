import { expect } from "vitest";

import { CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS } from "../src/operations/work/work-queue/checkpoint";
import { GIT_HOOK_RUN_ENV, GIT_HOOK_RUN_FOREGROUND } from "../src/store/git-hook-runs";
import { type HookFixture } from "./git-hook-setup";
import type { GitHookLastRun } from "../src/store/git-hook-runs";

/**
 * The most time that a git action with the hooks may take when its hook only starts a background checkpoint.
 * It was 900 ms at first. The Windows job of the platform run of commit 08c1e555 took 2,602 ms for a true merge
 * on a slow runner, so the bound is 4,000 ms now. It stays below the 5,000 ms that a background run waits for a
 * held Store, so a git action that waits for the Store still fails this bound.
 */
export const BACKGROUND_COMMIT_BOUND_MS = 4_000;

/**
 * The upper time bound of a background run that meets one held wait for the Store: the bound of 5,000 ms, the
 * cost of the run, and a margin for a slow shared test machine. It is far below the owner wait time of 30,000 ms.
 * The margin was 4,000 ms at first. The macOS job of the platform run of commit 4a211d4c took 9,738 ms for this
 * run, so the margin is 12,000 ms now. A run that waits the old 30,000 ms still fails this bound.
 */
export const BACKGROUND_HELD_RUN_BOUND_MS = CHECKPOINT_GIT_HOOK_BACKGROUND_STORE_WAIT_MS + 12_000;

export function timed<T>(run: () => T): { result: T; ms: number } {
  const started = Date.now();
  const result = run();
  return { result, ms: Date.now() - started };
}

/** The time that a background run took, from its start to its end, in milliseconds. */
export function runMs(run: GitHookLastRun | null): number {
  expect(run).not.toBeNull();
  return Date.parse(run!.endedAt) - Date.parse(run!.startedAt);
}

export function hookTimers(getFixture: () => HookFixture) {
  /** The environment of a run in the foreground fallback: the value that the start code sets for it. */
  function foregroundEnv(): NodeJS.ProcessEnv {
    return { ...getFixture().proof.env, [GIT_HOOK_RUN_ENV]: GIT_HOOK_RUN_FOREGROUND };
  }

  /** Run git with the hooks and do not wait for the background checkpoint. The time is the time of the git action alone. */
  function gitTimed(cwd: string, args: string[]): { result: { status: number | null; stdout: string; stderr: string }; ms: number; since: number } {
    const since = Date.now() - 5;
    const run = timed(() => getFixture().gitNoWait(cwd, args, { env: getFixture().onPath, allowFailure: true }));
    return { ...run, since };
  }

  return { foregroundEnv, gitTimed };
}
