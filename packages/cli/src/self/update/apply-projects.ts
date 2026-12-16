import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import { applyProjectPlan } from "../../project-apply";
import { prepareSetupProjectRecoveryReview } from "../../setup-project-recovery";
import { readInstallationStatus, recoverInstallationOperation } from "../../store/installation-state";
import { withStoreReadCopyRoot } from "../../store/paths";
import { ProjectNameInvalidError, ProjectNameTakenError } from "../../store/project-register";
import { isSameStoreFile, withStoreReadCopy } from "../../store/store-read-copy";
import type { InstallPlan } from "../../types";
import { readPackageMeta } from "../../utils";
import type { ApplyProjects, ProjectCommit, ProjectResult } from "./apply-types";
import { WORK_GROUPS, type PlannedStore } from "./plan";
import { fileDigest, hardLinkProblem, planProjectAgain, unfinishedOperation, type NextStep, type PlannedProject, type ProjectWrite } from "./projects";

/**
 * Update the approved projects, one after the other (W38 R0 P3; PRD 39 R-UPDATE-10, PRD 05
 * R-INSTALL-PLAN-7 and R-INSTALL-PLAN-8).
 *
 * Right before each write, the project is planned again from the state of now. That one new
 * plan is compared with the approved plan, and it is also the plan that is written. A project
 * that differs in anything is skipped, and nobody is asked.
 *
 * The write is the normal installation operation, so the Store has its lock, its record of each
 * step, and the old bytes. When a write fails, the old bytes come back at once. When the process
 * ends in the middle, the next run finds the operation and names the command that ends it.
 *
 * The result has one entry for each project with approved work. Projects that were done, in
 * use, or that need the person are only in the plan.
 */
export const applyProjects: ApplyProjects = (approved, options) => withStoreReadCopyRoot(approved.storeRoot, async () => {
  const results: ProjectResult[] = [];
  let stop: Stop | null = null;
  for (const project of approved.plan.projects.filter((entry) => WORK_GROUPS.includes(entry.group))) {
    // A signal of the person arrives here, between two projects.
    await yieldToEventLoop();
    if (!stop && options.signal?.aborted) stop = STOPPED;
    let result: ProjectResult;
    if (stop) result = { ...outcome(project, "not-run"), ...stop };
    else {
      const done: Applied = await applyProject(approved.storeRoot, approved.plan.store, project, options.signal);
      stop = done.stop;
      result = done.result;
    }
    results.push(result);
    options.onResult?.(result);
  }
  return results;
});

/** Why the projects after this one do not run. */
type Stop = Pick<ProjectResult, "reason" | "nextStep">;
interface Applied { result: ProjectResult; stop: Stop | null }

const AGAIN: NextStep = { command: null, text: "Run update again." };
const STOPPED: Stop = { reason: "You stopped the run before this project.", nextStep: AGAIN };

function storeLost(reason: string): Stop {
  return { reason: `Make Docs cannot use the Store: ${reason}`, nextStep: { command: null, text: "Make sure that the Store folder is there and that you can write in it. Then run update again." } };
}

function outcome(project: PlannedProject, result: ProjectResult["result"], reason: string | null = null, nextStep: NextStep | null = null): ProjectResult {
  return { project, result, changedFiles: [], createdFiles: [], removedFiles: [], reason, nextStep, commit: null };
}

