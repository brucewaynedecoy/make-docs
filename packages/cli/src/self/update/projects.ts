import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import "../../store/layout-state";
import { classifyCompatibilityState, scopeCompatibilityToInstallPlan, type CompatibilityClassification } from "../../compatibility";
import { planInstall, validatePlannedInstallationLedger } from "../../install";
import { parseManagedBlock } from "../../managed-block";
import { getManifestFileHash, loadManifest } from "../../manifest";
import { classifyInstalledAssets, isWrongSkillExposure, type InstalledAssetClassification } from "../../operations/installed-assets";
import { platform } from "../../platform";
import { unverifiedWriterAction } from "../../store/writer-guidance";
import { cloneSelections } from "../../profile";
import { resolveResourceSelection } from "../../resource-selection";
import { prepareSetupProjectRecoveryReview } from "../../setup-project-recovery";
import { readDeclarativeProjectId, readInstallationStatus } from "../../store/installation-state";
import { previewLegacyInstallationState } from "../../store/legacy-installation";
import { resolveStoreRoot } from "../../store/paths";
import { readDeclaredProjectName } from "../../store/project-register";
import type { StoreReadCheckout, StoreReadFacts } from "../../store/store-read-copy";
import type { InstallManifest, InstallPlan, ManagedFileConflictResolutions, PackageMeta } from "../../types";
import { detectPreV2Install } from "../pre-v2";
import { hasSecondName } from "./hard-links";
import { hasOlderSkills } from "./older-skills";
import { compareVersions } from "./version";
import { GitReader, type GitRepository, type GitState } from "./git-state";

/**
 * Put each project of this computer in one group (W38 R0 P1; PRD 39 R-UPDATE-8, PRD 18
 * R-UPGRADE-CLASS-15 to R-UPGRADE-CLASS-17).
 *
 * The module only reads. It must run inside `withStoreReadCopy`, so every Store read of the
 * shared planner and classifier opens the private copy. The plan of a project comes from
 * `planInstall`, the function that setup uses, so setup and update cannot disagree.
 */
export type ProjectGroup =
  /** Files change. Nothing in the project needs a person. */
  | "update"
  /** The files are already new. Only the record of this computer changes. */
  | "already-new"
  /** Files with older Make Docs text that Git has committed. */
  | "older-text"
  | "done"
  /** An agent or a setup works in it now. */
  | "busy"
  | "needs-you";

export type ProjectReasonCode =
  | "agent-work" | "setup-running"
  | "foreign-claim" | "unfinished-operation" | "dead-lock" | "no-record" | "newer-project" | "not-in-store" | "before-version-2" | "unreadable"
  | "unfinished-merge" | "file-conflict" | "git-unreadable" | "pull-first" | "linked-worktree"
  | "unsafe-path" | "hard-link" | "edited" | "older-text-not-committed" | "missing-file" | "unverified-record" | "no-file-record" | "broken-markers"
  | "skill-files" | "resource-choice" | "conflict";

/** What happens to one file. `record`: only its record changes. `replace`: new text over older Make Docs text. */
export type FileChangeKind = "update" | "create" | "remove" | "record" | "replace";

export interface ProjectFileChange {
  path: string;
  change: FileChangeKind;
  /** The hash of the managed text that the plan saw. Null: there is no file. A later write checks it again. */
  currentHash: string | null;
  /** The published version that first shipped the older text. Only for `replace`. */
  olderTextVersion?: string;
  /** The Make Docs text that replaces the older text. Only for `replace`, because the person reviews it. */
  newText?: string;
  /** The file also holds text that the person changed and did not commit. */
  ownUncommittedText?: boolean;
}

/** A command or an instruction. `command` has no program name and no folder. */
export interface NextStep {
  command: string | null;
  text: string;
}

export interface PlannedProject {
  name: string;
  projectId: string | null;
  checkoutId: string | null;
  root: string;
  group: ProjectGroup;
  files: ProjectFileChange[];
  reasonCode: ProjectReasonCode | null;
  reason: string | null;
  /** The files that the reason names. */
  reasonPaths: string[];
  nextStep: NextStep | null;
  git: ProjectGitFacts | null;
  /** The person has other uncommitted work in this folder. It stays. */
  otherWork: boolean;
  /** What the plan saw. The write compares it again (PRD 15 R-ROUTER-KEEP-5). Null: the files were not planned. */
  proof: ProjectProof | null;
  /**
   * The files here are from older Skills of Make Docs (R-UPDATE-11). `update` does not change
   * them, so this is only a fact for the person. It never changes the group.
   */
  olderSkills: boolean;
}

