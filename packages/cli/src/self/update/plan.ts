import { existsSync } from "node:fs";
import path from "node:path";
import { joinNextActions, npmFolderNextAction, projectFolderNextAction } from "../../project-folder-next-action";
import { assignmentRecovery, unverifiedWriterAction } from "../../store/writer-guidance";
import { SCHEMA_ELEVEN_MINIMUM_VERSION, SCHEMA_TEN_MINIMUM_VERSION } from "../../store/database";
import { resolveStoreRoot } from "../../store/paths";
import { withStoreReadCopy, type StoreReadFacts } from "../../store/store-read-copy";
import { readPackageMeta } from "../../utils";
import { displaySelfPackage, SELF_PACKAGE_NAME } from "../install-manager";
import { remoteUpdateInvocation } from "../invocation";
import { planAgentRepair, type AgentRepair } from "./agent-repair";
import type { UnreadableAgentFile } from "./agent-entries";
import { findToolCopies, MINIMUM_NODE_MAJOR, planToolCopies, type AgentEntryProblem, type PlannedCopy } from "./copies";
import { storeFilesWithSecondName } from "./hard-links";
import { localTime, surveyProjects, type NextStep, type PlannedProject, type ProjectGroup, type ProjectSurvey } from "./projects";
import { createSearchScope, type SearchScope } from "./search-scope";
import { markDifference, STORE_CHANGED_STEP } from "./store-identity";
import { copiesOfRecords, nameCopiesWithoutManager, reviewToolRecords, savedTargets, type PlannedToolRecord, type ToolRecordOptions, type ToolRecordReview } from "./tool-records";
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
  agentRepair?: AgentRepair;
  agentEntryProblems: AgentEntryProblem[];
  unreadableAgentFiles: UnreadableAgentFile[];
  store: PlannedStore;
  /** Tool updates that stopped. Their results are saved after the Yes (R-LIFE-14). */
  toolRecords: PlannedToolRecord[];
  projects: PlannedProject[];
  missingFolders: string[];
  disconnectedDrives: ProjectSurvey["disconnectedDrives"];
  unlistedWorktrees: number;
}

export interface PlannedStore {
  root: string;
  /** Which database file this is. After the Yes, it must be the same one (R-UPDATE-20). */
  identity: string | null;
  from: number | null;
  to: number;
  action: "convert" | "current" | "absent";
  /** Why the update cannot run now. Empty when it can. Most reasons are about a change of the Store. */
  blockers: StoreBlocker[];
  /**
   * A stopped setup left its lock, and the Store must change first. Setup and recovery refuse
   * until then. The one Yes passes a lock that is proven dead (R-LIFE-11).
   */
  waitsForChange: boolean;
  /** Tool updates that started and have no saved result. */
  unfinishedToolUpdates: number;
}

export interface StoreBlocker {
  kind: "agent-work" | "setup-running" | "old-copy" | "change-fails" | "tool-update" | "hard-link" | "store-changed";
  text: string;
  nextAction: string;
}

// Released Store readers. Schemas 7 and 8 were intermediate migration steps.
const STORE_READERS = [
  { schema: 11, minimum: SCHEMA_ELEVEN_MINIMUM_VERSION },
  { schema: 10, minimum: SCHEMA_TEN_MINIMUM_VERSION, recovery: "2.2.2" },
  { schema: 9, minimum: "2.1.0", recovery: "2.1.2" },
  { schema: 6, minimum: "2.0.2", recovery: "2.0.9" },
] as const;

export const WORK_GROUPS: readonly ProjectGroup[] = ["update", "already-new", "older-text"];

