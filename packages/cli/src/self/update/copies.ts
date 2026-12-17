import path from "node:path";
import { npmFolderNextAction } from "../../project-folder-next-action";
import { displayPackageWord, REMOTE_EXECUTION_MARKERS, SELF_PACKAGE_NAME } from "../install-manager";
import { readAgentEntries, type AgentEntry, type UnreadableAgentFile } from "./agent-entries";
import type { CopyManager, SearchScope } from "./search-scope";
import { compareVersions, newestVersion } from "./version";

/**
 * Find every installed copy of the tool on this computer (W38 R0 P1; PRD 39 R-UPDATE-5).
 *
 * The finder reads files only. It starts no program, also not to ask a copy for its version:
 * the version comes from the `package.json` of the copy. All file access goes through
 * {@link SearchScope}, so a test limit holds for each step.
 */
export const MINIMUM_NODE_MAJOR = 24;

/** `link`: a link to a source folder. `project`: a dependency of one project. `unknown`: no proof of an owner. */
export type CopyOwner = CopyManager | "link" | "project" | "unknown";

export interface ToolCopy {
  /** The command file that starts this copy, or the package folder when no command file was found. */
  path: string;
  packageRoot: string;
  owner: CopyOwner;
  /** Where the copy was found, such as `nvm` or `Homebrew`. */
  label: string;
  /** The folder that npm calls the prefix. Only for a copy that npm owns. */
  prefix: string | null;
  /** The npm that belongs to this copy, or null when the folder has none. */
  npmCli: string | null;
  /**
   * The file that starts this copy, such as `bin/make-docs` (R-UPDATE-6). `missing`: it or the
   * program in the package is not there. `other`: it starts something else. `unknown`: only npm
   * has a fixed place for it.
   */
  commandFile: CommandFileState;
  /** The Node.js version of the folder, or null when the files do not show it. */
  nodeVersion: string | null;
  version: string | null;
  /** The place of the first PATH folder that starts this copy. Null: not on PATH. */
  onPath: number | null;
  /** The agent tools that start this copy. */
  usedBy: string[];
  writable: boolean;
}

export type CommandFileState = "ok" | "missing" | "other" | "unknown";

export type CopyAction = "update" | "current" | "newer" | "named-only";

export interface PlannedCopy extends ToolCopy {
  action: CopyAction;
  target: string;
  reason: string | null;
  nextAction: string | null;
}

/** An agent entry that starts no installed copy. */
export interface AgentEntryProblem {
  reviewReason?: string;
  agent: string;
  file: string;
  /** Null: the entry has a form that Make Docs does not know, so its text is not shown. */
  launch: string | null;
  problem: "runner-cache" | "missing" | "unknown";
}

export interface CopySearchResult {
  copies: ToolCopy[];
  entries: AgentEntry[];
  entryProblems: AgentEntryProblem[];
  unreadableAgentFiles: UnreadableAgentFile[];
}

const PACKAGE_PATH = SELF_PACKAGE_NAME.split("/");
const posix = (value: string): string => value.split("\\").join("/");
const isRunnerCache = (value: string): boolean => REMOTE_EXECUTION_MARKERS.some((marker) => marker.test(posix(value)));

export interface CopySearchOptions {
  projectFolders?: readonly string[];
  runningScript?: string;
  /** Package folders that Make Docs knows already, for example from the record of a stopped update. */
  knownCopies?: readonly Pick<ToolCopy, "packageRoot" | "owner" | "label">[];
}

