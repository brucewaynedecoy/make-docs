import { spawn } from "node:child_process";
import os from "node:os";
import { SELF_PACKAGE_NAME } from "../install-manager";
import { findNpm, packageManagerEnv } from "./manager-command";
import { runProgram, type RunProgram } from "./programs";
import type { SearchScope } from "./search-scope";
import { compareVersions } from "./version";

/**
 * The one handover to a newer version, before the plan and the question (W38 R0 P2; PRD 39
 * R-UPDATE-4). The newer version runs from npm's temporary folder, so this copy can be replaced
 * while the newer one works.
 */
export const HANDOVER_ENV = "MAKE_DOCS_UPDATE_HANDOVER";

export interface HandoverOptions {
  version: string;
  scope: SearchScope;
  /** The arguments after `update`. They hold a full path for the target folder. */
  args: readonly string[];
  write: (text: string) => void;
  run?: RunProgram;
  /** Start the newer version in this terminal and wait for its exit code. */
  start?: StartInTerminal;
}

export type StartInTerminal = (file: string, args: readonly string[], env: NodeJS.ProcessEnv) => Promise<number>;

/** The exit code of the newer version. Null: this version does the work. */
export async function handOverToNewerVersion(options: HandoverOptions): Promise<number | null> {
  const { scope, version, write } = options;
  if (scope.env[HANDOVER_ENV]) return null;
  const run = options.run ?? runProgram;
  const stay = (reason: string): null => { write(`${reason} This run continues with Make Docs ${version}.\n\n`); return null; };

  const npm = findNpm(scope);
  if (npm === null) return stay("Make Docs found no npm, so it cannot look for a newer version.");
  const env = packageManagerEnv(scope.env, []);
  const answer = await run(npm.node, [npm.cli, "view", `${SELF_PACKAGE_NAME}@latest`, "version", "--json", "--prefer-online", "--fetch-retries=0", "--fetch-timeout=10000", "--no-update-notifier", "--loglevel=silent"], { env, timeoutMs: 20_000 });
  const latest = answer.exitCode === 0 ? readVersion(answer.stdout) : null;
  if (latest === null) return stay("npm did not answer, so Make Docs cannot look for a newer version.");
  // Only a newer stable version. The same version, a lower one, and a preview never take over.
  if (latest.includes("-") || (compareVersions(latest, version) ?? 0) <= 0) return null;

  write(`Make Docs ${latest} is out. This run continues with it.\n`);
  const runner = [npm.cli, "exec", "--yes", `--package=${SELF_PACKAGE_NAME}@${latest}`, "--no-update-notifier", "--", "make-docs"];
  const next = { ...env, [HANDOVER_ENV]: latest };
  // The first start only proves that npm can get and run this version. Nothing is installed.
  const proof = await run(npm.node, [...runner, "--version"], { env: next, timeoutMs: 180_000 });
  if (proof.exitCode !== 0 || proof.stdout.trim().split("\n").at(-1) !== latest) return stay(`npm could not start Make Docs ${latest}.`);
  return (options.start ?? startInTerminal)(npm.node, [...runner, "update", ...options.args], next);
}

function readVersion(text: string): string | null {
  try {
    const value = JSON.parse(text) as unknown;
    const version = Array.isArray(value) ? value.at(-1) as unknown : value;
    return typeof version === "string" && compareVersions(version, version) === 0 ? version : null;
  } catch { return null; }
}

const startInTerminal: StartInTerminal = (file, args, env) => new Promise((resolve) => {
  // The newer version owns the terminal. Ctrl+C reaches it too, and it decides when to stop.
  const ignore = (): void => {};
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  for (const signal of signals) process.on(signal, ignore);
  const end = (code: number): void => { for (const signal of signals) process.off(signal, ignore); resolve(code); };
  const child = spawn(file, [...args], { cwd: os.tmpdir(), env, stdio: "inherit" });
  child.on("error", () => { end(1); });
  child.on("close", (code) => { end(code ?? 1); });
});
