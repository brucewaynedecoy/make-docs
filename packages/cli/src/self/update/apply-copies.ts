import { realpathSync } from "node:fs";
import path from "node:path";
import { finishToolUpdate, saveToolUpdateIntent, ToolRecordError } from "../../store/tool-operations";
import type { ApplyCopies, ApprovedPlan, CopyResult } from "./apply-types";
import { findToolCopies, planToolCopies, type PlannedCopy } from "./copies";
import { managerCommand, personCommand } from "./manager-command";
import { askVersion, runProgram, type ProgramResult, type RunProgram } from "./programs";
import { createSearchScope, type SearchScope } from "./search-scope";
import { storeDifference } from "./store-identity";
import { hasNoIntentTable } from "./tool-records";
import { compareVersions, newestVersion } from "./version";

/**
 * Update the copies of the tool, one at a time (W38 R0 P2; PRD 39 R-UPDATE-6, PRD 38 R-LIFE-10).
 *
 * For each copy: look at it again, save what will happen, start its own package manager for the
 * exact version, ask that copy for its version, and save the result. A package manager never
 * starts two times for one copy.
 */
export interface ApplyCopiesOptions {
  onStart?: (copy: PlannedCopy) => void;
  onResult?: (result: CopyResult) => void;
  signal?: AbortSignal;
  /** The Store cannot save a record. No later step may start. */
  onStoreLost?: (reason: string) => void;
  scope?: SearchScope;
  run?: RunProgram;
}