export function findToolCopies(scope: SearchScope, options: CopySearchOptions = {}): CopySearchResult {
  const found = new Map<string, ToolCopy>();
  const windows = scope.platform === "win32";

  const add = (packageRoot: string, owner: CopyOwner, label: string): ToolCopy | null => {
    if (isRunnerCache(packageRoot)) return null;
    const entry = scope.lstat(packageRoot);
    const real = scope.realpath(packageRoot);
    if (!entry || !real) return null;
    const manifest = readPackage(scope, packageRoot);
    if (manifest === null) return null;
    const linked = entry.isSymbolicLink() && owner === "npm";
    const key = linked ? path.resolve(packageRoot) : real;
    const known = found.get(key);
    if (known) {
      if (known.owner === "unknown" && owner !== "unknown") Object.assign(known, { owner, label });
      return known;
    }
    const modules = path.dirname(path.dirname(packageRoot));
    const npmPrefix = path.basename(modules) === "node_modules" ? (windows ? path.dirname(modules) : path.dirname(path.dirname(modules))) : null;
    const commands = commandFiles(scope, npmPrefix, modules);
    const npmCli = path.join(modules, "npm", "bin", "npm-cli.js");
    const copy: ToolCopy = {
      path: commands[0] ?? packageRoot,
      packageRoot,
      owner: linked ? "link" : owner,
      label,
      prefix: owner === "npm" ? npmPrefix : null,
      npmCli: owner === "npm" && scope.lstat(npmCli) ? npmCli : null,
      nodeVersion: owner === "npm" && npmPrefix ? nodeVersionOf(scope, npmPrefix) : null,
      version: manifest.version,
      onPath: null,
      usedBy: [],
      commandFile: owner === "npm" && !linked ? commandFileState(scope, packageRoot, npmPrefix) : "unknown",
      writable: [modules, path.dirname(packageRoot), packageRoot, ...(commands[0] ? [path.dirname(commands[0])] : [])].every((folder) => scope.canWrite(folder)),
    };
    found.set(key, copy);
    return copy;
  };

  /** A copy that a command, an agent entry, or the running program names. Its place shows its owner. */
  const addFromFile = (file: string): ToolCopy | null => {
    const real = scope.realpath(file);
    if (!real || isRunnerCache(real) || isRunnerCache(file)) return null;
    const root = packageRootOf(scope, real);
    if (!root) return null;
    const known = found.get(root);
    if (known) return known;
    const { owner, label } = ownerOf(scope, root);
    return add(root, owner, label);
  };

  for (const folder of scope.folders) {
    for (const modules of modulesFolders(scope, folder)) {
      const packageRoot = path.join(modules, ...PACKAGE_PATH);
      if (!isRunnerCache(packageRoot)) add(packageRoot, folder.manager, folder.label);
    }
  }
  // An update that stopped can be in a folder that no list names and that PATH does not have any more.
  for (const known of options.knownCopies ?? []) if (["npm", "pnpm", "bun"].includes(known.owner)) add(known.packageRoot, known.owner, known.label);
  for (const project of options.projectFolders ?? []) add(path.join(project, "node_modules", ...PACKAGE_PATH), "project", "project dependency");

  // npx puts its temporary folder, and the packages of the current project, before the PATH of the person.
  const startedByNpx = scope.env.npm_lifecycle_event === "npx";
  scope.pathFolders.forEach((folder, index) => {
    if (isRunnerCache(`${folder}/`) || (startedByNpx && /\/node_modules\/\.bin$/.test(posix(folder)))) return;
    const mark = (copy: ToolCopy, command: string): void => {
      if (copy.onPath !== null) return;
      copy.onPath = index;
      copy.path = command;
    };
    for (const name of windows ? ["make-docs.cmd", "make-docs.exe", "make-docs.ps1"] : ["make-docs"]) {
      const command = path.join(folder, name);
      if (!scope.lstat(command) || !scope.realpath(command)) continue;
      // A link from `npm link` goes through the package folder of npm. That folder is the copy.
      const beside = [path.join(folder, "node_modules", ...PACKAGE_PATH), path.join(folder, "..", "lib", "node_modules", ...PACKAGE_PATH), path.join(folder, "..", ...PACKAGE_PATH)]
        .find((candidate) => readPackage(scope, candidate) !== null);
      const owned = beside ? ownerOf(scope, beside) : null;
      const copy = (beside && owned ? add(beside, owned.owner, owned.label) : null) ?? addFromFile(command);
      if (copy) { mark(copy, command); break; }
      if (isRunnerCache(command) || isRunnerCache(scope.realpath(command)!)) break;
      // A small start file of pnpm, Volta, asdf, or mise. The copies of that tool are near it.
      const near = [...found.values()].filter((candidate) => [folder, path.dirname(folder)].some((parent) => path.dirname(parent) !== parent && parent !== scope.home && isInside(parent, candidate.packageRoot)));
      if (near.length > 0) { for (const candidate of near) mark(candidate, command); break; }
      found.set(command, {
        path: command, packageRoot: command, owner: "unknown", label: "PATH", prefix: null, npmCli: null, commandFile: "unknown", nodeVersion: null,
        version: null, onPath: index, usedBy: [], writable: false,
      });
      break;
    }
  });
  // A copy that runs from a source folder or from a runner cache is not an installed copy.
  const running = options.runningScript ? scope.realpath(options.runningScript) : null;
  const runningRoot = running ? packageRootOf(scope, running) : null;
  if (running && runningRoot && ownerOf(scope, runningRoot).owner !== "link") addFromFile(running);

  const { entries, unreadable } = readAgentEntries(scope, (file) => {
    const real = scope.realpath(file);
    return real !== null && packageRootOf(scope, real) !== null;
  });
  const entryProblems: AgentEntryProblem[] = [];
  const firstOnPath = () => [...found.values()].filter((copy) => copy.onPath !== null).sort((a, b) => a.onPath! - b.onPath!)[0] ?? null;
  for (const entry of entries) {
    if (entry.launch === null) {
      entryProblems.push({ agent: entry.agent, file: entry.file, launch: null, problem: "unknown" });
      continue;
    }
    const program = path.basename(entry.launch).replace(/\.(?:exe|cmd)$/i, "");
    let copy: ToolCopy | null = null;
    if (path.isAbsolute(entry.launch)) {
      copy = addFromFile(entry.launch);
      if (!copy) {
        if (isRunnerCache(entry.launch) || ["npx", "bunx", "pnpx"].includes(program)) entryProblems.push({ agent: entry.agent, file: entry.file, launch: entry.launch, problem: "runner-cache" });
        else if (scope.covers(entry.launch) && !scope.lstat(entry.launch)) entryProblems.push({ agent: entry.agent, file: entry.file, launch: entry.launch, problem: "missing" });
      }
    } else if (program === "make-docs") {
      copy = firstOnPath();
      if (!copy) entryProblems.push({ agent: entry.agent, file: entry.file, launch: entry.launch, problem: "missing" });
    } else if (["npx", "bunx", "pnpx"].includes(program)) {
      entryProblems.push({ agent: entry.agent, file: entry.file, launch: entry.launch, problem: "runner-cache" });
    }
    if (copy && !copy.usedBy.includes(entry.agent)) copy.usedBy.push(entry.agent);
  }

  const copies = [...found.values()].sort((left, right) =>
    (left.onPath ?? Number.MAX_SAFE_INTEGER) - (right.onPath ?? Number.MAX_SAFE_INTEGER) || left.path.localeCompare(right.path));
  const uniqueProblems = entryProblems.filter((problem, index) => entryProblems.findIndex((other) => other.file === problem.file && other.launch === problem.launch) === index);
  return { copies, entries, entryProblems: uniqueProblems, unreadableAgentFiles: unreadable };
}

