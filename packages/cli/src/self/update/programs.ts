import { spawn, type ChildProcess } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { commandFileState, programOf, type ToolCopy } from "./copies";
import { nodeOf, packageManagerEnv } from "./manager-command";
import type { SearchScope } from "./search-scope";

/**
 * The programs that `make-docs update` starts: a package manager, and a copy of the tool to ask
 * for its version (W38 R0 P2; PRD 39 R-UPDATE-6). Before the Yes, no found copy starts, so the
 * plan never loads this file (R-UPDATE-2). A test walks the imports of the plan to prove it.
 */
export interface ProgramResult {
  /** Null: the program did not start, or a signal or the time limit ended it. */
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

export interface ProgramOptions {
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
}

export type RunProgram = (file: string, args: readonly string[], options?: ProgramOptions) => Promise<ProgramResult>;

const OUTPUT_LIMIT = 200_000;

/**
 * Stop a program of `runProgram` and what it started. On macOS and Linux, `detached` made the
 * child the leader of a new group (`setsid`) before its program started, so the number of the
 * group is the number of the child. The system can give that number to another program after the
 * child ended. Then nothing gets a signal.
 */
export function stopProgram(child: Pick<ChildProcess, "pid" | "exitCode" | "signalCode" | "kill">, platform: NodeJS.Platform = process.platform, signalGroup: typeof process.kill = process.kill): void {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
  try {
    if (platform === "win32") child.kill("SIGKILL");
    else signalGroup(-child.pid, "SIGKILL");
  } catch { /* It ended already. */ }
}

/**
 * Run one program and wait for it. It gets no input, so it can ask no question. It runs in its
 * own process group, so Ctrl+C in the terminal does not stop it in the middle of a change.
 * The work folder is neutral, so a project near the person cannot change what it does.
 */
export const runProgram: RunProgram = (file, args, options = {}) => new Promise((resolve) => {
  const windows = process.platform === "win32";
  const script = windows && /\.(?:cmd|bat)$/i.test(file);
  const quote = (value: string): string => script ? `"${value}"` : value;
  const child = spawn(quote(file), args.map(quote), {
    cwd: os.tmpdir(), env: options.env ?? process.env, stdio: ["ignore", "pipe", "pipe"], detached: true, windowsHide: true, shell: script,
  });
  const text = { stdout: "", stderr: "" };
  for (const name of ["stdout", "stderr"] as const) {
    child[name].setEncoding("utf8");
    child[name].on("data", (part: string) => { text[name] = `${text[name]}${part}`.slice(-OUTPUT_LIMIT); });
  }
  let ended = false;
  const end = (exitCode: number | null): void => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    resolve({ exitCode, ...text });
  };
  const timer = options.timeoutMs === undefined ? undefined : setTimeout(() => {
    stopProgram(child);
    end(null);
  }, options.timeoutMs);
  child.on("error", (error) => { text.stderr += error.message; end(null); });
  child.on("close", (code) => { end(code); });
});

/**
 * Ask one copy for its version. The caller knows the owner of the copy. Null: it gives no version.
 * A copy of npm also needs its command file. Without it, nobody can start the copy.
 */
export async function askVersion(scope: SearchScope, copy: ToolCopy, run: RunProgram = runProgram, options: { /** Ask the program itself. */ withoutCommandFile?: boolean } = {}): Promise<string | null> {
  try {
    const node = nodeOf(scope, copy);
    let command: [string, string[]];
    if (copy.owner === "npm") {
      const program = programOf(scope, copy.packageRoot);
      if (program === null || (!options.withoutCommandFile && !["ok", "unknown"].includes(commandFileState(scope, copy.packageRoot, copy.prefix)))) return null;
      command = [node, [scope.assertMayRun(program)]];
    } else {
      scope.assertMayRun(copy.path);
      command = [copy.path, []];
    }
    const result = await run(command[0], [...command[1], "--version"], { env: packageManagerEnv(scope.env, [path.dirname(node)]), timeoutMs: 30_000 });
    const version = result.stdout.trim();
    return result.exitCode === 0 && /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/.test(version) ? version : null;
  } catch {
    return null;
  }
}
