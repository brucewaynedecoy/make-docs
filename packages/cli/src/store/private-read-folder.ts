import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { isMainThread } from "node:worker_threads";
import { platform } from "../platform";
import { STORE_DATABASE_FILE } from "./paths";

/**
 * The private temporary folder of one read-only review (W38 R0 P1; PRD 38 R-LIFE-9).
 *
 * It holds the copy of the Store and the copies of Git index files. The records in it are
 * private, so only its owner can open it, and it never stands in a folder that a person or an
 * agent tool uses for something else. The place is checked by its real path, so a link in
 * TMPDIR cannot hide it.
 *
 * Node.js 24 gives no way to open a SQLite database from bytes in memory, so the copy needs
 * files with names. A hard kill cannot be caught. The marker file therefore names the process,
 * and the next run removes the folder of a process that is gone.
 */
export interface PrivateReadFolder {
  /** The private Store folder. */
  store: string;
  /** The private copies of Git index files. */
  git: string;
  /** Stops when a project of the Store holds this folder. The list is known only after the copy. */
  assertOutside(projects: readonly string[]): void;
}

export interface PrivateReadOptions {
  /** The caller handles Ctrl+C and the other stop signals, so this read does not end the process. */
  callerHandlesSignals?: boolean;
}

const NAME = "make-docs-store-read-";
const OWN_NAME = /^make-docs-store-read-[A-Za-z0-9]{6}$/;
const MARKER = "make-docs-private-copy.json";
const MARKER_KIND = "make-docs-private-read-copy";
const AGENT_FOLDERS = new Set([".claude", ".codex", ".copilot", ".agents", ".cursor", ".gemini"]);
const AGENT_FOLDER_VARIABLES = ["CLAUDE_CONFIG_DIR", "CODEX_HOME", "COPILOT_HOME"];
const STOP_SIGNALS = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 } as const;

/** Typed stop: the temporary folder is in a place where no private copy may be. */
export class PrivateCopyPlaceError extends Error {
  readonly code = "private-copy-place-refused";
  constructor(reason: string, folder: string) {
    super(`Make Docs reads a private copy of its records. It makes that copy in the temporary folder, but ${reason}. Nothing changed. Set ${process.platform === "win32" ? "TEMP" : "TMPDIR"} to a folder outside your projects, the Store, and the folders of your agent tools. Then run the command again. Temporary folder: ${folder}`);
    this.name = "PrivateCopyPlaceError";
  }
}

/** Runs `fn` with a new private folder, and removes that folder at each end that a process can see. */
export async function withPrivateReadFolder<T>(storeRoot: string, fn: (folder: PrivateReadFolder) => Promise<T>, settle: () => Promise<unknown>, options: PrivateReadOptions = {}): Promise<T> {
  const base = privateBase(storeRoot);
  removeLeftCopies(base);
  let root: string | null = null;
  const remove = (): void => {
    if (root === null) return;
    const folder = root;
    const options = { recursive: true, force: true, maxRetries: 5, retryDelay: 50 } as const;
    // The marker goes last. When a file cannot go now, the next run still knows the folder.
    for (const name of readdirSync(folder)) if (name !== MARKER) rmSync(path.join(folder, name), options);
    rmSync(folder, options);
    root = null;
  };
  const quietRemove = (): void => { try { remove(); } catch { /* The next run removes it. */ } };
  // A signal ends a process without its `finally` blocks, so each one removes the copy first.
  const handlers = Object.entries(options.callerHandlesSignals ? {} : STOP_SIGNALS).map(([signal, code]) => [signal, () => { quietRemove(); process.exit(code); }] as const);
  // The handlers are there before the folder is.
  for (const [signal, handler] of handlers) process.on(signal, handler);
  process.on("exit", quietRemove);
  // Every file that SQLite or Make Docs makes in the folder is for its owner only. A worker thread cannot set this.
  const umask = isMainThread ? process.umask(0o077) : null;
  try {
    root = mkdtempSync(path.join(base, NAME));
    chmodSync(root, 0o700);
    writeFileSync(path.join(root, MARKER), JSON.stringify({ kind: MARKER_KIND, pid: process.pid, hostname: platform.hostname }), { flag: "wx", mode: 0o600 });
    const [store, git] = [path.join(root, "store"), path.join(root, "git")];
    for (const folder of [store, git]) mkdirSync(folder, { mode: 0o700 });
    return await fn({
      store, git,
      assertOutside(projects) {
        if (projects.some((project) => isInside(project, base))) throw new PrivateCopyPlaceError("that folder is inside a Make Docs project", base);
      },
    });
  } finally {
    // A signal that came during the work is handled here, and is not lost with its handler.
    await settle();
    if (umask !== null) process.umask(umask);
    for (const [signal, handler] of handlers) process.off(signal, handler);
    try { remove(); } finally { process.off("exit", quietRemove); }
  }
}

