import { resolveResourceSelection } from "./resource-selection";
import { loadMakeDocsConfigOrThrow } from "./config";
import { isDeepStrictEqual } from "node:util";
import { removeInstallationPath, pruneInstallationParents, prepareInstallationRemoval } from "./installation-files";
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { getInstallationProjectId, currentRetiredLayoutOperationIds, readInstallationStatus, pendingLayoutApplyNextAction, preparePlannedFileChange, recordPlannedFileChange, sealInstallationOperation, withInstallationOperation } from "./store/installation-state";
import {
  CONFLICTS_RELATIVE_DIR,
  createManifest,
  getManifestFileHash,
  loadManifest,
  MANIFEST_RELATIVE_PATH,
  RETIRED_PLAYBOOK_CONTRACT_PATH,
  writeManifest,
  validateAndMigrateManifest,
  mintProjectId,
} from "./manifest";
import {
  assertStandardSkillLayout,
  classifyReviewableManagedFileConflictPath,
  createInstallPlan,
  createSkillsOnlyInstallPlan,
} from "./planner";
import { resolveInstallProfile } from "./profile";
import { getHarnessSkillDirectory } from "./skill-paths";
import { homedir } from "node:os";
import { isRetiredTemplateOwnedChildRouterPath } from "./router-paths";
import type { SkillRegistry } from "./skill-registry";
import type {
  ApplyResult,
  InstallManifest,
  InstallPlan,
  InstallSelections,
  ManagedFileConflictGroup,
  ManagedFileConflictResolutions,
  PackageMeta,
  PlannedAction,
  ReviewableManagedFileConflict,
  SystemAssetMaterializationMode,
} from "./types";
import {
  assertManagedPathHasNoSymlinks,
  ensureParentDir,
  readPackageMeta,
  relativePathToTarget,
  writeContentFile,
} from "./utils";
import {
  assertLifecyclePlanSnapshotCurrent,
  createLifecycleMutationReceipt,
} from "./lifecycle-plan";
import type { ProjectHarnessIntegrationWritePlan } from "./config";
import { parseDocument } from "yaml";

export async function planInstall(options: {
  targetDir: string;
  selections: InstallSelections;
  existingManifest: InstallManifest | null;
  completedRemovalHandoff?: boolean;
  packageMeta?: PackageMeta;
  managedFileConflictResolutions?: ManagedFileConflictResolutions;
  /** Internal review only; apply always validates before reserving an operation. */
  allowUnresolvedReview?: boolean;
  resourceSelectionSource?: string;
  resourceProposal?: {types: import("./types").ProjectResourceType[] | undefined; paths: string[]};
  systemAssetMaterializationMode?: SystemAssetMaterializationMode;
  skillRegistry?: SkillRegistry;
  preserveExistingSkills?: boolean;
  /** Do not resolve earlier Skill bodies. A Skill source can be on the network. */
  skipPreviousSkillContent?: boolean;
  operation?: "setup" | "setup.reconfigure" | "setup.sync";
  adopt?: boolean;
}): Promise<InstallPlan> {
  const packageMeta = options.packageMeta ?? readPackageMeta();
  const configured = loadMakeDocsConfigOrThrow(options.targetDir).config.resourceProjection;
  const selection = resolveResourceSelection({configured, manifest: options.existingManifest, targetRoot: options.targetDir});
  const resourcesSource = options.resourceSelectionSource ?? (options.selections.resourceProjection !== undefined && JSON.stringify(selection.types) !== JSON.stringify(options.selections.resourceProjection) ? "flag" : selection.source);
  const resourceProposal = options.resourceProposal ?? (["unresolved", "proposed-from-files"].includes(resourcesSource) ? {types: selection.types, paths: selection.paths} : undefined);
  const profile = resolveInstallProfile(options.selections);

  const plan = await createInstallPlan({
    targetDir: options.targetDir,
    packageMeta,
    profile,
    existingManifest: options.existingManifest,
    completedRemovalHandoff: options.completedRemovalHandoff,
    allowResourceRemoval: resourcesSource === "flag" || resourcesSource === "config",
    // An explicit legacy snapshot request retains its per-file review workflow.
    preserveResourcePaths: options.systemAssetMaterializationMode === "full-snapshot" ? undefined : resourceProposal?.paths,
    managedFileConflictResolutions: options.managedFileConflictResolutions,
    systemAssetMaterializationMode: options.systemAssetMaterializationMode ?? (options.resourceSelectionSource === "unset" && options.selections.resourceProjection === undefined ? "provider-backed" : undefined),
    skillRegistry: options.skillRegistry,
    preserveExistingSkills: options.preserveExistingSkills,
    skipPreviousSkillContent: options.skipPreviousSkillContent,
    operation: options.operation,
    adopt: options.adopt,
  });
  plan.resourceProposal = resourceProposal ? {...resourceProposal,nextAction:"Choose --project-resources <types|none> explicitly. Existing bodies are kept; physical presence is not ownership proof."} : undefined;
  plan.resourcesSource = resourcesSource;
  if (plan.resourcesSource === "unset") plan.resourcesSource = "unresolved";
  const appliedResources = options.existingManifest ? resolveResourceSelection({manifest: options.existingManifest}).types : undefined;
  if (plan.resourcesSource === "config" && options.existingManifest && appliedResources !== undefined && JSON.stringify(configured) !== JSON.stringify(appliedResources)) plan.resourcesPending = {applied: appliedResources, desired: options.selections.resourceProjection ?? [], removals: plan.actions.filter(action => action.type === "remove-managed" && action.sourceId?.startsWith("resource:")).map(action => action.relativePath)};
  if (!options.allowUnresolvedReview) validatePlannedInstallationLedger(plan, options.existingManifest);
  return plan;
}