export const applyCopies: ApplyCopies = async (approved: ApprovedPlan, options: ApplyCopiesOptions = {}): Promise<CopyResult[]> => {
  const scope = options.scope ?? createSearchScope();
  const run = options.run ?? runProgram;
  const results: CopyResult[] = [];
  const shownStore = { identity: approved.plan.store.identity, schemaVersion: approved.plan.store.from };
  const search = { knownCopies: [...approved.plan.copies, ...approved.plan.toolRecords.flatMap((record) => record.result === "no-target" ? [] : [record.copy])] };
  /** Why no later copy starts. */
  let stop: string | null = null;
  const loseStore = (reason: string): void => { stop = "The Store could not save a record."; options.onStoreLost?.(reason); };

  const changed = storeDifference(approved.storeRoot, shownStore);
  if (changed !== null) { stop = changed; options.onStoreLost?.(changed); }
  // The person said Yes, so a copy can start now. First each copy must say what its files say.
  const doubts = stop === null ? await askCopies(approved, scope, run, options.signal) : [];
  for (const { copy, versionNow, stopsAll } of doubts) {
    // With half an install, nobody knows what the next step would meet, so nothing changes (R-LIFE-14, R-LIFE-15).
    if (stopsAll) stop = "The result of another copy is not known.";
    const answer = versionNow === null ? "the copy does not answer" : `the copy says ${versionNow}`;
    const entry: CopyResult = {
      copy, result: stopsAll ? "unknown" : "failed", versionNow,
      reason: `${stopsAll ? "An earlier update of this copy can be half done. " : ""}Its files say ${copy.version ?? "no version"}, and ${answer}. Make Docs did not touch it.`,
      nextAction: personCommand(copy, newestVersion(approved.plan.version, copy.version, versionNow, ...approved.plan.toolRecords.map((record) => record.result !== "no-target" && record.copy.packageRoot === copy.packageRoot ? record.targetVersion : null))),
    };
    results.push(entry);
    options.onResult?.(entry);
  }
  /** A copy can take time to answer, so the Store is checked again right before a result goes in it. */
  const assertSameStore = (): void => {
    const difference = storeDifference(approved.storeRoot, shownStore);
    if (difference !== null) throw new Error(difference);
  };
  if (stop === null && !options.signal?.aborted) {
    try {
      for (const record of approved.plan.toolRecords) {
        assertSameStore();
        finishToolUpdate(approved.storeRoot, record.operationId, {
          status: record.result === "finished" ? "completed" : "failed",
          details: { versionAfter: record.result === "no-target" ? null : record.versionInFiles, outcome: record.result === "finished" ? "found-after-stop" : record.result === "unchanged" ? "stopped-before-change" : "abandoned" },
        });
      }
    } catch (error) {
      loseStore(message(error));
    }
  }

  for (const copy of approved.plan.copies) {
    if (doubts.some((entry) => entry.copy.packageRoot === copy.packageRoot)) continue;
    const done = (result: CopyResult["result"], versionNow: string | null, reason: string | null = null, nextAction: string | null = null): void => {
      const entry: CopyResult = { copy, result, versionNow, reason, nextAction };
      results.push(entry);
      options.onResult?.(entry);
    };
    if (copy.action === "named-only") { done("named-only", copy.version, copy.reason, copy.nextAction); continue; }
    if (copy.action !== "update") { done("current", copy.version, copy.reason); continue; }
    if (stop !== null || options.signal?.aborted) { done("not-run", copy.version, stop ?? "You stopped the run."); continue; }
    options.onStart?.(copy);

    const again = "Run the same command again.";
    const now = findToolCopies(scope, search).copies.find((entry) => entry.packageRoot === copy.packageRoot) ?? null;
    if (now === null || now.owner !== copy.owner) { done("failed", now?.version ?? null, "This copy changed after the screen. Make Docs did not touch it.", again); continue; }
    if (now.version !== null && now.commandFile !== "missing" && (compareVersions(now.version, copy.target) ?? -1) >= 0) {
      const answer = await askVersion(scope, now, run);
      if (answer === now.version) done("current", answer);
      else done("failed", answer, "This copy changed after the screen, and it does not work.", personCommand(copy, copy.target));
      continue;
    }
    const planned = planToolCopies([now], copy.target)[0]!;
    if (now.version !== copy.version || planned.action !== "update") { done("failed", now.version, planned.reason ?? "This copy changed after the screen. Make Docs did not touch it.", planned.nextAction ?? again); continue; }
    if (runsFrom(now.packageRoot)) { done("failed", now.version, "This copy runs the update, so it cannot replace itself.", personCommand(copy, copy.target)); continue; }
    const command = managerCommand(scope, now, copy.target);
    if (command === null) { done("failed", now.version, `Make Docs cannot find the ${now.owner} command for this copy.`, personCommand(copy, copy.target)); continue; }

    let recordId: string | null;
    try {
      assertSameStore();
      recordId = saveToolUpdateIntent(approved.storeRoot, {
        manager: command.manager, command: [command.manager, ...command.args].join(" "), binaryPath: now.path, program: command.program,
        folder: now.packageRoot, prefix: now.prefix, versionBefore: now.version, targetVersion: copy.target,
      });
      if (recordId === null && !hasNoIntentTable(shownStore.schemaVersion)) throw new Error("The Store did not save what Make Docs will do, so no package manager started.");
    } catch (error) {
      loseStore(message(error));
      done("not-run", now.version, message(error), again);
      continue;
    }

    const ended = await run(command.file, [...command.before, ...command.args], { env: command.env });
    const versionNow = await askVersion(scope, now, run);
    const updated = versionNow === copy.target;
    // The manager was killed, and the copy gives no version: nobody knows the result. The record stays open.
    if (!updated && ended.exitCode === null && versionNow === null) {
      stop = "The result of another copy is not known.";
      done("unknown", null, "The package manager was stopped, and this copy does not answer.", personCommand(copy, copy.target));
      continue;
    }
    if (recordId !== null) {
      try {
        assertSameStore();
        finishToolUpdate(approved.storeRoot, recordId, { status: updated ? "completed" : "failed", details: { exitCode: ended.exitCode, versionAfter: versionNow } });
      } catch (error) {
        loseStore(message(error));
        done(updated ? "updated" : "failed", versionNow, message(error), again);
        continue;
      }
    }
    if (updated) done("updated", versionNow);
    else done("failed", versionNow, failureReason(ended, command.manager, versionNow), failureStep(ended, copy));
  }
  return results;
};

