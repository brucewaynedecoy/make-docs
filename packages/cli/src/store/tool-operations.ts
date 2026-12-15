import { randomUUID } from "node:crypto";
import path from "node:path";
import { existsSync, lstatSync, unlinkSync, readFileSync, type Stats } from "node:fs";
import { GLOBAL_ASSET_LOCK_FILE } from "./global-asset-lock";
import { recoverDeadStoreLeases, STORE_LEASE_RECOVERY_FILE } from "./lease-recovery";
import { setupLocksWithoutProof } from "./dead-setup-lock";
import { getStoreDatabasePath, classifyStoreCheckpoint9State } from "../store";
import { acquireStoreAccess, CURRENT_STORE_SCHEMA_VERSION, makeStoreIssue, readUserVersion, type StoreDatabase, openStoreSqliteConnection, storeOwnerWaitMs, StoreUnavailableError, tryCreateExclusiveStoreLease, waitForStoreAccessToDrain } from "./database";
import { validateInstallationStoreRoot, withInstallationDatabase } from "./installation-state";
import { platform } from "../platform";

export interface ToolOperationMetadata {
  manager: string;
  command: string;
  binaryPath: string;
}

/** Prepare required machine state without minting a project or checkout identity. */
export function prepareToolOperationStore(targetDir: string, storeRoot: string): void {
  withInstallationDatabase(targetDir, db => {
    db.prepare("SELECT operation_id FROM tool_operations LIMIT 1").get();
  }, { storeRoot });
}

/** Never retry a package manager implicitly. A crash leaves a durable pending operation. */
export async function runRecordedToolOperation<T extends { exitCode: number | null }>(
  targetDir: string,
  storeRoot: string,
  operation: "tool.update" | "tool.uninstall",
  metadata: ToolOperationMetadata,
  delegate: () => Promise<T>,
): Promise<{ operationId: string; result: T }> {
  const operationId = randomUUID();
  withInstallationDatabase(targetDir, db => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const pending = db.prepare("SELECT operation_id, pid, hostname FROM tool_operations WHERE status='pending' LIMIT 1").get() as {operation_id:string;pid:number;hostname:string}|undefined;
      if (pending) throw new Error(`Tool operation ${pending.operation_id} is pending (${pending.hostname}, process ${pending.pid}). Inspect the package manager result before another tool change. No command was run.`);
      // A checkout reserves its SQL lock before taking its long-lived access
      // lease. Check both reservations in this same transaction so a tool
      // command cannot enter that handoff gap or bypass unfinished recovery.
      const installation = db.prepare("SELECT operation_id FROM installation_operations WHERE status IN ('pending','failed') LIMIT 1").get() as {operation_id:string}|undefined;
      const writer = db.prepare("SELECT root_path FROM installation_locks LIMIT 1").get() as {root_path:string}|undefined;
      if (installation || writer) throw new Error("An installation operation or checkout writer is pending. Resolve that work before a tool change. No command was run.");
      db.prepare("INSERT INTO tool_operations (operation_id,operation,status,pid,hostname,metadata_json,started_at,finished_at) VALUES (?,?,'pending',?,?,?,?,NULL)")
        .run(operationId, operation, process.pid, platform.hostname, JSON.stringify(metadata), new Date().toISOString());
      db.exec("COMMIT");
    } catch(error) { db.exec("ROLLBACK"); throw error; }
  }, {storeRoot});
  // Close the removal handshake before external mutation. A remover that
  // starts later must see this pending row; an earlier remover blocks here.
  withInstallationDatabase(targetDir, db => {
    const saved = db.prepare("SELECT status, operation, pid, hostname FROM tool_operations WHERE operation_id=?").get(operationId) as {status:string;operation:string;pid:number;hostname:string}|undefined;
    if (!saved || saved.status !== "pending" || saved.operation !== operation || saved.pid !== process.pid || saved.hostname !== platform.hostname) {
      throw new Error(`Tool intent read-back failed for ${operationId}; no package manager command was run.`);
    }
  }, {storeRoot,readOnly:true});
  if (existsSync(path.join(storeRoot,"removal.lock"))) throw new Error(`Store removal is active; tool operation ${operationId} remains pending and no package manager command was run.`);
  let result: T;
  try { result = await delegate(); }
  catch(error) {
    // A manager error is recorded, but never inferred to mean that it made no changes.
    withInstallationDatabase(targetDir, db => {
      db.prepare("UPDATE tool_operations SET status='failed', metadata_json=?, finished_at=? WHERE operation_id=? AND status='pending'")
        .run(JSON.stringify({...metadata, outcome:"delegate-threw", changeOutcome:"unknown"}),new Date().toISOString(),operationId);
    },{storeRoot});
    throw error;
  }
  // If this write fails, the pending row remains. Do not claim success or run again.
  withInstallationDatabase(targetDir, db => {
    db.prepare("UPDATE tool_operations SET status=?, metadata_json=?, finished_at=? WHERE operation_id=? AND status='pending'")
      .run(result.exitCode===0 ? "completed" : "failed",JSON.stringify({...metadata, exitCode:result.exitCode}),new Date().toISOString(),operationId);
  },{storeRoot});
  return {operationId,result};
}

