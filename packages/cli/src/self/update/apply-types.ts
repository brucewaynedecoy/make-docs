import type { ManagedFileConflictResolutions } from "../../types";
import type { SchemaTenSummary } from "../../store/schema-ten-conversion";
import type { PlannedCopy } from "./copies";
import type { StoreBlocker, UpdatePlan } from "./plan";
import type { NextStep, PlannedProject } from "./projects";

/**
 * The contract between the parts of the apply step of `make-docs update` (W38 R0 P2 and P3).
 * The command runs the parts in this order: copies, Store, projects. Each part checks the real
 * state again right before it writes, returns data, and writes no text.
 */

/** The plan that the person saw and answered Yes to. A part never does work that is not in it. */
export interface ApprovedPlan {
  readonly plan: UpdatePlan;
  readonly storeRoot: string;
  readonly approvedAt: string;
}

export interface CopyResult {
  copy: PlannedCopy;
  result: "updated" | "current" | "named-only" | "failed" | "unknown" | "not-run";
  /** The version that the copy itself printed after the step. */
  versionNow: string | null;
  reason: string | null;
  nextAction: string | null;
}

export interface StoreResult {
  result: "converted" | "current" | "absent" | "blocked" | "failed" | "not-run";
  schemaVersion: number | null;
  backupPath: string | null;
  /** What the change did, the same facts as in setup. Left out: nothing changed, or the facts are not known. */
  change?: { backupDigest: string | null; converted: SchemaTenSummary | null };
  reason: string | null;
  nextAction: string | null;
}

export interface ProjectResult {
  project: PlannedProject;
  /** `updated`: files and record. `recorded`: only the record. `unchanged`: no work was left. */
  result: "updated" | "recorded" | "unchanged" | "skipped" | "failed" | "not-run";
  /** Paths that changed on the disk, relative to the project root. */
  changedFiles: string[];
  createdFiles: string[];
  removedFiles: string[];
  reason: string | null;
  nextStep: NextStep | null;
  /** What the person commits. Null or left out: nothing, or the project is not in Git. */
  commit?: ProjectCommit | null;
}

/** Every path here starts at the top folder of the repository. */
export interface ProjectCommit {
  repository: string;
  branch: string | null;
  /** Commits that this branch does not have, as last known. */
  behind: number | null;
  files: string[];
  /** Files of `files` that Git does not follow yet, so `git add` comes first. */
  add: string[];
  /** Files of `files` that also hold a change of the person that is not committed. */
  ownText: string[];
  /** Changed files that an ignore rule hides from Git. They are not in `files`. */
  ignored: string[];
}

export interface UpdateOutcome {
  agentRepairBlockers?: Pick<StoreBlocker, "text" | "nextAction">[];
  agentRepair?: "verified" | "failed" | "not-run" | "unconfirmed";
  plan: UpdatePlan;
  copies: CopyResult[];
  store: StoreResult;
  projects: ProjectResult[];
  /** The person stopped the run. The results say what is done. */
  stopped: boolean;
}

/** P2: `apply-copies.ts`. */
export type ApplyCopies = (approved: ApprovedPlan, options: { onResult?: (result: CopyResult) => void; signal?: AbortSignal }) => Promise<CopyResult[]>;
/** P2: `apply-store.ts`. */
export type ApplyStore = (approved: ApprovedPlan, copies: readonly CopyResult[]) => Promise<StoreResult>;
/** P3: `apply-projects.ts`. One project never stops the others. A lost Store stops the rest. */
export type ApplyProjects = (approved: ApprovedPlan, options: { onResult?: (result: ProjectResult) => void; signal?: AbortSignal }) => Promise<ProjectResult[]>;
/** P3: `render-end.ts`. The end screen: done, needs you, restart the agents, commit help. */
export type RenderEnd = (outcome: UpdateOutcome) => string;

/** Choices for the two named groups. Only paths that the screen showed are in it. */
export type ApprovedResolutions = ManagedFileConflictResolutions;
