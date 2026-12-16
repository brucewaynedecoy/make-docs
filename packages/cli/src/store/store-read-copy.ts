import { chmodSync, constants, copyFileSync, lstatSync, rmSync, type BigIntStats } from "node:fs";
import path from "node:path";
import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import { platform, type ProcessLiveness } from "../platform";
import {
  applyStoreMigrations,
  classifyStoreCheckpoint9State,
  CURRENT_STORE_SCHEMA_VERSION,
  makeStoreIssue,
  openStoreSqliteConnection,
  openStoreForReview,
  storeBusyTimeoutMs,
  StoreCheckpoint9StateError,
  StoreSchemaNewerError,
  StoreUnavailableError,
  waitForStoreRetry,
  type StoreDatabase,
} from "./database";
import { isSetupLockProvenDead } from "./dead-setup-lock";
import { withPrivateReadFolder, type PrivateReadFolder, type PrivateReadOptions } from "./private-read-folder";
import { getStoreDatabasePath, GLOBAL_CONFIG_FILE, GLOBAL_MANIFEST_FILE, STORE_DATABASE_FILE, withStoreReadCopyRoot } from "./paths";

/**
 * Read a Store and write nothing in it (W38 R0 P1; PRD 38 R-LIFE-9).
 *
 * SQLite itself can write beside a database that uses a write-ahead log: a read-only
 * connection makes `store.db-shm` and `store.db-wal`, and the last one that closes can remove
 * them. The read path of today also writes one session file for each read. So no connection
 * opens the real Store here. This module reads the bytes of the database and of its log,
 * copies them to a private temporary folder, and opens only the copy.
 *
 * The copy is one moment of the Store. The name, size, and times of each file are read before
 * and after the copy. When another process wrote between them, the copy is thrown away and
 * made again. SQLite then reads the log of the copy, so a change that is committed and not yet
 * in the main file is also there.
 *
 * An older Store is changed to the current format, but only in the copy. All later code then
 * reads one format, and the plan knows before the question that the change works.
 * `private-read-folder.ts` owns the place, the rights, and the removal of the copy.
 */
export interface StoreReadFacts {
  state: "absent" | "ready";
  storeRoot: string;
  databasePath: string;
  /** The number and the creation time of the database file, to see later that it is the same Store. Null: there is no Store. */
  identity: string | null;
  /** The format of the real Store. Null: there is no Store. */
  schemaVersion: number | null;
  targetSchemaVersion: number;
  needsChange: boolean;
  /** Why the change of the copy failed. Null: it worked, or no change is needed. */
  changeProblem: string | null;
  /** Bound checkouts. Schema 6 has no project names, so the name is null there. */
  checkouts: StoreReadCheckout[];
  liveClaims: { projectId: string; claimant: string; expiresAt: string }[];
  runningAssignments: { projectId: string; checkoutId: string; workflow: string }[];
  /** `provenDead`: the full proof of R-LIFE-11, and not only a process that is gone. */
  locks: { rootPath: string; pid: number; hostname: string; liveness: ProcessLiveness; provenDead: boolean }[];
  pendingToolOperations: { operationId: string; operation: string; startedAt: string; liveness: ProcessLiveness; metadataJson: string }[];
}

export interface StoreReadCheckout {
  checkoutId: string;
  projectId: string;
  name: string | null;
  rootPath: string;
}

const COPIED_SIDE_FILES = ["-wal", "-journal"];

/** Inspect the original schema and lock rows without a lease or migration. */
export function withRawStoreCopy<T>(storeRoot: string, inspect: (db: StoreDatabase, guardProblems: string[]) => T): Promise<T> {
  return withPrivateReadFolder(storeRoot, async ({ store }) => {
    const source = getStoreDatabasePath(storeRoot);
    const destination = getStoreDatabasePath(store);
    if (!readStat(source)?.isFile()) throw new Error("Installation review requires a regular Store database.");
    copyDatabase(source, destination);
    const { db, guardProblems } = openStoreForReview(destination);
    try {
      return inspect(db, guardProblems);
    } finally {
      db.close();
    }
  }, yieldToEventLoop);
}

