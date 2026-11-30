import { createHash, randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

import { STORE_DATABASE_FILE, resolveStoreRoot } from "./paths";

/**
 * W35 R0 P6 (PRD 28 R-HARNESS-23, PRD 52 R-WORK-CHECKPOINT-16): how the hook of an agent tool runs the checkpoint.
 *
 * The hook entry sets `MAKE_DOCS_AGENT_HOOK_RUN=<harness ID>` and runs
 * `make-docs project checkpoint --event session-start` or `--event turn-end`. This module then decides, before the
 * CLI loads the rest of its code:
 *
 * - The project: the folder of the session, or the nearest folder above it that holds a Make Docs project config.
 *   With no such folder the run does nothing.
 * - The Store: with no Store database the run does nothing. The checkpoint could import nothing there.
 * - At `turn-end`: when no work file changed since the last hook run of this checkout, the run does nothing. The
 *   test reads the name, the size, and the change time of each file in the work folders. It reads no file body
 *   and no Store.
 *
 * The run itself is a trigger run in the foreground: it imports only and writes no project file. It prints the
 * short form, and only when something is due. It never fails the agent tool: each error ends with no output and
 * exit code 0.
 *
 * The mark of the last run of a checkout is one small file in the Store folder, in `agent-hook-runs/`, beside the
 * run files of the git hooks. It is no row of the Store database and no file of the project. Only a run in which
 * the work store was in charge and the sync step ran writes it (PRD 52 R-WORK-CHECKPOINT-16). So a run with no
 * usable Store, in a checkout that is not bound, or with read access only writes no mark, and a file change is
 * never marked as handled when no run imported it. A mark that is gone only makes the next run do the full check.
 * This module must stay small: it loads before the CLI, at each turn of each session.
 */

/** The hook entry sets this variable. A person does not set it. */
export const AGENT_HOOK_RUN_ENV = "MAKE_DOCS_AGENT_HOOK_RUN";
/** The events that the hook of an agent tool gives. */
export const AGENT_HOOK_RUN_EVENTS: readonly string[] = ["session-start", "turn-end"];
/**
 * W35 R0 P7: the agent tools whose hook prints nothing, by the value of the variable. The real run of the third
 * agent tool showed that the output of its hook at a session start does not reach the model, and no run shows
 * what the tool does with the output at the end of a turn. So its hook syncs and stays silent.
 */
export const AGENT_HOOK_QUIET_HARNESSES: readonly string[] = ["github-copilot"];
/** The folder of the marks, in the Store folder. */
export const AGENT_HOOK_RUNS_DIR = "agent-hook-runs";
/** The most bytes of a mark file that a run reads. A mark has about 150 bytes. */
const MARK_FILE_LIMIT = 4096;
/** The folders whose files the turn-end test reads. They are the work file roots of the work store. */
const WORK_FOLDERS = ["docs/work", ".make-docs/archive/work"] as const;
/** The most folders above the session folder that the project search reads. */
const PROJECT_SEARCH_DEPTH = 32;
/** The most entries that the turn-end test reads. With more, the run does the full check. */
const WORK_ENTRY_LIMIT = 20_000;

/** True when the hook of an agent tool started this process with one of its events. */
export function isAgentHookRun(event: string | null | undefined, env: NodeJS.ProcessEnv = process.env): boolean {
  return (env[AGENT_HOOK_RUN_ENV] ?? "") !== "" && typeof event === "string" && AGENT_HOOK_RUN_EVENTS.includes(event);
}

function slashPath(target: string): string {
  return target.split(path.sep).join("/");
}

function realRoot(root: string): string {
  try { return realpathSync.native(root); } catch { return path.resolve(root); }
}

/** The nearest folder at or above `start` that holds a Make Docs project config, or null. */
export function findAgentHookProjectRoot(start: string): string | null {
  let current = path.resolve(start);
  for (let depth = 0; depth < PROJECT_SEARCH_DEPTH; depth += 1) {
    if (existsSync(path.join(current, ".make-docs", "config.yaml"))) return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
  return null;
}

/** A digest of the name, the size, and the change time of each file and folder of the work folders. Null when it cannot be read. */
export function workFilesMark(root: string): string | null {
  const hash = createHash("sha256");
  let entries = 0;
  const walk = (relative: string): boolean => {
    let names: string[];
    try {
      const stat = statSync(path.join(root, relative));
      if (!stat.isDirectory()) return true;
      hash.update(`d\0${relative}\0${stat.mtimeMs}\n`);
      names = readdirSync(path.join(root, relative)).sort();
    } catch (error) {
      // A work folder that does not exist is a fact of the state. Each other error ends the test.
      if ((error as NodeJS.ErrnoException).code === "ENOENT") { hash.update(`-\0${relative}\n`); return true; }
      return false;
    }
    for (const name of names) {
      entries += 1;
      if (entries > WORK_ENTRY_LIMIT) return false;
      const child = `${relative}/${name}`;
      try {
        const stat = statSync(path.join(root, child));
        if (stat.isDirectory()) { if (!walk(child)) return false; }
        else hash.update(`f\0${child}\0${stat.size}\0${stat.mtimeMs}\n`);
      } catch {
        return false;
      }
    }
    return true;
  };
  for (const folder of WORK_FOLDERS) if (!walk(folder)) return null;
  return hash.digest("hex");
}

/** The folder of the marks, or null when this computer has no Store database. It makes no folder. */
function marksDir(env: NodeJS.ProcessEnv): string | null {
  const storeRoot = resolveStoreRoot({ env });
  return existsSync(path.join(storeRoot, STORE_DATABASE_FILE)) ? path.join(storeRoot, AGENT_HOOK_RUNS_DIR) : null;
}

/** The file of the mark of one checkout, or null when this computer has no Store database. The name is a digest of the project folder. */
export function agentHookMarkFile(root: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const dir = marksDir(env);
  if (dir === null) return null;
  const digest = createHash("sha256").update(slashPath(realRoot(root))).digest("hex");
  return path.join(dir, `${digest}.json`);
}

/**
 * True when the folder of the marks is a real folder that only this person can write. A link is never followed.
 * On a POSIX computer the folder must belong to this person, with no write bit for the group or for others.
 */
function marksDirIsSafe(dir: string): boolean {
  try {
    const stat = lstatSync(dir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) return false;
    const uid = process.getuid?.();
    if (uid !== undefined && (stat.uid !== uid || (stat.mode & 0o022) !== 0)) return false;
    return true;
  } catch {
    return false;
  }
}

function readMark(file: string): string | null {
  try {
    if (!marksDirIsSafe(path.dirname(file))) return null;
    const stat = lstatSync(file);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.size > MARK_FILE_LIMIT) return null;
    const value = JSON.parse(readFileSync(file, "utf8")) as { mark?: unknown };
    return typeof value.mark === "string" ? value.mark : null;
  } catch {
    return null;
  }
}

function writeMark(file: string, mark: string): void {
  try {
    const dir = path.dirname(file);
    // The Store folder exists, because the checkpoint just used it. So this makes one folder at most.
    try { mkdirSync(dir, { mode: 0o700 }); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") return; }
    if (!marksDirIsSafe(dir)) return;
    const temporary = `${file}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
    // `wx` makes the file and never opens a file or a link that is there.
    writeFileSync(temporary, `${JSON.stringify({ schemaVersion: 1, mark, at: new Date().toISOString() })}\n`, { flag: "wx", mode: 0o600 });
    try { renameSync(temporary, file); } catch { try { unlinkSync(temporary); } catch { /* It stays as a temporary file. */ } }
  } catch { /* With no mark, the next run does the full check. */ }
}

/** What the checkpoint of this process said. Only a run that the hook of an agent tool started sets it. */
let checkpointDidTheWork = false;

/**
 * The checkpoint operation calls this with its result, in a run that the hook of an agent tool started. The mark is
 * for a run in which the work store was in charge and the sync step ran. A result with another authority, or
 * with no sync step, means that nothing imported the changed files, so that run writes no mark.
 */
export function noteAgentHookCheckpoint(result: { authority?: unknown; syncRan?: unknown } | null | undefined): void {
  checkpointDidTheWork = result !== null && result !== undefined && result.authority === "store" && result.syncRan === true;
}

export type AgentHookStartResult =
  /** Not a call of a hook entry. The CLI runs as it always does. */
  | { kind: "none" }
  /** The hook has nothing to do. This process ends now, with exit code 0 and no output. */
  | { kind: "skip" }
  /** This process runs the checkpoint. `argv` is the command with the project folder. `finish` writes the mark and the output. */
  | { kind: "run"; argv: string[]; event: string; finish(exitCode: number, output: string): string };

/**
 * Decide what this process is, at the start of the CLI. It never throws. A call with `--json` is not a hook call:
 * it must print its JSON, so it runs as without the variable.
 */
export function beginAgentHookRun(argv: readonly string[], env: NodeJS.ProcessEnv = process.env, cwd = process.cwd()): AgentHookStartResult {
  try {
    if ((env[AGENT_HOOK_RUN_ENV] ?? "") === "") return { kind: "none" };
    if (argv[0] !== "project" || argv[1] !== "checkpoint") return { kind: "none" };
    let event: string | null = null;
    let given: string | null = null;
    for (let index = 2; index < argv.length; index += 1) {
      if (argv[index] === "--json") return { kind: "none" };
      if (argv[index] === "--event") event = argv[index + 1] ?? null;
      else if (argv[index] === "--target-root" && argv[index + 1]) given = path.resolve(cwd, argv[index + 1]!);
    }
    if (event === null || !AGENT_HOOK_RUN_EVENTS.includes(event)) return { kind: "none" };
    const root = given ?? findAgentHookProjectRoot(cwd);
    if (root === null || !existsSync(path.join(root, ".make-docs", "config.yaml"))) return { kind: "skip" };
    // With no Store database the checkpoint can import nothing, so the run ends here. It makes no Store.
    const markFile = agentHookMarkFile(root, env);
    if (markFile === null) return { kind: "skip" };
    const mark = workFilesMark(root);
    if (event === "turn-end" && mark !== null && readMark(markFile) === mark) return { kind: "skip" };
    checkpointDidTheWork = false;
    const runArgv = given === null ? [...argv, "--target-root", root] : [...argv];
    return {
      kind: "run",
      argv: runArgv,
      event,
      finish(exitCode, output) {
        if (exitCode !== 0) return "";
        // The mark says "a run imported this state of the work files". So only a run in which the work store was
        // in charge and the sync step ran writes it. A trigger run writes no project file, so the mark from
        // before the run is the state after it.
        if (mark !== null && checkpointDidTheWork) writeMark(markFile, mark);
        return renderAgentHookOutput(event!, output, env[AGENT_HOOK_RUN_ENV] ?? "");
      },
    };
  } catch {
    return { kind: "none" };
  }
}

/**
 * The text that the hook gives to the agent tool. At `session-start` it is the plain lines, which each proven
 * agent tool adds to the context of the agent. At `turn-end` it is one JSON object with the field
 * `systemMessage`, which each proven agent tool shows to the person and does not take as a reason to go on with
 * the turn. Nothing due gives no text.
 */
export function renderAgentHookOutput(event: string, output: string, harness = ""): string {
  const text = output.trim();
  if (text === "") return "";
  if (AGENT_HOOK_QUIET_HARNESSES.includes(harness)) return "";
  if (event === "turn-end") return `${JSON.stringify({ systemMessage: text })}\n`;
  return `${text}\n`;
}
