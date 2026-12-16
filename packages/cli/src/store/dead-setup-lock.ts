import path from "node:path";
import { platform } from "../platform";
import type { StoreDatabase } from "./database";
import { storedRootMatches } from "./root-path-match";

/**
 * The proof that a setup lock is left over from a setup that ended (W38 R0 P2; PRD 38
 * R-LIFE-11). All of this must be true:
 *
 * - The lock is from this computer, and its process is gone.
 * - Its unfinished operations change paths in its own project only. A Skill adoption can also
 *   change files that other projects use, and then this proof fails.
 * - The same process left no unfinished machine work.
 *
 * A process number alone is never enough, because the Store saves no proof that a setup ended.
 * The caller must also hold the exclusive Store lock when it writes.
 */
export interface SetupLockRow {
  root_path: string;
  pid: number;
  hostname: string;
}

export function readSetupLocks(db: StoreDatabase): SetupLockRow[] {
  return (db.prepare("SELECT root_path, pid, hostname FROM installation_locks ORDER BY root_path").all() as unknown as SetupLockRow[])
    .map((row) => ({ root_path: String(row.root_path), pid: Number(row.pid), hostname: String(row.hostname) }));
}

export function isSetupLockProvenDead(db: StoreDatabase, lock: SetupLockRow): boolean {
  if (platform.processLiveness(lock.pid, lock.hostname) !== "dead") return false;
  if (db.prepare("SELECT 1 FROM tool_operations WHERE status='pending' AND pid=? AND hostname=? LIMIT 1").get(lock.pid, lock.hostname)) return false;
  const operations = db.prepare(
    `SELECT o.operation_id, c.root_path FROM installation_operations o JOIN installation_checkouts c USING (checkout_id)
      WHERE o.status IN ('pending','failed') AND c.root_path IS NOT NULL`,
  ).all() as unknown as { operation_id: string; root_path: string }[];
  const steps = db.prepare("SELECT relative_path FROM installation_steps WHERE operation_id=?");
  return operations
    .filter((operation) => storedRootMatches(operation.root_path, lock.root_path))
    .every((operation) => (steps.all(operation.operation_id) as unknown as { relative_path: string }[]).every((step) => staysInside(step.relative_path)));
}

/** Setup locks that can still belong to live work. */
export function setupLocksWithoutProof(db: StoreDatabase): SetupLockRow[] {
  return readSetupLocks(db).filter((lock) => !isSetupLockProvenDead(db, lock));
}

function staysInside(relativePath: string): boolean {
  if (path.posix.isAbsolute(relativePath) || path.win32.isAbsolute(relativePath)) return false;
  return !path.posix.normalize(relativePath.split("\\").join("/")).split("/").includes("..");
}
