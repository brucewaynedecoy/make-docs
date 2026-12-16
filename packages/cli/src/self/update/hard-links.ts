import { lstatSync } from "node:fs";
import path from "node:path";

/**
 * A file with more than one hard link has a second name somewhere else. `update` writes, replaces,
 * and removes no such file (W38 R0 P3; PRD 39 R-UPDATE-19).
 */
export function hasSecondName(file: string): boolean {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  return Boolean(stat?.isFile() && stat.nlink > 1);
}

/** The files of the Store that a change of the Store writes. */
export function storeFilesWithSecondName(storeRoot: string): string[] {
  return ["store.db", "store.db-wal", "store.db-shm"].filter((name) => hasSecondName(path.join(storeRoot, name)));
}