/** Make the copy, read the facts, and run `fn` with the copy as the default Store. */
export async function withStoreReadCopy<T>(storeRoot: string, fn: (facts: StoreReadFacts, folder: PrivateReadFolder) => Promise<T> | T, options: PrivateReadOptions = {}): Promise<T> {
  const databasePath = getStoreDatabasePath(storeRoot);
  return withPrivateReadFolder(storeRoot, async (folder) => {
    const copyRoot = folder.store;
    const real = readStat(databasePath);
    // For a missing file, a link, or a folder, this check returns before it opens anything.
    if (!real?.isFile()) {
      const unsafe = classifyStoreCheckpoint9State(storeRoot);
      if (unsafe.state !== "absent") throw new StoreCheckpoint9StateError(unsafe as ConstructorParameters<typeof StoreCheckpoint9StateError>[0]);
      return await withStoreReadCopyRoot(copyRoot, () => fn(emptyFacts(storeRoot, databasePath), folder));
    }
    copyDatabase(databasePath, path.join(copyRoot, STORE_DATABASE_FILE));
    for (const name of [GLOBAL_CONFIG_FILE, GLOBAL_MANIFEST_FILE]) {
      if (readStat(path.join(storeRoot, name))?.isFile()) copyPrivate(path.join(storeRoot, name), path.join(copyRoot, name));
    }
    const facts = prepareCopy(storeRoot, copyRoot);
    facts.identity = storeFileIdentity(real);
    folder.assertOutside(facts.checkouts.map((checkout) => checkout.rootPath));
    return await withStoreReadCopyRoot(copyRoot, () => fn(facts, folder));
  }, yieldToEventLoop, options);
}

/**
 * The number of a file alone is not enough: Linux can give the number of a deleted file to the next
 * new file. So the creation time is also in it. Some disks do not save that time, and the system can
 * then give the time of the last change. That moves with each write, so it stays out.
 */
export function storeFileIdentity(stat: BigIntStats): string {
  const number = `${stat.dev}:${stat.ino}`;
  return stat.birthtimeNs === stat.ctimeNs ? number : `${number}:${stat.birthtimeNs}`;
}

/** The creation time counts only when the first look could read it. */
export function isSameStoreFile(now: string | null, shown: string | null): boolean {
  if (now === null || shown === null) return now === shown;
  const numberOf = (identity: string): string => identity.split(":").slice(0, 2).join(":");
  return shown === numberOf(shown) ? numberOf(now) === shown : now === shown;
}

/** A copy keeps the rights of its source, so the copy gets owner-only rights of its own. */
function copyPrivate(from: string, to: string): void {
  copyFileSync(from, to, constants.COPYFILE_FICLONE);
  chmodSync(to, 0o600);
}

function emptyFacts(storeRoot: string, databasePath: string): StoreReadFacts {
  return {
    state: "absent", storeRoot, databasePath, identity: null, schemaVersion: null, targetSchemaVersion: CURRENT_STORE_SCHEMA_VERSION,
    needsChange: false, changeProblem: null, checkouts: [], liveClaims: [], runningAssignments: [], locks: [], pendingToolOperations: [],
  };
}

function readStat(file: string): BigIntStats | null {
  return lstatSync(file, { bigint: true, throwIfNoEntry: false }) ?? null;
}

/** The files of one moment: the copy counts only when no file changed while it was made. */
function copyDatabase(from: string, to: string): void {
  const started = Date.now();
  const deadline = started + storeBusyTimeoutMs();
  const mark = (): string => JSON.stringify(["", ...COPIED_SIDE_FILES].map((suffix) => {
    const stat = readStat(`${from}${suffix}`);
    return stat ? [stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].map(String) : null;
  }));
  for (let attempt = 0; ; attempt += 1) {
    let cause: unknown = new Error("Another Make Docs process writes the Store now.");
    try {
      const before = mark();
      for (const suffix of ["", ...COPIED_SIDE_FILES]) {
        rmSync(`${to}${suffix}`, { force: true });
        if (suffix === "" || readStat(`${from}${suffix}`)?.isFile()) copyPrivate(`${from}${suffix}`, `${to}${suffix}`);
      }
      if (mark() === before) return;
    } catch (error) {
      // A log can go away between two steps, and Windows can refuse a file that is in use.
      if (!["ENOENT", "EBUSY", "EPERM", "EACCES"].includes(String((error as NodeJS.ErrnoException).code))) throw error;
      cause = error;
    }
    if (Date.now() >= deadline) {
      throw new StoreUnavailableError(makeStoreIssue("contention-timeout", from, "read the Store", cause, { retryable: true, attempts: attempt + 1, waitedMs: Date.now() - started }));
    }
    waitForStoreRetry(attempt, deadline);
  }
}