export interface ProjectProof {
  /** The hash of the installation record. */
  record: string;
  /** The hash of every byte of each file in the plan, also the text outside the Make Docs block. Null: there is no file. */
  files: Record<string, string | null>;
}

/** What the writer of one project needs. It comes from the same plan that put the project in its group. */
export interface ProjectWrite {
  installPlan: InstallPlan;
  manifest: InstallManifest;
  compatibility: CompatibilityClassification;
  /** For each planned path: how Git knows it. Null: the project is not in Git. */
  git: { state: GitRepository; paths: Map<string, string>; tracked: Set<string>; ignored: Set<string> } | null;
}

export interface ProjectGitFacts {
  repository: string;
  branch: string | null;
  upstream: string | null;
  behind: number | null;
  linkedWorktree: boolean;
}

export interface ProjectSurvey {
  projects: PlannedProject[];
  missingFolders: string[];
  disconnectedDrives: { drive: string; folders: string[] }[];
  /** Linked Git work trees that the Store does not list. */
  unlistedWorktrees: number;
}

/** Everything that decides the group and that is not in the Git state. */
interface Findings {
  changes: ProjectFileChange[];
  problem: Problem | null;
  managedPaths: string[];
  installPlan?: InstallPlan;
  manifest?: InstallManifest;
  items?: readonly InstalledAssetClassification[];
}

interface Problem {
  code: ProjectReasonCode;
  reason: string;
  paths?: string[];
  next: NextStep | null;
}

const step = (command: string, text: string): NextStep => ({ command, text });
const SETUP = step("setup", "to review this project.");
const RECONFIGURE = step("setup reconfigure", "to review each of these files.");
const AGAIN = "Then run update again.";

export async function surveyProjects(facts: StoreReadFacts, options: { currentFolder: string; packageMeta: PackageMeta; privateFolder: string }): Promise<ProjectSurvey> {
  const git = new GitReader(options.privateFolder);
  const survey: ProjectSurvey = { projects: [], missingFolders: [], disconnectedDrives: [], unlistedWorktrees: 0 };
  for (const checkout of facts.checkouts) {
    // Each project is one step, so Ctrl+C works between two projects.
    await yieldToEventLoop();
    const folder = folderState(checkout.rootPath);
    if (folder.state === "missing") survey.missingFolders.push(checkout.rootPath);
    else if (folder.state === "drive") {
      const known = survey.disconnectedDrives.find((entry) => entry.drive === folder.drive);
      if (known) known.folders.push(checkout.rootPath);
      else survey.disconnectedDrives.push({ drive: folder.drive, folders: [checkout.rootPath] });
    } else survey.projects.push((await planListedProject(facts, checkout, folder.state === "unreadable", git, options.packageMeta)).project);
  }
  const current = await planCurrentFolder(facts, survey.projects, options.currentFolder, git);
  if (current) survey.projects.push(current);
  survey.projects.sort((left, right) => left.name.localeCompare(right.name) || left.root.localeCompare(right.root));
  const listed = survey.projects.filter((project) => project.checkoutId !== null).map((project) => realFolder(project.root));
  for (const clone of git.clones()) {
    survey.unlistedWorktrees += clone.linkedWorktrees.map(realFolder).filter((tree) => !listed.some((root) => root === tree || root.startsWith(`${tree}${path.sep}`))).length;
  }
  return survey;
}

/**
 * Plan one project again, right before its write (R-UPDATE-10). It is the same plan as on the
 * screen, from the state of now. Null: the Store does not list this checkout any more.
 */
export async function planProjectAgain(facts: StoreReadFacts, checkoutId: string, options: { packageMeta: PackageMeta; privateFolder: string }): Promise<{ project: PlannedProject; write: ProjectWrite | null } | null> {
  const checkout = facts.checkouts.find((entry) => entry.checkoutId === checkoutId);
  if (!checkout) return null;
  const git = new GitReader(options.privateFolder);
  const folder = folderState(checkout.rootPath);
  const { project, findings } = await planListedProject(facts, checkout, folder.state !== "here", git, options.packageMeta);
  if (folder.state === "missing" || folder.state === "drive") project.reason = folder.state === "drive" ? `The drive ${folder.drive} is not connected any more.` : "The project folder is not there any more.";
  if (project.files.length === 0 || !findings?.installPlan || !findings.manifest) return { project, write: null };
  const state = git.read(project.root);
  const compatibility = scopeCompatibilityToInstallPlan({ classification: await classifyCompatibilityState({ targetDir: project.root }), plan: findings.installPlan, completedRemovalHandoff: false });
  let known: ProjectWrite["git"] = null;
  if (state.kind === "repository") {
    const paths = new Map(project.files.map((file) => [file.path, gitPath(state, project.root, file.path)]));
    known = { state, paths, tracked: git.trackedPaths(state, [...paths.values()]), ignored: git.ignoredPaths(state, [...paths.values()]) };
  }
  return { project, write: { installPlan: findings.installPlan, manifest: findings.manifest, compatibility, git: known } };
}

