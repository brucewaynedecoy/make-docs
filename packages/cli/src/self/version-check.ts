import { closeSync, lstatSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateMachineStoreRoot } from "../store/installation-state";
import { resolveStoreRoot, UPDATE_CHECK_FILE } from "../store/paths";
import { readPackageMeta } from "../utils";
import { SELF_PACKAGE_NAME } from "./install-manager";
import { makeDocsUpdateCommand } from "./invocation";
import { isAgentContext } from "./update/agent-context";
import { compareVersions } from "./update/version";

/**
 * The daily version check of bare `make-docs` (W38 R0 P4; PRD 39 R-UPDATE-16, PRD 38 R-LIFE-13).
 *
 * It asks npm at most once in 24 hours, only for a person in a terminal, and gives one line when a
 * newer version is out. The request names only the package. Every problem is silent: the check is
 * never a reason for an error, and it changes no exit code.
 */
export const UPDATE_CHECK_VARIABLE = "MAKE_DOCS_UPDATE_CHECK";
const DAY_MS = 24 * 60 * 60 * 1000;
const WAIT_MS = 1000;
const MAX_BYTES = 4096;
const STABLE = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const CI_VARIABLES = ["CI", "CONTINUOUS_INTEGRATION", "BUILD_NUMBER", "GITHUB_ACTIONS", "TF_BUILD", "TEAMCITY_VERSION"];

export interface VersionCheckOptions {
  env?: NodeJS.ProcessEnv;
  /** True only when a person can read and type: standard input and standard output are terminals. */
  terminal: boolean;
  now?: number;
  version?: string;
  storeRoot?: string;
  /** Asks npm. It gives the newest stable version, or null. */
  ask?: (signal: AbortSignal) => Promise<string | null>;
}

interface SavedCheck { lastCheck: number; newestVersion: string | null }

/** The one line for the person, or null. It never throws. */
export async function newerVersionLine(options: VersionCheckOptions): Promise<string | null> {
  try {
    const env = options.env ?? process.env;
    if (!options.terminal || isOff(env) || isAutomated(env)) return null;
    const version = options.version ?? readPackageMeta().version;
    const file = safeFile(options.storeRoot ?? resolveStoreRoot({ env }));
    if (file === null) return null;
    const now = options.now ?? Date.now();
    const saved = readSaved(file);
    let newest = saved?.newestVersion ?? null;
    // A time in the future comes from a wrong clock. It must not turn the check off.
    if (!saved || saved.lastCheck > now || now - saved.lastCheck >= DAY_MS) {
      // The time is saved first, so a run that is stopped here also counts as the one check of the day.
      save(file, { lastCheck: now, newestVersion: newest });
      const answer = await (options.ask ?? ((signal) => askNpm(env, signal)))(AbortSignal.timeout(WAIT_MS)).catch(() => null);
      if (answer !== null && STABLE.test(answer)) {
        newest = answer;
        save(file, { lastCheck: now, newestVersion: newest });
      }
    }
    if (newest === null || (compareVersions(version, newest) ?? 0) >= 0) return null;
    return `Make Docs ${newest} is available. This is ${version}. To update this computer, run \`${makeDocsUpdateCommand()}\`.`;
  } catch {
    return null;
  }
}

function isOff(env: NodeJS.ProcessEnv): boolean {
  return env[UPDATE_CHECK_VARIABLE]?.trim().toLowerCase() === "off";
}

function isAutomated(env: NodeJS.ProcessEnv): boolean {
  if (isAgentContext(env)) return true;
  return CI_VARIABLES.some((name) => env[name] && !["false", "0"].includes(env[name]!.trim().toLowerCase()));
}

/** The path of the file in a Store that is there and safe. Null: no check runs. This makes no Store and no folder. */
function safeFile(storeRoot: string): string | null {
  if (!lstatSync(storeRoot, { throwIfNoEntry: false })) return null;
  const store = validateMachineStoreRoot(storeRoot);
  if (!lstatSync(store).isDirectory() || !lstatSync(path.join(store, "store.db"), { throwIfNoEntry: false })?.isFile()) return null;
  const file = path.join(store, UPDATE_CHECK_FILE);
  const stat = lstatSync(file, { throwIfNoEntry: false });
  return !stat || stat.isFile() ? file : null;
}

/** Null: there is no file, or its content is broken. The next check then replaces it. */
function readSaved(file: string): SavedCheck | null {
  try {
    if (lstatSync(file).size > MAX_BYTES) return null;
    const value = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    const lastCheck = typeof value.lastCheck === "string" ? Date.parse(value.lastCheck) : Number.NaN;
    if (value.formatVersion !== 1 || Number.isNaN(lastCheck)) return null;
    return { lastCheck, newestVersion: typeof value.newestVersion === "string" && STABLE.test(value.newestVersion) ? value.newestVersion : null };
  } catch {
    return null;
  }
}

/** A new file beside the old one, and then a rename, so no reader sees half of it. */
function save(file: string, value: SavedCheck): void {
  const next = `${file}.tmp-${process.pid}`;
  const handle = openSync(next, "wx", 0o600);
  try {
    try {
      writeFileSync(handle, `${JSON.stringify({ formatVersion: 1, lastCheck: new Date(value.lastCheck).toISOString(), newestVersion: value.newestVersion })}\n`);
    } finally {
      closeSync(handle);
    }
    renameSync(next, file);
  } catch (error) {
    rmSync(next, { force: true });
    throw error;
  }
}

/** One small read from the npm registry. It sends the package name and nothing else about this computer. */
async function askNpm(env: NodeJS.ProcessEnv, signal: AbortSignal): Promise<string | null> {
  const registry = env.npm_config_registry || env.NPM_CONFIG_REGISTRY || "https://registry.npmjs.org/";
  const address = new URL(`${SELF_PACKAGE_NAME.replaceAll("/", "%2f")}/latest`, registry.endsWith("/") ? registry : `${registry}/`);
  const response = await fetch(address, { signal, headers: { accept: "application/json", "user-agent": "make-docs" } });
  if (!response.ok) return null;
  const value = await response.json() as { version?: unknown };
  return typeof value.version === "string" ? value.version : null;
}
