import { lstatSync } from "node:fs";
import { classifyStoreCheckpoint9State } from "../../store/database";
import { getStoreDatabasePath } from "../../store/paths";
import { isSameStoreFile, storeFileIdentity } from "../../store/store-read-copy";
import { storeFilesWithSecondName } from "./hard-links";

/** The Store that the screen showed. */
export interface StoreMark {
  /** The number and the creation time of the database file. Null: there is no Store. */
  identity: string | null;
  schemaVersion: number | null;
}

/**
 * Why the Store of now is not the Store of the screen (PRD 39 R-UPDATE-20). Null: it is the same
 * one. It runs only after the Yes, right before a step that writes.
 */
export function storeDifference(storeRoot: string, shown: StoreMark): string | null {
  const stat = lstatSync(getStoreDatabasePath(storeRoot), { bigint: true, throwIfNoEntry: false });
  const now = markDifference({ identity: stat ? storeFileIdentity(stat) : null, schemaVersion: shown.schemaVersion }, shown);
  if (now !== null || !stat) return now;
  const linked = storeFilesWithSecondName(storeRoot);
  if (linked.length > 0) return `${linked.join(", ")} in the Store folder now has a second name in another place (a hard link).`;
  const state = classifyStoreCheckpoint9State(storeRoot);
  if (state.state !== "supported-current" && state.state !== "supported-legacy") return `Make Docs cannot use the Store now: ${"reason" in state ? state.reason : state.state}`;
  return markDifference({ identity: shown.identity, schemaVersion: state.schemaVersion }, shown);
}

export function markDifference(now: StoreMark, shown: StoreMark): string | null {
  if (now.identity === null && shown.identity !== null) return "The Store is not there any more.";
  if (now.identity !== null && shown.identity === null) return "There is a Store now, and the screen showed none.";
  if (!isSameStoreFile(now.identity, shown.identity)) return "Another Store is in the Store folder now.";
  if (now.schemaVersion !== shown.schemaVersion) return `The Store has schema ${now.schemaVersion} now, and the screen showed schema ${shown.schemaVersion}.`;
  return null;
}

/** What the person does after one of these differences. */
export const STORE_CHANGED_STEP = "Make sure that the right Store folder is there. Then run this command again.";