export async function planSkillsOnlyInstall(options: {
  targetDir: string;
  selections: InstallSelections;
  existingManifest: InstallManifest | null;
  remove: boolean;
  reviewedSkillAdoption?: boolean;
  packageMeta?: PackageMeta;
  skillRegistry?: SkillRegistry;
}): Promise<InstallPlan> {
  const packageMeta = options.packageMeta ?? readPackageMeta();
  const profile = resolveInstallProfile(options.selections);

  return createSkillsOnlyInstallPlan({
    targetDir: options.targetDir,
    packageMeta,
    profile,
    existingManifest: options.existingManifest,
    remove: options.remove,
    reviewedSkillAdoption: options.reviewedSkillAdoption,
    skillRegistry: options.skillRegistry,
  });
}

export function findReviewableManagedFileConflicts(
  plan: InstallPlan,
  options: {includeKeptOwnership?: boolean} = {},
): ReviewableManagedFileConflict[] {
  return plan.actions
    .flatMap((action) => {
      if (
        (action.type !== "skip-conflict" && !(options.includeKeptOwnership && plan.ownershipItems?.some(item => item.path === action.relativePath && item.classification === "project-owned" && item.disposition === null))) ||
        action.content === undefined ||
        !action.reason
      ) {
        return [];
      }

      const classification = classifyReviewableManagedFileConflictPath(action.relativePath);
      if (!classification || !action.sourceId) {
        return [];
      }

      return [
        {
          relativePath: action.relativePath,
          group: classification.group,
          sourceId: action.sourceId,
          reason: action.reason,
          ...(classification.instructionKind
            ? { instructionKind: classification.instructionKind }
            : {}),
          ...(classification.scope ? { scope: classification.scope } : {}),
        },
      ];
    })
    .sort(compareReviewableManagedFileConflicts);
}

