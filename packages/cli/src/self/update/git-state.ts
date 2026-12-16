import { spawnSync } from "node:child_process";
import { closeSync, fstatSync, openSync, readdirSync, readFileSync, realpathSync, lstatSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * What the clone on this computer already knows about a project (PRD 39 R-UPDATE-9).
 *
 * Each Git call here only reads, and {@link GitReader} starts all of them in one place. Git reads
 * a private copy of the index, so it cannot refresh or touch the real one. A split index has a
 * shared part that Git touches on each read, also from a copy, so such a project goes to the
 * person. All trace outputs, optional locks, the network, and every program that the settings
 * of a repository can name are off. With its filter off, a Git LFS file with new file times can
 * look changed. That can only add the note about other work, or send a file to the person.
 *
 * The text of a Git error can hold private values from a settings file. It is never returned.
 */
export interface GitChange {
  /** The index differs from the last commit. */
  staged: boolean;
  /** The file differs from the index. */
  unstaged: boolean;
  untracked: boolean;
  /** The file is in an unfinished merge conflict. */
  conflict: boolean;
}

export interface GitRepository {
  kind: "repository";
  /** The top folder of this work tree. */
  root: string;
  /** The same for every work tree of one clone. */
  commonDir: string;
  linkedWorktree: boolean;
  /** Null: no branch is open. */
  branch: string | null;
  upstream: string | null;
  /** Commits of the upstream branch that this branch does not have, as last known. Null: no upstream. */
  behind: number | null;
  unfinished: "merge" | "rebase" | "cherry-pick" | "revert" | null;
  /** Changed files, by path from {@link root}. An untracked folder ends with a slash. */
  changes: Map<string, GitChange>;
  /** Linked work trees of the clone whose folder is here. */
  linkedWorktrees: string[];
}

/** `reason` and `next` are fixed texts of this module. */
export interface UnreadableGit {
  kind: "unreadable";
  reason: string;
  next: string;
}

/** `none`: no `.git` is in the folder or above it. Every other folder that Git cannot read is `unreadable`. */
export type GitState = { kind: "none" } | UnreadableGit | GitRepository;

const TIMEOUT_MS = 60_000;
const UNFINISHED = [["MERGE_HEAD", "merge"], ["rebase-merge", "rebase"], ["rebase-apply", "rebase"], ["CHERRY_PICK_HEAD", "cherry-pick"], ["REVERT_HEAD", "revert"]] as const;

/** Git gives a trace file or socket in the settings of the person or the computer. The environment wins over them. */
const TRACES_OFF = Object.fromEntries([
  "TRACE", "TRACE_CURL", "TRACE_FSMONITOR", "TRACE_PACKET", "TRACE_PACKFILE", "TRACE_PACK_ACCESS", "TRACE_PERFORMANCE", "TRACE_REFS", "TRACE_SETUP", "TRACE_SHALLOW",
  "TRACE2", "TRACE2_EVENT", "TRACE2_PERF",
].map((name) => [`GIT_${name}`, "0"]));

/** Settings that can make a read start a program or write a file. The content filters come from the repository itself. */
const SAFE_SETTINGS: readonly (readonly [string, string])[] = [
  ["core.fsmonitor", "false"], ["core.useBuiltinFSMonitor", "false"], ["core.hooksPath", "/dev/null"], ["core.virtualFilesystem", ""],
  ["core.splitIndex", "false"], ["core.untrackedCache", "keep"], ["core.pager", "cat"], ["diff.external", ""],
  ["status.submoduleSummary", "false"], ["submodule.recurse", "false"], ["gc.auto", "0"], ["maintenance.auto", "false"], ["protocol.allow", "never"],
];

const SEE_REASON = "Run `git status` in this folder to see the reason, and repair it.";
const unreadable = (reason: string, next = SEE_REASON): UnreadableGit => ({ kind: "unreadable", reason, next });
const CANNOT_OPEN = unreadable("Git cannot open this repository.");

type GitResult = { ok: true; output: string } | { ok: false; status: number | null; problem: UnreadableGit };

/** Reads each repository one time, also when it holds several projects. */
export class GitReader {
  readonly #repositories = new Map<string, GitState>();
  readonly #filters = new Map<string, [string, string][]>();
  readonly #indexes = new Map<string, string>();
  readonly #privateFolder: string;
  readonly #command: string;

  /** `privateFolder` takes the copies of the index files. Its owner removes it. */
  constructor(privateFolder: string, command = "git") {
    this.#privateFolder = privateFolder;
    this.#command = command;
  }

  read(folder: string): GitState {
    const holder = nearestGit(folder);
    if (holder === null) return { kind: "none" };
    if (typeof holder !== "string") return holder;
    const located = this.#run(folder, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-dir", "--git-common-dir"]);
    if (!located.ok) return located.problem;
    // Git before 2.31 does not know the option, and prints it as one more line.
    const [root, gitDir, commonDir, ...rest] = located.output.replace(/\r?\n$/, "").split(/\r?\n/);
    if (rest.length > 0 || ![root, gitDir, commonDir].every((value) => value && path.isAbsolute(value))) {
      return unreadable("Git did not name the repository folder.", "Update Git to version 2.31 or newer.");
    }
    // Git skips a broken `.git` and takes a repository above it. That is not the repository of this folder.
    if (realPath(root!) !== holder) return CANNOT_OPEN;
    const known = this.#repositories.get(root!);
    if (known) return known;
    const state = this.#readRepository(path.resolve(root!), path.resolve(gitDir!), path.resolve(commonDir!));
    this.#repositories.set(root!, state);
    return state;
  }

  /** The repositories that were read, one for each clone. */
  clones(): GitRepository[] {
    const clones = new Map<string, GitRepository>();
    for (const state of this.#repositories.values()) if (state.kind === "repository" && !clones.has(state.commonDir)) clones.set(state.commonDir, state);
    return [...clones.values()];
  }

  /** The text that the last commit has for a file, or null. */
  committedText(repository: GitRepository, relativePath: string): string | null {
    const result = this.#run(repository.root, ["cat-file", "blob", `HEAD:${relativePath}`]);
    return result.ok ? result.output : null;
  }

  /** The named files that the known upstream branch changed since the two branches were the same. Null: Git cannot tell. */
  changedUpstream(repository: GitRepository, relativePaths: readonly string[]): string[] | null {
    if (!repository.behind || relativePaths.length === 0) return [];
    const result = this.#run(repository.root, ["diff", "--name-only", "-z", "--no-renames", "--no-ext-diff", "--no-textconv", "HEAD...@{upstream}", "--", ...relativePaths]);
    return result.ok ? result.output.split("\0").filter(Boolean) : null;
  }

  /** The named files that Git already follows. */
  trackedPaths(repository: GitRepository, relativePaths: readonly string[]): Set<string> {
    const result = relativePaths.length === 0 ? null : this.#run(repository.root, ["ls-files", "-z", "--", ...relativePaths]);
    return new Set(result?.ok ? result.output.split("\0").filter(Boolean) : []);
  }

  /** The named files that an ignore rule hides from Git. A file that Git follows is never one of them. */
  ignoredPaths(repository: GitRepository, relativePaths: readonly string[]): Set<string> {
    const result = relativePaths.length === 0 ? null : this.#run(repository.root, ["check-ignore", "-z", "--", ...relativePaths]);
    return new Set(result?.ok ? result.output.split("\0").filter(Boolean) : []);
  }

  #readRepository(root: string, gitDir: string, commonDir: string): GitState {
    const index = this.#copyIndex(root, gitDir, commonDir);
    if (index) return index;
    const filters = this.#run(root, ["config", "--null", "--name-only", "--get-regexp", "^filter\\..*\\.(clean|smudge|process|required)$"]);
    // Exit code 1 means that no filter is set.
    if (!filters.ok && filters.status !== 1) return filters.problem;
    this.#filters.set(root, filters.ok ? filters.output.split("\0").filter(Boolean).map((name) => [name, name.endsWith(".required") ? "false" : ""]) : []);
    const status = this.#run(root, ["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=normal", "--ignore-submodules=dirty"]);
    if (!status.ok) return status.problem;
    const repository: GitRepository = {
      kind: "repository", root, commonDir, linkedWorktree: gitDir !== commonDir, branch: null, upstream: null, behind: null,
      unfinished: UNFINISHED.find(([name]) => exists(path.join(gitDir, name)))?.[1] ?? null,
      changes: new Map(), linkedWorktrees: [],
    };
    readStatus(status.output, repository);
    const worktrees = this.#run(root, ["worktree", "list", "--porcelain"]);
    if (!worktrees.ok) return worktrees.problem;
    repository.linkedWorktrees = worktrees.output.split(/\r?\n\r?\n/).slice(1).flatMap((record) => {
      const folder = /^worktree (.+?)\r?$/m.exec(record)?.[1];
      return folder && exists(folder) ? [path.resolve(folder)] : [];
    });
    return repository;
  }

  /** Copies the index, so no Git call opens the real one. A result means that Git must not read this repository. */
  #copyIndex(root: string, gitDir: string, commonDir: string): UnreadableGit | null {
    const copy = path.join(this.#privateFolder, `index-${this.#indexes.size}`);
    try {
      const file = openSync(path.join(gitDir, "index"), "r");
      try {
        const bytes = readFileSync(file);
        // A split index names its shared part by the bytes of its hash. Git finds that part in the real folder, and sets its time.
        const shared = [...new Set([gitDir, commonDir])].flatMap((folder) => readdirSync(folder)).flatMap((name) => /^sharedindex\.([0-9a-f]{40,64})$/.exec(name)?.[1] ?? []);
        if (shared.some((hash) => bytes.includes(Buffer.from(hash, "hex")))) {
          return unreadable("It has a split Git index. A read by Git changes the time of one index file, so Make Docs does not read it.", "Run `git config core.splitIndex false` in this folder, and then `git update-index --no-split-index`.");
        }
        writeFileSync(copy, bytes, { flag: "wx", mode: 0o600 });
        // Git reads a file again when its time is not older than the index. A newer time on the copy would hide a change.
        const time = Math.floor(fstatSync(file).mtimeMs / 1000);
        utimesSync(copy, time, time);
      } finally {
        closeSync(file);
      }
    } catch (error) {
      // A new repository has no index. Git then also finds no copy.
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") return CANNOT_OPEN;
    }
    this.#indexes.set(root, copy);
    return null;
  }

  /** The only place that starts Git. */
  #run(folder: string, args: string[]): GitResult {
    const env: NodeJS.ProcessEnv = {};
    // A Git value of a hook or of the caller can point at another repository.
    for (const [name, value] of Object.entries(process.env)) if (!/^GIT_(?!CEILING_DIRECTORIES$|CONFIG_(?:GLOBAL|SYSTEM|NOSYSTEM)$|EXEC_PATH$)/i.test(name)) env[name] = value;
    Object.assign(env, TRACES_OFF, {
      GIT_OPTIONAL_LOCKS: "0", GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "none", GIT_TERMINAL_PROMPT: "0", GIT_LITERAL_PATHSPECS: "1", GIT_PAGER: "cat", LC_ALL: "C",
      GIT_INDEX_FILE: this.#indexes.get(folder) ?? path.join(this.#privateFolder, "no-index"),
    });
    // `-c name=value` cannot name a filter with a `=` in its name. These values can.
    const settings = [...SAFE_SETTINGS, ...(this.#filters.get(folder) ?? [])];
    env.GIT_CONFIG_COUNT = String(settings.length);
    settings.forEach(([key, value], index) => { env[`GIT_CONFIG_KEY_${index}`] = key; env[`GIT_CONFIG_VALUE_${index}`] = value; });
    const result = spawnSync(this.#command, ["--no-pager", "-C", folder, ...args], {
      env, encoding: "utf8", input: "", timeout: TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, windowsHide: true,
    });
    if (result.error) {
      return { ok: false, status: null, problem: (result.error as NodeJS.ErrnoException).code === "ENOENT" ? unreadable("Git is not installed, or it is not on PATH.", "Install Git, or put it on PATH.") : unreadable("Git did not finish.") };
    }
    if (result.status !== 0) {
      return { ok: false, status: result.status, problem: /dubious ownership/.test(result.stderr) ? unreadable("Git does not trust this folder, because another user owns it.") : CANNOT_OPEN };
    }
    return { ok: true, output: result.stdout };
  }
}

/** Read `git status --porcelain=v2 --branch -z`. */
function readStatus(output: string, repository: GitRepository): void {
  const fields = output.split("\0");
  for (let index = 0; index < fields.length; index += 1) {
    const line = fields[index]!;
    if (line.startsWith("# branch.head ")) {
      const name = line.slice("# branch.head ".length);
      repository.branch = name === "(detached)" ? null : name;
    } else if (line.startsWith("# branch.upstream ")) repository.upstream = line.slice("# branch.upstream ".length);
    else if (line.startsWith("# branch.ab ")) repository.behind = Number(/ -(\d+)$/.exec(line)?.[1] ?? 0);
    else if (line.startsWith("? ")) repository.changes.set(line.slice(2), { staged: false, unstaged: false, untracked: true, conflict: false });
    else if (/^[12u] /.test(line)) {
      const parts = line.split(" ");
      const [kind, code] = [parts[0]!, parts[1]!];
      const change = { staged: code[0] !== ".", unstaged: code[1] !== ".", untracked: false, conflict: kind === "u" };
      repository.changes.set(parts.slice({ "1": 8, "2": 9, u: 10 }[kind]!).join(" "), change);
      // A renamed file has its old path in the next field.
      if (kind === "2") repository.changes.set(fields[++index]!, change);
    }
  }
}

function exists(target: string): boolean {
  try { return lstatSync(target, { throwIfNoEntry: false }) !== undefined; } catch { return false; }
}

function realPath(target: string): string | null {
  try { return realpathSync.native(target); } catch { return null; }
}

/** The nearest folder with a `.git` in it. Null: there is none up to the top, so no Git program has to run. */
function nearestGit(folder: string): string | UnreadableGit | null {
  const real = realPath(folder);
  if (real === null) return CANNOT_OPEN;
  for (let current = real; ; current = path.dirname(current)) {
    try {
      if (lstatSync(path.join(current, ".git"), { throwIfNoEntry: false })) return current;
    } catch {
      return CANNOT_OPEN;
    }
    if (path.dirname(current) === current) return null;
  }
}