async function planListedProject(facts: StoreReadFacts, checkout: StoreReadCheckout, unreadable: boolean, git: GitReader, packageMeta: PackageMeta): Promise<{ project: PlannedProject; findings: Findings | null }> {
  const only = (project: PlannedProject): { project: PlannedProject; findings: null } => ({ project, findings: null });
  const base: PlannedProject = {
    name: projectName(checkout.rootPath, checkout.name), projectId: checkout.projectId, checkoutId: checkout.checkoutId, root: checkout.rootPath,
    group: "done", files: [], reasonCode: null, reason: null, reasonPaths: [], nextStep: null, git: null, otherWork: false, proof: null, olderSkills: false,
  };
  if (unreadable) return only(withProblem(base, { code: "unreadable", reason: "Make Docs cannot read this folder.", next: { command: null, text: "Check the folder and its access rights. Then run update again." } }));
  const state = git.read(checkout.rootPath);
  if (state.kind === "repository") {
    base.git = { repository: state.root, branch: state.branch, upstream: state.upstream, behind: state.behind, linkedWorktree: state.linkedWorktree };
  }
  let findings: Findings;
  try {
    const stop = stateProblem(facts, checkout);
    if (stop) return only(stop.group === "busy" ? { ...withProblem(base, stop.problem), group: "busy" } : withProblem(base, stop.problem));
    findings = await planFiles(checkout.rootPath, packageMeta, state, git);
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).replaceAll(resolveStoreRoot(), facts.storeRoot);
    return only(withProblem(base, { code: "unreadable", reason: `Make Docs cannot plan this project: ${message}`, next: step("project state status", "to see its state.") }));
  }
  if (findings.manifest) base.proof = { record: digest(JSON.stringify(findings.manifest)), files: Object.fromEntries(findings.changes.map((change) => [change.path, fileDigest(checkout.rootPath, change.path)])) };
  const project = placeInGroup(base, findings, state, git, facts);
  // A project that needs the person has its own next step first, and the files of a linked work tree come from its branch.
  if (findings.manifest && findings.items && project.group !== "needs-you" && project.group !== "busy" && !project.git?.linkedWorktree) {
    project.olderSkills = await hasOlderSkills(findings.manifest, findings.items);
  }
  return { project, findings };
}

/** The checks that come before any managed file is read. */
function stateProblem(facts: StoreReadFacts, checkout: StoreReadCheckout): { group: "busy" | "needs-you"; problem: Problem } | null {
  const needsYou = (problem: Problem): { group: "needs-you"; problem: Problem } => ({ group: "needs-you", problem });
  const root = checkout.rootPath;
  // The real Store decides here. Every later check sees only its copy.
  if (platform.isPathInside(root, facts.storeRoot)) {
    return needsYou({ code: "unsafe-path", reason: "The Make Docs Store is inside this project folder.", next: { command: null, text: "Move the Store out of this folder, and set MAKE_DOCS_HOME to the new place." } });
  }
  const lock = facts.locks.find((entry) => entry.rootPath === root || platform.comparisonKey(entry.rootPath) === platform.comparisonKey(root));
  if (lock && lock.liveness !== "dead") {
    const sure = lock.liveness === "alive";
    return { group: "busy", problem: { code: "setup-running", reason: sure ? `Setup runs in this project now (process ${lock.pid}).` : `Make Docs cannot tell if setup still runs in this project (process ${lock.pid}).`, next: { command: null, text: sure ? "Let it finish. Then run update again." : unverifiedWriterAction(lock.hostname) } } };
  }
  const status = readInstallationStatus(root);
  if ("pathClaim" in status && status.pathClaim) {
    return needsYou({ code: "foreign-claim", reason: "This folder holds a different project than the Store lists for it.", next: step("project release preview", "to review the change of the Store record.") });
  }
  const pending = "pendingOperation" in status ? status.pendingOperation as { operation_id: string; operation: string; mode?: string } | null : null;
  if (pending) return needsYou(unfinishedOperation(root, pending.operation_id, pending.operation, pending.mode));
  if (lock) return needsYou({ code: "dead-lock", reason: "A setup or an update stopped in this project and left its lock.", next: step("setup store clean", "to remove the old lock.") });
  if (status.status === "ready") return null;
  if (status.status === "unregistered" || status.status === "portable-unregistered") {
    return needsYou({ code: "no-record", reason: "Make Docs is not fully set up here. The Store has no record of its files.", next: SETUP });
  }
  if ("missingLocalInstallationFiles" in status && status.missingLocalInstallationFiles) {
    return needsYou({ code: "missing-file", reason: "The Make Docs files of this project are missing.", paths: [".make-docs/config.yaml"], next: { command: null, text: "Restore .make-docs/config.yaml and the Make Docs files from Git. Then run update again." } });
  }
  return needsYou({ code: "unreadable", reason: "Make Docs cannot read the record of this project.", next: step("project state status", "to see the reason.") });
}