/** Validate without publishing a pending ledger or reserving installation identity. */
export function validatePlannedInstallationLedger(plan: InstallPlan, existingManifest: InstallManifest | null): void {
  const files = { ...existingManifest?.files };
  const skills = new Set(existingManifest?.skillFiles ?? []);
  const desiredSkills = new Set(plan.desiredSkillFiles);
  for (const action of plan.actions) {
    if (["remove-managed", "strip-managed-block", "update-conflict"].includes(action.type)) { delete files[action.relativePath]; skills.delete(action.relativePath); }
    else if (["create", "update", "generate", "noop"].includes(action.type) && plan.desiredFiles[action.relativePath]) {
      files[action.relativePath] = plan.desiredFiles[action.relativePath];
      if (desiredSkills.has(action.relativePath)) skills.add(action.relativePath);
    }
  }
  if (!plan.routerOwnership || !plan.resourceProjection) throw new Error("Planned installation has no coherent ownership pair.");
  try {
    validateAndMigrateManifest(createManifest({name: plan.packageName, version: plan.packageVersion}, plan.profile, files, [...skills], plan.systemAssetMaterialization, existingManifest?.projectId ?? mintProjectId(), plan.routerOwnership, plan.resourceProjection), "Planned installation ledger");
  } catch (error) {
    throw new Error(`The plan cannot preserve a coherent ownership pair: ${(error instanceof Error ? error.message : String(error)).replace(/\. Fix or remove[\s\S]*$/, "")}. Nothing was changed. Review the named path and choose explicit adoption where supported.`);
  }
}

export function applyInstallPlan(options: {
  targetDir: string;
  plan: InstallPlan;
  existingManifest: InstallManifest | null;
  projectHarnessConfig?: ProjectHarnessIntegrationWritePlan;
}): ApplyResult {
  if (!isDeepStrictEqual(loadManifest(options.targetDir), options.existingManifest)) throw new Error("Installation state changed after plan review. Create and review a fresh plan before writing.");
  if (options.plan.classificationSnapshot) assertLifecyclePlanSnapshotCurrent(options.targetDir, options.plan.classificationSnapshot);
  if ((options.plan.stops?.length ?? 0) > 0) {
    throw new Error(
      `Cannot apply install plan because ownership or managed-block evidence is not trusted: ${options.plan.stops!.join(", ")}.`,
    );
  }
  validatePlannedInstallationLedger(options.plan, options.existingManifest);
  const unresolvedItems = options.plan.ownershipItems?.filter(item => item.disposition === null && item.classification !== "project-owned") ?? [];
  if (unresolvedItems.length) throw new Error(`Ownership needs a per-path choice before any change: ${unresolvedItems.map(item => item.path).join(", ")}.`);
  const unresolvedConflicts = findReviewableManagedFileConflicts(options.plan);
  if (unresolvedConflicts.length > 0) {
    const paths = unresolvedConflicts.map((conflict) => conflict.relativePath).join(", ");
    throw new Error(`Cannot apply install plan with unresolved managed-file conflicts: ${paths}.`);
  }

  return applyInstallPlanInternal({
    ...options,
    trackSkillFilesInManifestFiles: true,
  });
}

export function applySkillsOnlyInstallPlan(options: {
  targetDir: string;
  plan: InstallPlan;
  existingManifest: InstallManifest | null;
}): ApplyResult {
  return applyInstallPlanInternal({
    ...options,
    trackSkillFilesInManifestFiles: false,
  });
}