export interface BuildUpdatePlanOptions {
  /** The folder that the command also checks. Default: the current folder. */
  currentFolder?: string;
  storeRoot?: string;
  /** Where the search for copies looks. A caller can give another scope. */
  scope?: SearchScope;
  runningScript?: string;
  /** How the review of a stopped tool update looks for a package manager that works now. A test can replace it. */
  toolRecords?: ToolRecordOptions;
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
    const search = findToolCopies(scope, { projectFolders: folders, runningScript: options.runningScript ?? process.argv[1], knownCopies: copiesOfRecords(facts) });
    const targets = savedTargets(facts);
    const copies = nameCopiesWithoutManager(scope, planToolCopies(search.copies, packageMeta.version, targets), targets);
    const records = reviewToolRecords(scope, facts, copies, packageMeta.version, options.toolRecords);
    const installed = copies.some((copy) => copy.onPath !== null && copy.owner !== "unknown");
    const plan: UpdatePlan = {
      schemaVersion: 1, version: packageMeta.version,
      invocation: { command: installed ? "make-docs" : remoteUpdateInvocation, installed },
      homes: [...new Set([scope.home, scope.realpath(scope.home) ?? scope.home])], copies, agentEntryProblems: search.entryProblems, unreadableAgentFiles: search.unreadableAgentFiles,
      store: planStore(facts, copies, records, packageMeta.version), toolRecords: records.records,
      ...survey,
    };
    planAgentRepair(plan, scope, folder.store);
    // The step of a stopped machine setup fits the copies of now, so it comes before a step that updates a copy.
    if (hasWork(plan)) plan.store.blockers = [...machineSetupBlockers(plan, facts), ...plan.store.blockers, ...storeLinkBlockers(facts.storeRoot)];
    return plan;
  });
}

/** Each part of the work saves a record in the Store, so a Store file with a second name stops the run. */
function storeLinkBlockers(storeRoot: string): StoreBlocker[] {
  const files = storeFilesWithSecondName(storeRoot);
  return files.length === 0 ? [] : [{
    kind: "hard-link", text: `${files.join(", ")} in the Store folder ${files.length === 1 ? "has" : "have"} a second name in another place (a hard link). A change of the Store would also change the file there.`,
    nextAction: "Close your agent apps. In the Store folder, copy each of these files to a new name, delete the old file, and give the copy the old name. Then run this command again.",
  }];
}

/**
 * A setup of the agent tools that has no result. The Store then refuses a tool record and each
 * project change, and its recovery data must not change form (PRD 38 R-LIFE-16).
 */
function machineSetupBlockers(plan: UpdatePlan, facts: StoreReadFacts): StoreBlocker[] {
  const setup = facts.pendingToolOperations.find((operation) => !operation.operation.startsWith("tool."));
  if (!setup) return [];
  if (setup.liveness !== "dead") {
    return [{ kind: "setup-running", text: setup.liveness === "alive" ? "A setup of the agent tools runs now." : "Make Docs cannot tell if a setup of the agent tools still runs. It started on another computer, or under another user.", nextAction: "Let that setup finish. Then run this command again." }];
  }
  return [{ kind: "setup-running", text: "A setup of the agent tools stopped, and it has no saved result. Nothing can change before that.", nextAction: `${machineSetupStep(plan)} Then run this command again.` }];
}

/** The command that ends a stopped setup of the agent tools. It must be able to open the Store as it is now. */
function machineSetupStep(plan: UpdatePlan): string {
  const first = plan.copies.find((copy) => copy.onPath !== null);
  const onDisk = plan.store.from ?? plan.store.to;
  const reader = STORE_READERS.find(({ minimum }) => (compareVersions(first?.version ?? "", minimum) ?? -1) >= 0);
  if (reader && reader.schema > onDisk) {
    return "Run `make-docs setup` in the folder of one of your projects. It changes the Store and finishes that setup.";
  }
  const repair = "`make-docs setup system` to finish or repair it.";
  if (reader?.schema === onDisk) return `Run ${repair}`;

  const required = STORE_READERS.find(({ schema }) => schema === onDisk);
  if (!required) return "Run `make-docs setup` with the current installed version in a project folder to convert the Store and finish setup.";
  const version = "recovery" in required ? required.recovery : currentReader(plan.version);
  const problem = reader ? "The first copy on PATH is too old for this Store." : "Make Docs cannot verify a compatible copy on PATH.";
  return joinNextActions([problem, installSetupReader(first, version),
    `Verify that \`make-docs --version\` prints ${version}. Then run ${repair}`]);
}

