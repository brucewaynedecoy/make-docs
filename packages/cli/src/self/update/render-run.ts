import type { CopyResult, ProjectResult, StoreResult } from "./apply-types";
import type { PlannedCopy } from "./copies";
import type { UpdatePlan } from "./plan";
import { homePath } from "./render";

/** The lines while the update works (W38 R0 P2; PRD 07 R-SETUP-CLI-43). The end screen is in `render-end.ts`. */
export function renderCopyStart(plan: UpdatePlan, copy: PlannedCopy): string {
  return `  start     ${homePath(plan, copy.path)}   ${copy.version ?? "?"} -> ${copy.target}\n`;
}

export function renderCopyProgress(plan: UpdatePlan, entry: CopyResult): string {
  const word = entry.result === "updated" || entry.result === "current" ? "done" : entry.result === "not-run" ? "not run" : entry.result === "unknown" ? "not known" : "failed";
  return row(word, `${homePath(plan, entry.copy.path)}   ${entry.versionNow ?? "no version"}`, homePath(plan, entry.reason ?? ""));
}

export function renderStoreProgress(plan: UpdatePlan, store: StoreResult): string {
  if (store.result === "converted" || store.result === "current") return row("done", `schema ${plan.store.from} -> ${store.schemaVersion}`, store.backupPath ? `Backup: ${homePath(plan, store.backupPath)}` : "");
  return row(store.result === "failed" ? "failed" : "not run", "The Store did not change.", homePath(plan, store.reason ?? ""));
}

export function renderProjectProgress(entry: ProjectResult, number: number, total: number): string {
  const word = { updated: "done", recorded: "done", unchanged: "done", skipped: "skipped", failed: "failed", "not-run": "not run" }[entry.result];
  return row(word, `${entry.project.name}   (${number} of ${total})`, entry.reason ?? "");
}

export function renderStopping(): string {
  return "\nStopping. The step that runs now ends first.\n";
}

export function renderDeclined(): string {
  return "Nothing changed.\n";
}

/** The end of a run that cannot ask: no terminal, or a known agent. */
export function renderNeedsPerson(plan: UpdatePlan, reason: "agent" | "no-terminal"): string {
  return [
    reason === "agent" ? "An agent started this command, so it shows the plan only. Nothing changed." : "There is no terminal for the question, so this command shows the plan only. Nothing changed.",
    `A person must approve this update. Run \`${plan.invocation.command} update\` in a terminal. \`--yes\` does not approve it.`,
    "",
  ].join("\n");
}

function row(word: string, text: string, detail: string): string {
  return `  ${word.padEnd(9)} ${text}\n${detail ? `            ${detail.split("\n").join("\n            ")}\n` : ""}`;
}