/** What the plan does with each copy (R-UPDATE-6). It is data only. Nothing runs. */
export function planToolCopies(copies: readonly ToolCopy[], target: string, savedTargets: ReadonlyMap<string, string> = new Map()): PlannedCopy[] {
  return copies.map((copy): PlannedCopy => {
    // A stopped update can have wanted a newer version. A step for the person never names an older one.
    const name = `${SELF_PACKAGE_NAME}@${newestVersion(target, savedTargets.get(copy.packageRoot) ?? null)}`;
    const result = (action: CopyAction, reason: string | null = null, nextAction: string | null = null): PlannedCopy => ({ ...copy, action, target, reason, nextAction });
    if (copy.owner === "unknown") return result("named-only", "Make Docs cannot tell what installed this copy.", `Use the tool that installed it to install ${name}.`);
    if (copy.owner === "link") return result("named-only", "This copy is a link to a source folder. Make Docs does not change a source folder.", "Update that source folder and build it, or remove the link.");
    const order = copy.version === null ? null : compareVersions(copy.version, target);
    if (order === 0 && (copy.commandFile === "ok" || copy.commandFile === "unknown")) return result("current");
    if (order !== null && order > 0) return result("newer", "This copy is newer than this version, so it stays.");
    if (copy.owner === "project") return result("named-only", "This copy belongs to one project.", `In that project folder, install ${name} with the package manager of the project.`);
    if (copy.owner === "volta") return result("named-only", "Volta owns this copy.", `Run: volta install ${displayPackageWord(name)}`);
    if (copy.owner === "homebrew") return result("named-only", "A Homebrew formula owns this copy.", "Run: brew upgrade make-docs");
    const major = copy.nodeVersion === null ? null : Number.parseInt(copy.nodeVersion, 10);
    if (major !== null && major < MINIMUM_NODE_MAJOR) return result("named-only", `This copy belongs to Node.js ${copy.nodeVersion}. Make Docs needs Node.js ${MINIMUM_NODE_MAJOR} or newer.`, `Use Node.js ${MINIMUM_NODE_MAJOR} or newer, and install Make Docs there: npm install --global ${displayPackageWord(name)}`);
    if (!copy.writable) return result("named-only", "You cannot write in the folder of this copy. It needs admin rights.", adminStep(copy, displayPackageWord(name)));
    if (copy.commandFile === "other") return result("named-only", "The command file of this copy starts another program, so npm would refuse it.", `Move the file ${commandFileName(copy.prefix)} to another place. Then run this command again.`);
    return result("update", copy.commandFile === "missing" ? "This copy has no working command file. The update makes it again." : null);
  });
}