function prepareCopy(storeRoot: string, copyRoot: string): StoreReadFacts {
  const databasePath = getStoreDatabasePath(storeRoot);
  const real = (text: string): string => text.replaceAll(copyRoot, storeRoot);
  const classification = classifyStoreCheckpoint9State(copyRoot);
  if (classification.state === "newer-unknown") throw new StoreSchemaNewerError(classification.schemaVersion, CURRENT_STORE_SCHEMA_VERSION, databasePath, classification.databasePath);
  if (classification.state === "absent") throw new StoreUnavailableError(makeStoreIssue("io-error", databasePath, "read the Store", new Error("The private copy of the Store is missing.")));
  if (classification.state !== "supported-current" && classification.state !== "supported-legacy") {
    const { issue } = classification;
    throw new StoreCheckpoint9StateError({
      ...classification, databasePath, reason: real(classification.reason),
      ...(issue ? { issue: { ...issue, path: real(issue.path), cause: real(issue.cause) } } : {}),
    } as ConstructorParameters<typeof StoreCheckpoint9StateError>[0]);
  }
  const facts: StoreReadFacts = {
    ...emptyFacts(storeRoot, databasePath), state: "ready", schemaVersion: classification.schemaVersion,
    needsChange: classification.state === "supported-legacy",
  };
  const db = openStoreSqliteConnection(classification.databasePath, {}, "read the Store copy");
  try {
    readFacts(db, facts);
    // These rows are facts now. In the copy they would only stop the next steps.
    db.exec("PRAGMA foreign_keys = OFF");
    if (tableExists(db, "tool_operations")) db.exec("DELETE FROM tool_operations WHERE status='pending'");
    if (facts.needsChange) {
      for (const [table, rows] of [["work_claims", "1=1"], ["factory_assignments", "status='running'"], ["installation_locks", "1=1"]] as const) {
        if (tableExists(db, table)) db.exec(`DELETE FROM ${table} WHERE ${rows}`);
      }
    }
    db.exec("PRAGMA foreign_keys = ON");
    if (facts.needsChange) {
      try {
        applyStoreMigrations(db, classification.schemaVersion);
      } catch (error) {
        facts.changeProblem = real(error instanceof Error ? error.message : String(error));
      }
    }
  } finally {
    db.close();
  }
  return facts;
}

function tableExists(db: StoreDatabase, table: string): boolean {
  return db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table) !== undefined;
}

function readFacts(db: StoreDatabase, facts: StoreReadFacts): void {
  const rows = <T>(table: string, sql: string, ...values: string[]): T[] => tableExists(db, table) ? db.prepare(sql).all(...values) as unknown as T[] : [];
  const names = new Map(rows<{ project_id: string; project_name: string | null }>("project_register", "SELECT project_id, project_name FROM project_register").map((row) => [row.project_id, row.project_name]));
  facts.checkouts = rows<{ checkout_id: string; project_id: string; root_path: string }>(
    "installation_checkouts", "SELECT checkout_id, project_id, root_path FROM installation_checkouts WHERE root_path IS NOT NULL ORDER BY root_path, checkout_id",
  ).map((row) => ({ checkoutId: row.checkout_id, projectId: row.project_id, name: names.get(row.project_id) ?? null, rootPath: row.root_path }));
  facts.liveClaims = rows<{ project_id: string; claimant: string; expires_at: string }>(
    "work_claims", "SELECT project_id, claimant, expires_at FROM work_claims WHERE expires_at > ? ORDER BY expires_at", new Date().toISOString(),
  ).map((row) => ({ projectId: row.project_id, claimant: row.claimant, expiresAt: row.expires_at }));
  facts.runningAssignments = rows<{ project_id: string; checkout_id: string; workflow_name: string }>(
    "factory_assignments", "SELECT project_id, checkout_id, workflow_name FROM factory_assignments WHERE status='running'",
  ).map((row) => ({ projectId: row.project_id, checkoutId: row.checkout_id, workflow: row.workflow_name }));
  facts.locks = rows<{ root_path: string; pid: number; hostname: string }>(
    "installation_locks", "SELECT root_path, pid, hostname FROM installation_locks ORDER BY root_path",
  ).map((row) => ({ rootPath: row.root_path, pid: Number(row.pid), hostname: row.hostname, liveness: platform.processLiveness(Number(row.pid), row.hostname), provenDead: isSetupLockProvenDead(db, row) }));
  facts.pendingToolOperations = rows<{ operation_id: string; operation: string; started_at: string; pid: number; hostname: string; metadata_json: string }>(
    "tool_operations", "SELECT operation_id, operation, started_at, pid, hostname, metadata_json FROM tool_operations WHERE status='pending' ORDER BY started_at",
  ).map((row) => ({ operationId: row.operation_id, operation: row.operation, startedAt: row.started_at, liveness: platform.processLiveness(Number(row.pid), row.hostname), metadataJson: row.metadata_json }));
}
