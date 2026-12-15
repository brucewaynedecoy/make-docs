import { spawnSync } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import path from "node:path";

/**
 * What the clone on this computer already knows about a project (PRD 39 R-UPDATE-9).
 *
 * Each Git call here only reads. `GIT_OPTIONAL_LOCKS=0` stops `git status` from writing the
 * index. Lazy fetch is off, so a partial clone asks no server. The file monitor, hooks,
 * external diff programs, and content filters of the repository are off, because such a program
 * can write files or use the network. With its filter off, a Git LFS file with new file times
 * can look changed. That can only add the note about other work, or send a file to the person.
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

export type GitState = { kind: "none" } | { kind: "unreadable"; reason: string } | GitRepository;

const TIMEOUT_MS = 60_000;
const UNFINISHED = [["MERGE_HEAD", "merge"], ["rebase-merge", "rebase"], ["rebase-apply", "rebase"], ["CHERRY_PICK_HEAD", "cherry-pick"], ["REVERT_HEAD", "revert"]] as const;

type GitResult = { ok: true; output: string } | { ok: false; status: number | null; reason: string };

/** Reads each repository one time, also when it holds several projects. */
export class GitReader {
  readonly #repositories = new Map<string, GitState>();
  readonly #options = new Map<string, string[]>();
  readonly #command: string;

  constructor(command = "git") {
    this.#command = command;
  }

  read(folder: string): GitState {
    if (!hasGitAbove(folder)) return { kind: "none" };
    const located = this.#run(folder, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-dir", "--git-common-dir"]);
    if (!located.ok) return /not a git repository/i.test(located.reason) ? { kind: "none" } : { kind: "unreadable", reason: located.reason };
    const [root, gitDir, commonDir] = located.output.split("\n").map((line) => line.replace(/\r$/, ""));
    if (!root || !gitDir || !commonDir) return { kind: "unreadable", reason: "Git did not name the repository folder." };
    const known = this.#repositories.get(root);
    if (known) return known;
    const state = this.#readRepository(path.resolve(root), path.resolve(gitDir), path.resolve(commonDir));
    this.#repositories.set(root, state);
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

  #readRepository(root: string, gitDir: string, commonDir: string): GitState {
    const filters = this.#run(root, ["config", "--null", "--name-only", "--get-regexp", "^filter\\..*\\.(clean|process|required)$"]);
    // Exit code 1 means that no filter is set.
    if (!filters.ok && filters.status !== 1) return { kind: "unreadable", reason: filters.reason };
    this.#options.set(root, filters.ok ? filters.output.split("\0").filter(Boolean).flatMap((name) => ["-c", `${name}=${name.endsWith(".required") ? "false" : ""}`]) : []);
    const status = this.#run(root, ["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=normal", "--ignore-submodules=dirty"]);
    if (!status.ok) return { kind: "unreadable", reason: status.reason };
    const repository: GitRepository = {
      kind: "repository", root, commonDir, linkedWorktree: gitDir !== commonDir, branch: null, upstream: null, behind: null,
      unfinished: UNFINISHED.find(([name]) => exists(path.join(gitDir, name)))?.[1] ?? null,
      changes: new Map(), linkedWorktrees: [],
    };
    readStatus(status.output, repository);
    const worktrees = this.#run(root, ["worktree", "list", "--porcelain"]);
    if (worktrees.ok) {
      repository.linkedWorktrees = worktrees.output.split(/\r?\n\r?\n/).slice(1).flatMap((record) => {
        const folder = /^worktree (.+?)\r?$/m.exec(record)?.[1];
        return folder && exists(folder) ? [path.resolve(folder)] : [];
      });
    }
    return repository;
  }

  #run(folder: string, args: string[]): GitResult {
    const env: NodeJS.ProcessEnv = {};
    // A Git value of a hook or of the caller can point at another repository.
    for (const [name, value] of Object.entries(process.env)) if (!/^GIT_(?!CEILING_DIRECTORIES$|CONFIG_(?:GLOBAL|SYSTEM|NOSYSTEM)$|EXEC_PATH$)/i.test(name)) env[name] = value;
    Object.assign(env, { GIT_OPTIONAL_LOCKS: "0", GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0", GIT_LITERAL_PATHSPECS: "1", GIT_PAGER: "cat", LC_ALL: "C" });
    const result = spawnSync(this.#command, ["-C", folder, "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", ...(this.#options.get(folder) ?? []), ...args], {
      env, encoding: "utf8", input: "", timeout: TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, windowsHide: true,
    });
    if (result.error) {
      const code = (result.error as NodeJS.ErrnoException).code;
      return { ok: false, status: null, reason: code === "ENOENT" ? "Git is not installed, or it is not on PATH." : `Git did not finish (${code ?? "error"}).` };
    }
    if (result.status !== 0) return { ok: false, status: result.status, reason: result.stderr.trim().split("\n")[0] || `Git ended with code ${result.status}.` };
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

/** With no `.git` above the folder, no Git program has to run. */
function hasGitAbove(folder: string): boolean {
  let current: string;
  try { current = realpathSync.native(folder); } catch { return false; }
  for (;;) {
    if (exists(path.join(current, ".git"))) return true;
    const parent = path.dirname(current);
    if (parent === current) return false;
    current = parent;
  }
}
