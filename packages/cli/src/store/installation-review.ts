import { canonicalInstallationPath, validateMachineStoreBindings } from "./installation-state";
import { lstatSync } from "node:fs";
import path from "node:path";
import { CURRENT_STORE_SCHEMA_VERSION, readUserVersion } from "./database";
import { withRawStoreCopy } from "./store-read-copy";
import { z } from "zod";
import { platform } from "../platform";

export const missingOperationAction = "Run make-docs setup store check --installations to review the records. Check for a moved checkout or disconnected drive. Match the project, checkout and operation against independent test records before treating a fixture as abandoned. Keep its history. Do not roll back into a missing folder.";

const field = z.string().regex(/\S/);
const identity = z.object({
  project_id: field, checkout_id: field, operation_id: field, created_at: field,
});
type Identity = z.infer<typeof identity>;
export const fixtureConfirmations = z.array(identity.extend({
  disposedFixture: z.literal(true),
  evidence: field.describe("Independent teardown record for this exact fixture."),
  disposedRoot: field.optional().describe("Exact deleted fixture directory when teardown also removed parent folders."),
}).strict());

// A missing parent may be a disconnected volume. Require evidence naming the
// deleted tree and a reachable directory immediately outside that tree.
function storageAvailable(root: string, disposedRoot?: string): boolean {
  const tree = disposedRoot ?? root;
  if (!path.isAbsolute(tree) || path.normalize(tree) !== tree || path.parse(tree).root === tree) return false;
  const relative = path.relative(tree, root);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) return false;
  return lstatSync(path.dirname(tree)).isDirectory() && !lstatSync(tree, { throwIfNoEntry: false });
}

export function reviewInstallations(store: string, input: unknown = []) {
  const confirmations = fixtureConfirmations.parse(input);
  const unused = new Set(confirmations);
  return withRawStoreCopy(store, (db, guardProblems) => {
    const schema = readUserVersion(db);
    if (schema < 9 || schema > CURRENT_STORE_SCHEMA_VERSION) throw new Error("Unsupported Store schema for installation review. Use a Make Docs version compatible with this Store.");
    if (guardProblems.length) throw new Error("The Store was changed outside Make Docs. Run make-docs setup store check.");
    validateMachineStoreBindings(canonicalInstallationPath(store), db);
    const locks = db.prepare("SELECT root_path, pid, hostname FROM installation_locks").all() as unknown as { root_path: string; pid: number; hostname: string }[];
    const rows = db.prepare(`SELECT c.project_id, c.checkout_id, c.root_path, c.root_path_key,
      o.operation_id, o.created_at, o.status, o.operation,
      EXISTS (SELECT 1 FROM installation_checkouts other WHERE other.project_id = c.project_id
        AND other.checkout_id <> c.checkout_id AND other.root_path IS NOT NULL) AS other_binding
      FROM installation_operations o JOIN installation_checkouts c USING (checkout_id)
      WHERE o.status IN ('pending','failed') ORDER BY o.operation_id`).all() as unknown as
      (Identity & { root_path: string | null; root_path_key: string | null; other_binding: number; status: string; operation: string })[];
    const operations = rows.map(({ root_path, root_path_key, other_binding, ...record }) => {
      let lockStatus = "unknown";
      const keep = (reason: string) => ({ ...record, root_path, lockStatus, decision: "keep", reason });
      if (!root_path || !path.isAbsolute(root_path)) return keep("Unbound checkout");
      const match = confirmations.find(item => item.project_id === record.project_id
        && item.checkout_id === record.checkout_id && item.operation_id === record.operation_id
        && item.created_at === record.created_at);
      try {
        const keys = [root_path, root_path_key, platform.comparisonKey(root_path)];
        const owners = locks.filter(lock => keys.includes(lock.root_path) || keys.includes(platform.comparisonKey(lock.root_path)))
          .map(lock => platform.processLiveness(lock.pid, lock.hostname));
        lockStatus = owners.length ? owners.join(", ") : "none";
        if (owners.length) return keep("Writer lock present. Verify ownership before any recovery.");
        if (lstatSync(root_path, { throwIfNoEntry: false })) return keep("Checkout path exists");
        if (other_binding) return keep("Another checkout exists for this project. Check for a move.");
        if (!storageAvailable(root_path, match?.disposedRoot)) return keep("Storage or parent unavailable. Check for a disconnected drive.");
      } catch {
        return keep("Storage or ownership unverifiable. Check the drive and access permissions.");
      }
      if (record.operation === "legacy.recovery") return keep("Preserve the unfinished legacy recovery. Do not roll back into a missing folder.");
      if (!match) return keep("Check for a move or disconnected drive. Only with independent teardown evidence, supply --confirmations FILE on the CLI or the confirmations array in setup_store_check. Do not roll back into a missing folder.");
      unused.delete(match);
      return { ...record, root_path, lockStatus, decision: "abandoned-fixture", reason: match.evidence };
    });
    return { schema, operations, unusedConfirmations: [...unused] };
  });
}