interface Doubt { copy: PlannedCopy; versionNow: string | null; /** Nobody knows how far an earlier run came. */ stopsAll: boolean }

/** Start each copy one time, and give each one whose answer is not the version in its files. It changes nothing. */
async function askCopies(approved: ApprovedPlan, scope: SearchScope, run: RunProgram, signal: AbortSignal | undefined): Promise<Doubt[]> {
  const { plan } = approved;
  const copies = new Map<string, PlannedCopy>(plan.copies.filter((copy) => copy.action === "update" || copy.action === "current").map((copy) => [copy.packageRoot, copy]));
  const open = new Set<string>();
  for (const record of plan.toolRecords) {
    if (record.result === "no-target") continue;
    open.add(record.copy.packageRoot);
    if (!copies.has(record.copy.packageRoot)) copies.set(record.copy.packageRoot, { ...record.copy, action: "named-only", target: plan.version, reason: null, nextAction: null });
  }
  const doubts: Doubt[] = [];
  for (const copy of copies.values()) {
    if (signal?.aborted) break;
    // With no saved intent, only the copy can say that an earlier run left it whole.
    const stopsAll = open.has(copy.packageRoot) || (copy.action === "update" && hasNoIntentTable(plan.store.from));
    const versionNow = await askVersion(scope, copy, run);
    if (versionNow !== null && versionNow === copy.version) continue;
    // This update puts a whole copy in the place of an old one that does not work. But the program of a
    // copy with no command file can be newer than its files say, and an older version never replaces it.
    if (versionNow === null && copy.action === "update" && !stopsAll) {
      const programSays = copy.commandFile === "missing" ? await askVersion(scope, copy, run, { withoutCommandFile: true }) : null;
      if (programSays === null || (compareVersions(programSays, copy.target) ?? 1) <= 0) continue;
      doubts.push({ copy, versionNow: programSays, stopsAll });
      continue;
    }
    doubts.push({ copy, versionNow, stopsAll });
  }
  return doubts;
}

const message = (error: unknown): string => error instanceof ToolRecordError || error instanceof Error ? error.message : String(error);

function failureReason(ended: ProgramResult, manager: string, versionNow: string | null): string {
  if (isLocked(ended)) return "Another program uses a file of this copy.";
  const detail = ended.stderr.split("\n").map((line) => line.replace(/^(?:npm )?(?:error|ERR!)\s*/i, "").trim()).find((line) => line !== "" && !/^(?:code|syscall|errno|path|dest)\b/i.test(line));
  if (ended.exitCode !== 0) return `${manager} did not finish${ended.exitCode === null ? "" : ` (exit code ${ended.exitCode})`}.${detail ? ` It said: ${detail.slice(0, 300)}` : ""}`;
  return versionNow === null ? `${manager} finished, but this copy does not answer, or its command file is missing or starts another program.` : `${manager} finished, but this copy still says ${versionNow}.`;
}

function failureStep(ended: ProgramResult, copy: PlannedCopy): string {
  return isLocked(ended) ? "Close your agent apps. Then run the same command again." : personCommand(copy, copy.target);
}

/** Windows refuses to replace a file that a running program uses. */
function isLocked(ended: ProgramResult): boolean {
  return process.platform === "win32" && ended.exitCode !== 0 && /\b(?:EBUSY|EPERM)\b/.test(`${ended.stderr}\n${ended.stdout}`);
}

/** The plan never updates the copy that runs, because that copy has the target version. This stops a mistake. */
function runsFrom(packageRoot: string): boolean {
  try {
    const script = realpathSync.native(process.argv[1] ?? "");
    const relative = path.relative(realpathSync.native(packageRoot), script);
    return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
  } catch { return false; }
}
