import { realpathSync } from "node:fs";
import path from "node:path";
import { finishToolUpdate, saveToolUpdateIntent, ToolRecordError } from "../../store/tool-operations";
import type { ApplyCopies, ApprovedPlan, CopyResult } from "./apply-types";
import { findToolCopies, planToolCopies, type PlannedCopy, type ToolCopy } from "./copies";
import { managerCommand, personCommand } from "./manager-command";
import { askVersion, runProgram, type ProgramResult, type RunProgram } from "./programs";
import { createSearchScope, type SearchScope } from "./search-scope";
import { hasNoIntentTable } from "./tool-records";
import { compareVersions } from "./version";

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
  /** Why no later copy starts. */
  let stop: string | null = null;
  const loseStore = (reason: string): void => { stop = "The Store could not save a record."; options.onStoreLost?.(reason); };

  // The person said Yes, so a copy can start now. First each copy of an earlier run must say what
  // its files say. When one answer is not clear, nothing changes (R-LIFE-14, R-LIFE-15).
  const unclear = await askEarlierCopies(approved, scope, run, options.signal);
  if (unclear.length > 0) {
    stop = "The result of another copy is not known.";
    for (const { copy, versionNow } of unclear) {
      const planned = approved.plan.copies.find((entry) => entry.packageRoot === copy.packageRoot);
      const entry: CopyResult = {
        copy: planned ?? { ...copy, action: "named-only", target: approved.plan.version, reason: null, nextAction: null },
        result: "unknown", versionNow, nextAction: personCommand(copy, approved.plan.version),
        reason: `An earlier update of this copy can be half done. Its files say ${copy.version ?? "no version"}, and ${versionNow === null ? "the copy does not answer" : `the copy says ${versionNow}`}. Make Docs did not touch it.`,
      };
      results.push(entry);
      options.onResult?.(entry);
    }
  } else if (!options.signal?.aborted) {
    try {
      for (const record of approved.plan.toolRecords) {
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
    if (unclear.some((entry) => entry.copy.packageRoot === copy.packageRoot)) continue;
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
    const now = findToolCopies(scope).copies.find((entry) => entry.packageRoot === copy.packageRoot) ?? null;
    if (now === null || now.owner !== copy.owner) { done("failed", now?.version ?? null, "This copy changed after the screen. Make Docs did not touch it.", again); continue; }
    if (now.version !== null && (compareVersions(now.version, copy.target) ?? -1) >= 0) {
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
      recordId = saveToolUpdateIntent(approved.storeRoot, {
        manager: command.manager, command: [command.manager, ...command.args].join(" "), binaryPath: now.path, program: command.program,
        folder: now.packageRoot, prefix: now.prefix, versionBefore: now.version, targetVersion: copy.target,
      });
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

interface UnclearCopy { copy: ToolCopy; versionNow: string | null }

/** The copies whose answer is not the version in their files. It starts each copy one time and changes nothing. */
async function askEarlierCopies(approved: ApprovedPlan, scope: SearchScope, run: RunProgram, signal: AbortSignal | undefined): Promise<UnclearCopy[]> {
  const { plan } = approved;
  const copies = new Map<string, ToolCopy>();
  for (const record of plan.toolRecords) if (record.result !== "no-target") copies.set(record.copy.packageRoot, record.copy);
  // Nothing says if an earlier npm run left such a copy whole, so only the copy can say it.
  if (hasNoIntentTable(plan.store.from)) for (const copy of plan.copies) if (copy.action === "update") copies.set(copy.packageRoot, copy);
  const unclear: UnclearCopy[] = [];
  for (const copy of copies.values()) {
    if (signal?.aborted) break;
    const versionNow = await askVersion(scope, copy, run);
    if (versionNow === null || (copy.version !== null && versionNow !== copy.version)) unclear.push({ copy, versionNow });
  }
  return unclear;
}

const message = (error: unknown): string => error instanceof ToolRecordError || error instanceof Error ? error.message : String(error);

function failureReason(ended: ProgramResult, manager: string, versionNow: string | null): string {
  if (isLocked(ended)) return "Another program uses a file of this copy.";
  const detail = ended.stderr.split("\n").map((line) => line.replace(/^(?:npm )?(?:error|ERR!)\s*/i, "").trim()).find((line) => line !== "" && !/^(?:code|syscall|errno|path|dest)\b/i.test(line));
  if (ended.exitCode !== 0) return `${manager} did not finish${ended.exitCode === null ? "" : ` (exit code ${ended.exitCode})`}.${detail ? ` It said: ${detail.slice(0, 300)}` : ""}`;
  return versionNow === null ? `${manager} finished, but this copy does not answer.` : `${manager} finished, but this copy still says ${versionNow}.`;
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