async function applyProject(storeRoot: string, shown: PlannedStore, approved: PlannedProject, signal: AbortSignal | undefined): Promise<Applied> {
  const only = (result: ProjectResult): Applied => ({ result, stop: null });
  const notRun = (stop: Stop): Applied => ({ result: { ...outcome(approved, "not-run"), ...stop }, stop });
  let again: Awaited<ReturnType<typeof planProjectAgain>> | { problem: string };
  try {
    const answer = await withStoreReadCopy(storeRoot, async (facts, folder) => {
      if (facts.state === "absent") return storeLost("it is not there.");
      if (facts.needsChange) return storeLost("it still has the old format.");
      if (!isSameStoreFile(facts.identity, shown.identity)) return storeLost("another Store is in the Store folder now.");
      if (facts.pendingToolOperations.length > 0) return { reason: "An update of the tool has no saved result. The Store refuses every project change until then.", nextStep: AGAIN };
      try {
        return { again: await planProjectAgain(facts, approved.checkoutId!, { packageMeta: readPackageMeta(), privateFolder: folder.git }) };
      } catch (error) {
        return { again: { problem: message(error) } };
      }
    }, { callerHandlesSignals: signal !== undefined });
    if (!("again" in answer)) return notRun(answer);
    again = answer.again;
  } catch (error) {
    return notRun(storeLost(message(error)));
  }
  if (signal?.aborted) return notRun(STOPPED);
  if (again && "problem" in again) return only(outcome(approved, "failed", `Make Docs cannot plan this project: ${again.problem}`, { command: "project state status", text: "to see its state." }));
  const changed = findDifference(approved, again?.project ?? null);
  if (changed) return only(changed);
  const write = again!.write;
  if (!write) return only(outcome(approved, "skipped", "Make Docs cannot make the same plan again.", AGAIN));
  return writeProject(storeRoot, approved, write);
}

/** The result for a project that is not the project of the screen any more. Null: everything is the same. */
function findDifference(approved: PlannedProject, now: PlannedProject | null): ProjectResult | null {
  const skipped = (reason: string, nextStep: NextStep = AGAIN): ProjectResult => outcome(approved, "skipped", reason, nextStep);
  if (!now) return skipped("The Store does not list this folder any more.");
  if (now.root !== approved.root) return skipped("The Store has another folder for this project now.");
  if (now.projectId !== approved.projectId) return skipped("The Store has another project for this folder now.");
  if (now.group === "done") return outcome(approved, "unchanged");
  if (now.group === "needs-you" || now.group === "busy") return skipped(`The project changed after the screen. ${now.reason ?? ""}`.trim(), now.nextStep ?? AGAIN);
  if (now.git?.repository !== approved.git?.repository) return skipped("This folder is in another Git repository now.");
  if (now.git?.branch !== approved.git?.branch) return skipped(`The screen showed ${branchName(approved)}. Now ${branchName(now)} is open.`);
  if (!now.proof || now.proof.record !== approved.proof?.record) return skipped("The record of this project changed after the screen.");
  const files = new Set([...Object.keys(approved.proof.files), ...Object.keys(now.proof.files)]);
  const different = [...files].filter((file) => approved.proof!.files[file] !== now.proof!.files[file] || describe(approved, file) !== describe(now, file));
  if (different.length > 0 || now.group !== approved.group) return skipped(different.length === 0 ? "The plan of this project changed after the screen." : `${different.join(", ")} changed after the screen.`);
  return null;
}

function describe(project: PlannedProject, path: string): string {
  const file = project.files.find((entry) => entry.path === path);
  return JSON.stringify(file ? [file.change, file.currentHash, file.newText ?? null] : null);
}

function branchName(project: PlannedProject): string {
  return project.git?.branch ? `branch ${project.git.branch}` : "no branch";
}

function writeProject(storeRoot: string, project: PlannedProject, write: ProjectWrite): Applied {
  // The plan looked at this too. This look has nothing between it and the write.
  const linked = hardLinkProblem(project.root, project.files);
  if (linked) return { result: outcome(project, "skipped", linked.reason, linked.next), stop: null };
  try {
    applyProjectPlan({
      targetDir: project.root, storeRoot, plan: withoutExtraCopies(write.installPlan), existingManifest: write.manifest, compatibility: write.compatibility,
      changesExistingInstall: true, importedLegacyState: false, adopt: false,
    });
  } catch (error) {
    return afterFailure(storeRoot, project, error);
  }
  const result = outcome(project, "updated");
  for (const [file, before] of Object.entries(project.proof!.files)) {
    const after = fileDigest(project.root, file);
    if (after === before) continue;
    (before === null ? result.createdFiles : after === null ? result.removedFiles : result.changedFiles).push(file);
  }
  const written = [...result.changedFiles, ...result.createdFiles, ...result.removedFiles];
  if (written.length === 0) result.result = "recorded";
  result.commit = commitOf(project, write, written);
  return { result, stop: null };
}

/**
 * Setup also saves a copy of each text that a person told it to write over. Here that text is
 * committed in Git (R-UPGRADE-CLASS-17), and the screen did not show one more new file.
 */
