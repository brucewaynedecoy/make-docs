import { spawn, spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { npmFolderNextAction } from "../../project-folder-next-action";
import { readProcessList } from "../../store/maintenance";
import { SELF_PACKAGE_NAME } from "../install-manager";
import type { ToolCopy } from "./copies";
import type { SearchScope } from "./search-scope";

/**
 * The programs that `make-docs update` starts: a package manager, and a copy of the tool to ask
 * for its version (W38 R0 P2; PRD 39 R-UPDATE-6).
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
    try { if (windows || child.pid === undefined) child.kill("SIGKILL"); else process.kill(-child.pid, "SIGKILL"); } catch { /* It ended already. */ }
    end(null);
  }, options.timeoutMs);
  child.on("error", (error) => { text.stderr += error.message; end(null); });
  child.on("close", (code) => { end(code); });
});

/** npx gives its own npm values to the program that it starts. They must not reach another npm. */
export function packageManagerEnv(env: NodeJS.ProcessEnv, firstOnPath: readonly string[], values: Record<string, string> = {}): NodeJS.ProcessEnv {
  const result: NodeJS.ProcessEnv = {};
  const startedByNpm = env.npm_execpath !== undefined || env.npm_lifecycle_event !== undefined;
  for (const [key, value] of Object.entries(env)) {
    if (/^npm_(?:lifecycle|package|command|execpath|node_execpath)/.test(key) || key === "INIT_CWD") continue;
    if (startedByNpm && /^npm_config_(?:prefix|global_prefix|local_prefix|globalconfig|yes|package|call|user_agent|npm_version)$/.test(key)) continue;
    result[key] = value;
  }
  const pathKey = Object.keys(result).find((key) => key.toLowerCase() === "path") ?? "PATH";
  result[pathKey] = [...firstOnPath, result[pathKey] ?? ""].filter(Boolean).join(path.delimiter);
  return { ...result, ...values };
}

export interface ManagerCommand {
  manager: string;
  /** The file that starts, and the arguments before the arguments of the manager. */
  file: string;
  before: string[];
  /** The program of the manager that a person knows, such as `npm-cli.js`. */
  program: string;
  args: string[];
  env: NodeJS.ProcessEnv;
}