function applyInstallPlanInternal(options: {
  targetDir: string;
  plan: InstallPlan;
  existingManifest: InstallManifest | null;
  trackSkillFilesInManifestFiles: boolean;
  projectHarnessConfig?: ProjectHarnessIntegrationWritePlan;
}): ApplyResult {
  const { targetDir, existingManifest } = options;
  const plan = options.plan;
  if (plan.desiredSkillFiles.length > 0) assertStandardSkillLayout(existingManifest, targetDir, plan.profile.selections);
  if (plan.actions.some((action) => action.type === "remove-managed" &&
      action.relativePath === RETIRED_PLAYBOOK_CONTRACT_PATH)) {
    throw new Error("Retired Playbook contract removal requires reviewed migration checkpoint 11.");
  }
  const p4ProjectionSelected = plan.profile.selections.resourceProjection !== undefined;
  if (p4ProjectionSelected) {
    assertManagedPathHasNoSymlinks(targetDir, MANIFEST_RELATIVE_PATH);
    for (const action of plan.actions) {
      if (isP4ProjectionAction(action)) {
        assertManagedPathHasNoSymlinks(targetDir, action.relativePath);
      }
    }
  }
  for (const action of plan.actions) {
    if (!plan.desiredSkillFiles.includes(action.relativePath) && !existingManifest?.skillFiles.includes(action.relativePath) && !action.skillExposure && !action.sourceId?.startsWith("skill:") && !action.agenticOwnership) assertManagedPathHasNoSymlinks(targetDir, action.relativePath);
  }
  if (plan.classificationSnapshot) {
    assertLifecyclePlanSnapshotCurrent(targetDir, plan.classificationSnapshot);
  }
  if (options.projectHarnessConfig) {
    const reviewedConfig = existsSync(options.projectHarnessConfig.configPath)
      ? readFileSync(options.projectHarnessConfig.configPath, "utf8")
      : null;
    if (reviewedConfig !== options.projectHarnessConfig.beforeContent) {
      throw new Error("Project config changed after review. Create and review a fresh setup plan.");
    }
  }
  if (
    !plan.forceManifestWrite &&
    !options.projectHarnessConfig?.changed &&
    existingManifest &&
    existingManifest.projectId &&
    plan.actions.every((action) => action.type === "noop") &&
    existingManifest.schemaVersion === 4 &&
    JSON.stringify(existingManifest.selections) === JSON.stringify(plan.profile.selections) &&
    JSON.stringify(existingManifest.routerOwnership ?? null) ===
      JSON.stringify(plan.routerOwnership ?? null) &&
    JSON.stringify(existingManifest.resourceProjection ?? null) ===
      JSON.stringify(plan.resourceProjection ?? null)
  ) {
    const state = readInstallationStatus(targetDir);
    if (state.status !== "ready") {
      const nextAction = pendingLayoutApplyNextAction(targetDir) ?? state.nextAction;
      throw Object.assign(new Error(`Installation cannot report an unchanged result: ${state.status}. ${nextAction}`), {nextAction});
    }
    if (!isDeepStrictEqual(loadManifest(targetDir), existingManifest)) throw new Error("Installation state changed after plan review. Create and review a fresh plan before writing.");
    return {
      manifest: existingManifest,
      appliedActions: plan.actions,
      conflictFiles: [],
      mutationApplied: false,
    };
  }
  return withInstallationOperation(targetDir, options.trackSkillFilesInManifestFiles ? plan.operation ?? "setup" : "setup.skills", () => {
    const projectId = getInstallationProjectId(targetDir);
    if (options.projectHarnessConfig) {
      const currentConfig = existsSync(options.projectHarnessConfig.configPath)
        ? readFileSync(options.projectHarnessConfig.configPath, "utf8")
        : null;
      const expectedConfig = addDeclarativeProjectId(options.projectHarnessConfig.beforeContent ?? "", projectId);
      if (currentConfig !== expectedConfig) {
        throw new Error("Project config changed after review. Create and review a fresh setup plan.");
      }
    }
    const currentManifest = loadManifest(targetDir);
    if (!isDeepStrictEqual(currentManifest, existingManifest)) {
      throw new Error("Installation state changed after plan review. Create and review a fresh plan before writing.");
    }
    if (plan.classificationSnapshot) assertLifecyclePlanSnapshotCurrent(targetDir, plan.classificationSnapshot);
    const nextFiles: Record<string, import("./types").ManifestFileEntry> = {
      ...(existingManifest?.files ?? {}),
    };
    const nextSkillFiles = new Set(existingManifest?.skillFiles ?? []);
    const desiredSkillFiles = new Set(plan.desiredSkillFiles);
    const conflictFiles: string[] = [];

    // Compute final ownership before the first content write so crash recovery
    // can publish the exact reviewed ledger after replaying verified file intents.
    for (const action of plan.actions) {
      const desired = plan.desiredFiles[action.relativePath];
      if (["remove-managed", "strip-managed-block", "update-conflict"].includes(action.type)) delete nextFiles[action.relativePath];
      else if (["create", "update", "generate", "noop"].includes(action.type) && desired) {
        nextFiles[action.relativePath] = action.skillExposure ? { ...desired, skillExposure: action.skillExposure } : desired;
      }
      if (desiredSkillFiles.has(action.relativePath) && ["create", "update", "generate", "noop"].includes(action.type)) nextSkillFiles.add(action.relativePath);
      if (action.type === "remove-managed") nextSkillFiles.delete(action.relativePath);
    }

    // The Store reserves identity before file writes. Configuration carries
    // only this declarative identifier; the installation ledger stays in Store.
    const routerOwnership = plan.routerOwnership ?? existingManifest?.routerOwnership;
    const resourceProjection = plan.resourceProjection ?? existingManifest?.resourceProjection;
    if (!routerOwnership || !resourceProjection) {
      throw new Error(
        "Schema 4 install apply requires router ownership and resource projection proof.",
      );
    }

    const manifest = createManifest(
      {
        name: plan.packageName,
        version: plan.packageVersion,
      },
      plan.profile,
      nextFiles,
      Array.from(nextSkillFiles).sort(),
      options.trackSkillFilesInManifestFiles
        ? plan.systemAssetMaterialization
        : (existingManifest?.systemAssetMaterialization ?? plan.systemAssetMaterialization),
      projectId,
      routerOwnership,
      resourceProjection,
    );
    validateAndMigrateManifest(manifest, "Planned installation ledger");
    writeManifest(targetDir, manifest);
    // Ordinary file plans have a complete intent set before the first apply.
    // Native skill exposure fallback needs runtime evidence, so that path stays
    // unsealed until it finishes and a crash offers rollback rather than guessing.
    const hasExposureMutation = plan.actions.some(action => action.skillExposure && ["create", "update", "generate", "remove-managed"].includes(action.type));
    const projectConfigChanges = prepareProjectHarnessConfigChange(
      targetDir,
      options.projectHarnessConfig,
      projectId,
    );
    if (!hasExposureMutation) {
      const changes = [
        ...plan.actions.flatMap(action => prepareInstallAction(targetDir, plan, action, conflictFiles)),
        ...projectConfigChanges,
      ];
      sealInstallationOperation(targetDir);
      for (const change of changes) change();
    } else {
      for (const action of plan.actions) {
        applyAction({ targetDir, plan, action, nextFiles, conflictFiles,
          stageExposure(entry) {
            nextFiles[action.relativePath] = entry;
            manifest.files = nextFiles;
            writeManifest(targetDir, manifest);
          },
        });
      }
      for (const change of projectConfigChanges) change();
    }
    for (const action of plan.actions) {
      if (action.type === "remove-managed") pruneRemovedManagedPathParents(targetDir, action.relativePath, relativePathToTarget(targetDir, action.relativePath));
    }
    manifest.files = nextFiles;
    const receipt = createLifecycleMutationReceipt({
      operation: plan.operation ?? "setup",
      projectId,
      manifestSchemaVersion: manifest.schemaVersion,
      profileId: manifest.profileId,
      selectedResourceTypes: manifest.selections.resourceProjection ?? [],
      actions: plan.actions,
      committedAt: manifest.updatedAt,
    });
    if (p4ProjectionSelected) {
      assertManagedPathHasNoSymlinks(targetDir, MANIFEST_RELATIVE_PATH);
    }
    writeManifest(targetDir, manifest);

    return {
      manifest,
      appliedActions: plan.actions,
      conflictFiles,
      receipt,
      mutationApplied: true,
      retiredLayoutOperationIds: currentRetiredLayoutOperationIds(targetDir),
    };
  }, { projectId: existingManifest?.projectId });
}

