import path from "node:path";
import type { StoreReadFacts } from "../../store/store-read-copy";
import { commandFileState, readPackage, type PlannedCopy, type ToolCopy } from "./copies";
import { managerCommand, packageManagerWorks, personCommand } from "./manager-command";
import type { SearchScope } from "./search-scope";
import { compareVersions, newestVersion } from "./version";

/**
 * What the files say about a tool update that has no saved result (W38 R0 P2; PRD 38 R-LIFE-14,
 * R-LIFE-15). It reads only, and it starts no copy. After the Yes, `apply-copies.ts` asks the
 * copy itself, and only then it saves a result.
 */
export type PlannedToolRecord =
  /** An older Make Docs saved no target. The copies on the screen are the proof. */
  | { operationId: string; result: "no-target" }
  /**
   * The `package.json` of the copy has the saved target or a newer version (`finished`), or the
   * version from before the run (`unchanged`). The copy must answer with this version too.
   */
  | { operationId: string; result: "finished" | "unchanged"; versionInFiles: string; targetVersion: string; copy: ToolCopy };

export interface ToolRecordProblem {
  text: string;
  nextAction: string;
}

export interface ToolRecordReview {
  records: PlannedToolRecord[];
  problems: ToolRecordProblem[];
}

export interface ToolRecordOptions {
  /** True: a package manager changes Make Docs now. Null: it is not known. */
  managerWorks?: () => boolean | null;
}

const NO_COMMAND_FILE = "its command file is missing or starts another program";
const WAIT = "Let it finish. Then run this command again.";

export function reviewToolRecords(scope: SearchScope, facts: StoreReadFacts, copies: readonly PlannedCopy[], target: string, options: ToolRecordOptions = {}): ToolRecordReview {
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
      review.records.push({ operationId: row.operationId, result: "no-target" });
      continue;
    }
    const copy = copies.find((entry) => entry.packageRoot === saved.folder) ?? savedCopy(scope, saved);
    const versionInFiles = copy.version;
    // Never an older version than the one that the stopped run wanted.
    const nextAction = personCommand(copy, newestVersion(saved.targetVersion, target));
    const noCommand = copy.commandFile === "missing" || copy.commandFile === "other";
    if (noCommand && versionInFiles !== null) review.problems.push({ text: `An update of ${copy.path} stopped, and ${NO_COMMAND_FILE}.`, nextAction });
    else if (versionInFiles !== null && (compareVersions(versionInFiles, saved.targetVersion) ?? -1) >= 0) review.records.push({ operationId: row.operationId, result: "finished", versionInFiles, targetVersion: saved.targetVersion, copy });
    else if (versionInFiles !== null && versionInFiles === saved.versionBefore) review.records.push({ operationId: row.operationId, result: "unchanged", versionInFiles, targetVersion: saved.targetVersion, copy });
    else {
      review.problems.push({
        text: `An update of ${copy.path} stopped, and its result is not known. ${versionInFiles === null ? "Its files give no version." : `Its files say ${versionInFiles}.`}`,
        nextAction,
      });
    }
  }
  // With no saved intent, a package manager that still works is the one thing that the files do not show.
  const planned = hasNoIntentTable(facts.schemaVersion) ? copies.filter((copy) => copy.action === "update") : [];
  if (planned.length > 0 && managerWorks() === true) review.problems.push({ text: "A package manager still installs or removes Make Docs.", nextAction: WAIT });
  for (const copy of planned.filter((entry) => entry.commandFile === "missing")) {
    review.problems.push({ text: `An earlier update of ${copy.path} can be half done, because ${NO_COMMAND_FILE}.`, nextAction: personCommand(copy, target) });
  }
  return review;
}

/** A Store below schema 9, or no Store, saves no intent (R-LIFE-15). Then each copy must answer before npm starts. */
export function hasNoIntentTable(schemaVersion: number | null): boolean {
  return schemaVersion === null || schemaVersion < 9;
}

/** A copy without its package manager cannot change, so the screen only names it. */
export function nameCopiesWithoutManager(scope: SearchScope, copies: readonly PlannedCopy[], targets: ReadonlyMap<string, string> = new Map()): PlannedCopy[] {
  return copies.map((copy) => copy.action === "update" && managerCommand(scope, copy, copy.target) === null
    ? { ...copy, action: "named-only", reason: `Make Docs cannot find the ${copy.owner} command for this copy.`, nextAction: personCommand(copy, newestVersion(copy.target, targets.get(copy.packageRoot) ?? null)) }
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
    if (typeof value.targetVersion !== "string" || typeof value.folder !== "string" || !path.isAbsolute(value.folder) || compareVersions(value.targetVersion, value.targetVersion) !== 0 || typeof value.manager !== "string" || typeof value.binaryPath !== "string") return null;
    return {
      manager: value.manager, folder: value.folder, binaryPath: value.binaryPath, targetVersion: value.targetVersion,
      prefix: typeof value.prefix === "string" ? value.prefix : null, versionBefore: typeof value.versionBefore === "string" ? value.versionBefore : null,
    };
  } catch { return null; }
}

function ownerOfRecord(saved: SavedIntent): "npm" | "pnpm" | "bun" {
  return saved.manager === "pnpm" || saved.manager === "bun" ? saved.manager : "npm";
}

/** The folders of the open records. The search looks there too, so a copy that PATH lost is still work. */
export function copiesOfRecords(facts: StoreReadFacts): Pick<ToolCopy, "packageRoot" | "owner" | "label">[] {
  return facts.pendingToolOperations.filter((row) => row.operation === "tool.update").flatMap((row) => {
    const saved = readIntent(row.metadataJson);
    return saved ? [{ packageRoot: saved.folder, owner: ownerOfRecord(saved), label: "a stopped update" }] : [];
  });
}

/** The version that each open record wanted, by the folder of the copy. */
export function savedTargets(facts: StoreReadFacts): Map<string, string> {
  return new Map(facts.pendingToolOperations.filter((row) => row.operation === "tool.update").flatMap((row): [string, string][] => {
    const saved = readIntent(row.metadataJson);
    return saved ? [[saved.folder, saved.targetVersion]] : [];
  }));
}

/** The copy of a record that the search does not find any more, for example after half an install. */
function savedCopy(scope: SearchScope, saved: SavedIntent): ToolCopy {
  const owner = ownerOfRecord(saved);
  return {
    path: saved.binaryPath, packageRoot: saved.folder, owner, label: saved.manager, prefix: saved.prefix,
    npmCli: null, commandFile: owner === "npm" ? commandFileState(scope, saved.folder, saved.prefix) : "unknown", nodeVersion: null, version: readPackage(scope, saved.folder)?.version ?? null, onPath: null, usedBy: [], writable: false,
  };
}