/** The exact command that puts one version in the place of one copy. Null: its manager was not found. */
export function managerCommand(scope: SearchScope, copy: ToolCopy, version: string): ManagerCommand | null {
  const name = `${SELF_PACKAGE_NAME}@${version}`;
  if (copy.owner === "npm" && copy.prefix !== null) {
    const npm = npmOf(scope, copy);
    return npm && {
      manager: "npm", file: npm.node, before: [npm.cli], program: npm.cli,
      args: ["install", "--global", "--prefix", copy.prefix, "--no-audit", "--no-fund", "--no-update-notifier", "--loglevel=error", name],
      env: packageManagerEnv(scope.env, [...new Set([path.dirname(nodeOf(scope, copy)), path.dirname(npm.node)])]),
    };
  }
  if (copy.owner === "pnpm" || copy.owner === "bun") {
    const program = onPath(scope, copy.owner);
    // The manager gets the folder of this copy, so it cannot change another one.
    const home = copy.packageRoot.split(path.sep).join("/").match(copy.owner === "pnpm" ? /^(.*)\/global\// : /^(.*)\/install\/global\//)?.[1];
    if (!program || !home) return null;
    const folder = path.normalize(home);
    const bin = copy.owner === "pnpm" ? folder : path.join(folder, "bin");
    return {
      manager: copy.owner, file: program, before: [], program, args: ["add", "--global", name],
      env: packageManagerEnv(scope.env, [bin, path.dirname(program), path.dirname(process.execPath)], { [copy.owner === "pnpm" ? "PNPM_HOME" : "BUN_INSTALL"]: folder }),
    };
  }
  return null;
}

/** The command as a person types it. It takes the folder where it runs, so no folder text is in it. */
export function personCommand(copy: ToolCopy, version: string): string {
  const name = `${SELF_PACKAGE_NAME}@${version}`;
  if (copy.owner !== "npm") return `Run: ${copy.owner} add --global ${name}`;
  return copy.prefix === null ? `Run: npm install --global ${name}` : npmFolderNextAction(`npm install --global --prefix . ${name}`, "to update this copy.", copy.prefix);
}

/** Ask one copy for its version. The caller knows the owner of the copy. Null: it gives no version. */
export async function askVersion(scope: SearchScope, copy: ToolCopy, run: RunProgram = runProgram): Promise<string | null> {
  try {
    const node = nodeOf(scope, copy);
    let command: [string, string[]];
    if (copy.owner === "npm") {
      const manifest = JSON.parse(scope.readFile(path.join(copy.packageRoot, "package.json")) ?? "null") as { bin?: Record<string, string> } | null;
      if (!manifest) return null;
      command = [node, [scope.assertMayRun(path.join(copy.packageRoot, manifest.bin?.["make-docs"] ?? "dist/index.js"))]];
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

function nodeOf(scope: SearchScope, copy: ToolCopy): string {
  const own = copy.prefix === null ? null : scope.platform === "win32" ? path.join(copy.prefix, "node.exe") : path.join(copy.prefix, "bin", "node");
  return own !== null && scope.realpath(own) !== null ? own : process.execPath;
}

/** The npm of the copy. A folder that is only an npm prefix has none, and then the first npm on PATH works in it. */
function npmOf(scope: SearchScope, copy: ToolCopy): { node: string; cli: string } | null {
  return copy.npmCli !== null ? { node: nodeOf(scope, copy), cli: copy.npmCli } : findNpm(scope);
}

/** The npm beside this Node.js, or the first npm on PATH. */
export function findNpm(scope: SearchScope): { node: string; cli: string } | null {
  const windows = scope.platform === "win32";
  const folders = [...scope.pathFolders, path.dirname(process.execPath)];
  for (const folder of folders) {
    const command = scope.realpath(path.join(folder, "npm"));
    const candidates = [
      ...(command !== null && path.basename(command) === "npm-cli.js" ? [command] : []),
      path.join(folder, ...(windows ? [] : ["..", "lib"]), "node_modules", "npm", "bin", "npm-cli.js"),
    ];
    const cli = candidates.find((file) => scope.realpath(file) !== null);
    if (cli === undefined) continue;
    const node = path.join(folder, windows ? "node.exe" : "node");
    return { node: scope.realpath(node) !== null ? node : process.execPath, cli };
  }
  return null;
}

function onPath(scope: SearchScope, program: string): string | null {
  const names = scope.platform === "win32" ? [`${program}.exe`, `${program}.cmd`] : [program];
  return scope.pathFolders.flatMap((folder) => names.map((name) => path.join(folder, name))).find((file) => scope.realpath(file) !== null) ?? null;
}

const INSTALL_RUN = /(?:^|[\s/\\"'])(?:npm|pnpm|bun)(?:-cli)?(?:\.c?js|\.cmd|\.exe)?["']?\s+(?:--?\S+\s+)*(?:install|i|add|update|up|upgrade|uninstall|remove|rm)\s(?:.*[\s"'])?@brucewaynedecoy\/make-docs(?:@|["'\s]|$)/;

/**
 * True when a package manager changes Make Docs on this computer now. The folder is not in each
 * process name, so this answer is for the whole computer. Null: the process list cannot be read.
 */
export function packageManagerWorks(processes: readonly string[] | null = readProcesses()): boolean | null {
  return processes === null ? null : processes.some((line) => INSTALL_RUN.test(line));
}

function readProcesses(): readonly string[] | null {
  if (process.platform !== "win32") return readProcessList();
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Get-CimInstance Win32_Process | ForEach-Object { $_.CommandLine }"], { encoding: "utf8", timeout: 20_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  const lines = result.status === 0 && typeof result.stdout === "string" ? result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : [];
  return lines.length > 0 ? lines : null;
}
