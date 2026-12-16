import { accessSync, constants, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, type Stats } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * The one place that says where `make-docs update` looks for copies of the tool (W38 R0 P1,
 * A70; PRD 39 R-UPDATE-5).
 *
 * Two parts:
 *
 * 1. {@link defaultSearchFolders} is the list of folders. A caller can replace the list.
 * 2. {@link SearchScope} is the only file access of the search. With a limit, it looks at
 *    nothing outside one folder: each step of a path is checked, so a link inside the folder
 *    cannot lead the search out of it. A file outside the limit can never be run.
 *
 * A test computer sets the limit with `MAKE_DOCS_UPDATE_SEARCH_LIMIT`. The fixed system
 * folders, such as `/opt/homebrew`, then move under `MAKE_DOCS_UPDATE_SEARCH_ROOT`, or under
 * the limit when that value is not set. The two values can only make the search smaller. A
 * value that cannot be used stops the command, and never means "search the whole computer".
 */
export const SEARCH_LIMIT_ENV = "MAKE_DOCS_UPDATE_SEARCH_LIMIT";
export const SEARCH_ROOT_ENV = "MAKE_DOCS_UPDATE_SEARCH_ROOT";

/** Who installs and updates the copies in a folder. */
export type CopyManager = "npm" | "pnpm" | "bun" | "volta" | "homebrew";

/** A folder that can hold copies of the tool. */
export interface SearchFolder {
  /** The name for a person, such as `nvm`. */
  label: string;
  manager: CopyManager;
  /** A `node_modules` folder, or the parent of one folder for each version. */
  path: string;
  /** For a parent: the path of `node_modules` inside each version folder. */
  insideEachVersion?: string[];
}

export interface SearchPlace {
  platform: NodeJS.Platform;
  env: NodeJS.ProcessEnv;
  home: string;
  /** Where the fixed system folders start. Null means the real computer. */
  systemRoot: string | null;
}

const UNIX_MODULES = ["lib", "node_modules"];

/** Every folder of the search, except PATH, the agent entries, and the current project. */
export function defaultSearchFolders(place: SearchPlace): SearchFolder[] {
  const { env, home, platform, systemRoot } = place;
  const api = platform === "win32" ? path.win32 : path.posix;
  const value = (name: string): string | undefined => env[name]?.trim() || undefined;
  const fixed = (...parts: string[]): string => systemRoot ? path.join(systemRoot, ...parts) : api.join("/", ...parts);
  const folders: SearchFolder[] = [];
  const versions = (label: string, parent: string, inside: string[]): void => {
    folders.push({ label, manager: "npm", path: parent, insideEachVersion: inside });
  };
  const modules = (label: string, manager: CopyManager, folder: string): void => {
    folders.push({ label, manager, path: folder });
  };
  const npmPrefix = value("NPM_CONFIG_PREFIX") ?? value("npm_config_prefix");

  if (platform === "win32") {
    const roaming = value("APPDATA") ?? api.join(home, "AppData", "Roaming");
    const local = value("LOCALAPPDATA") ?? api.join(home, "AppData", "Local");
    modules("npm", "npm", api.join(npmPrefix ?? api.join(roaming, "npm"), "node_modules"));
    versions("nvm-windows", value("NVM_HOME") ?? api.join(roaming, "nvm"), ["node_modules"]);
    for (const name of ["ProgramFiles", "NVM_SYMLINK"]) {
      const folder = value(name);
      if (folder) modules("Node.js", "npm", name === "ProgramFiles" ? api.join(folder, "nodejs", "node_modules") : api.join(folder, "node_modules"));
    }
    versions("fnm", api.join(value("FNM_DIR") ?? api.join(roaming, "fnm"), "node-versions"), ["installation", "node_modules"]);
    folders.push({ label: "pnpm", manager: "pnpm", path: api.join(value("PNPM_HOME") ?? api.join(local, "pnpm"), "global"), insideEachVersion: ["node_modules"] });
    modules("Volta", "volta", api.join(value("VOLTA_HOME") ?? api.join(local, "Volta"), "tools", "image", "packages", "@brucewaynedecoy", "make-docs", "node_modules"));
    versions("mise", api.join(value("MISE_DATA_DIR") ?? api.join(local, "mise"), "installs", "node"), ["node_modules"]);
  } else {
    const data = value("XDG_DATA_HOME") ?? api.join(home, ".local", "share");
    if (npmPrefix) modules("npm", "npm", api.join(npmPrefix, ...UNIX_MODULES));
    versions("nvm", api.join(value("NVM_DIR") ?? api.join(home, ".nvm"), "versions", "node"), UNIX_MODULES);
    modules("Homebrew", "npm", fixed("opt", "homebrew", ...UNIX_MODULES));
    modules("Homebrew", "npm", fixed("home", "linuxbrew", ".linuxbrew", ...UNIX_MODULES));
    modules("/usr/local", "npm", fixed("usr", "local", ...UNIX_MODULES));
    modules("/usr", "npm", fixed("usr", ...UNIX_MODULES));
    const pnpmHomes = new Set([value("PNPM_HOME"), api.join(home, "Library", "pnpm"), api.join(data, "pnpm")]);
    for (const folder of pnpmHomes) if (folder) folders.push({ label: "pnpm", manager: "pnpm", path: api.join(folder, "global"), insideEachVersion: ["node_modules"] });
    modules("Volta", "volta", api.join(value("VOLTA_HOME") ?? api.join(home, ".volta"), "tools", "image", "packages", "@brucewaynedecoy", "make-docs", ...UNIX_MODULES));
    const fnmHomes = new Set([value("FNM_DIR"), api.join(data, "fnm"), api.join(home, "Library", "Application Support", "fnm"), api.join(home, ".fnm")]);
    for (const folder of fnmHomes) if (folder) versions("fnm", api.join(folder, "node-versions"), ["installation", ...UNIX_MODULES]);
    versions("asdf", api.join(value("ASDF_DATA_DIR") ?? api.join(home, ".asdf"), "installs", "nodejs"), UNIX_MODULES);
    const mise = api.join(value("MISE_DATA_DIR") ?? api.join(data, "mise"), "installs");
    versions("mise", api.join(mise, "node"), UNIX_MODULES);
    versions("mise", api.join(mise, "npm-brucewaynedecoy-make-docs"), UNIX_MODULES);
  }
  modules("Bun", "bun", api.join(value("BUN_INSTALL") ?? api.join(home, ".bun"), "install", "global", "node_modules"));
  return folders;
}