/** The one step that ends an operation that stopped in the middle. */
export function unfinishedOperation(root: string, operationId: string, operation: string, mode: string | undefined): Problem {
  const reason = operation.startsWith("setup") ? "A setup or an update did not finish in this project." : `A Make Docs change did not finish in this project (${operation}).`;
  if (operation === "project.layout.prepare" && mode === "cli") {
    return { code: "unfinished-operation", reason, next: step(`project layout apply ${operationId}`, "to finish it.") };
  }
  // Setup itself refuses while the lock of a stopped setup is there. This command also removes that lock.
  const choice = prepareSetupProjectRecoveryReview(root)?.recommendation;
  if (choice) return { code: "unfinished-operation", reason, next: step(`project state recover ${operationId} --${choice === "resume" ? "resume" : "rollback"}`, choice === "resume" ? "to finish it." : "to undo it.") };
  return { code: "unfinished-operation", reason: `${reason} Files changed after that.`, next: step(`project state recover ${operationId} --rollback --dry-run`, "to see the files that stop the recovery.") };
}

/** Plan the files of one project with the planner of setup, and judge each path (R-UPGRADE-CLASS-16). */
async function planFiles(root: string, packageMeta: PackageMeta, state: GitState, git: GitReader): Promise<Findings> {
  const manifest = loadManifest(root);
  if (!manifest) return { changes: [], managedPaths: [], problem: { code: "no-record", reason: "The Store has no record of the Make Docs files here.", next: SETUP } };
  const items = new Map(classifyInstalledAssets(root, manifest).items.map((item) => [item.path, item]));
  const managedPaths = [...items.keys()].filter((file) => !path.isAbsolute(file));
  const named = [...items.values()].filter((item) => differsFromRecord(item) && (item.knownText === "running" || item.knownText === "published"));
  const findings: Findings = { changes: [], managedPaths, problem: itemProblem(items, manifest), items: [...items.values()] };
  findings.manifest = manifest;
  if (!findings.problem && (compareVersions(manifest.packageVersion, packageMeta.version) ?? 0) > 0) {
    findings.problem = { code: "newer-project", reason: `Make Docs ${manifest.packageVersion} updated this project. That version is newer than this one.`, next: { command: null, text: "Update Make Docs to that version or a newer one." } };
    return findings;
  }
  if (findings.problem) return findings;
  // Setup makes both of these right, and update never writes the project config.
  if (readDeclarativeProjectId(root) === null) {
    findings.problem = { code: "no-record", reason: "The project config has no project ID.", paths: [".make-docs/config.yaml"], next: SETUP };
    return findings;
  }
  const legacy = previewLegacyInstallationState(root);
  if (legacy.sources.length > 0 || legacy.blockers.length > 0) {
    findings.problem = { code: "no-record", reason: "This project also has record files from before version 2.", paths: legacy.sources.map((source) => source.relativePath), next: SETUP };
    return findings;
  }

  const older = named.filter((item) => item.knownText === "published");
  const loose = older.filter((item) => !isCommitted(root, item.path, state, git));
  if (loose.length > 0) {
    findings.problem = { code: "older-text-not-committed", reason: `${fileList(loose)} ${loose.length === 1 ? "has" : "have"} older Make Docs text, and Git does not have the same text committed.`, paths: loose.map((item) => item.path), next: RECONFIGURE };
    return findings;
  }
  const plan = await planProject(root, manifest, packageMeta, Object.fromEntries(named.map((item) => [item.path, "overwrite" as const])));
  findings.installPlan = plan;
  for (const action of plan.actions) {
    const item = items.get(action.relativePath);
    const change = (kind: FileChangeKind): void => {
      findings.changes.push({
        path: action.relativePath, change: kind, currentHash: currentHash(root, action.relativePath),
        ...(kind === "replace" && item?.knownTextVersion ? { olderTextVersion: item.knownTextVersion } : {}),
        ...(kind === "replace" && typeof action.content === "string" ? { newText: parseManagedBlock(action.content).body ?? action.content } : {}),
      });
    };
    const intact = item?.trust === "trusted" && item.integrity === "intact";
    if ((action.type === "update" || action.type === "strip-managed-block") && typeof action.content === "string" && !keepsOwnText(root, action.relativePath, action.content)) {
      findings.problem = { code: "conflict", reason: `Make Docs cannot keep every byte of your own text in ${action.relativePath}.`, paths: [action.relativePath], next: { command: null, text: `Save that file as UTF-8 text. ${AGAIN}` } };
      return findings;
    }
    if (action.type === "noop") { if (item && named.includes(item)) change("record"); continue; }
    if (action.type === "skip") continue;
    if (action.type === "create" && (!item || (item.trust === "untracked" && item.integrity === "missing"))) { change("create"); continue; }
    if (action.type === "update" && item && named.includes(item)) { change("replace"); continue; }
    if (action.type === "update" && intact) { change("update"); continue; }
    if (action.type === "remove-managed" && intact) { change("remove"); continue; }
    if (action.type === "strip-managed-block" && intact) { change("update"); continue; }
    findings.problem = { code: "conflict", reason: conflictReason(plan, action), paths: [action.relativePath], next: RECONFIGURE };
    return findings;
  }
  findings.problem = hardLinkProblem(root, findings.changes);
  if (findings.problem) return findings;
  // Every old file must get its new text. Otherwise guarded commands still refuse after the update.
  const planned = new Set(findings.changes.map((change) => change.path));
  const left = [...items.values()].filter((item) => item.freshness === "stale" && !planned.has(item.path));
  if (left.length > 0) {
    findings.problem = { code: "resource-choice", reason: "Make Docs does not know which local resource files you want in this project.", paths: left.map((item) => item.path), next: step("setup reconfigure", "to choose the local resource files.") };
  }
  return findings;
}