function prepareProjectHarnessConfigChange(
  targetDir: string,
  projectHarnessConfig: ProjectHarnessIntegrationWritePlan | undefined,
  projectId: string,
): Array<() => void> {
  if (!projectHarnessConfig?.changed) return [];
  const content = addDeclarativeProjectId(projectHarnessConfig.content, projectId);
  return [preparePlannedFileChange(
    targetDir,
    ".make-docs/config.yaml",
    { kind: "file", content },
    () => writeContentFile(projectHarnessConfig.configPath, content),
  )];
}

function addDeclarativeProjectId(content: string, projectId: string): string {
  const document = parseDocument(content, { uniqueKeys: true });
  if (document.errors.length > 0) {
    throw new Error("The reviewed project config content is invalid.");
  }
  const current = document.get("projectId");
  if (current !== undefined) {
    if (current !== projectId) throw new Error("The reviewed project config has a conflicting project identity.");
    return content;
  }
  document.set("projectId", projectId);
  return document.toString();
}

function prepareInstallAction(targetDir: string, plan: InstallPlan, action: PlannedAction, conflictFiles: string[]): Array<() => void> {
  const absolute = relativePathToTarget(targetDir, action.relativePath);
  if (["create", "update", "generate", "update-conflict", "strip-managed-block"].includes(action.type)) {
    if (action.content === undefined) throw new Error(`Missing content for ${action.relativePath}.`);
    const writes: Array<() => void> = [];
    if (action.reviewedConflictResolution === "overwrite" && existsSync(absolute)) {
      const content = readFileSync(absolute, "utf8");
      const relative = path.join(CONFLICTS_RELATIVE_DIR, plan.conflictsRunId ?? `adoption-${plan.packageVersion}`, toConflictRelativePath(action.relativePath));
      const exported = path.join(targetDir, relative);
      writes.push(preparePlannedFileChange(targetDir, relative, {kind: "file", content}, () => { writeContentFile(exported, content); conflictFiles.push(exported); }));
    }
    writes.push(preparePlannedFileChange(targetDir, action.relativePath, { kind: "file", content: action.content }, () => writeContentFile(absolute, action.content!)));
    return writes;
  }
  if (action.type === "remove-managed") return prepareInstallationRemoval(targetDir, action.relativePath);
  if (action.type === "skip-conflict" && action.content !== undefined && plan.conflictsRunId) {
    const relative = path.join(CONFLICTS_RELATIVE_DIR, plan.conflictsRunId, toConflictRelativePath(action.relativePath));
    const conflictPath = path.join(targetDir, relative);
    return [preparePlannedFileChange(targetDir, relative, { kind: "file", content: action.content }, () => {
      writeContentFile(conflictPath, action.content!);
      conflictFiles.push(conflictPath);
    })];
  }
  return [];
}

