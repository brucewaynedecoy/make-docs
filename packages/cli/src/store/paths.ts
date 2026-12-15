import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { platform } from "../platform";

/**
 * Environment variable that overrides the global store root. Tests and
 * sandboxed environments set this so the store never touches the real
 * `~/.make-docs/` directory.
 */
export const STORE_ROOT_ENV_VAR = "MAKE_DOCS_HOME";

/** Directory name of the global store under the user's home directory. */
export const STORE_DIR_NAME = ".make-docs";

/** Global configuration file (machine-level and tool-level settings). */
export const GLOBAL_CONFIG_FILE = "config.json";

/** Global manifest file (tool-level state). */
export const GLOBAL_MANIFEST_FILE = "manifest.json";

/** SQLite database file (operational data). */
export const STORE_DATABASE_FILE = "store.db";

/** The cache of the daily version check (PRD 38 R-MIN-6). A person can delete it at any time. */
export const UPDATE_CHECK_FILE = "update-check.json";

export interface ResolveStoreRootOptions {
  /** Explicit store root; wins over the environment and the home directory. */
  storeRoot?: string;
  /** Environment to consult for {@link STORE_ROOT_ENV_VAR}. Defaults to `process.env`. */
  env?: NodeJS.ProcessEnv;
  /** Home directory used for the default `~/.make-docs` location. */
  homeDir?: string;
}

const readCopyRoot = new AsyncLocalStorage<string>();

/**
 * Run a read-only review against a private copy of the Store (PRD 38 R-LIFE-9). Inside `fn`,
 * every default Store root is the copy, so no code in it can open the real Store by default.
 */
export function withStoreReadCopyRoot<T>(root: string, fn: () => T): T {
  return readCopyRoot.run(root, fn);
}

/**
 * Resolves the global store root. Precedence: explicit option, then the private copy of a
 * read-only review ({@link withStoreReadCopyRoot}), then the `MAKE_DOCS_HOME` environment
 * variable, then `~/.make-docs`.
 */
export function resolveStoreRoot(options: ResolveStoreRootOptions = {}): string {
  if (options.storeRoot) {
    return platform.describePath(options.storeRoot).displayPath;
  }
  const copy = readCopyRoot.getStore();
  if (copy !== undefined) return copy;
  const env = options.env ?? process.env;
  const envRoot = env[STORE_ROOT_ENV_VAR];
  if (envRoot && envRoot.trim() !== "") {
    return platform.describePath(envRoot).displayPath;
  }
  return path.join(platform.userDataRoot({ env, homeDir: options.homeDir }), STORE_DIR_NAME);
}

export function getGlobalConfigPath(storeRoot: string): string {
  return path.join(storeRoot, GLOBAL_CONFIG_FILE);
}

export function getGlobalManifestPath(storeRoot: string): string {
  return path.join(storeRoot, GLOBAL_MANIFEST_FILE);
}

export function getStoreDatabasePath(storeRoot: string): string {
  return path.join(storeRoot, STORE_DATABASE_FILE);
}
