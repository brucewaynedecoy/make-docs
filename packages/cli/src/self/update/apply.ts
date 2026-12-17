import { applyAgentRepair } from "./apply-agent-repair";
import type { ApplyCopies, ApplyProjects, ApplyStore, ApprovedPlan, CopyResult, ProjectResult, StoreResult, UpdateOutcome } from "./apply-types";
import { applyCopies, type ApplyCopiesOptions } from "./apply-copies";
import { applyProjects } from "./apply-projects";
import { applyStore } from "./apply-store";
import { readBlockersAgain, WORK_GROUPS } from "./plan";
import type { PlannedProject } from "./projects";
import { renderCopyProgress, renderCopyStart, renderProjectProgress, renderStopping, renderStoreProgress } from "./render-run";

/**
 * The work after the Yes: the copies, the Store, and the projects, in this order (W38 R0 P2;
 * PRD 39 R-UPDATE-1, R-UPDATE-7, R-UPDATE-10).
 *
 * Ctrl+C never stops a write in the middle. The running step ends, no later step starts, and the
 * result says what is done. Everything that the later steps need is loaded before the first
 * change, because this file imports it.
 */
export interface ApplyParts {
  copies: (approved: ApprovedPlan, options: ApplyCopiesOptions) => ReturnType<ApplyCopies>;
  store: ApplyStore;
  projects: ApplyProjects;
}

const PARTS: ApplyParts = { copies: applyCopies, store: applyStore, projects: applyProjects };

export async function applyUpdate(approved: ApprovedPlan, write: (text: string) => void, parts: ApplyParts = PARTS): Promise<UpdateOutcome> {
  const { plan } = approved;
  const controller = new AbortController();
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  // A closed terminal refuses text. The work still ends well.
  const say = (text: string): void => { try { write(text); } catch { /* No one reads it. */ } };
  const stop = (): void => {
    if (controller.signal.aborted) return;
    controller.abort();
    say(renderStopping());
  };
  for (const signal of signals) process.on(signal, stop);
  try {
    let storeLost: string | null = null;
    const work = plan.copies.some((copy) => copy.action === "update");
    if (work) say("Make Docs tool\n");
    const copies: CopyResult[] = await parts.copies(approved, {
      signal: controller.signal,
      onStoreLost: (reason) => { storeLost = reason; },
      onStart: (copy) => { say(renderCopyStart(plan, copy)); },
      onResult: (result) => { if (result.copy.action === "update") say(renderCopyProgress(plan, result)); },
    });
    await afterSignals();

    const notRun = (reason: string, nextAction: string | null = null): StoreResult => ({ result: "not-run", schemaVersion: plan.store.from, backupPath: null, reason, nextAction });
    const again = "Run the same command again.";
    let store: StoreResult;
    if (storeLost !== null) store = { ...notRun(storeLost, again), result: "failed" };
    else if (copies.some((entry) => entry.result === "unknown")) store = notRun("The result of one copy is not known.", "Do the step of that copy. Then run the same command again.");
    else if (controller.signal.aborted) store = plan.store.action === "convert" ? notRun("You stopped the run.", again) : { ...notRun("You stopped the run."), result: plan.store.action, reason: null };
    else {
      if (plan.store.action === "convert") say("Your records (the Store)\n");
      store = await parts.store(approved, copies);
      if (plan.store.action === "convert") say(renderStoreProgress(plan, store));
    }
    await afterSignals();

    const planned = plan.projects.filter((project) => WORK_GROUPS.includes(project.group));
    const storeStops = !["converted", "current", "absent"].includes(store.result);
    let projects: ProjectResult[];
    if (storeStops || controller.signal.aborted) projects = planned.map((project) => projectNotRun(project, controller.signal.aborted ? "You stopped the run." : "The Store is not ready, so no project changed."));
    else {
      if (planned.length > 0) say("Projects\n");
      let count = 0;
      projects = planned.length === 0 ? [] : await parts.projects(approved, {
        signal: controller.signal,
        onResult: (result) => { count += 1; say(renderProjectProgress(result, count, planned.length)); },
      });
    }
    await afterSignals();
    // The next steps on the end screen must not wait for a change of the Store that is done.
    const shown = store.result === "converted" || store.result === "current"
      ? { ...plan, store: { ...plan.store, action: "current" as const, from: store.schemaVersion, waitsForChange: false } }
      : plan;
    if (plan.agentRepair) {
      const agentRepairBlockers = controller.signal.aborted || storeStops ? []
        : await readBlockersAgain(shown, approved.storeRoot).catch(() => [{
          text: "Make Docs could not check the Store again.",
          nextAction: "Check that the Store is available, then run the update again.",
        }]);
      const ready = !controller.signal.aborted && !storeStops && agentRepairBlockers.length === 0;
      const agentRepair = ready ? await applyAgentRepair(plan, approved.storeRoot, controller.signal) : "not-run";
      const agentEntryProblems = plan.agentEntryProblems.filter(entry => entry.file !== plan.agentRepair!.file);
      return { plan: { ...shown, agentEntryProblems }, agentRepair, agentRepairBlockers,
        copies, store, projects, stopped: controller.signal.aborted };
    }
    return { plan: shown, copies, store, projects, stopped: controller.signal.aborted };
  } finally {
    for (const signal of signals) process.off(signal, stop);
  }
}

/** The exit code of R-SETUP-CLI-45: 1 when a step failed or did not run. */
export function outcomeExitCode(outcome: UpdateOutcome): 0 | 1 {
  const failed = outcome.stopped || (outcome.agentRepair !== undefined && outcome.agentRepair !== "verified")
    || outcome.copies.some((entry) => ["failed", "unknown", "not-run"].includes(entry.result))
    || ["blocked", "failed", "not-run"].includes(outcome.store.result)
    || outcome.projects.some((entry) => ["failed", "not-run"].includes(entry.result));
  return failed ? 1 : 0;
}

function projectNotRun(project: PlannedProject, reason: string): ProjectResult {
  return { project, result: "not-run", changedFiles: [], createdFiles: [], removedFiles: [], reason, nextStep: null };
}

/** A signal that came during one long step is handled here, before the next step starts. */
function afterSignals(): Promise<void> {
  return new Promise((resolve) => { setTimeout(resolve, 0); });
}