function applyAction(options: {
  targetDir: string;
  plan: InstallPlan;
  action: PlannedAction;
  nextFiles: Record<string, import("./types").ManifestFileEntry>;
  conflictFiles: string[];
  stageExposure: (entry: NonNullable<InstallPlan["desiredFiles"][string]>) => void;
}): void {
  const { targetDir, plan, action, nextFiles, conflictFiles } = options;
  const absolutePath = relativePathToTarget(targetDir, action.relativePath);
  const desiredEntry = plan.desiredFiles[action.relativePath];
  if (
    (
      plan.profile.selections.resourceProjection !== undefined &&
      isP4ProjectionAction(action)
    ) ||
    (
      action.type === "remove-managed" &&
      isRetiredTemplateOwnedChildRouterPath(action.relativePath)
    ) ||
    action.type === "strip-managed-block"
  ) {
    assertManagedPathHasNoSymlinks(targetDir, action.relativePath);
  }

  switch (action.type) {
    case "create":
    case "update":
    case "generate": {
      if (action.skillExposure) {
        if (!desiredEntry) {
          throw new Error(`Missing desired manifest entry for ${action.relativePath}.`);
        }

        nextFiles[action.relativePath] = applySkillExposureAction({
          targetDir,
          action,
          desiredEntry,
          stageExposure: options.stageExposure,
        });
        return;
      }

      if (action.content === undefined || !desiredEntry) {
        throw new Error(`Missing content for ${action.type} action on ${action.relativePath}.`);
      }

      recordPlannedFileChange(targetDir, action.relativePath, { kind: "file", content: action.content }, () => writeContentFile(absolutePath, action.content!));
      nextFiles[action.relativePath] = desiredEntry;
      return;
    }
    case "update-conflict": {
      if (action.content === undefined) {
        throw new Error(`Missing content for ${action.type} action on ${action.relativePath}.`);
      }

      recordPlannedFileChange(targetDir, action.relativePath, { kind: "file", content: action.content }, () => writeContentFile(absolutePath, action.content!));
      delete nextFiles[action.relativePath];
      return;
    }
    case "noop": {
      if (desiredEntry) {
        nextFiles[action.relativePath] = action.skillExposure
          ? {
              ...desiredEntry,
              skillExposure: action.skillExposure,
            }
          : desiredEntry;
      }
      return;
    }
    case "skip": {
      return;
    }
    case "strip-managed-block": {
      if (action.content === undefined) {
        throw new Error(`Missing preserved content for ${action.type} action on ${action.relativePath}.`);
      }
      recordPlannedFileChange(targetDir, action.relativePath, { kind: "file", content: action.content }, () => writeContentFile(absolutePath, action.content!));
      delete nextFiles[action.relativePath];
      return;
    }
    case "remove-managed": {
      if (existsSync(absolutePath)) {
        removeInstallationPath(targetDir, action.relativePath);
      }
      delete nextFiles[action.relativePath];
      return;
    }
    case "skip-conflict": {
      if (action.content !== undefined && plan.conflictsRunId) {
        const conflictPath = path.join(
          targetDir,
          CONFLICTS_RELATIVE_DIR,
          plan.conflictsRunId,
          toConflictRelativePath(action.relativePath),
        );
        recordPlannedFileChange(targetDir, path.relative(targetDir, conflictPath), { kind: "file", content: action.content }, () => writeContentFile(conflictPath, action.content!));
        conflictFiles.push(conflictPath);
      }
      return;
    }
    default: {
      const exhaustiveCheck: never = action.type;
      throw new Error(`Unhandled action type: ${exhaustiveCheck}`);
    }
  }
}

