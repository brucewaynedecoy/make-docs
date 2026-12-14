import { readFileSync } from "node:fs";
import path from "node:path";

import { editTask, hookRunState, type HookFixture } from "./git-hook-setup";

export function backgroundHelpers(getFixture: () => HookFixture) {
  function mark(root: string, name: string): { token?: string; pid?: number; at?: string } | null {
    try { return JSON.parse(readFileSync(path.join(hookRunState(getFixture(), root).dir, name), "utf8")) as { pid?: number }; } catch { return null; }
  }

  function isAlive(pid: number): boolean {
    try { process.kill(pid, 0); return true; } catch (error) { return (error as NodeJS.ErrnoException).code === "EPERM"; }
  }

  async function until(check: () => boolean, what: string, timeoutMs = 15_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (!check()) {
      if (Date.now() >= deadline) throw new Error(`Not seen in ${timeoutMs} ms: ${what}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  /** Stage one edit of the task and commit it with the hooks, with no wait for the background run. */
  function commitNoWait(root: string, text: string, env: NodeJS.ProcessEnv = getFixture().onPath): { status: number | null; output: string; ms: number; since: number } {
    editTask(getFixture().proof, root, text);
    getFixture().gitNoWait(root, ["add", "-A"]);
    const since = Date.now() - 5;
    const result = getFixture().gitNoWait(root, ["commit", "-q", "-m", text], { env, allowFailure: true });
    return { status: result.status, output: `${result.stdout}${result.stderr}`, ms: Date.now() - since - 5, since };
  }

  return { mark, isAlive, until, commitNoWait };
}