/** The command takes the folder where it runs, so no folder text is in it (PRD 39 R-RENDER-6). */
function adminStep(copy: ToolCopy, name: string): string {
  if (copy.owner === "npm" && copy.prefix !== null) return npmFolderNextAction(`npm install --global --prefix . ${name}`, "to update this copy.", copy.prefix);
  return `In a terminal with admin rights, run: ${copy.owner === "npm" ? "npm install" : `${copy.owner} add`} --global ${name}`;
}

function modulesFolders(scope: SearchScope, folder: SearchScope["folders"][number]): string[] {
  const { insideEachVersion: inner } = folder;
  if (!inner) return [folder.path];
  return scope.list(folder.path).flatMap((version) => {
    const direct = path.join(folder.path, version, ...inner);
    // Newer pnpm versions give each global package its own folder, one level deeper.
    if (folder.manager !== "pnpm" || scope.lstat(direct)) return [direct];
    return scope.list(path.join(folder.path, version)).map((name) => path.join(folder.path, version, name, ...inner));
  });
}

/** Where npm puts the command file of a copy. */
function commandFilePath(prefix: string, platform: NodeJS.Platform): string {
  return platform === "win32" ? path.join(prefix, "make-docs.cmd") : path.join(prefix, "bin", "make-docs");
}

function commandFileName(prefix: string | null): string {
  return prefix === null ? "make-docs" : commandFilePath(prefix, process.platform);
}

/** The program in the package of a copy. Null: the package names none, or it is not there. */
export function programOf(scope: SearchScope, packageRoot: string): string | null {
  try {
    const manifest = JSON.parse(scope.readFile(path.join(packageRoot, "package.json")) ?? "null") as { bin?: Record<string, string> } | null;
    return manifest && scope.realpath(path.join(packageRoot, manifest.bin?.["make-docs"] ?? "dist/index.js"));
  } catch { return null; }
}