function conflictReason(plan: InstallPlan, action: InstallPlan["actions"][number]): string {
  const file = action.relativePath;
  if (action.type === "create") return `${file} is missing. Review whether to create it again.`;
  const ownership = plan.ownershipItems?.find((item) => item.path === file);
  if (ownership?.classification === "untracked") return `${file} is already here, and Make Docs has no record of it.`;
  if (ownership?.classification === "untrusted") return `Make Docs cannot verify its ownership record for ${file}.`;
  if (action.type === "update" || action.type === "update-conflict") {
    return `The proposed replacement for ${file} needs your review.`;
  }
  return `Make Docs cannot verify that it can safely change ${file}.`;
}

/** The other name of the file can be anywhere, also in another project. A write here would change the text there too. */
export function hardLinkProblem(root: string, changes: readonly ProjectFileChange[]): Problem | null {
  const paths = changes.filter((change) => change.change !== "record" && hasSecondName(path.resolve(root, change.path))).map((change) => ({ path: change.path }));
  if (paths.length === 0) return null;
  const one = paths.length === 1;
  return {
    code: "hard-link", paths: paths.map((entry) => entry.path),
    reason: `${fileList(paths)} ${one ? "has" : "have"} a second name in another place (a hard link). A change here would also change the text there, so Make Docs does not write ${one ? "this file" : "these files"}.`,
    next: { command: null, text: `${one ? "Copy this file" : "Copy each of these files"} to a new name in the same folder. Delete the old file, and give the copy the old name. ${AGAIN}` },
  };
}

function differsFromRecord(item: InstalledAssetClassification): boolean {
  return (item.trust === "trusted" && item.integrity === "edited") || (item.trust === "untracked" && item.integrity === "not-checked");
}

