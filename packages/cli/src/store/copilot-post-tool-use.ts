import { spawnSync } from "node:child_process";
import { lstatSync, readdirSync, type BigIntStats } from "node:fs";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { findAgentHookProjectRoot } from "./agent-hook-runs.js";
import { resolveStoreRoot, STORE_DATABASE_FILE } from "./paths.js";

// The hook format has no proven tool matcher. Accept only known file editors and shell runners.
// An unfamiliar tool is quiet until its effect and name are reviewed.
export const COPILOT_CHECK_TOOL_NAMES = new Set([
  "bash", "shell", "run_command", "run_in_terminal", "exec_command",
  "edit", "multi_edit", "write", "write_file", "create_file", "apply_patch",
]);

const INPUT_LIMIT = 1024 * 1024;
export const POST_TOOL_CHECK_DEADLINE_MS = 2000;
export const POST_TOOL_CHECK_WORKER_FLAG = "--post-tool-use-read";

interface HookInput { toolName?: unknown; cwd?: unknown }

/** Read hook input without trusting a tool name, a path, or an unbounded result body. */
async function readHookInput(input: AsyncIterable<Uint8Array | string>, deadline: number): Promise<HookInput | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  let oversized = false;
  const timer = setTimeout(() => { if (input === process.stdin) process.stdin.destroy(); }, Math.max(1, deadline - performance.now()));
  try {
    for await (const chunk of input) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > INPUT_LIMIT) oversized = true;
      if (!oversized) chunks.push(bytes);
    }
    if (oversized || performance.now() >= deadline) return null;
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8")) as HookInput;
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Conservative Store preflight. A live or stale lease, maintenance lock, or SQLite sidecar means quiet. */
interface QuiescentDatabase {
  databasePath: string;
  root: BigIntStats;
  stat: BigIntStats;
  wal: BigIntStats | null;
  shm: BigIntStats | null;
  access: BigIntStats | null;
}

function quiescentDatabase(storeRoot: string): QuiescentDatabase | null {
  const root = lstatSync(storeRoot, { bigint: true, throwIfNoEntry: false });
  if (!root?.isDirectory() || root.isSymbolicLink()) return null;
  const databasePath = path.join(storeRoot, STORE_DATABASE_FILE);
  const stat = lstatSync(databasePath, { bigint: true, throwIfNoEntry: false });
  if (!stat?.isFile() || stat.isSymbolicLink()) return null;
  const entries = readdirSync(storeRoot);
  if (entries.some(name => (name.startsWith(`${STORE_DATABASE_FILE}-`) && name !== `${STORE_DATABASE_FILE}-wal` && name !== `${STORE_DATABASE_FILE}-shm`) || [
    "removal.lock", "installation-bootstrap.lock", "installation-lease-recovery.lock", "global-assets.lock",
  ].includes(name))) return null;
  // SQLite leaves a zero-byte WAL and its index after ordinary Store work. Immutable reads use the
  // main database only, so a nonempty WAL would make that snapshot incomplete and must be quiet.
  const sidecars: Array<BigIntStats | null> = [];
  for (const name of [`${STORE_DATABASE_FILE}-wal`, `${STORE_DATABASE_FILE}-shm`]) {
    const entry = lstatSync(path.join(storeRoot, name), { bigint: true, throwIfNoEntry: false });
    if (entry && (!entry.isFile() || entry.isSymbolicLink() || (name.endsWith("-wal") && entry.size !== 0n))) return null;
    sidecars.push(entry ?? null);
  }
  const access = path.join(storeRoot, "store-access.lock");
  const accessStat = lstatSync(access, { bigint: true, throwIfNoEntry: false });
  if (accessStat && (!accessStat.isDirectory() || accessStat.isSymbolicLink() || readdirSync(access).length > 0)) return null;
  return { databasePath, root, stat, wal: sidecars[0] ?? null, shm: sidecars[1] ?? null, access: accessStat ?? null };
}

function sameEntry(left: BigIntStats | null, right: BigIntStats | null): boolean {
  if (!left || !right) return left === right;
  return left.dev === right.dev && left.ino === right.ino && left.size === right.size &&
    left.mtimeNs === right.mtimeNs && left.ctimeNs === right.ctimeNs;
}

function sameDatabase(left: QuiescentDatabase, right: QuiescentDatabase): boolean {
  return sameEntry(left.root, right.root) && sameEntry(left.stat, right.stat) &&
    sameEntry(left.wal, right.wal) && sameEntry(left.shm, right.shm) && sameEntry(left.access, right.access);
}

