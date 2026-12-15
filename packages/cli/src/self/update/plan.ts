import { existsSync } from "node:fs";
import path from "node:path";
import { projectFolderNextAction } from "../../project-folder-next-action";
import { resolveStoreRoot } from "../../store/paths";
import { withStoreReadCopy, type StoreReadFacts } from "../../store/store-read-copy";
import { readPackageMeta } from "../../utils";
import { SELF_PACKAGE_NAME } from "../install-manager";
import type { UnreadableAgentFile } from "./agent-entries";
import { findToolCopies, planToolCopies, type AgentEntryProblem, type PlannedCopy } from "./copies";
import { localTime, surveyProjects, type NextStep, type PlannedProject, type ProjectGroup, type ProjectSurvey } from "./projects";
import { createSearchScope, type SearchScope } from "./search-scope";
import { compareVersions } from "./version";

/**
 * The plan of `make-docs update` for a whole computer, as data (W38 R0 P1; PRD 39 R-UPDATE-1
 * to R-UPDATE-3). Building it reads everything and changes nothing. The text of the plan is in
 * `render.ts`. A later apply step takes this data and checks each part again before a write.
 */
export interface UpdatePlan {
  schemaVersion: 1;
  /** The exact version that the plan installs. */
  version: string;
  /** How this person starts Make Docs in a printed command. */
  invocation: { command: string; installed: boolean };
  /** The home folder as the environment spells it, and its real path. */
  homes: string[];
  copies: PlannedCopy[];
  agentEntryProblems: AgentEntryProblem[];
  unreadableAgentFiles: UnreadableAgentFile[];
  store: PlannedStore;
  projects: PlannedProject[];
  missingFolders: string[];
  disconnectedDrives: ProjectSurvey["disconnectedDrives"];
  unlistedWorktrees: number;
}

export interface PlannedStore {
  root: string;
  from: number | null;
  to: number;
  action: "convert" | "current" | "absent";
  /** Why the Store cannot change now. Empty when it can, or when it needs no change. */
  blockers: StoreBlocker[];
  /** A stopped setup left its lock, and the Store must change first. Setup and recovery refuse until then. */
  waitsForChange: boolean;
  /** Tool updates that started and have no saved result. */
  unfinishedToolUpdates: number;
}

export interface StoreBlocker {
  kind: "agent-work" | "setup-running" | "old-copy" | "change-fails";
  text: string;
  nextAction: string;
}

/** The first version that can open Store schema 10. */
const STORE_TEN_VERSION = "2.2.0";
export const WORK_GROUPS: readonly ProjectGroup[] = ["update", "already-new", "older-text"];

export interface BuildUpdatePlanOptions {
  /** The folder that the command also checks. Default: the current folder. */
  currentFolder?: string;
  storeRoot?: string;
  /** Where the search for copies looks. A caller can give another scope. */
  scope?: SearchScope;
  runningScript?: string;
}

export async function buildUpdatePlan(options: BuildUpdatePlanOptions = {}): Promise<UpdatePlan> {
  // A search limit that cannot be used stops here, before anything is read.
  const scope = options.scope ?? createSearchScope();
  const packageMeta = readPackageMeta();
  const currentFolder = path.resolve(options.currentFolder ?? process.cwd());
  return withStoreReadCopy(resolveStoreRoot({ storeRoot: options.storeRoot }), async (facts, folder) => {
    const survey: ProjectSurvey = facts.changeProblem === null
      ? await surveyProjects(facts, { currentFolder, packageMeta, privateFolder: folder.git })
      : { projects: [], missingFolders: [], disconnectedDrives: [], unlistedWorktrees: 0 };
    const folders = [...new Set([currentFolder, ...facts.checkouts.map((checkout) => checkout.rootPath)])].filter((folder) => existsSync(folder));
    const search = findToolCopies(scope, { projectFolders: folders, runningScript: options.runningScript ?? process.argv[1] });
    const copies = planToolCopies(search.copies, packageMeta.version);
    const installed = copies.some((copy) => copy.onPath !== null && copy.owner !== "unknown");
    return {
      schemaVersion: 1, version: packageMeta.version,
      invocation: { command: installed ? "make-docs" : `npx -y ${SELF_PACKAGE_NAME}@latest`, installed },
      homes: [...new Set([scope.home, scope.realpath(scope.home) ?? scope.home])], copies, agentEntryProblems: search.entryProblems, unreadableAgentFiles: search.unreadableAgentFiles,
      store: planStore(facts, copies),
      ...survey,
    };
  });
}

