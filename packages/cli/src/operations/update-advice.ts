import path from "node:path";
import { realpathSync } from "node:fs";
import { getManifestFileHash } from "../manifest";
import { resolveResourceSelection } from "../resource-selection";
import { makeDocsUpdateCommand } from "../self/invocation";
import { GitReader } from "../self/update/git-state";
import { readInstallationStatus } from "../store/installation-state";
import { resolveStoreRoot } from "../store/paths";
import { withPrivateIndexFolder } from "../store/private-read-folder";
import type { InstallManifest } from "../types";
import type { InstalledAssetClassification } from "./installed-assets";

export interface UpdateAdvice {
  text: string;
  /** A Git step comes first. It is then the one next step, and no setup command stands beside it. */
  gitFirst: boolean;
}

/**
 * The advice about `make-docs update` for a project that a command refuses (W38 R0 P4; PRD 07
 * R-SETUP-CLI-30). It follows the groups of PRD 39 R-UPDATE-8, so a message never sends a person
 * to `update` when `update` sends them back. Null: `update` does not change this folder, and the
 * message gives only its own next step.
 *
 * It only reads, and it runs only after a refusal or for a status, never for a project that is fine.
 */
export function updateAdvice(root: string, items: readonly InstalledAssetClassification[], manifest: InstallManifest): UpdateAdvice | null {
  try {
    if (!items.every(updateCanSettle)) return null;
    const status = readInstallationStatus(root);
    if ("pathClaim" in status && status.pathClaim) return null;
    if ("pendingOperation" in status && status.pendingOperation) return null;
    if (items.some((item) => item.kind === "system-resource" && item.freshness === "stale") &&
        ["unresolved", "proposed-from-files"].includes(resolveResourceSelection({ manifest, targetRoot: root }).source)) return null;

    return withPrivateIndexFolder(resolveStoreRoot(), (folder) => gitAdvice(root, items, new GitReader(folder)));
  } catch {
    // The advice is extra text. A problem in it never hides the refusal.
    return null;
  }
}

/** The rule of PRD 18 R-UPGRADE-CLASS-16 and 17 for one file. The Git part of it is above. */
function updateCanSettle(item: InstalledAssetClassification): boolean {
  const known = item.knownText === "running" || item.knownText === "published";
  if (item.integrity === "unsafe" || item.integrity === "malformed") return false;
  if (item.trust === "project-owned") return item.integrity !== "missing";
  if (item.trust === "untracked") return item.integrity === "missing" || known;
  if (item.trust === "untrusted" || item.integrity === "missing") return false;
  return item.integrity !== "edited" || known;
}

function gitAdvice(root: string, items: readonly InstalledAssetClassification[], git: GitReader): UpdateAdvice | null {
  const update = `run \`${makeDocsUpdateCommand()}\``;
  const all: UpdateAdvice = { text: `To update every project on this computer, ${update}.`, gitFirst: false };
  const gitStep = (text: string): UpdateAdvice => ({ text: `${text}, then ${update}.`, gitFirst: true });
  const state = git.read(root);
  if (state.kind === "unreadable") return null;
  const older = items.filter((item) => item.knownText === "published");
  if (state.kind === "none") return older.length > 0 ? null : all;

  const folder = path.relative(realpathSync.native(state.root), realpathSync.native(root)).split(path.sep).join("/");
  const local = (item: InstalledAssetClassification): string => folder ? `${folder}/${item.path}` : item.path;
  if (state.unfinished) return gitStep(`A Git ${state.unfinished} is not finished here. Finish it in Git`);
  if (items.some((item) => state.changes.get(local(item))?.conflict)) return gitStep("A Make Docs file is in a Git merge conflict. Finish the merge in Git");
  for (const item of older) {
    const committed = state.changes.has(local(item)) ? null : git.committedText(state, local(item));
    if (committed === null || getManifestFileHash(item.path, committed) !== item.currentHash) return null;
  }
  const written = items.filter((item) => item.freshness === "stale" || item.knownText === "published" || item.integrity === "missing");
  if (state.linkedWorktree && written.length > 0) return gitStep("This folder is a linked Git work tree. Merge the updated branch into it");
  const upstream = git.changedUpstream(state, written.map(local));
  if (upstream === null) return null;
  if (upstream.length > 0) return gitStep("The remote branch changed the same files (last known). Run `git pull` in the project folder");
  return all;
}