/** The ordinary command's reminder text and sync preview, on an immutable, lease-free Store read. */
export async function copilotPostToolUseReminder(toolName: unknown, cwd: unknown, env: NodeJS.ProcessEnv = process.env): Promise<string> {
  try {
    if (typeof toolName !== "string" || !COPILOT_CHECK_TOOL_NAMES.has(toolName)) return "";
    if (typeof cwd !== "string" || cwd === "" || env.MAKE_DOCS_HARNESS_CALLER_IDENTITY) return "";
    const root = findAgentHookProjectRoot(cwd);
    if (!root) return "";
    const storeRoot = resolveStoreRoot({ env });
    const before = quiescentDatabase(storeRoot);
    if (!before) return "";

    const [{ CURRENT_STORE_SCHEMA_VERSION, inspectStoreGuardAndVersion, readStoreSchemaJournal, readUserVersion },
      { previewWorkSyncWithDatabase }, { workReminderOf }] = await Promise.all([
      import("./database.js"), import("../operations/work/work-store/sync.js"),
      import("../operations/work/work-queue/reminder.js"),
    ]);
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
    // An immutable SQLite URI never creates a WAL index, journal, lock, or lease. A sidecar makes the
    // snapshot uncertain, so the preflight above refuses it. Sorts use memory, not a temp file.
    const uri = pathToFileURL(before.databasePath);
    uri.searchParams.set("immutable", "1");
    const db = new DatabaseSync(uri, { readOnly: true, timeout: 0 });
    let reminder: string | null;
    try {
      db.exec("PRAGMA query_only = ON; PRAGMA busy_timeout = 0; PRAGMA temp_store = MEMORY");
      if (readUserVersion(db) !== CURRENT_STORE_SCHEMA_VERSION) return "";
      const journal = readStoreSchemaJournal(db);
      if (journal.missingVersions.length > 0 || journal.journal.some(row => row.version > CURRENT_STORE_SCHEMA_VERSION) || inspectStoreGuardAndVersion(db).length > 0) return "";
      reminder = workReminderOf(previewWorkSyncWithDatabase(root, db));
    } finally {
      db.close();
    }
    const after = quiescentDatabase(storeRoot);
    return after && sameDatabase(before, after) && reminder
      ? `${JSON.stringify({ additionalContext: reminder })}\n`
      : "";
  } catch {
    return "";
  }
}

/** The hook process owns the two-second deadline and only prints a successful worker's single reminder line. */
export async function runCopilotPostToolUse(input: AsyncIterable<Uint8Array | string> = process.stdin): Promise<void> {
  const deadline = performance.now() + POST_TOOL_CHECK_DEADLINE_MS;
  const value = await readHookInput(input, deadline);
  if (!value || typeof value.toolName !== "string" || !COPILOT_CHECK_TOOL_NAMES.has(value.toolName) ||
    typeof value.cwd !== "string" || value.cwd === "") return;
  const remaining = Math.floor(deadline - performance.now());
  if (remaining <= 0 || !process.argv[1]) return;
  const result = spawnSync(process.execPath, [process.argv[1], "project", "checkpoint", POST_TOOL_CHECK_WORKER_FLAG], {
    input: JSON.stringify({ toolName: value.toolName, cwd: value.cwd }), encoding: "utf8",
    env: process.env, timeout: remaining, maxBuffer: 8192, windowsHide: true,
  });
  if (result.status !== 0 || result.error || performance.now() >= deadline) return;
  try {
    if (!result.stdout.endsWith("\n") || result.stdout.indexOf("\n") !== result.stdout.length - 1) return;
    const parsed = JSON.parse(result.stdout) as Record<string, unknown>;
    if (Object.keys(parsed).length === 1 && typeof parsed.additionalContext === "string") process.stdout.write(result.stdout);
  } catch { /* A malformed worker result is quiet. */ }
}

/** Internal child: no setup, sync, lease, or result printing other than the one JSON line. */
export async function runCopilotPostToolUseWorker(): Promise<void> {
  const value = await readHookInput(process.stdin, performance.now() + POST_TOOL_CHECK_DEADLINE_MS);
  if (!value) return;
  const line = await copilotPostToolUseReminder(value.toolName, value.cwd);
  if (line) process.stdout.write(line);
}