/** The same place and marker for a short read with no wait in it: a refusal that looks at the Git state of one project. */
export function withPrivateIndexFolder<T>(storeRoot: string, fn: (git: string) => T): T {
  const root = mkdtempSync(path.join(privateBase(storeRoot), NAME));
  try {
    chmodSync(root, 0o700);
    writeFileSync(path.join(root, MARKER), JSON.stringify({ kind: MARKER_KIND, pid: process.pid, hostname: platform.hostname }), { flag: "wx", mode: 0o600 });
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function privateBase(storeRoot: string): string {
  const named = path.resolve(os.tmpdir());
  let base: string;
  try {
    base = realpathSync.native(named);
    if (!lstatSync(base).isDirectory()) throw new Error("not a folder");
  } catch {
    throw new PrivateCopyPlaceError("that folder is missing or cannot be read", named);
  }
  if (isInside(storeRoot, base)) throw new PrivateCopyPlaceError("that folder is inside the Make Docs Store", base);
  const agentFolders = AGENT_FOLDER_VARIABLES.flatMap((name) => process.env[name]?.trim() || []).filter((folder) => path.isAbsolute(folder));
  if (agentFolders.some((folder) => isInside(folder, base))) throw new PrivateCopyPlaceError("that folder is inside the folder of an agent tool", base);
  for (let folder = base; ; folder = path.dirname(folder)) {
    const has = (...parts: string[]): boolean => exists(path.join(folder, ...parts));
    if (AGENT_FOLDERS.has(path.basename(folder).toLowerCase())) throw new PrivateCopyPlaceError("that folder is inside the folder of an agent tool", base);
    if (has(".git") || path.basename(folder).toLowerCase() === ".git" || (has("HEAD") && has("objects") && has("refs"))) throw new PrivateCopyPlaceError("that folder is inside a Git folder", base);
    // A Store in the home folder also has the name `.make-docs`. It makes the home folder no project.
    if (!has(".make-docs", STORE_DATABASE_FILE) && (has(".make-docs", "config.yaml") || has(".make-docs", "manifest.json"))) {
      throw new PrivateCopyPlaceError("that folder is inside a Make Docs project", base);
    }
    if (path.dirname(folder) === folder) return base;
  }
}

/** Removes what a killed run of this code left: the name, the marker, the owner, and a process that is gone must all match. */
function removeLeftCopies(base: string): void {
  let names: string[];
  try { names = readdirSync(base); } catch { return; }
  for (const name of names) {
    if (!OWN_NAME.test(name)) continue;
    const folder = path.join(base, name);
    try {
      const mine = (file: string, kind: "isFile" | "isDirectory"): boolean => {
        const stat = lstatSync(file);
        return stat[kind]() && (process.getuid === undefined || stat.uid === process.getuid());
      };
      const marker = path.join(folder, MARKER);
      if (!mine(folder, "isDirectory") || !mine(marker, "isFile")) continue;
      const value = JSON.parse(readFileSync(marker, "utf8")) as { kind?: unknown; pid?: unknown; hostname?: unknown };
      if (value.kind !== MARKER_KIND || typeof value.pid !== "number" || typeof value.hostname !== "string") continue;
      if (platform.processLiveness(value.pid, value.hostname) === "dead") rmSync(folder, { recursive: true, force: true });
    } catch { /* Any doubt: the folder stays. */ }
  }
}

function isInside(folder: string, target: string): boolean {
  return platform.isPathInside(folder, target);
}

function exists(target: string): boolean {
  return lstatSync(target, { throwIfNoEntry: false }) !== undefined;
}