/** Typed stop: a test limit that cannot be used. It never falls back to the whole computer. */
export class SearchLimitError extends Error {
  readonly code = "update-search-limit-invalid";
  constructor(name: string, value: string, reason: string) {
    super(`${name} cannot be used: ${reason} Value: ${JSON.stringify(value)}. Nothing was searched and nothing was changed. Set it to a folder that exists, or remove it.`);
    this.name = "SearchLimitError";
  }
}

function inside(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

/** The file access of the search. Every look at a file for a copy goes through this class. */
export class SearchScope {
  /** The folder that holds the whole search, or null on a real computer. */
  readonly limit: string | null;
  readonly folders: readonly SearchFolder[];
  readonly pathFolders: readonly string[];
  readonly home: string;
  readonly env: NodeJS.ProcessEnv;
  readonly platform: NodeJS.Platform;
  readonly #spelledLimit: string | null;

  constructor(options: { limit?: string | null; folders: readonly SearchFolder[]; pathFolders: readonly string[]; home: string; env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform }) {
    this.#spelledLimit = options.limit == null ? null : path.resolve(options.limit);
    this.limit = this.#spelledLimit === null ? null : realpathSync.native(this.#spelledLimit);
    this.folders = options.folders;
    this.pathFolders = options.pathFolders;
    this.home = options.home;
    this.env = options.env ?? process.env;
    this.platform = options.platform ?? process.platform;
  }

  /**
   * The real path, or null when the path is missing, cannot be read, or is outside the limit.
   * With a limit, no file call gets a path outside it: each part is read by itself, and each
   * link is checked before it is followed.
   */
  realpath(target: string): string | null {
    if (!path.isAbsolute(target)) return null;
    const followed = this.#follow(target, true);
    if (followed === null) return null;
    try { return this.limit === null ? realpathSync.native(followed) : followed; } catch { return null; }
  }

  /** True when the limit allows a look at this path. A file that is not covered is not "missing". */
  covers(target: string): boolean {
    if (this.limit === null || this.#spelledLimit === null) return true;
    const absolute = path.resolve(target);
    return inside(this.limit, absolute) || inside(this.#spelledLimit, absolute);
  }

  /** Facts about the path itself. It does not follow a link at the end of the path. */
  lstat(target: string): Stats | null {
    const place = this.#follow(target, false);
    if (place === null) return null;
    try { return lstatSync(place, { throwIfNoEntry: false }) ?? null; } catch { return null; }
  }

  readFile(target: string): string | null {
    const real = this.realpath(target);
    if (real === null) return null;
    try { return lstatSync(real).isFile() ? readFileSync(real, "utf8") : null; } catch { return null; }
  }

  list(target: string): string[] {
    const real = this.realpath(target);
    if (real === null) return [];
    try { return readdirSync(real).sort(); } catch { return []; }
  }

  /** True when this person can write in the folder. It writes nothing to find out. */
  canWrite(target: string): boolean {
    const real = this.realpath(target);
    if (real === null) return false;
    try { accessSync(real, constants.W_OK); return true; } catch { return false; }
  }

  /** Call this before a found file is started. It stops a run of a file outside the limit. */
  assertMayRun(target: string): string {
    const real = this.realpath(target);
    if (real === null) throw new Error(`Make Docs does not run this file, because it is missing or outside the search: ${target}`);
    return real;
  }

  /** Follow the path inside the limit. Null: missing, not readable, or outside the limit. */
  #follow(target: string, followLast: boolean): string | null {
    const absolute = path.resolve(target);
    if (this.limit === null || this.#spelledLimit === null) return absolute;
    const start = inside(this.limit, absolute) ? path.relative(this.limit, absolute)
      : inside(this.#spelledLimit, absolute) ? path.relative(this.#spelledLimit, absolute)
        : null;
    if (start === null) return null;
    let parts = start.split(path.sep).filter(Boolean);
    let current = this.limit;
    for (let links = 0; parts.length > 0;) {
      const next = path.join(current, parts[0]!);
      const rest = parts.slice(1);
      let stat: Stats | undefined;
      try { stat = lstatSync(next, { throwIfNoEntry: false }); } catch { return null; }
      if (!stat) return null;
      if (stat.isSymbolicLink() && (rest.length > 0 || followLast)) {
        if (++links > 40) return null;
        let aim: string;
        try { aim = path.resolve(current, readlinkSync(next)); } catch { return null; }
        const within = inside(this.limit, aim) ? path.relative(this.limit, aim)
          : inside(this.#spelledLimit, aim) ? path.relative(this.#spelledLimit, aim)
            : null;
        if (within === null) return null;
        parts = [...within.split(path.sep).filter(Boolean), ...rest];
        current = this.limit;
        continue;
      }
      current = next;
      parts = rest;
    }
    return current;
  }
}

function limitFolder(name: string, value: string): string {
  if (!value.trim()) throw new SearchLimitError(name, value, "it is empty.");
  if (!path.isAbsolute(value)) throw new SearchLimitError(name, value, "it is not a full path.");
  const real = (() => { try { return realpathSync.native(value); } catch { return null; } })();
  if (real === null || !lstatSync(real).isDirectory()) throw new SearchLimitError(name, value, "the folder does not exist.");
  if (path.dirname(real) === real) throw new SearchLimitError(name, value, "it is the whole drive.");
  return value;
}

/** The search of this computer, or of one test folder when the environment sets a limit. */
export function createSearchScope(options: { env?: NodeJS.ProcessEnv; home?: string; platform?: NodeJS.Platform; folders?: readonly SearchFolder[] } = {}): SearchScope {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const home = options.home ?? os.homedir();
  const limitValue = env[SEARCH_LIMIT_ENV];
  const rootValue = env[SEARCH_ROOT_ENV];
  const limit = limitValue === undefined ? null : limitFolder(SEARCH_LIMIT_ENV, limitValue);
  if (rootValue !== undefined && limit === null) throw new SearchLimitError(SEARCH_ROOT_ENV, rootValue, `it needs ${SEARCH_LIMIT_ENV}.`);
  const systemRoot = rootValue === undefined ? limit : limitFolder(SEARCH_ROOT_ENV, rootValue);
  if (limit !== null && systemRoot !== null && !inside(realpathSync.native(limit), realpathSync.native(systemRoot))) {
    throw new SearchLimitError(SEARCH_ROOT_ENV, systemRoot, `it is outside ${SEARCH_LIMIT_ENV}.`);
  }
  const pathKey = platform === "win32" ? Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH" : "PATH";
  const delimiter = platform === "win32" ? ";" : ":";
  return new SearchScope({
    limit,
    folders: options.folders ?? defaultSearchFolders({ platform, env, home, systemRoot }),
    pathFolders: [...new Set((env[pathKey] ?? "").split(delimiter).filter((entry) => entry !== "" && path.isAbsolute(entry)))],
    home,
    env,
    platform,
  });
}
