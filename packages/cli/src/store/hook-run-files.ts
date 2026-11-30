import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync, rmdirSync, unlinkSync } from "node:fs";
import path from "node:path";

import { AGENT_HOOK_RUNS_DIR } from "./agent-hook-runs";
import { GIT_HOOK_RUNS_DIR, GIT_HOOK_RUN_FILES, gitHookRunDirMayBeLive, removeGitHookRunDir } from "./git-hook-runs";

/**
 * W35 R0 P7 (PRD 38 R-HOOK-STATE-10; the owner's answer of 2026-11-30 to question P5-3): the hook run files of a
 * project that is gone, for `make-docs setup store check` and `make-docs setup store clean`.
 *
 * The run files are files in the Store folder and no rows of the Store database:
 *
 * - `git-hook-runs/<digest>/`: the run files of the git hooks of one checkout. The digest is of the project folder.
 *   The files `last.json` and `foreground.json` hold that folder in their field `root`.
 * - `agent-hook-runs/<digest>.json`: the mark of the last hook run of an agent tool for one checkout. It holds no
 *   path. So its project folder is known only when the digest is the digest of a folder that the Store names: a
 *   checkout of the Store, or the folder of a git hook run folder.
 *
 * A run file goes only when its project folder is proven to be gone: the folder is known, its digest is the name
 * of the run file, the folder is missing on this computer, and the folder that held it is there. A run file whose folder is there, whose folder
 * cannot be checked, or whose folder is not known stays. A run folder with a run that can be live stays too.
 * Nothing here reads or changes a file of a project.
 */

export type StoreHookRunFileKind = "git-hook-runs" | "agent-hook-runs";

/** The answer of the folder check of Store maintenance: `proven` when the folder is missing. */
export type FolderMissingProof = "proven" | "refuted" | "unknown";

export interface StoreHookRunFile {
  kind: StoreHookRunFileKind;
  /** The full path of the run folder or of the mark file. */
  path: string;
  /** The project folder of the run files, or null when no fact of the Store names it. */
  projectFolder: string | null;
  /** `act`: clean removes it. `keep`: it stays. `skip`: it stays, because something is in doubt, and the reason says what. */
  outcome: "act" | "keep" | "skip";
  reason: string;
  bytes: number;
}

const DIGEST = /^[0-9a-f]{64}$/;
const MARK_FILE = /^([0-9a-f]{64})\.json$/;

function slashPath(target: string): string {
  return target.split(path.sep).join("/");
}

/** The digest that names the run files of a project folder. A run file holds the folder as the hook run wrote it. */
function digestOf(folder: string): string {
  return createHash("sha256").update(slashPath(folder)).digest("hex");
}

function fileBytes(file: string): number {
  try { return lstatSync(file).size; } catch { return 0; }
}

function readRoot(file: string): string | null {
  try {
    const value = JSON.parse(readFileSync(file, "utf8")) as { root?: unknown } | null;
    return value !== null && typeof value === "object" && typeof value.root === "string" && value.root !== "" ? value.root : null;
  } catch {
    return null;
  }
}

function isRealFolder(target: string): boolean {
  try { const stat = lstatSync(target); return stat.isDirectory() && !stat.isSymbolicLink(); } catch { return false; }
}

function isRealFile(target: string): boolean {
  try { const stat = lstatSync(target); return stat.isFile() && !stat.isSymbolicLink(); } catch { return false; }
}

function names(folder: string): string[] {
  try { return isRealFolder(folder) ? readdirSync(folder).sort() : []; } catch { return []; }
}

/**
 * The decision for one run file. A project folder counts as gone only when it is missing and its parent folder is
 * there. When the parent folder is missing too, this computer cannot tell a project that was deleted from a
 * project on a drive that is not connected, so the run files stay. This rule is for the hook run files only.
 */
function decide(projectFolder: string, folderMissing: (folder: string) => FolderMissingProof): Pick<StoreHookRunFile, "outcome" | "reason"> {
  const missing = folderMissing(projectFolder);
  if (missing === "refuted") return { outcome: "keep", reason: `Its project folder ${projectFolder} is there.` };
  if (missing !== "proven") return { outcome: "skip", reason: `Its project folder ${projectFolder} cannot be checked from this computer.` };
  const parent = path.dirname(projectFolder);
  if (parent !== projectFolder && folderMissing(parent) === "refuted") {
    return { outcome: "act", reason: `Its project folder ${projectFolder} is not there now, and the folder ${parent} that held it is there.` };
  }
  return { outcome: "skip", reason: `Its project folder ${projectFolder} cannot be checked from this computer: the folder ${parent} that held it is not there either, as for a drive that is not connected.` };
}

/** True when a run folder holds only what a hook run puts there: real files with the known names. */
function runFolderIsAsExpected(dir: string): boolean {
  return names(dir).every((file) =>
    ((GIT_HOOK_RUN_FILES as readonly string[]).includes(file) || /^(?:started|pending|working|last|foreground)\.json\.\d+\.tmp$/.test(file)) && isRealFile(path.join(dir, file)));
}