/** One file that a person must look at sends the whole project to the person. */
function itemProblem(items: ReadonlyMap<string, InstalledAssetClassification>, manifest: InstallManifest): Problem | null {
  const isSkill = (item: InstalledAssetClassification): boolean => {
    const file = manifest.files[item.path];
    return manifest.skillFiles.includes(item.path) || Boolean(file && (file.sourceId.startsWith("skill") || file.skillExposure || file.agenticOwnership));
  };
  const find = (test: (item: InstalledAssetClassification) => boolean): InstalledAssetClassification[] => [...items.values()].filter(test);
  const problem = (code: ProjectReasonCode, found: InstalledAssetClassification[], reason: (files: string, one: boolean) => string, next: NextStep): Problem | null =>
    found.length === 0 ? null : { code, reason: reason(fileList(found), found.length === 1), paths: found.map((item) => item.path), next };
  const bad = (item: InstalledAssetClassification): boolean =>
    item.integrity === "unsafe" || item.trust === "untrusted" || ["malformed", "edited"].includes(item.integrity) || (item.trust === "trusted" && item.integrity === "missing") || (item.trust === "untracked" && item.integrity !== "missing");
  const skills = find((item) => isSkill(item) && bad(item));
  const file = (test: (item: InstalledAssetClassification) => boolean): InstalledAssetClassification[] => find((item) => !isSkill(item) && test(item));
  return problem("unsafe-path", find((item) => item.integrity === "unsafe" && !isSkill(item)), (files) => `${files}: a link or an unexpected file is in this place.`, { command: null, text: `Put a plain file there. ${AGAIN}` })
    ?? problem("edited", file((item) => item.integrity === "edited" && item.knownText === "none"), (files, one) => `The Make Docs part of ${files} is not the text that Make Docs wrote${one ? "" : " there"}.`, RECONFIGURE)
    ?? problem("broken-markers", file((item) => item.integrity === "malformed"), (files, one) => `The Make Docs markers in ${files} ${one ? "are" : "are all"} broken.`, { command: null, text: `Repair the markers, or restore the file from Git. ${AGAIN}` })
    ?? problem("missing-file", file((item) => item.trust === "trusted" && item.integrity === "missing"), (files, one) => `${files} ${one ? "is" : "are"} missing.`, step("setup reconfigure", "to review and make the missing files again."))
    ?? problem("unverified-record", file((item) => item.trust === "untrusted"), (files) => `Make Docs cannot prove who wrote ${files}.`, RECONFIGURE)
    ?? problem("no-file-record", file((item) => item.trust === "untracked" && item.integrity !== "missing" && (item.knownText ?? "none") === "none"), (files, one) => `${files} ${one ? "is" : "are"} already here, and Make Docs has no record of ${one ? "it" : "them"}.`, RECONFIGURE)
    ?? problem("skill-files", skills, (files, one) => `${skills.length} Skill ${one ? "file does" : "files do"} not match ${one ? "its" : "their"} record: ${files}.`,
      // Setup keeps an edited Skill file, so the same step would stay. It makes a file that is not there.
      step("setup skills", skills.every((item) => item.integrity === "edited" || isWrongSkillExposure(item)) ? "after you move your own version of each of these files to another place. It puts the Make Docs version back." : "to review the Skills of this project."));
}

/**
 * The same plan as `setup reconfigure --yes` for an installed project. The saved profile, the
 * Skills, and the applied resource choice stay. A resource choice in the project config that
 * setup did not apply yet also waits for setup.
 */
export async function planProject(root: string, manifest: InstallManifest, packageMeta: PackageMeta, resolutions: ManagedFileConflictResolutions): Promise<InstallPlan> {
  const selections = cloneSelections(manifest.selections);
  const resources = resolveResourceSelection({ manifest, targetRoot: root });
  const open = resources.source === "unresolved" || resources.source === "proposed-from-files";
  if (resources.types !== undefined && !open) selections.resourceProjection = resources.types;
  const plan = await planInstall({
    targetDir: root, selections, existingManifest: manifest, packageMeta, managedFileConflictResolutions: resolutions,
    preserveExistingSkills: true, skipPreviousSkillContent: true, resourceSelectionSource: resources.source, ...(open ? { resourceProposal: { types: resources.types, paths: resources.paths } } : {}),
    operation: "setup.reconfigure", allowUnresolvedReview: true,
  });
  validatePlannedInstallationLedger(plan, manifest);
  return plan;
}