// Setup saves the executable path. A temporary npx copy is not a safe fallback.
function installSetupReader(copy: PlannedCopy | undefined, version: string): string {
  const name = `"${SELF_PACKAGE_NAME}@${version}"`;
  const fallback = `Run \`npm install --global ${name}\` in a separate Node.js 24 or newer installation and put its bin folder first on PATH.`;
  switch (copy?.owner) {
    case "homebrew": return `If Homebrew offers ${version}, run \`brew upgrade make-docs\`. Otherwise use this fallback. ${fallback}`;
    case "volta": return `Run \`volta install ${name}\`.`;
    case "project": return `In the project folder, install ${name} with the project's package manager. If it cannot pin that version, use this fallback. ${fallback}`;
    case "link": return `Leave the source link in place. ${fallback}`;
    case "npm": {
      if (copy.nodeVersion !== null && Number.parseInt(copy.nodeVersion, 10) < MINIMUM_NODE_MAJOR) {
        return `Leave the Node.js ${copy.nodeVersion} installation unchanged. ${fallback}`;
      }
      const command = `npm install --global${copy.prefix === null ? "" : " --prefix ."} ${name}`;
      if (copy.prefix === null) return copy.writable ? `Run \`${command}\`.` : `In a terminal with admin rights, run \`${command}\`.`;
      if (!copy.writable) return npmFolderNextAction(command, "to update this copy.", copy.prefix);
      return `In the npm folder, run \`${command}\`. Npm folder: ${copy.prefix}`;
    }
    case "pnpm":
    case "bun": return `Run \`${copy.owner} add --global ${name}\`.`;
    default: return fallback;
  }
}

// Development builds can already write schema 11 before the release version is bumped.
function currentReader(version: string): string {
  return canOpenNewStore(version) ? version : SCHEMA_ELEVEN_MINIMUM_VERSION;
}

/** True when this version of the tool can open the Store after the change. Null is a copy that does not answer. */
export function canOpenNewStore(version: string | null): boolean {
  return version !== null && (compareVersions(version, SCHEMA_ELEVEN_MINIMUM_VERSION) ?? -1) >= 0;
}

/** R-UPDATE-7: the first copy on PATH, a copy that an agent entry uses, and a copy that the plan updates. */
export function isProtectedCopy(copies: readonly PlannedCopy[], copy: PlannedCopy): boolean {
  return copy.action === "update" || copy.usedBy.length > 0 || copy === copies.find((entry) => entry.onPath !== null);
}

/** Read the Store again right before the first change. It gives what stops the run now. */
export async function readBlockersAgain(plan: UpdatePlan, storeRoot: string): Promise<StoreBlocker[]> {
  return withStoreReadCopy(storeRoot, (facts) => {
    const changed = markDifference(facts, { identity: plan.store.identity, schemaVersion: plan.store.from });
    if (changed !== null) return [{ kind: "store-changed", text: changed, nextAction: STORE_CHANGED_STEP }];
    const now = planStore(facts, plan.copies, { records: [], problems: [] }, plan.version).blockers;
    now.push(...storeLinkBlockers(facts.storeRoot), ...machineSetupBlockers(plan, facts));
    const known = new Set(plan.toolRecords.map((record) => record.operationId));
    if (facts.pendingToolOperations.some((operation) => operation.operation.startsWith("tool.") && !known.has(operation.operationId))) {
      now.push({ kind: "tool-update", text: "Another update or removal of Make Docs started.", nextAction: "Let it finish. Then run this command again." });
    }
    return now;
  });
}

