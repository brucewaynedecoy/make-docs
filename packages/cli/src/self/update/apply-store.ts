import { migrateStoreOnly } from "../../migration";
import { classifyStoreCheckpoint9State, findNewestStoreBackup, StoreUnavailableError } from "../../store/database";
import { recoverDeadStoreLeases } from "../../store/lease-recovery";
import type { ApplyStore, ApprovedPlan, CopyResult, StoreResult } from "./apply-types";
import { STORE_CHANGED_STEP, storeDifference } from "./store-identity";
import { canOpenNewStore, isProtectedCopy } from "./plan";

/**
 * Change the Store under the one Yes (W38 R0 P2; PRD 38 R-LIFE-12, PRD 39 R-UPDATE-7). The
 * backup, the checks, and the transaction are the same as in setup. Only here, a setup lock that
 * is proven dead does not stop the change. The proof runs again inside the transaction.
 */
export const applyStore: ApplyStore = async (approved: ApprovedPlan, copies: readonly CopyResult[]): Promise<StoreResult> => {
  const { store } = approved.plan;
  const result = (value: StoreResult["result"], rest: Partial<StoreResult> = {}): StoreResult => ({ result: value, schemaVersion: store.from, backupPath: null, reason: null, nextAction: null, ...rest });
  const different = storeDifference(approved.storeRoot, { identity: store.identity, schemaVersion: store.from });
  if (different !== null) return result("failed", { reason: different, nextAction: STORE_CHANGED_STEP });
  if (store.action === "absent") return result("absent");
  if (store.action === "current") return result("current");

  // A copy that looked current and is not also protects the Store.
  const old = copies.find((entry) => (isProtectedCopy(approved.plan.copies, entry.copy) || entry.copy.action === "current") && entry.result !== "updated" && entry.result !== "current" && !canOpenNewStore(entry.versionNow));
  if (old) {
    return result("blocked", {
      reason: `${old.copy.path} ${old.versionNow === null ? "does not answer" : `is still version ${old.versionNow}`}. It cannot open the new Store, so the Store stays as it is.`,
      nextAction: old.nextAction ?? "Update that copy. Then run the same command again.",
    });
  }

  const again = "Nothing was lost. Run the same command again.";
  try {
    const before = classifyStoreCheckpoint9State(approved.storeRoot);
    if (before.state === "supported-current") return result("current", { schemaVersion: before.schemaVersion });
    if (before.state !== "supported-legacy") return result("failed", { schemaVersion: null, reason: before.state === "absent" ? "The Store is gone." : before.reason, nextAction: "Run `make-docs setup store check` to see the state of the Store." });
    const change = (): ReturnType<typeof migrateStoreOnly> => migrateStoreOnly(approved.storeRoot, before.schemaVersion, { passProvenDeadSetupLocks: true });
    let migrated: ReturnType<typeof migrateStoreOnly>;
    try { migrated = change(); }
    catch (error) {
      // A process that ended in the middle of Store maintenance can leave its file lock.
      if (!(error instanceof StoreUnavailableError && error.issue.code === "owner-unverified")) throw error;
      recoverDeadStoreLeases(approved.storeRoot);
      migrated = change();
    }
    return result("converted", { schemaVersion: migrated.schemaVersion, backupPath: migrated.backupPath, change: { backupDigest: migrated.backupDigest ?? null, converted: migrated.conversion ?? null } });
  } catch (error) {
    // Read the real version again before saying what happened (R-LIFE-12).
    const after = classifyStoreCheckpoint9State(approved.storeRoot);
    if (after.state === "supported-current") return result("converted", { schemaVersion: after.schemaVersion, backupPath: findNewestStoreBackup(approved.storeRoot) });
    const reason = error instanceof Error ? error.message : String(error);
    return result(/requires quiescence/.test(reason) ? "blocked" : "failed", { schemaVersion: after.schemaVersion, reason, nextAction: again });
  }
};