function placeInGroup(base: PlannedProject, findings: Findings, state: GitState, git: GitReader, facts: StoreReadFacts): PlannedProject {
  const changes = findings.changes;
  if (!findings.problem && changes.length === 0) return base;
  if (state.kind === "unreadable") return withProblem(base, { code: "git-unreadable", reason: `Make Docs cannot read the Git state of this folder: ${state.reason}`, next: { command: null, text: `${state.next} ${AGAIN}` } });
  const project = { ...base };
  if (state.kind === "repository") {
    const local = (file: string): string => gitPath(state, base.root, file);
    const conflicts = findings.managedPaths.filter((file) => state.changes.get(local(file))?.conflict);
    if (conflicts.length > 0) return withProblem(base, { code: "file-conflict", reason: `${conflicts.join(", ")} ${conflicts.length === 1 ? "is" : "are"} in a Git merge conflict.`, paths: conflicts, next: { command: null, text: `Finish the merge in Git. ${AGAIN}` } });
    if (state.unfinished) return withProblem(base, { code: "unfinished-merge", reason: `A Git ${state.unfinished} is not finished here.`, next: { command: null, text: `Finish or stop the ${state.unfinished} in Git. ${AGAIN}` } });
    const written = changes.filter((change) => change.change !== "record");
    project.files = changes.map((change) => {
      const entry = state.changes.get(local(change.path));
      return change.change !== "record" && entry && (entry.staged || entry.unstaged || entry.untracked) ? { ...change, ownUncommittedText: true } : change;
    });
    const writtenPaths = new Set(written.map((change) => local(change.path)));
    const planned = new Set(changes.map((change) => local(change.path)));
    const ignored = local(".make-docs/backup/");
    project.otherWork = [...state.changes.keys()].some((file) => file.startsWith(local("")) && !file.startsWith(ignored) && !planned.has(file));
    if (findings.problem) return withProblem(project, findings.problem);
    if (state.linkedWorktree && written.length > 0) {
      return withProblem(project, { code: "linked-worktree", reason: "This is a linked Git work tree. Its files come from its branch.", next: { command: null, text: `Update the main folder and commit it. Merge that branch into ${state.branch ?? "the branch of this folder"}. ${AGAIN}` } });
    }
    const upstream = git.changedUpstream(state, [...writtenPaths]);
    if (upstream === null || upstream.length > 0) {
      return withProblem(project, {
        code: "pull-first", reason: upstream === null ? "Git cannot tell if the remote branch changed the same files." : `The remote branch changed the same ${upstream.length === 1 ? "file" : "files"} (last known).`,
        paths: findings.managedPaths.filter((file) => upstream?.includes(local(file))), next: { command: null, text: "Run `git pull` in this folder. Then run update again." },
      });
    }
  } else {
    project.files = changes;
    if (findings.problem) return withProblem(project, findings.problem);
  }
  const claim = facts.liveClaims.find((entry) => entry.projectId === base.projectId);
  const assignment = facts.runningAssignments.find((entry) => entry.checkoutId === base.checkoutId || entry.projectId === base.projectId);
  if (claim || assignment) {
    return { ...withProblem(project, { code: "agent-work", reason: claim ? `An agent holds work here until ${localTime(claim.expiresAt)}.` : "A factory agent works here now.", next: { command: null, text: "Let the agent finish. Then run update again." } }), group: "busy" };
  }
  project.group = changes.some((change) => change.change === "replace") ? "older-text" : changes.every((change) => change.change === "record") ? "already-new" : "update";
  return project;
}

function withProblem(project: PlannedProject, problem: Problem): PlannedProject {
  return { ...project, group: "needs-you", files: [], reasonCode: problem.code, reason: problem.reason, reasonPaths: problem.paths ?? [], nextStep: problem.next };
}

/** R-UPDATE-15: the command looks at the current folder too, and searches no disk. */
async function planCurrentFolder(facts: StoreReadFacts, projects: readonly PlannedProject[], folder: string, git: GitReader): Promise<PlannedProject | null> {
  const root = realFolder(folder);
  if (projects.some((project) => { const listed = realFolder(project.root); return root === listed || root.startsWith(`${listed}${path.sep}`); })) return null;
  // In the home folder, `.make-docs` is the Store and not a project.
  if (realFolder(path.join(root, ".make-docs")) === realFolder(facts.storeRoot)) return null;
  if (![".make-docs/config.yaml", ".make-docs/manifest.json", "docs/.assets"].some((file) => existsSync(path.join(root, file)))) return null;
  const base: PlannedProject = {
    name: projectName(root, null), projectId: null, checkoutId: null, root, group: "needs-you", files: [], reasonCode: null, reason: null, reasonPaths: [], nextStep: null, git: null, otherWork: false, proof: null, olderSkills: false,
  };
  const state = git.read(root);
  if (state.kind === "repository") base.git = { repository: state.root, branch: state.branch, upstream: state.upstream, behind: state.behind, linkedWorktree: state.linkedWorktree };
  try {
    const old = detectPreV2Install({ targetDir: root, classification: await classifyCompatibilityState({ targetDir: root }) });
    if (old.preV2) return withProblem(base, { code: "before-version-2", reason: "This project has an install from before version 2.", next: step("setup", "to back it up and move it.") });
  } catch { /* The next line covers a folder that cannot be classified. */ }
  return withProblem(base, { code: "not-in-store", reason: "This folder has Make Docs files, but the Store on this computer does not list it.", next: step("setup", "to add it.") });
}

