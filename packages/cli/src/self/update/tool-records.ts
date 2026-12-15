import path from "node:path";
import type { StoreReadFacts } from "../../store/store-read-copy";
import type { PlannedCopy, ToolCopy } from "./copies";
import { askVersion, managerCommand, packageManagerWorks, personCommand, type RunProgram } from "./programs";
import type { SearchScope } from "./search-scope";
import { compareVersions } from "./version";

/**
 * What became of a tool update that has no saved result (W38 R0 P2; PRD 38 R-LIFE-14, R-LIFE-15).
 * It reads only. The result of each record is saved after the Yes.
 */
export interface PlannedToolRecord {
  operationId: string;
  /**
   * `finished`: the copy has the saved target. `unchanged`: the copy still has its old version.
   * `no-target`: an older Make Docs saved no target, and the copies on the screen are the proof.
   */
  result: "finished" | "unchanged" | "no-target";
  versionNow: string | null;
}

export interface ToolRecordProblem {
  text: string;
  nextAction: string;
}

export interface ToolRecordReview {
  records: PlannedToolRecord[];
  problems: ToolRecordProblem[];
}

export interface ToolRecordOptions {
  run?: RunProgram;
  /** True: a package manager changes Make Docs now. Null: it is not known. */
  managerWorks?: () => boolean | null;
}

const WAIT = "Let it finish. Then run this command again.";

export async function reviewToolRecords(scope: SearchScope, facts: StoreReadFacts, copies: readonly PlannedCopy[], options: ToolRecordOptions = {}): Promise<ToolRecordReview> {
  const review: ToolRecordReview = { records: [], problems: [] };
  const managerWorks = options.managerWorks ?? packageManagerWorks;
  for (const row of facts.pendingToolOperations.filter((operation) => operation.operation.startsWith("tool."))) {
    if (row.liveness !== "dead") {
      review.problems.push({
        text: row.liveness === "alive" ? "Another update or removal of Make Docs runs now." : "Make Docs cannot tell if another update or removal of Make Docs still runs. It started on another computer, or under another user.",
        nextAction: WAIT,
      });
      continue;
    }
    const works = managerWorks();
    if (works !== false) {
      review.problems.push(works
        ? { text: "A package manager still installs or removes Make Docs.", nextAction: WAIT }
        : { text: "An earlier update of Make Docs stopped, and Make Docs cannot read the list of running programs.", nextAction: "Make sure that no npm, pnpm, or Bun command runs. Then run this command again." });
      continue;
    }
    const saved = readIntent(row.metadataJson);
    if (row.operation !== "tool.update" || saved === null) {
      review.records.push({ operationId: row.operationId, result: "no-target", versionNow: null });
      continue;
    }
    const copy = copies.find((entry) => entry.packageRoot === saved.folder) ?? savedCopy(saved);
    const versionNow = await askVersion(scope, copy, options.run);
    if (versionNow !== null && (compareVersions(versionNow, saved.targetVersion) ?? -1) >= 0) review.records.push({ operationId: row.operationId, result: "finished", versionNow });
    else if (versionNow !== null && versionNow === saved.versionBefore) review.records.push({ operationId: row.operationId, result: "unchanged", versionNow });
    else {
      review.problems.push({
        text: `An update of ${copy.path} stopped, and its result is not known. ${versionNow === null ? "The copy does not answer." : `The copy says ${versionNow}.`}`,
        nextAction: personCommand(copy, copies.find((entry) => entry.target)?.target ?? saved.targetVersion),
      });
    }
  }
  // With no saved intent, only the copy itself can say that an earlier npm run left it whole.
  if (facts.schemaVersion === null || facts.schemaVersion < 9) {
    const planned = copies.filter((copy) => copy.action === "update");
    if (planned.length > 0 && managerWorks() === true) review.problems.push({ text: "A package manager still installs or removes Make Docs.", nextAction: WAIT });
    else for (const copy of planned) {
      if (await askVersion(scope, copy, options.run) === null) review.problems.push({ text: `${copy.path} does not answer, so Make Docs cannot tell its state.`, nextAction: personCommand(copy, copy.target) });
    }
  }
  return review;
}

/** A copy without its package manager cannot change, so the screen only names it. */
export function nameCopiesWithoutManager(scope: SearchScope, copies: readonly PlannedCopy[]): PlannedCopy[] {
  return copies.map((copy) => copy.action === "update" && managerCommand(scope, copy, copy.target) === null
    ? { ...copy, action: "named-only", reason: `Make Docs cannot find the ${copy.owner} command for this copy.`, nextAction: personCommand(copy, copy.target) }
    : copy);
}

interface SavedIntent {
  manager: string;
  folder: string;
  prefix: string | null;
  binaryPath: string;
  versionBefore: string | null;
  targetVersion: string;
}

function readIntent(text: string): SavedIntent | null {
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    if (typeof value.targetVersion !== "string" || typeof value.folder !== "string" || !path.isAbsolute(value.folder) || typeof value.manager !== "string" || typeof value.binaryPath !== "string") return null;
    return {
      manager: value.manager, folder: value.folder, binaryPath: value.binaryPath, targetVersion: value.targetVersion,
      prefix: typeof value.prefix === "string" ? value.prefix : null, versionBefore: typeof value.versionBefore === "string" ? value.versionBefore : null,
    };
  } catch { return null; }
}

/** The copy of a record that the search does not find any more, for example after half an install. */
function savedCopy(saved: SavedIntent): ToolCopy {
  return {
    path: saved.binaryPath, packageRoot: saved.folder, owner: saved.manager === "pnpm" || saved.manager === "bun" ? saved.manager : "npm", label: saved.manager, prefix: saved.prefix,
    npmCli: null, nodeVersion: null, version: null, onPath: null, usedBy: [], writable: false,
  };
}