/** It reads the files only: the command file is there, and it leads to the program of this package. */
export function commandFileState(scope: SearchScope, packageRoot: string, prefix: string | null): CommandFileState {
  if (prefix === null) return "unknown";
  const program = programOf(scope, packageRoot);
  const file = commandFilePath(prefix, scope.platform);
  if (program === null || scope.lstat(file) === null) return "missing";
  if (scope.platform === "win32") return posix(scope.readFile(file) ?? "").includes(`node_modules/${SELF_PACKAGE_NAME}/`) ? "ok" : "other";
  const aim = scope.realpath(file);
  return aim === null ? "missing" : aim === program ? "ok" : "other";
}

export function readPackage(scope: SearchScope, packageRoot: string): { version: string | null } | null {
  const text = scope.readFile(path.join(packageRoot, "package.json"));
  if (text === null) return null;
  try {
    const value = JSON.parse(text) as { name?: unknown; version?: unknown };
    return value.name === SELF_PACKAGE_NAME ? { version: typeof value.version === "string" ? value.version : null } : null;
  } catch {
    return null;
  }
}

function packageRootOf(scope: SearchScope, file: string): string | null {
  for (let folder = path.dirname(file); path.dirname(folder) !== folder; folder = path.dirname(folder)) {
    if (readPackage(scope, folder)) return folder;
  }
  return null;
}

/** The owner of a package folder that no search folder named. */
function ownerOf(scope: SearchScope, packageRoot: string): { owner: CopyOwner; label: string } {
  const text = `${posix(packageRoot)}/`;
  const modules = path.dirname(path.dirname(packageRoot));
  if (path.basename(modules) !== "node_modules") return { owner: "link", label: "source folder" };
  if (/\/\.bun\/install\/global\//.test(text)) return { owner: "bun", label: "Bun" };
  if (/\/pnpm\/global\/|\/\.local\/share\/pnpm\/|\/Library\/pnpm\//.test(text)) return { owner: "pnpm", label: "pnpm" };
  if (/\/Cellar\/make-docs\//.test(text)) return { owner: "homebrew", label: "Homebrew formula" };
  const parent = path.dirname(modules);
  if (scope.platform === "win32" ? scope.lstat(path.join(parent, "make-docs.cmd")) : path.basename(parent) === "lib" && scope.lstat(path.join(parent, "..", "bin", "make-docs"))) return { owner: "npm", label: "npm" };
  if (scope.lstat(path.join(parent, "package.json"))) return { owner: "project", label: "project dependency" };
  return { owner: "unknown", label: "unknown" };
}

function commandFiles(scope: SearchScope, npmPrefix: string | null, modules: string): string[] {
  const names = scope.platform === "win32" ? ["make-docs.cmd"] : ["make-docs"];
  const folders = [...(npmPrefix ? [scope.platform === "win32" ? npmPrefix : path.join(npmPrefix, "bin")] : []), path.join(modules, ".bin")];
  return folders.flatMap((folder) => names.map((name) => path.join(folder, name))).filter((file) => scope.lstat(file) !== null);
}

/** The Node.js version of an install folder, from the names of its folders. No program runs. */
function nodeVersionOf(scope: SearchScope, prefix: string): string | null {
  const versionIn = (value: string): string | null => /\/(?:node(?:@\d+)?|nodejs|node-versions|nvm)\/v?(\d+(?:\.\d+)*)(?:[_/]|$)/.exec(posix(value))?.[1] ?? null;
  const node = scope.realpath(scope.platform === "win32" ? path.join(prefix, "node.exe") : path.join(prefix, "bin", "node"));
  const running = scope.realpath(process.execPath);
  return versionIn(prefix) ?? (node ? versionIn(node) : null) ?? (node !== null && node === running ? process.versions.node : null);
}

function isInside(folder: string, target: string): boolean {
  const relative = path.relative(folder, target);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}
