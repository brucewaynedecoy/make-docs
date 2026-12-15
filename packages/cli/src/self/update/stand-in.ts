import type { ApplyProjects, ProjectResult, RenderEnd } from "./apply-types";
import { WORK_GROUPS } from "./plan";

/** Until P3 adds `apply-projects.ts` and `render-end.ts`: no project is written, and the end is a plain list. */
export const applyProjects: ApplyProjects = async (approved, options) => approved.plan.projects.filter((project) => WORK_GROUPS.includes(project.group)).map((project): ProjectResult => {
  const result: ProjectResult = { project, result: "not-run", changedFiles: [], createdFiles: [], removedFiles: [], reason: "This build cannot update projects yet.", nextStep: null };
  options.onResult?.(result);
  return result;
});

export const renderEnd: RenderEnd = (outcome) => `${[
  outcome.stopped ? "Stopped." : "The run ended.",
  ...outcome.copies.map((entry) => `  ${entry.copy.path}: ${entry.result} ${entry.versionNow ?? ""} ${entry.reason ?? ""} ${entry.nextAction ?? ""}`.trimEnd()),
  `  Store: ${outcome.store.result} ${outcome.store.reason ?? ""} ${outcome.store.nextAction ?? ""}`.trimEnd(),
  ...outcome.projects.map((entry) => `  ${entry.project.name}: ${entry.result} ${entry.reason ?? ""}`.trimEnd()),
].join("\n")}\n`;