function planStore(facts: StoreReadFacts, copies: readonly PlannedCopy[]): PlannedStore {
  const store: PlannedStore = {
    root: facts.storeRoot, from: facts.schemaVersion, to: facts.targetSchemaVersion,
    action: facts.state === "absent" ? "absent" : facts.needsChange ? "convert" : "current", blockers: [],
    waitsForChange: facts.needsChange && facts.locks.some((lock) => lock.liveness === "dead"),
    unfinishedToolUpdates: facts.pendingToolOperations.filter((operation) => operation.operation.startsWith("tool.")).length,
  };
  if (store.action !== "convert") return store;
  const nameOf = (match: (checkout: StoreReadFacts["checkouts"][number]) => boolean, fallback: string): string => {
    const checkout = facts.checkouts.find(match);
    return checkout ? checkout.name ?? path.basename(checkout.rootPath) : fallback;
  };
  const wait = "Let the agent finish, or close that session. Then run this command again.";
  for (const claim of facts.liveClaims) {
    store.blockers.push({ kind: "agent-work", text: `An agent holds work in ${nameOf((checkout) => checkout.projectId === claim.projectId, claim.projectId)} until ${localTime(claim.expiresAt)}.`, nextAction: wait });
  }
  for (const assignment of facts.runningAssignments) {
    store.blockers.push({ kind: "agent-work", text: `A factory agent works in ${nameOf((checkout) => checkout.checkoutId === assignment.checkoutId, assignment.projectId)} now.`, nextAction: wait });
  }
  for (const lock of facts.locks) {
    // A dead process alone is no proof that its setup ended. The write path must still take the exclusive lock.
    if (lock.liveness === "dead") continue;
    store.blockers.push({
      kind: "setup-running", text: `Setup ${lock.liveness === "alive" ? "runs" : "can still run"} in ${nameOf((checkout) => checkout.rootPath === lock.rootPath, lock.rootPath)} (process ${lock.pid}).`,
      nextAction: "Let that setup finish. Then run this command again.",
    });
  }
  const firstOnPath = copies.find((copy) => copy.onPath !== null);
  for (const copy of copies) {
    const opensNewStore = copy.version !== null && (compareVersions(copy.version, STORE_TEN_VERSION) ?? -1) >= 0;
    if (copy.action !== "named-only" || opensNewStore || !(copy === firstOnPath || copy.usedBy.length > 0)) continue;
    store.blockers.push({
      kind: "old-copy", text: `${copy.path} cannot open the new Store, and ${copy.usedBy.length > 0 ? `${copy.usedBy.join(" and ")} ${copy.usedBy.length === 1 ? "uses" : "use"} it` : "it is the first copy on PATH"}. ${copy.reason}`,
      nextAction: copy.nextAction ?? "Update that copy first.",
    });
  }
  if (facts.changeProblem !== null) {
    store.blockers.push({ kind: "change-fails", text: `The change of the Store does not work on a test copy: ${facts.changeProblem}`, nextAction: "Keep this output, and report it to the Make Docs maintainers. Your Store did not change." });
  }
  return store;
}

/** Work that one Yes can approve. A project that needs the person or that is busy is not such work. */
export function hasWork(plan: UpdatePlan): boolean {
  return plan.copies.some((copy) => copy.action === "update") || plan.store.action === "convert" || plan.projects.some((project) => WORK_GROUPS.includes(project.group));
}

export interface ResolvedStep {
  /** What comes before the command. */
  first: string | null;
  command: string | null;
  text: string;
}

/** Commands that refuse an older Store. Setup can change such a Store, but not while a lock is there. */
const NEEDS_NEW_STORE = /^(?:setup store|project (?:state recover|release|layout)) /;
const WAIT = "This computer first needs the next step of the new version: the change of the Store. Nothing is lost, and you do not have to repair anything now.";