function withoutExtraCopies(plan: InstallPlan): InstallPlan {
  return { ...plan, actions: plan.actions.map((action) => action.type === "update" && action.reviewedConflictResolution === "overwrite" ? { ...action, reviewedConflictResolution: undefined } : action) };
}

function commitOf(project: PlannedProject, write: ProjectWrite, written: readonly string[]): ProjectCommit | null {
  if (!write.git || written.length === 0) return null;
  const { state, paths, tracked, ignored } = write.git;
  const commit: ProjectCommit = { repository: state.root, branch: state.branch, behind: state.behind, files: [], add: [], ownText: [], ignored: [] };
  for (const file of [...written].sort()) {
    const local = paths.get(file)!;
    const before = project.proof!.files[file] !== null;
    if (ignored.has(local)) { commit.ignored.push(local); continue; }
    const gone = fileDigest(project.root, file) === null;
    // Git never knew this file, and now it is gone. There is nothing to commit.
    if (gone && !tracked.has(local)) continue;
    commit.files.push(local);
    if (!tracked.has(local)) commit.add.push(local);
    // A file that was here and that Git does not follow is the person's own text to commit.
    if (!gone && before && (state.changes.has(local) || !tracked.has(local))) commit.ownText.push(local);
  }
  return commit.files.length + commit.ignored.length > 0 ? commit : null;
}

/** The whole project or nothing: the old bytes come back when the saved records prove them. */
function afterFailure(storeRoot: string, project: PlannedProject, error: unknown): Applied {
  const reason = failureReason(error);
  const failed = (text: string, nextStep: NextStep): ProjectResult => outcome(project, "failed", text, nextStep);
  const repair: NextStep = { command: null, text: repairText(error) };
  try {
    const status = readInstallationStatus(project.root, storeRoot);
    if (status.storeAvailable === false && ["store-unavailable", "store-unsafe", "unregistered"].includes(status.status)) {
      // Its own advice can be "run setup", and that would make a new, empty Store.
      const stop = storeLost(status.status === "unregistered" ? "it is not there." : status.nextAction);
      return { result: failed("Make Docs lost the Store while it wrote this project. The project can be half written.", { command: null, text: "Make the Store available again. Then run update again. It shows the step that ends this project." }), stop };
    }
    const pending = "pendingOperation" in status ? status.pendingOperation as { operation_id: string; operation: string; mode?: string } | null : null;
    if (!pending) return { result: failed(`${reason} Nothing changed in this project.`, repair), stop: null };
    const restore = prepareSetupProjectRecoveryReview(project.root, storeRoot)?.choices.find((choice) => choice.mode === "restore");
    if (restore?.available && recoverInstallationOperation(project.root, pending.operation_id, "rollback", false, storeRoot).status === "rolled-back") {
      return { result: failed(`${reason} Make Docs put the old files back.`, repair), stop: null };
    }
    const problem = unfinishedOperation(project.root, pending.operation_id, pending.operation, pending.mode);
    return { result: failed(`${reason} The project is half written.`, problem.next ?? repair), stop: null };
  } catch (second) {
    return { result: failed(`${reason} Make Docs could not put the old files back: ${message(second)}`, { command: "project state status", text: "to see the step that ends this change." }), stop: null };
  }
}

function repairText(error: unknown): string {
  // Its text also says that the command must run again.
  if (error instanceof ProjectNameTakenError || error instanceof ProjectNameInvalidError) return error.nextAction;
  const code = String((error as NodeJS.ErrnoException | null)?.code);
  if (["EACCES", "EPERM", "EROFS"].includes(code)) return "Give your user the right to write in this folder and in that file. Then run update again.";
  if (code === "ENOSPC") return "Make free space on the disk. Then run update again.";
  return "Repair the cause. Then run update again.";
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The operation adds its own advice to the message. The result has a better next step. */
function failureReason(error: unknown): string {
  const named = error as { reason?: unknown };
  const text = typeof named?.reason === "string" ? named.reason : message(error).replace(/ (?:Project files may have changed|No project files changed)\. (?:Failed|Pending) operation: [\s\S]*$/, "");
  return /[.!?]$/.test(text) ? text : `${text}.`;
}