function planStore(facts: StoreReadFacts, copies: readonly PlannedCopy[], records: ToolRecordReview, version: string): PlannedStore {
  const store: PlannedStore = {
    root: facts.storeRoot, identity: facts.identity, from: facts.schemaVersion, to: facts.targetSchemaVersion,
    action: facts.state === "absent" ? "absent" : facts.needsChange ? "convert" : "current", blockers: [],
    waitsForChange: facts.needsChange && facts.locks.some((lock) => lock.liveness === "dead"),
    unfinishedToolUpdates: facts.pendingToolOperations.filter((operation) => operation.operation.startsWith("tool.")).length,
  };
  for (const problem of records.problems) store.blockers.push({ kind: "tool-update", ...problem });
  const nameOf = (match: (checkout: StoreReadFacts["checkouts"][number]) => boolean, fallback: string): string => {
    const checkout = facts.checkouts.find(match);
    return checkout ? checkout.name ?? path.basename(checkout.rootPath) : fallback;
  };
  // A setup that still runs can be a copy that this update replaces, so it also stops a run with only copies.
  const change = store.action === "convert";
  if (change || copies.some((copy) => copy.action === "update")) {
    for (const lock of facts.locks.filter((entry) => !entry.provenDead)) {
      const project = nameOf((checkout) => checkout.rootPath === lock.rootPath, lock.rootPath);
      if (lock.liveness === "dead") {
        const reader = STORE_READERS.find(({ schema }) => schema === store.from);
        const recovery = reader && "recovery" in reader ? reader.recovery : currentReader(version);
        store.blockers.push({
          kind: "setup-running", text: `A setup stopped in ${project}, and its record also names files outside that project.`,
          // Only the version that made the lock, or one of the same age, can repair it before the Store changes.
          nextAction: `Go to the folder of that project, run \`npx -y "${SELF_PACKAGE_NAME}@${recovery}" project state status\`, and do the step that it shows. Then run this command again.`,
        });
        continue;
      }
      store.blockers.push({
        kind: "setup-running", text: lock.liveness === "alive" ? `Setup runs in ${project} (process ${lock.pid}).` : `Make Docs cannot verify the setup process ${lock.pid} in ${project}.`,
        nextAction: lock.liveness === "alive" ? "Let that setup finish. Then run this command again." : unverifiedWriterAction(lock.hostname),
      });
    }
  }
  if (!change) return store;
  const wait = "After settling any running assignments, have the holder release the claim, or wait for it to expire. Then run this command again.";
  for (const claim of facts.liveClaims) {
    store.blockers.push({ kind: "agent-work", text: `An agent holds work in ${nameOf((checkout) => checkout.projectId === claim.projectId, claim.projectId)} until ${localTime(claim.expiresAt)}.`, nextAction: wait });
  }
  for (const assignment of facts.runningAssignments) {
    store.blockers.push({ kind: "agent-work", text: `A factory assignment is recorded as running in ${nameOf((checkout) => checkout.checkoutId === assignment.checkoutId, assignment.projectId)}.`, nextAction: assignmentRecovery(store.from) });
  }
  const firstOnPath = copies.find((copy) => copy.onPath !== null);
  for (const copy of copies) {
    if (copy.action !== "named-only" || canOpenNewStore(copy.version) || !(copy === firstOnPath || copy.usedBy.length > 0)) continue;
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
  return !!plan.agentRepair || plan.copies.some((copy) => copy.action === "update") || plan.store.action === "convert" || plan.toolRecords.length > 0 || plan.projects.some((project) => WORK_GROUPS.includes(project.group));
}

export interface ResolvedStep {
  /** What comes before the command. */
  first: string | null;
  command: string | null;
  text: string;
}

/** Commands that refuse an older Store. Setup can change such a Store, but not while a lock is there. */
const NEEDS_NEW_STORE = /^(?:setup store|project (?:state recover|release|layout)) /;
const AFTER_CHANGE = "This update changes the Store first. Do this step after it.";

/**
 * A next step in the form that this person uses (R-UPDATE-13). Setup from `npx` saves a
 * temporary path in the settings of the agent tools, so a person with no installed copy
 * installs one first.
 */
export function resolveStep(plan: Pick<UpdatePlan, "invocation" | "store">, next: NextStep): ResolvedStep {
  if (next.command === null) return { first: null, command: null, text: next.text };
  const after = plan.store.action === "convert" && (NEEDS_NEW_STORE.test(`${next.command} `) || (plan.store.waitsForChange && next.command.startsWith("setup"))) ? AFTER_CHANGE : null;
  const savesLaunchPath = /^setup(?! store\b)/.test(next.command);
  if (!plan.invocation.installed && savesLaunchPath) {
    return { first: `${after ? `${after} ` : ""}First install Make Docs: npm install --global ${displaySelfPackage("latest")}`, command: `make-docs ${next.command}`, text: next.text };
  }
  return { first: after, command: `${plan.invocation.command} ${next.command}`, text: next.text };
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
    agentEntries: plan.agentEntryProblems.map((entry) => ({
      agent: entry.agent, file: entry.file, launch: entry.launch, problem: entry.problem,
      reviewReason: entry.reviewReason, replacement: plan.agentRepair?.file === entry.file ? plan.agentRepair.replacement : undefined,
    })),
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
    projectsWithOlderSkills: plan.projects.filter((project) => project.olderSkills).length,
    missingFolders: plan.missingFolders.length,
    disconnectedDrives: plan.disconnectedDrives.length,
    worktrees: plan.unlistedWorktrees,
    drives: plan.disconnectedDrives.map((entry) => ({ drive: entry.drive, projects: entry.folders.length })),
  };
}