/** What `make-docs update` will do with one copy of the tool (PRD 38 R-LIFE-10). */
export interface ToolUpdateIntent extends ToolOperationMetadata {
  /** The program of the manager, such as the `npm-cli.js` of the copy. */
  program: string;
  /** The package folder of the copy. */
  folder: string;
  /** The npm prefix, or null for another manager. */
  prefix: string | null;
  versionBefore: string | null;
  targetVersion: string;
}

/** The saved state of the Store cannot be read or written, so no later step may start. */
export class ToolRecordError extends Error {
  constructor(message: string, readonly cause: unknown) {
    super(`${message} ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = "ToolRecordError";
  }
}

/** The first schema version that saves an intent of `update` (R-LIFE-15). */
const TOOL_INTENT_SINCE_SCHEMA = 9;

/**
 * One short Store connection for a tool record. It accepts schema version 9 and the current
 * one, changes no schema, and makes no Store. Null: there is no Store, or it is too old.
 */
function withToolRecords<T>(storeRoot: string, readOnly: boolean, fn: (db: StoreDatabase) => T): T | null {
  const databasePath = getStoreDatabasePath(storeRoot);
  if (!existsSync(databasePath)) return null;
  const open = (): (() => void) => acquireStoreAccess(storeRoot, false, storeOwnerWaitMs());
  let release: () => void;
  try { release = open(); }
  catch (error) {
    if (!(error instanceof StoreUnavailableError && error.issue.code === "owner-unverified")) throw error;
    recoverDeadStoreLeases(storeRoot);
    release = open();
  }
  try {
    const state = classifyStoreCheckpoint9State(storeRoot);
    if (state.state === "absent") return null;
    if (state.state !== "supported-current" && state.state !== "supported-legacy") throw new Error(`The Store is ${state.state}: ${state.reason}`);
    if (state.schemaVersion < TOOL_INTENT_SINCE_SCHEMA) return null;
    const db = openStoreSqliteConnection(databasePath, { readOnly }, readOnly ? "read tool records" : "save a tool record");
    try {
      const version = readUserVersion(db);
      if (version < TOOL_INTENT_SINCE_SCHEMA || version > CURRENT_STORE_SCHEMA_VERSION) throw new Error(`The Store changed to schema ${version}.`);
      return fn(db);
    } finally { db.close(); }
  } finally { release(); }
}

function inTransaction<T>(db: StoreDatabase, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try { const result = fn(); db.exec("COMMIT"); return result; }
  catch (error) { try { db.exec("ROLLBACK"); } catch { /* The transaction may already be closed. */ } throw error; }
}

/**
 * Save the intent of one copy and read it back. The caller starts the package manager only
 * after this returns. Null: this Store saves no intent, and the real version decides.
 *
 * An unfinished setup with a lock that is proven dead does not stop it (R-LIFE-11). A setup that
 * can still run does, and so does every other tool record without a result.
 */
export function saveToolUpdateIntent(storeRoot: string, intent: ToolUpdateIntent): string | null {
  const id = randomUUID();
  const metadata = JSON.stringify(intent);
  try {
    const saved = withToolRecords(storeRoot, false, (db) => inTransaction(db, () => {
      const pending = db.prepare("SELECT operation_id, pid, hostname FROM tool_operations WHERE status='pending' LIMIT 1").get() as { operation_id: string; pid: number; hostname: string } | undefined;
      if (pending) throw new Error(`Another tool change has no saved result (${pending.operation_id}, process ${pending.pid} on ${pending.hostname}).`);
      const writer = setupLocksWithoutProof(db)[0];
      if (writer) throw new Error(`A setup can still run in ${writer.root_path} (process ${writer.pid}).`);
      db.prepare("INSERT INTO tool_operations (operation_id,operation,status,pid,hostname,metadata_json,started_at,finished_at) VALUES (?,'tool.update','pending',?,?,?,?,NULL)")
        .run(id, process.pid, platform.hostname, metadata, new Date().toISOString());
      return true;
    }));
    if (saved === null) return null;
    const found = withToolRecords(storeRoot, true, (db) => db.prepare("SELECT metadata_json FROM tool_operations WHERE operation_id=? AND status='pending' AND pid=? AND hostname=?").get(id, process.pid, platform.hostname) as { metadata_json: string } | undefined);
    if (found?.metadata_json !== metadata) throw new Error("The saved record was not there when Make Docs read it again.");
    if (existsSync(path.join(storeRoot, "removal.lock"))) throw new Error("A removal of the Store is active.");
    return id;
  } catch (error) {
    throw new ToolRecordError("Make Docs could not save what it will do, so it did not start the package manager.", error);
  }
}

/** Save the result of a tool update. It changes only a row that still has no result. */
export function finishToolUpdate(storeRoot: string, operationId: string, result: { status: "completed" | "failed"; details: Record<string, unknown> }): void {
  try {
    const changed = withToolRecords(storeRoot, false, (db) => inTransaction(db, () => {
      const row = db.prepare("SELECT metadata_json FROM tool_operations WHERE operation_id=? AND status='pending' AND operation IN ('tool.update','tool.uninstall')").get(operationId) as { metadata_json: string } | undefined;
      if (!row) return 0;
      let metadata: Record<string, unknown> = {};
      try { metadata = JSON.parse(row.metadata_json) as Record<string, unknown>; } catch { /* An unreadable old value gets the new details only. */ }
      return Number(db.prepare("UPDATE tool_operations SET status=?, metadata_json=?, finished_at=? WHERE operation_id=? AND status='pending'")
        .run(result.status, JSON.stringify({ ...metadata, ...result.details }), new Date().toISOString(), operationId).changes);
    }));
    if (changed !== 1) throw new Error(`The record ${operationId} is not open.`);
  } catch (error) {
    throw new ToolRecordError("Make Docs could not save the result of a tool update.", error);
  }
}

function acquireRemovalLease(storeRoot: string, lockPath: string, token: string): Stats {
  const started = Date.now();
  const deadline = started + storeOwnerWaitMs();
  let attempts = 0;
  while (true) {
    try {
      const result = tryCreateExclusiveStoreLease(lockPath, { token, pid: process.pid, hostname: platform.hostname, startedAt: new Date().toISOString() });
      if (result.created) return result.stat;
      throw Object.assign(new Error("The Store removal lock exists."), { code: "EEXIST" });
    } catch (error) {
      if (error instanceof StoreUnavailableError) throw error;
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
        throw new StoreUnavailableError(makeStoreIssue("io-error", lockPath, "create Store removal lock", error, { attempts: attempts + 1, waitedMs: Date.now() - started }));
      }
      if (Date.now() >= deadline) {
        throw new StoreUnavailableError({ code: "contention-timeout", path: lockPath, operation: "wait for Store removal", retryable: true, attempts: attempts + 1, waitedMs: Date.now() - started, cause: "The Store removal owner is still active." });
      }
      const release = acquireStoreAccess(storeRoot, false, Math.max(0, deadline - Date.now()));
      release();
      attempts++;
    }
  }
}

/** Hold the removal marker across checks and deletion. All corrected writers honor it. */
export function withStoreRemovalLock<T>(targetDir: string, storeRoot: string, remove: () => T): T {
  prepareToolOperationStore(targetDir, storeRoot);
  const lockPath = path.join(storeRoot, "removal.lock");
  const token = randomUUID();
  const lockStat = acquireRemovalLease(storeRoot, lockPath, token);
  const lockGuard = platform.captureFileGuard(lockStat, "file");
  try {
    const assertNoStoreAccess = () => {
      if (["installation-bootstrap.lock", GLOBAL_ASSET_LOCK_FILE, STORE_LEASE_RECOVERY_FILE].some(name => lstatSync(path.join(storeRoot,name), { throwIfNoEntry: false }))) {
        throw new Error("A Store schema or global asset writer is active; the Store was preserved.");
      }
    };
    assertNoStoreAccess();
    waitForStoreAccessToDrain(storeRoot);
    const db = openStoreSqliteConnection(getStoreDatabasePath(storeRoot), {readOnly:true}, "inspect before removal");
    try {
      const tool = db.prepare("SELECT operation_id FROM tool_operations WHERE status='pending' LIMIT 1").get();
      const project = db.prepare("SELECT operation_id FROM installation_operations WHERE status IN ('pending','failed') LIMIT 1").get();
      const writer = db.prepare("SELECT root_path FROM installation_locks LIMIT 1").get();
      if (tool || project || writer) throw new Error("Store removal is blocked by a pending operation or active writer. Resolve that work first; the Store was preserved.");
    } finally { db.close(); }
    assertNoStoreAccess();
    waitForStoreAccessToDrain(storeRoot);
    return remove();
  } finally {
    const current = lstatSync(lockPath, { throwIfNoEntry: false });
    if (current?.isFile() && platform.matchesFileGuard(current, lockGuard)) {
      try {
        const record = JSON.parse(readFileSync(lockPath, "utf8")) as { token?: unknown };
        if (record.token === token) unlinkSync(lockPath);
      } catch {
        // Preserve a replaced or unreadable removal lock for review.
      }
    }
  }
}

export interface PendingToolOperation {
  id: string;
  operation: string;
  startedAt: string;
  status: "pending";
  nextAction: string;
}
/** Machine operations are shown separately; they never imply checkout ownership. */
export function listPendingToolOperations(projectRoot: string, storeRoot: string): PendingToolOperation[] {
  const store = validateInstallationStoreRoot(projectRoot, storeRoot);
  if (!existsSync(getStoreDatabasePath(store))) return [];
  if (classifyStoreCheckpoint9State(store).state === "supported-legacy") return [];
  return withInstallationDatabase(projectRoot, db => {
    const rows = db.prepare("SELECT operation_id,operation,started_at FROM tool_operations WHERE status='pending' ORDER BY started_at,operation_id LIMIT 10").all() as {operation_id:string;operation:string;started_at:string}[];
    return rows.map(row => ({
      id: row.operation_id,
      operation: row.operation,
      startedAt: row.started_at,
      status: "pending" as const,
      nextAction: "Inspect the installed CLI version and the package manager outcome. Review that evidence before reconciling this operation. Do not replay the package manager command automatically.",
    }));
  }, {storeRoot:store,readOnly:true});
}