function isP4ProjectionAction(action: PlannedAction): boolean {
  return action.sourceId?.startsWith("router:") === true ||
    action.sourceId?.startsWith("resource:") === true;
}

function applySkillExposureAction(options: {
  targetDir: string;
  action: PlannedAction;
  desiredEntry: NonNullable<InstallPlan["desiredFiles"][string]>;
  stageExposure: (entry: NonNullable<InstallPlan["desiredFiles"][string]>) => void;
}): NonNullable<InstallPlan["desiredFiles"][string]> {
  const { targetDir, action, desiredEntry } = options;
  if (!action.skillExposure || !action.copyMirrorAssets) {
    throw new Error(`Missing skill exposure metadata for ${action.relativePath}.`);
  }

  const absolutePath = relativePathToTarget(targetDir, action.relativePath);
  if (existsSync(absolutePath)) {
    removeInstallationPath(targetDir, action.relativePath);
  }
  ensureParentDir(absolutePath);

  if (process.env.MAKE_DOCS_DISABLE_SKILL_SYMLINKS !== "1") {
    let symlinkFailure: unknown;
    try {
      recordPlannedFileChange(targetDir, action.relativePath, { kind: "symlink", target: action.skillExposure.symlinkTarget }, () => {
        try { symlinkSync(action.skillExposure!.symlinkTarget, absolutePath, "dir"); }
        catch (error) { symlinkFailure = error; throw error; }
      });
      return {
        ...desiredEntry,
        skillExposure: {
          ...action.skillExposure,
          mode: "symlink",
        },
      };
    } catch (error) {
      // Only a failed OS symlink can choose the reviewed copy fallback.
      // Store ownership, lock, and snapshot errors must stop the operation.
      if (error !== symlinkFailure || !["EPERM", "EACCES", "ENOSYS", "ENOTSUP", "EOPNOTSUPP"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
      const fallback = { ...desiredEntry, skillExposure: { ...action.skillExposure, mode: "copy-mirror" as const, fallbackReason: toErrorMessage(error) } };
      options.stageExposure(fallback);
      writeCopyMirror(action.copyMirrorAssets, targetDir);
      return {
        ...desiredEntry,
        skillExposure: {
          ...action.skillExposure,
          mode: "copy-mirror",
          fallbackReason: toErrorMessage(error),
        },
      };
    }
  }

  options.stageExposure({ ...desiredEntry, skillExposure: { ...action.skillExposure, mode: "copy-mirror", fallbackReason: "Symlink creation disabled by MAKE_DOCS_DISABLE_SKILL_SYMLINKS=1." } });
  writeCopyMirror(action.copyMirrorAssets, targetDir);
  return {
    ...desiredEntry,
    skillExposure: {
      ...action.skillExposure,
      mode: "copy-mirror",
      fallbackReason: "Symlink creation disabled by MAKE_DOCS_DISABLE_SKILL_SYMLINKS=1.",
    },
  };
}

function writeCopyMirror(assets: PlannedAction["copyMirrorAssets"], targetDir: string): void {
  if (!assets) {
    return;
  }

  for (const asset of assets) {
    const parents: string[] = [];
    let parent = path.dirname(asset.relativePath);
    while (!existsSync(relativePathToTarget(targetDir,parent)) && parent !== "." && parent !== path.dirname(parent)) {
      parents.unshift(parent);
      parent=path.dirname(parent);
    }
    for (const directory of parents) recordPlannedFileChange(targetDir,directory,{kind:"directory"},()=>mkdirSync(relativePathToTarget(targetDir,directory)));
    recordPlannedFileChange(targetDir, asset.relativePath, { kind: "file", content: asset.content }, () => writeContentFile(relativePathToTarget(targetDir, asset.relativePath), asset.content));
  }
}

function pruneRemovedManagedPathParents(
  targetDir: string,
  relativePath: string,
  absolutePath: string,
): void {
  const boundary = getRemoveManagedPruneBoundary(targetDir, relativePath, absolutePath);
  if (!boundary) {
    return;
  }

  pruneInstallationParents(targetDir, path.dirname(absolutePath), boundary);
}

function getRemoveManagedPruneBoundary(
  targetDir: string,
  relativePath: string,
  absolutePath: string,
): string | null {
  if (relativePath === ".make-docs/scripts/check_path_hygiene.py") return path.join(targetDir, ".make-docs");
  if (!path.isAbsolute(relativePath)) {
    return targetDir;
  }

  return getGlobalSelectedAgenticsPruneBoundary(absolutePath);
}

function getGlobalSelectedAgenticsPruneBoundary(absolutePath: string): string | null {
  const currentRoots = [path.join(homedir(), ".agents/skills"), getHarnessSkillDirectory("codex", "global"), getHarnessSkillDirectory("claude-code", "global")];
  const root = currentRoots.find(root => absolutePath.startsWith(root + path.sep));
  if (root) return path.dirname(root);
  const segments = path.resolve(absolutePath).split(path.sep);
  const agenticsIndex = segments.lastIndexOf("agentics");
  if (agenticsIndex < 1 || segments[agenticsIndex - 1] !== ".make-docs") {
    return null;
  }

  return segments.slice(0, agenticsIndex).join(path.sep) || path.sep;
}

function compareReviewableManagedFileConflicts(
  left: ReviewableManagedFileConflict,
  right: ReviewableManagedFileConflict,
): number {
  const leftGroup = MANAGED_FILE_CONFLICT_GROUP_ORDER[left.group];
  const rightGroup = MANAGED_FILE_CONFLICT_GROUP_ORDER[right.group];

  return leftGroup - rightGroup || left.relativePath.localeCompare(right.relativePath);
}

const MANAGED_FILE_CONFLICT_GROUP_ORDER: Record<ManagedFileConflictGroup, number> = {
  "agent-instructions": 0,
  references: 1,
  templates: 2,
  prompts: 3,
  skills: 4,
  "managed-files": 5,
};

function toConflictRelativePath(relativePath: string): string {
  const segments = relativePath.split(/[/\\]+/).filter(Boolean);
  const safeSegments = segments.filter((segment) => segment !== "." && segment !== "..");

  if (path.isAbsolute(relativePath)) {
    const [first, ...rest] = safeSegments;
    const drive = first?.replace(/:$/, "");
    return path.join("__absolute__", ...(drive ? [drive, ...rest] : rest));
  }

  return path.join(...safeSegments);
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