function projectName(root: string, registered: string | null): string {
  if (registered) return registered;
  try {
    const declared = readDeclaredProjectName(root);
    if (declared.state === "named") return declared.name;
  } catch { /* A config that cannot be read gives the folder name. */ }
  return path.basename(root);
}

type FolderState = { state: "here" | "missing" | "unreadable" } | { state: "drive"; drive: string };

function folderState(root: string): FolderState {
  try {
    const stat = lstatSync(root, { throwIfNoEntry: false });
    if (stat) return { state: stat.isDirectory() ? "here" : "unreadable" };
  } catch (error) {
    if (!["ENOENT", "ENOTDIR"].includes(String((error as NodeJS.ErrnoException).code))) return { state: "unreadable" };
  }
  const drive = driveOf(root);
  return drive !== null && !existsSync(drive) ? { state: "drive", drive } : { state: "missing" };
}

/** The folder where the drive of this path appears when it is connected, or null for the main drive. */
export function driveOf(root: string, kind: NodeJS.Platform = process.platform): string | null {
  if (kind === "win32") return path.win32.parse(root).root || null;
  const parts = root.split("/").filter(Boolean);
  const place = (count: number): string | null => parts.length >= count ? `/${parts.slice(0, count).join("/")}` : null;
  if (kind === "darwin") return parts[0] === "Volumes" ? place(2) : null;
  if (parts[0] === "mnt") return place(2);
  if (parts[0] === "run" && parts[1] === "media") return place(4);
  if (parts[0] !== "media") return null;
  // A desktop uses /media/<person>/<drive>. Other systems use /media/<drive>.
  const first = place(2);
  return first && existsSync(first) && parts.length > 3 ? place(3) : first;
}

function realFolder(folder: string): string {
  try { return platform.describePath(folder).canonicalPath; } catch { return path.resolve(folder); }
}

function gitPath(repository: GitRepository, projectRoot: string, file: string): string {
  const folder = path.relative(realFolder(repository.root), realFolder(projectRoot)).split(path.sep).join("/");
  return folder ? `${folder}/${file}` : file;
}

/**
 * Every byte outside the Make Docs block stays, also a line end and a missing last line end
 * (R-INSTALL-PLAN-8). The new text comes from decoded text, so a file that is not UTF-8 would change.
 */
function keepsOwnText(root: string, file: string, next: string): boolean {
  if (!/^(?:AGENTS|CLAUDE)\.md$/.test(path.basename(file))) return true;
  // Latin-1 gives one character for each byte, so the comparison is byte for byte.
  const before = parseManagedBlock(readFileSync(path.resolve(root, file)).toString("latin1"));
  if (before.state !== "valid") return true;
  const text = Buffer.from(next, "utf8").toString("latin1");
  const after = parseManagedBlock(text);
  return after.state === "valid" ? after.prefix === before.prefix && after.suffix === before.suffix : text === `${before.prefix}${before.suffix}`;
}

export function digest(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

/** The hash of every byte of a project file, or null when there is no file. */
export function fileDigest(root: string, file: string): string | null {
  const target = path.resolve(root, file);
  return lstatSync(target, { throwIfNoEntry: false })?.isFile() ? digest(readFileSync(target)) : null;
}

function currentHash(root: string, file: string): string | null {
  const target = path.resolve(root, file);
  return existsSync(target) ? getManifestFileHash(file, readFileSync(target, "utf8")) : null;
}

/** R-UPGRADE-CLASS-17: the last commit has the same Make Docs text, and the file has no staged or unstaged change. */
function isCommitted(root: string, file: string, state: GitState, git: GitReader): boolean {
  if (state.kind !== "repository") return false;
  const local = gitPath(state, root, file);
  if (state.changes.has(local)) return false;
  const committed = git.committedText(state, local);
  return committed !== null && getManifestFileHash(file, committed) === currentHash(root, file);
}

function fileList(items: readonly { path: string }[]): string {
  const names = items.slice(0, 3).map((item) => item.path);
  return items.length > 3 ? `${names.join(", ")} and ${items.length - 3} more files` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "";
}

export function localTime(value: string): string {
  const time = new Date(value);
  const two = (part: number): string => String(part).padStart(2, "0");
  const clock = `${two(time.getHours())}:${two(time.getMinutes())}`;
  return time.toDateString() === new Date().toDateString() ? clock : `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())} ${clock}`;
}