/**
 * A next step in the form that this person uses (R-UPDATE-13). Setup from `npx` saves a
 * temporary path in the settings of the agent tools, so a person with no installed copy
 * installs one first.
 */
export function resolveStep(plan: Pick<UpdatePlan, "invocation" | "store">, next: NextStep): ResolvedStep {
  if (next.command === null) return { first: null, command: null, text: next.text };
  if (plan.store.action === "convert" && (NEEDS_NEW_STORE.test(`${next.command} `) || (plan.store.waitsForChange && next.command.startsWith("setup")))) return { first: null, command: null, text: WAIT };
  const savesLaunchPath = /^setup(?! store\b)/.test(next.command);
  if (!plan.invocation.installed && savesLaunchPath) {
    return { first: `First install Make Docs: npm install --global ${SELF_PACKAGE_NAME}@latest`, command: `make-docs ${next.command}`, text: next.text };
  }
  return { first: null, command: `${plan.invocation.command} ${next.command}`, text: next.text };
}

export type UpdateStatus = "planned" | "approval-required" | "complete" | "blocked";

export function planStatus(plan: UpdatePlan, dryRun: boolean): UpdateStatus {
  return plan.store.blockers.length > 0 ? "blocked" : dryRun ? "planned" : hasWork(plan) ? "approval-required" : "complete";
}

/** R-SETUP-CLI-45: 0 done or looked, 1 blocked, 2 a person must approve. */
export function planExitCode(status: UpdateStatus): 0 | 1 | 2 {
  return status === "blocked" ? 1 : status === "approval-required" ? 2 : 0;
}

/** The one JSON object of `update --json` (R-SETUP-CLI-45). */
export function planToJson(plan: UpdatePlan, dryRun: boolean): Record<string, unknown> {
  return {
    schemaVersion: 1,
    operation: "update",
    version: plan.version,
    status: planStatus(plan, dryRun),
    tools: plan.copies.map((copy) => ({
      path: copy.path, packageRoot: copy.packageRoot, manager: copy.owner, foundIn: copy.label, from: copy.version, to: copy.target,
      nodeVersion: copy.nodeVersion, firstOnPath: copy === plan.copies.find((entry) => entry.onPath !== null), onPath: copy.onPath !== null, usedBy: copy.usedBy,
      result: copy.action, reason: copy.reason, nextAction: copy.nextAction,
    })),
    agentEntries: plan.agentEntryProblems.map((entry) => ({ agent: entry.agent, file: entry.file, launch: entry.launch, problem: entry.problem })),
    unreadableAgentFiles: plan.unreadableAgentFiles,
    store: {
      path: plan.store.root, from: plan.store.from, to: plan.store.action === "absent" ? null : plan.store.to,
      result: plan.store.blockers.length > 0 ? "blocked" : plan.store.action, blockers: plan.store.blockers, unfinishedToolUpdates: plan.store.unfinishedToolUpdates,
    },
    projects: plan.projects.map((project) => {
      const next = project.nextStep ? resolveStep(plan, project.nextStep) : null;
      return {
        name: project.name, projectId: project.projectId, checkoutId: project.checkoutId, root: project.root, group: project.group, files: project.files,
        reasonCode: project.reasonCode, reason: project.reason, reasonPaths: project.reasonPaths,
        nextAction: next === null ? null : next.command === null ? next.text : `${next.first ? `${next.first}\n` : ""}${projectFolderNextAction(next.command, next.text, project.root)}`,
        branch: project.git?.branch ?? null, commitsBehindLastKnown: project.git?.behind ?? null, linkedWorktree: project.git?.linkedWorktree ?? false, otherUncommittedWork: project.otherWork,
      };
    }),
    missingFolders: plan.missingFolders.length,
    disconnectedDrives: plan.disconnectedDrives.length,
    worktrees: plan.unlistedWorktrees,
    drives: plan.disconnectedDrives.map((entry) => ({ drive: entry.drive, projects: entry.folders.length })),
  };
}