/**
 * Each hook run file of the Store folder, with what clean would do with it. It reads only. `knownFolders` are the
 * folders that the Store database names for its checkouts.
 */
export function listStoreHookRunFiles(storeRoot: string, folderMissing: (folder: string) => FolderMissingProof, knownFolders: readonly string[] = []): StoreHookRunFile[] {
  const entries: StoreHookRunFile[] = [];
  // The folders that a fact of the Store names, by the digest of each.
  const folders = new Map<string, string>();
  for (const folder of knownFolders) if (folder) folders.set(digestOf(folder), folder);

  const gitBase = path.join(storeRoot, GIT_HOOK_RUNS_DIR);
  for (const name of names(gitBase)) {
    const dir = path.join(gitBase, name);
    if (!DIGEST.test(name) || !isRealFolder(dir)) continue;
    const bytes = names(dir).reduce((sum, file) => sum + fileBytes(path.join(dir, file)), 0);
    // The folder of the run files, from a file of the run folder. It counts only when its digest is the folder name.
    const named = [readRoot(path.join(dir, "last.json")), readRoot(path.join(dir, "foreground.json"))].find((root) => root !== null && digestOf(root) === name) ?? null;
    const projectFolder = named ?? folders.get(name) ?? null;
    if (projectFolder !== null) folders.set(name, projectFolder);
    const base = { kind: "git-hook-runs" as const, path: dir, projectFolder, bytes };
    if (gitHookRunDirMayBeLive(dir)) entries.push({ ...base, outcome: "skip", reason: "A background run of a git hook can be live in this run folder." });
    else if (projectFolder === null) entries.push({ ...base, outcome: "keep", reason: "No file of this run folder names its project folder, so Make Docs cannot prove that the project is gone." });
    // The whole folder is checked before any removal: one entry that is not as expected keeps the folder whole.
    else if (!runFolderIsAsExpected(dir)) {
      entries.push({ ...base, outcome: "skip", reason: "This run folder holds a file that Make Docs did not put there, or an entry that is no plain file." });
    } else entries.push({ ...base, ...decide(projectFolder, folderMissing) });
  }

  const agentBase = path.join(storeRoot, AGENT_HOOK_RUNS_DIR);
  for (const name of names(agentBase)) {
    const match = MARK_FILE.exec(name);
    const file = path.join(agentBase, name);
    if (!match || !isRealFile(file)) continue;
    const projectFolder = folders.get(match[1]!) ?? null;
    const base = { kind: "agent-hook-runs" as const, path: file, projectFolder, bytes: fileBytes(file) };
    if (projectFolder === null) entries.push({ ...base, outcome: "keep", reason: "The mark file holds no path, and no checkout of the Store has its digest. So Make Docs cannot prove that its project is gone." });
    else entries.push({ ...base, ...decide(projectFolder, folderMissing) });
  }
  return entries;
}

export interface StoreHookRunFileRemoval {
  removed: StoreHookRunFile[];
  /** Run files that the check would remove and that this clean kept, each with the reason of now. */
  kept: StoreHookRunFile[];
}

/**
 * Remove each hook run file that is proven now. Each one is checked again right before its removal, so a project
 * folder that came back, and a run that started, keep their files. It removes only the known file names of a run
 * folder, and then a base folder that is empty.
 */
export function removeStoreHookRunFiles(storeRoot: string, planned: readonly StoreHookRunFile[], folderMissing: (folder: string) => FolderMissingProof, knownFolders: readonly string[] = []): StoreHookRunFileRemoval {
  const removed: StoreHookRunFile[] = [];
  const kept: StoreHookRunFile[] = [];
  // The folders that the check knew stay known for the whole removal. A mark file gets its folder from a run
  // folder of the git hooks, and that run folder can go first.
  const folders = [...new Set([...knownFolders, ...planned.flatMap((entry) => (entry.projectFolder === null ? [] : [entry.projectFolder]))])];
  for (const entry of planned.filter((candidate) => candidate.outcome === "act")) {
    const now = listStoreHookRunFiles(storeRoot, folderMissing, folders).find((candidate) => candidate.path === entry.path);
    if (!now) continue;
    if (now.outcome !== "act") { kept.push(now); continue; }
    let gone = false;
    try {
      if (now.kind === "git-hook-runs") gone = removeGitHookRunDir(now.path);
      else { unlinkSync(now.path); gone = !existsSync(now.path); }
    } catch {
      gone = false;
    }
    if (gone) removed.push(now);
    else kept.push({ ...now, outcome: "skip", reason: "Make Docs could not remove it. Check the permissions of the Store folder." });
  }
  for (const base of [GIT_HOOK_RUNS_DIR, AGENT_HOOK_RUNS_DIR]) {
    try { rmdirSync(path.join(storeRoot, base)); } catch { /* Other run files are there, or the folder is not there. */ }
  }
  return { removed, kept };
}
