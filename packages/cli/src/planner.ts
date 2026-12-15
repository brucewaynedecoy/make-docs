import { publishedTextVersion } from "./self/update/published-texts";
import { classifyInstalledAssets, installedAssetTrust, installedAssetMissingProof, installedAssetRecovery } from "./operations/installed-assets";
import { planRetiredPathHelper, RETIRED_PATH_HELPER } from "./retired-path-helper";
import { isDeepStrictEqual } from "node:util";
import { resolveInstallProfile } from "./profile";
import { getRetiredResourceReplacement } from "./retired-resource-paths";
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, statSync } from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import {
  getDesiredAssetsForMaterializationMode,
  getSystemAssetMaterializationPlan,
} from "./catalog";
import { classifyAgenticSkillFileRole } from "./agentic-skill-roles";
import {
  getManifestFileHash,
  getManifestFileHashForSourceSchema,
  hasTrustedRetiredPlaybookContractOwnership,
  MANIFEST_RELATIVE_PATH,
  RETIRED_PLAYBOOK_CONTRACT_HASH,
  RETIRED_PLAYBOOK_CONTRACT_PATH,
} from "./manifest";
import { parseManagedBlock, upsertManagedBlock } from "./managed-block";
import { getDesiredSkillAssets, getRetiredManagedSkillAssets } from "./skill-catalog";
import type { SkillRegistry } from "./skill-registry";
import { createSystemAssetManifestState } from "./system-assets";
import {
  getSystemToolResourceMigrationTarget,
  isToolDirectorySystemResourcePath,
} from "./tool-directory";
import {
  applyP4ManifestOwnership,
  buildSelectedResourceProjection,
  createProjectSurfaceRouterAssets,
  createRouterOwnershipManifestState,
  createThinRouterAssets,
  resourceProjectionStops,
} from "./project-projection";
import {
  annotateLifecycleActions,
  createLifecyclePlanSnapshot,
} from "./lifecycle-plan";
import { isRetiredTemplateOwnedChildRouterPath } from "./router-paths";
import type {
  InstallManifest,
  InstallPlan,
  InstallProfile,
  InstructionKind,
  ManagedFileConflictGroup,
  ManagedFileConflictResolution,
  ManagedFileConflictResolutions,
  PackageMeta,
  PlannedAction,
  ResolvedAsset,
  ResolvedFileAsset,
  FileContent,
  ResolvedInstallAsset,
  ResolvedSkillExposureAsset,
  SystemAssetMaterializationMode,
  SystemAssetManifestState,
} from "./types";
import { DEFAULT_SYSTEM_ASSET_MATERIALIZATION_MODE, INSTRUCTION_KINDS } from "./types";
import {
  assertManagedPathHasNoSymlinks,
  createRunId,
  contentEquals,
  hashText,
  readTextFile,
  relativePathToTarget,
} from "./utils";

export async function createInstallPlan(options: {
  targetDir: string;
  packageMeta: PackageMeta;
  profile: InstallProfile;
  existingManifest: InstallManifest | null;
  completedRemovalHandoff?: boolean;
  allowResourceRemoval?: boolean;
  preserveResourcePaths?: readonly string[];
  reviewedSkillAdoption?: boolean;
  managedFileConflictResolutions?: ManagedFileConflictResolutions;
  systemAssetMaterializationMode?: SystemAssetMaterializationMode;
  skillRegistry?: SkillRegistry;
  preserveExistingSkills?: boolean;
  skipPreviousSkillContent?: boolean;
  operation?: "setup" | "setup.reconfigure" | "setup.sync";
  adopt?: boolean;
}): Promise<InstallPlan> {
  const {
    targetDir,
    packageMeta,
    profile,
    existingManifest,
    managedFileConflictResolutions,
    systemAssetMaterializationMode = DEFAULT_SYSTEM_ASSET_MATERIALIZATION_MODE,
    skillRegistry,
    operation = existingManifest ? "setup.sync" : "setup",
  } = options;
  if (!options.reviewedSkillAdoption) assertStandardSkillLayout(existingManifest, targetDir, profile.selections);
  const p4ProjectionSelected = profile.selections.resourceProjection !== undefined;
  if (p4ProjectionSelected) {
    assertManagedPathHasNoSymlinks(targetDir, MANIFEST_RELATIVE_PATH);
  }
  const effectiveMaterializationMode = p4ProjectionSelected
    ? "provider-backed"
    : systemAssetMaterializationMode;
  const systemAssetMaterialization = getSystemAssetMaterializationPlan(
    profile,
    effectiveMaterializationMode,
  );
  let desiredAssets = getDesiredAssetsForMaterializationMode(
    profile,
    effectiveMaterializationMode,
  );
  const verifiedAt = new Date().toISOString();
  const selectedProjection = buildSelectedResourceProjection({
    profile,
    selectionTrigger:
      operation === "setup.reconfigure"
        ? "reconfigure-selection"
        : "setup-selection",
    verifiedAt,
    existingState: existingManifest?.resourceProjection,
  });
  const thinRouterAssets = createThinRouterAssets(profile);
  const carriedOnDemandRouterAssets = getCarriedOnDemandRouterAssets({
    targetDir,
    profile,
    existingManifest,
    adopt: options.adopt,
    completedRemovalHandoff: options.completedRemovalHandoff,
  });
  const carriedOnDemandRouterPaths = new Set(
    carriedOnDemandRouterAssets.map((asset) => asset.relativePath),
  );
  const priorPortableAdoption = hasPriorPortableAdoptionProof(existingManifest);
  const routerAssets = [...thinRouterAssets, ...carriedOnDemandRouterAssets];
  const thinRouterPaths = new Set(
    thinRouterAssets.map((asset) => asset.relativePath),
  );
  const fullSnapshotAssets = getDesiredAssetsForMaterializationMode(
    profile,
    DEFAULT_SYSTEM_ASSET_MATERIALIZATION_MODE,
  );
  // A selected resource type owns its complete provider inventory, including
  // bodies outside the chosen document capabilities.
  for (const asset of selectedProjection.assets) {
    if (!(asset.relativePath in systemAssetMaterialization.materializationClasses)) {
      systemAssetMaterialization.materializationClasses[asset.relativePath] = "deferred-system-asset";
      systemAssetMaterialization.deferredSystemAssetPaths.push(asset.relativePath);
    }
  }

  const preserveManagedSnapshotAssets = p4ProjectionSelected && existingManifest !== null;
  const preservedFullSnapshotAssets = preserveManagedSnapshotAssets
    ? fullSnapshotAssets.filter((asset) =>
        existingManifest.files[asset.relativePath]?.systemAsset?.localPath === asset.relativePath &&
        existingManifest.files[asset.relativePath]?.systemAsset?.expectedHashes.includes(
          existingManifest.files[asset.relativePath]!.hash,
        ) === true &&
        !(
          isToolDirectorySystemResourcePath(asset.relativePath) &&
          !isInstructionPath(asset.relativePath)
        ),
      )
    : [];
  desiredAssets = [
    ...desiredAssets.filter((asset) => !thinRouterPaths.has(asset.relativePath)),
    ...preservedFullSnapshotAssets.filter((asset) => !thinRouterPaths.has(asset.relativePath)),
    ...thinRouterAssets,
    ...carriedOnDemandRouterAssets,
    ...(selectedProjection?.assets ?? []),
  ]
    .filter((asset, index, assets) =>
      assets.findIndex((candidate) => candidate.relativePath === asset.relativePath) === index,
    )
    .sort((left, right) => left.relativePath.localeCompare(right.relativePath));
  const preserveExistingSkills = Boolean(options.preserveExistingSkills && existingManifest);
  const desiredSkillAssets = preserveExistingSkills
    ? []
    : await getDesiredSkillAssets(profile.selections, skillRegistry);
  if (!options.reviewedSkillAdoption) assertStandardSkillDestinations(existingManifest, desiredSkillAssets);
  const desiredSkillFiles = preserveExistingSkills
    ? [...(existingManifest?.skillFiles ?? [])]
    : desiredSkillAssets.map((asset) => asset.relativePath);
  const desiredSkillFileSet = new Set(desiredSkillFiles);
  const previousSkillContent = options.skipPreviousSkillContent
    ? new Map<string, FileContent>()
    : await getPreviousSkillContentByPath(existingManifest);
  const allDesiredAssets: ResolvedInstallAsset[] = [
    ...desiredAssets,
    ...desiredSkillAssets,
  ];
  const preservedSkillFiles = preserveExistingSkills
    ? Object.fromEntries(
        Object.entries(existingManifest?.files ?? {})
          .filter(([relativePath, entry]) =>
            desiredSkillFileSet.has(relativePath) ||
            Boolean(entry.skillExposure) ||
            entry.sourceId.startsWith("skill"),
          )
          .map(([relativePath, entry]) => [relativePath, { ...entry }]),
      )
    : {};
  const baseDesiredFiles = {
    ...Object.fromEntries(
      allDesiredAssets.map((asset) => [
      asset.relativePath,
      {
        hash: getManifestHashForAsset(asset),
        sourceId: asset.sourceId,
        ...(isSkillExposureAsset(asset)
          ? { skillExposure: asset.skillExposure }
          : {}),
        },
      ]),
    ),
    ...preservedSkillFiles,
  };
  const systemAssetManifestState = createSystemAssetManifestState({
    mode: systemAssetMaterialization.mode,
    sourcePackage: packageMeta.name,
    sourceVersion: packageMeta.version,
    localBootstrapPaths: systemAssetMaterialization.localBootstrapPaths,
    deferredSystemAssetPaths: systemAssetMaterialization.deferredSystemAssetPaths,
    materializationClasses: systemAssetMaterialization.materializationClasses,
    expectedFiles: Object.fromEntries(
      [...fullSnapshotAssets, ...selectedProjection.assets].map((asset) => [
        asset.relativePath,
        {
          hash: getManifestHashForAsset(asset),
          sourceId: asset.sourceId,
        },
      ]),
    ),
    materializedFiles: baseDesiredFiles,
  });
  const desiredFiles = Object.fromEntries(
    Object.entries(baseDesiredFiles).map(([relativePath, entry]) => [
      relativePath,
      applyP4ManifestOwnership(
        relativePath,
        systemAssetManifestState.assets[relativePath]
          ? {
            ...entry,
            systemAsset: systemAssetManifestState.assets[relativePath],
          }
          : entry,
      ),
    ]),
  );
  let forceManifestWrite = existingManifest !== null && Object.entries(desiredFiles)
    .some(([relativePath, entry]) =>
      !isDeepStrictEqual(existingManifest.files[relativePath] ?? null, entry),
    );

  const ownershipItems: import("./types").OwnershipItem[] = [];
  const actions: PlannedAction[] = [];
  let conflictsRunId: string | undefined = Object.values(managedFileConflictResolutions ?? {}).includes("overwrite") ? createRunId() : undefined;
  const existingSkillFiles = new Set(existingManifest?.skillFiles ?? []);

  for (const asset of allDesiredAssets) {
    if (desiredSkillFileSet.has(asset.relativePath)) {
      const action = planDesiredSkillAsset({
        targetDir,
        asset,
        existingManifest,
        existingSkillFiles,
        previousSkillContent,
      });
      if (existingManifest?.schemaVersion === 4 && action.type === "noop" && !["trusted", "project-owned"].includes(installedAssetTrust(existingManifest, asset.relativePath))) {
        action.type = "skip-conflict";
        action.reason = "The selected Skill has no trusted recorded baseline. Review it through setup skills.";
      }
      if (action.type === "skip-conflict") {
        conflictsRunId ??= createRunId();
      }
      actions.push(action);
      continue;
    }

    if (isSkillExposureAsset(asset)) {
      throw new Error(
        `Skill exposure asset ${asset.relativePath} is missing from the desired skill file set.`,
      );
    }
    assertTextDocumentAsset(asset);
    assertManagedPathHasNoSymlinks(targetDir, asset.relativePath);

    const absolutePath = relativePathToTarget(targetDir, asset.relativePath);
    const desiredHash = getManifestHashForAsset(asset);
    if (options.preserveResourcePaths && (options.preserveResourcePaths.includes(asset.relativePath) || (/^\.make-docs\/system\/(contracts|prompts|references|templates)\//.test(asset.relativePath) && !isInstructionPath(asset.relativePath)))) {
      const prior = existingManifest?.files[asset.relativePath];
      if(prior) desiredFiles[asset.relativePath] = prior; else delete desiredFiles[asset.relativePath];
      if(prior?.sourceId.startsWith("resource:")) {
        const uri=prior.sourceId.slice(9), record=existingManifest?.resourceProjection?.resources[uri];
        if(record) selectedProjection.state.resources[uri]=carryResourceProjectionEntry(record);
      }
      actions.push({type:"noop",relativePath:asset.relativePath,sourceId:asset.sourceId,reason:"Keep this body until you choose --project-resources <types|none> explicitly; physical presence is not a selection or ownership proof."});
      continue;
    }

    if (!existsSync(absolutePath)) {
      actions.push({
        type: "create",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        content: asset.content,
        contentHash: desiredHash,
      });
      continue;
    }

    const currentContent = readTextFile(absolutePath);
    const manifestEntry = existingManifest?.files[asset.relativePath];
    const currentHash = getCurrentManifestHash(
      asset.relativePath,
      currentContent,
      existingManifest?.schemaVersion ?? null,
    );
    if (existingManifest?.schemaVersion === 4) {
      const trust = installedAssetTrust(existingManifest, asset.relativePath, currentHash);
      if (trust !== "trusted") {
        const resolution = managedFileConflictResolutions?.[asset.relativePath];
        const priorRouter = existingManifest.routerOwnership?.routers[asset.relativePath];
        const resourceUri = asset.sourceId.startsWith("resource:") ? asset.sourceId.slice(9) : null;
        const priorResource = resourceUri ? existingManifest.resourceProjection?.resources[resourceUri] : undefined;
        ownershipItems.push({path: asset.relativePath, priorAdoptionReceipt: priorRouter?.adoptionReceipt ?? null, classification: trust, missingProof: installedAssetMissingProof(existingManifest, asset.relativePath, currentHash), competingClaims: priorRouter?.competingClaims ?? [], allowedDispositions: ["keep", "overwrite"], disposition: resolution === "skip" ? "keep" : resolution ?? null, outcome: resolution === "overwrite" ? "Adopt a new managed baseline; history before adoption is unavailable." : trust === "project-owned" ? "Kept as your file." : "Kept without new ownership proof; guarded commands still refuse this path.", argv: [...installedAssetRecovery(targetDir, existingManifest).argv, "--conflict-resolution", `${asset.relativePath}=overwrite`]});
        if (resolution === "overwrite") {
          forceManifestWrite = true;
          const content = getPlannedUpdateContent(asset, currentContent);
          actions.push({type: currentHash === desiredHash ? "noop" : "update", relativePath: asset.relativePath, sourceId: asset.sourceId, content, contentHash: desiredHash, reviewedConflictResolution: "overwrite", reason: "Adopt a new managed baseline; history before adoption is unavailable."});
        } else {
          if (manifestEntry) desiredFiles[asset.relativePath] = manifestEntry;
          else delete desiredFiles[asset.relativePath];
          if (priorResource && resourceUri) selectedProjection.state.resources[resourceUri] = carryResourceProjectionEntry(priorResource);
          actions.push({type: resolution === "skip" || trust === "project-owned" ? "noop" : "skip-conflict", relativePath: asset.relativePath, sourceId: asset.sourceId, content: asset.content, reviewedConflictResolution: resolution, reason: trust === "project-owned" ? "Kept as your file." : "Ownership proof is missing. Choose --conflict-resolution <path>=keep or overwrite. Guarded commands remain blocked when kept."});
        }
        continue;
      }
      // Equality with a new template does not erase an edit against the installed baseline.
      if (manifestEntry && currentHash !== manifestEntry.hash && currentHash === desiredHash) {
        const resolution = managedFileConflictResolutions?.[asset.relativePath];
        if (resolution === "skip") desiredFiles[asset.relativePath] = manifestEntry;
        if (resolution === "overwrite") forceManifestWrite = true;
        actions.push({type: resolution ? "noop" : "skip-conflict", relativePath: asset.relativePath, sourceId: asset.sourceId, content: asset.content, reviewedConflictResolution: resolution, reason: resolution === "overwrite" ? "Adopt a new managed baseline; history before adoption is unavailable." : resolution === "skip" ? "Keep the edited file and its earlier recorded baseline; guarded commands remain blocked." : "This file has the new text, but this computer's record is older. To overwrite it (reassert the block) updates only the record. The file does not change."});
        continue;
      }
    }
    const schemaOneInstructionStop = getSchemaOneInstructionOwnershipStop(
      existingManifest,
      asset.relativePath,
      currentContent,
    );
    if (schemaOneInstructionStop) {
      conflictsRunId ??= createRunId();
      actions.push({
        type: "skip-conflict",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        reason: schemaOneInstructionStop,
      });
      continue;
    }
    const priorAdoptionGapRouter =
      priorPortableAdoption &&
      carriedOnDemandRouterPaths.has(asset.relativePath) &&
      !manifestEntry &&
      !existingManifest?.routerOwnership?.routers[asset.relativePath];
    if (priorAdoptionGapRouter) {
      if (currentHash !== null && parseManagedBlock(currentContent).state === "valid") {
        desiredFiles[asset.relativePath] = {
          hash: currentHash,
          sourceId: asset.sourceId,
          ownershipClass: "project-owned",
        };
        forceManifestWrite = true;
        actions.push({
          type: "noop",
          relativePath: asset.relativePath,
          sourceId: asset.sourceId,
          reviewedConflictResolution: "skip",
          contentHash: currentHash,
          reason: "Keep the router omitted from the prior portable-adoption ledger.",
        });
      } else {
        conflictsRunId ??= createRunId();
        actions.push({
          type: "skip-conflict",
          relativePath: asset.relativePath,
          sourceId: asset.sourceId,
          reason: "The router omitted from the prior adoption has no valid managed block.",
        });
      }
      continue;
    }
    if (currentHash === desiredHash) {
      actions.push({
        type: "noop",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        contentHash: desiredHash,
      });
      continue;
    }

    const projectOwnedResource = getVerifiedProjectOwnedResourceOverride(
      existingManifest,
      asset.relativePath,
      asset.sourceId,
      currentHash,
    );
    if (projectOwnedResource) {
      desiredFiles[asset.relativePath] = projectOwnedResource.file;
      selectedProjection.state.resources[projectOwnedResource.uri] = projectOwnedResource.resource;
      actions.push({
        type: "noop",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        reviewedConflictResolution: "skip",
        contentHash: projectOwnedResource.file.hash,
        reason: "Preserve the verified project-owned resource override.",
      });
      continue;
    }

    if (
      !isInstructionPath(asset.relativePath) &&
      hasVerifiedCleanLegacyManagedOwnership(
        existingManifest,
        asset.relativePath,
        currentHash,
      )
    ) {
      actions.push({
        type: "update",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        content: asset.content,
        contentHash: desiredHash,
        reason: "Refresh the verified clean legacy managed asset.",
      });
      continue;
    }

    const conflictClassification = classifyReviewableManagedFileConflictPath(
      asset.relativePath,
      { isDesiredSkillAsset: desiredSkillFileSet.has(asset.relativePath) },
    );
    const conflictResolution = getManagedFileConflictResolution(
      asset.relativePath,
      conflictClassification,
      managedFileConflictResolutions,
    );
    if (
      asset.sourceId.startsWith("resource:") &&
      !hasVerifiedResourceOwnership(existingManifest, asset.relativePath, asset.sourceId) &&
      !conflictResolution
    ) {
      conflictsRunId ??= createRunId();
      actions.push({
        type: "skip-conflict",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        content: asset.content,
        contentHash: desiredHash,
        reason:
          "Existing resource path lacks verified URI, provider, digest, destination, and ownership evidence.",
      });
      continue;
    }

    if (
      isInstructionPath(asset.relativePath) &&
      parseManagedBlock(currentContent).state === "malformed"
    ) {
      if (conflictResolution === "skip" && manifestEntry) {
        desiredFiles[asset.relativePath] = manifestEntry;
        actions.push({type: "noop", relativePath: asset.relativePath, sourceId: asset.sourceId, reviewedConflictResolution: "skip", reason: "Keep the malformed block without changing its recorded baseline. Guarded commands still refuse this path."});
        continue;
      }

      conflictsRunId ??= createRunId();
      actions.push({
        type: "skip-conflict",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        content: asset.content,
        contentHash: desiredHash,
        reason: "The managed block is malformed or duplicated. Repair it before setup can continue.",
      });
      continue;
    }

    if (existingManifest?.schemaVersion === 4 && isInstructionPath(asset.relativePath) && installedAssetTrust(existingManifest, asset.relativePath, currentHash) === "untrusted" && !conflictResolution) {
      actions.push({ type: "skip-conflict", relativePath: asset.relativePath, sourceId: asset.sourceId, content: asset.content, contentHash: desiredHash, reason: "Ownership proof is incomplete. Review this path with --conflict-resolution <path>=keep or overwrite." });
      continue;
    }

    if (
      isInstructionPath(asset.relativePath) &&
      manifestEntry?.ownershipClass === "project-owned" &&
      manifestEntry.sourceId === asset.sourceId &&
      currentHash !== null &&
      currentHash === manifestEntry.hash &&
      parseManagedBlock(currentContent).state === "valid" &&
      managedFileConflictResolutions?.[asset.relativePath] !== "overwrite"
    ) {
      desiredFiles[asset.relativePath] = manifestEntry;
      actions.push({
        type: "noop",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        reviewedConflictResolution: "skip",
        contentHash: currentHash,
        reason: "Preserve the verified project-owned router block.",
      });
      continue;
    }

    const migrationContent = getInstructionMigrationContent(
      asset,
      currentContent,
      manifestEntry,
      currentHash,
    );
    if (migrationContent && !(options.adopt && conflictResolution === "skip")) {
      actions.push({
        type: "update",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        content: migrationContent.content,
        contentHash: desiredHash,
        reason: migrationContent.reason,
      });
      continue;
    }

    if (
      manifestEntry &&
      currentHash === manifestEntry.hash &&
      manifestEntry.sourceId === asset.sourceId &&
      manifestEntry.systemAsset?.logicalAssetId === asset.relativePath &&
      manifestEntry.systemAsset.localPath === asset.relativePath &&
      manifestEntry.systemAsset.expectedHashes.includes(manifestEntry.hash)
    ) {
      actions.push({
        type: "update",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        content: asset.content,
        contentHash: desiredHash,
        reason: "Refresh the verified clean managed system asset.",
      });
      continue;
    }

    if (conflictClassification && conflictResolution === "overwrite") {
      const content = getPlannedUpdateContent(asset, currentContent);
      actions.push({
        type: "update",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        reviewedConflictResolution: conflictResolution,
        content,
        contentHash: desiredHash,
        reason: getManagedFileConflictOverwriteReason(conflictClassification),
      });
      continue;
    }

    if (conflictClassification && conflictResolution === "skip") {
      const resourceUri = asset.sourceId.startsWith("resource:")
        ? asset.sourceId.slice("resource:".length)
        : null;
      const projectedResource = resourceUri
        ? selectedProjection.state.resources[resourceUri]
        : undefined;
      if (currentHash !== null && options.adopt) {
        desiredFiles[asset.relativePath] = {
          hash: currentHash,
          sourceId: asset.sourceId,
          ownershipClass: "project-owned",
        };
        if (resourceUri && projectedResource?.managedDestination === asset.relativePath) {
          selectedProjection.state.resources[resourceUri] = {
            ...projectedResource,
            ownershipClass: "project-owned",
            installedDigest: currentHash,
            lastVerifiedAt: verifiedAt,
          };
        }
        forceManifestWrite = true;
        actions.push({
          type: "noop",
          relativePath: asset.relativePath,
          sourceId: asset.sourceId,
          reviewedConflictResolution: conflictResolution,
          contentHash: currentHash,
          reason: getManagedFileConflictSkipReason(
            conflictClassification,
            conflictResolution,
            true,
          ),
        });
        continue;
      }
      if (options.adopt) delete desiredFiles[asset.relativePath];
      actions.push({
        type: "skip",
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        reviewedConflictResolution: conflictResolution,
        contentHash: desiredHash,
        reason: getManagedFileConflictSkipReason(
          conflictClassification,
          conflictResolution,
          Boolean(manifestEntry),
        ),
      });
      continue;
    }

    conflictsRunId ??= createRunId();
    actions.push({
      type: "skip-conflict",
      relativePath: asset.relativePath,
      sourceId: asset.sourceId,
      content: getPlannedUpdateContent(asset, currentContent),
      contentHash: desiredHash,
      reason: `${olderTextNote(asset.relativePath, currentHash)}${getManagedFileConflictSkipReason(
        conflictClassification,
        conflictResolution,
        Boolean(manifestEntry),
      )}`,
    });
  }

  if (existingManifest) {
    for (const [relativePath, manifestEntry] of Object.entries(existingManifest.files)) {
      if (relativePath === RETIRED_PATH_HELPER) continue;
      if (relativePath in desiredFiles) {
        continue;
      }

      if (manifestEntry.sourceId.startsWith("resource:") && options.allowResourceRemoval === false) {
        const uri = manifestEntry.sourceId.slice(9);
        const prior = existingManifest.resourceProjection?.resources[uri];
        if (prior) selectedProjection.state.resources[uri] = carryResourceProjectionEntry(prior);
        desiredFiles[relativePath] = manifestEntry;
        actions.push({type: "noop", relativePath, sourceId: manifestEntry.sourceId, reason: "Preserve the applied resource: only an explicit current or saved config choice can remove it."});
        continue;
      }

      if (manifestEntry.ownershipClass === "project-owned") {
        actions.push({
          type: "skip",
          relativePath,
          sourceId: manifestEntry.sourceId,
          reason: "Preserve project-owned content outside the current managed asset set.",
        });
        continue;
      }

      if (relativePath === RETIRED_PLAYBOOK_CONTRACT_PATH) {
        let clean = false;
        try {
          assertManagedPathHasNoSymlinks(targetDir, relativePath);
          const retiredPath = relativePathToTarget(targetDir, relativePath);
          clean = hasTrustedRetiredPlaybookContractOwnership(manifestEntry) &&
            (!existsSync(retiredPath) || (lstatSync(retiredPath).isFile() &&
              hashText(readTextFile(retiredPath)) === RETIRED_PLAYBOOK_CONTRACT_HASH));
        } catch { /* An unsafe or ambiguous legacy path is preserved. */ }
        actions.push({
          type: clean ? "remove-managed" : "skip",
          relativePath,
          sourceId: manifestEntry.sourceId,
          ...(clean ? { contentHash: RETIRED_PLAYBOOK_CONTRACT_HASH } : {}),
          reason: clean
            ? "Retire the verified shipped Playbook contract at checkpoint 11 after backup."
            : "Preserve the legacy Playbook contract because trusted ownership and unchanged regular-file bytes are not proved.",
        });
        continue;
      }

      const absolutePath = relativePathToTarget(targetDir, relativePath);
      if (
        p4ProjectionSelected ||
        isInstructionPath(relativePath) ||
        isPreservedLegacyPlaybook(relativePath) ||
        isRetiredTemplateOwnedChildRouterPath(relativePath)
      ) {
        assertManagedPathHasNoSymlinks(targetDir, relativePath);
      }
      if (isPreservedLegacyPlaybook(relativePath) && existsSync(absolutePath)) {
        if (!lstatSync(absolutePath).isFile()) {
          conflictsRunId ??= createRunId();
          actions.push({
            type: "skip-conflict",
            relativePath,
            sourceId: manifestEntry.sourceId,
            reason:
              "Legacy Playbook adoption stopped because the preserved path is not a regular file.",
          });
          continue;
        }
        const currentHash = hashText(readTextFile(absolutePath));
        const projectSourceId = `project:${relativePath}`;
        desiredFiles[relativePath] = {
          hash: currentHash,
          sourceId: projectSourceId,
          ownershipClass: "project-owned",
        };
        forceManifestWrite = true;
        actions.push({
          type: "noop",
          relativePath,
          sourceId: projectSourceId,
          contentHash: currentHash,
          reason:
            "Adopt the preserved legacy Playbook as project-owned content after the shipped default retires.",
        });
        continue;
      }

      if (!existsSync(absolutePath)) {
        actions.push({
          type: "remove-managed",
          relativePath,
          sourceId: manifestEntry.sourceId,
        });
        continue;
      }

      if (manifestEntry.skillExposure) {
        const action = planStaleSkillFile({
          targetDir,
          relativePath,
          existingManifest,
          previousSkillContent,
        });
        if (action.type === "skip-conflict") {
          conflictsRunId ??= createRunId();
        }
        actions.push(action);
        continue;
      }

      if (!lstatSync(absolutePath).isFile()) {
        conflictsRunId ??= createRunId();
        actions.push({
          type: "skip-conflict",
          relativePath,
          sourceId: manifestEntry.sourceId,
          reason:
            "Existing managed file path is no longer a regular file and will not be removed automatically.",
        });
        continue;
      }

      if (
        manifestEntry.sourceId.startsWith("resource:") &&
        !hasVerifiedResourceOwnership(existingManifest, relativePath, manifestEntry.sourceId)
      ) {
        conflictsRunId ??= createRunId();
        actions.push({
          type: "skip-conflict",
          relativePath,
          sourceId: manifestEntry.sourceId,
          reason:
            "Resource removal stopped because applied destination, digest, and ownership evidence is incomplete.",
        });
        continue;
      }

      const currentContent = readTextFile(absolutePath);
      const currentHash = getCurrentManifestHash(
        relativePath,
        currentContent,
        existingManifest.schemaVersion,
      );
      const schemaOneInstructionStop = getSchemaOneInstructionOwnershipStop(
        existingManifest,
        relativePath,
        currentContent,
      );
      if (schemaOneInstructionStop) {
        conflictsRunId ??= createRunId();
        actions.push({
          type: "skip-conflict",
          relativePath,
          sourceId: manifestEntry.sourceId,
          reason: schemaOneInstructionStop,
        });
        continue;
      }
      const legacyFullFileHash = hashText(currentContent);
      const legacyMigrationTarget = getSystemToolResourceMigrationTarget(relativePath);
      const replacementTarget = legacyMigrationTarget ?? getRetiredResourceReplacement(relativePath);
      const parsedInstructionBlock = isInstructionPath(relativePath)
        ? parseManagedBlock(currentContent)
        : null;
      const isCleanInstructionBlock =
        parsedInstructionBlock?.state === "valid" &&
        currentHash === manifestEntry.hash &&
        instructionHasNoOutsideContent(currentContent);
      const hasOutsideInstructionContent =
        parsedInstructionBlock?.state === "valid" &&
        (
          parsedInstructionBlock.prefix.trim().length > 0 ||
          parsedInstructionBlock.suffix.trim().length > 0
        );

      if (
        legacyMigrationTarget &&
        !hasVerifiedLegacySystemResourceOwnership(
          existingManifest,
          relativePath,
          manifestEntry,
        )
      ) {
        conflictsRunId ??= createRunId();
        actions.push({
          type: "skip-conflict",
          relativePath,
          sourceId: manifestEntry.sourceId,
          reason:
            `Legacy system resource migration or removal at ${relativePath} stopped because managed ownership and trusted hashes are incomplete.`,
        });
        continue;
      }

      if (
        currentHash === manifestEntry.hash &&
        (!isInstructionPath(relativePath) || isCleanInstructionBlock)
      ) {
        actions.push({
          type: "remove-managed",
          relativePath,
          sourceId: manifestEntry.sourceId,
          ...(replacementTarget && replacementTarget in desiredFiles
            ? {
                reason:
                  `Remove verified legacy system resource after ${replacementTarget} is materialized.`,
              }
            : {}),
        });
        continue;
      }

      if (currentHash === manifestEntry.hash && hasOutsideInstructionContent) {
        actions.push({
          type: "strip-managed-block",
          relativePath,
          sourceId: manifestEntry.sourceId,
          content: `${parsedInstructionBlock.prefix}${parsedInstructionBlock.suffix}`,
          reason: "Remove the clean managed block and preserve project content outside it.",
        });
        continue;
      }

      if (isInstructionPath(relativePath) && legacyFullFileHash === manifestEntry.hash) {
        actions.push({
          type: "remove-managed",
          relativePath,
          sourceId: manifestEntry.sourceId,
        });
        continue;
      }

      conflictsRunId ??= createRunId();
      actions.push({
        type: "skip-conflict",
        relativePath,
        sourceId: manifestEntry.sourceId,
        ...(replacementTarget && currentHash !== null
          ? { content: currentContent, contentHash: currentHash }
          : {}),
        reason:
          "Existing managed file differs from the recorded manifest and will not be removed automatically.",
      });
    }

    for (const relativePath of existingSkillFiles) {
      if (relativePath in desiredFiles || relativePath in existingManifest.files) {
        continue;
      }

      const action = planStaleSkillFile({
        targetDir,
        relativePath,
        existingManifest,
        previousSkillContent,
      });
      if (action.type === "skip-conflict") {
        conflictsRunId ??= createRunId();
      }
      actions.push(action);
    }
  }

  const helperRetirement = planRetiredPathHelper(targetDir, existingManifest, actions);
  if (helperRetirement) actions.push(helperRetirement);

  const annotatedActions = annotateLifecycleActions(actions
    .map(withAgenticRole)
    .sort(comparePlannedActions));
  const stops = Array.from(new Set([
    ...resourceProjectionStops(annotatedActions),
    ...annotatedActions
      .filter((action) => action.reason?.includes("managed block is malformed"))
      .map((action) => action.relativePath),
  ])).sort();
  for (const action of annotatedActions) {
    if (!["skip", "skip-conflict"].includes(action.type) && action.reviewedConflictResolution !== "skip") continue;
    const priorFile = existingManifest?.files[action.relativePath];
    if (!priorFile?.sourceId.startsWith("resource:")) continue;
    const uri = priorFile.sourceId.slice(9);
    const priorResource = existingManifest?.resourceProjection?.resources[uri];
    if (priorResource && (!desiredFiles[action.relativePath] || desiredFiles[action.relativePath].sourceId === priorFile.sourceId) && profile.selections.resourceProjection?.some(type => uri.startsWith(`make-docs://system/${type}/`)) && !(options.adopt && desiredFiles[action.relativePath]?.ownershipClass === "project-owned" && priorResource.ownershipClass !== "project-owned")) {
      desiredFiles[action.relativePath] ??= priorFile;
      selectedProjection.state.resources[uri] = carryResourceProjectionEntry(priorResource);
    }
  }
  const routerOwnership = createRouterOwnershipManifestState(profile, routerAssets, {
    packageMeta,
    verifiedAt,
    existingState: existingManifest?.routerOwnership,
  });
  for (const [relativePath, router] of Object.entries(routerOwnership.routers)) {
    const prior = existingManifest?.routerOwnership?.routers[relativePath];
    const keptAction = annotatedActions.find(action => action.relativePath === relativePath);
    const kept = keptAction?.reviewedConflictResolution === "skip" || keptAction?.type === "skip" || keptAction?.type === "skip-conflict";
    const ownershipItem = ownershipItems.find(item => item.path === relativePath);
    if (prior && ownershipItem?.disposition !== "overwrite" && !(options.adopt && desiredFiles[relativePath]?.ownershipClass === "project-owned" && prior.ownershipClass !== "project-owned") && (kept || ownershipItem || desiredFiles[relativePath]?.ownershipClass === "project-owned")) {
      routerOwnership.routers[relativePath] = { ...prior, sourcePackage: packageMeta.name, sourceVersion: packageMeta.version, sourceImmutableRef: `package:${packageMeta.name}@${packageMeta.version}` };
      continue;
    }
    const file = desiredFiles[relativePath];
    if (!file && ownershipItem) { delete routerOwnership.routers[relativePath]; continue; }
    if (options.adopt && !file) {
      delete routerOwnership.routers[relativePath];
      continue;
    }
    if (file?.ownershipClass === "project-owned") {
      router.ownershipClass = "project-owned";
      router.installedHash = file.hash;
      router.adoptionReceipt = existingManifest?.routerOwnership?.routers[relativePath]?.adoptionReceipt ?? {
        receiptId: hashText(`portable-router:${relativePath}:${file.hash}`),
        adoptedAt: verifiedAt,
        priorOwnershipClass: existingManifest?.routerOwnership?.routers[relativePath]
          ? "managed-snapshot" : "unregistered",
        evidenceRefs: [`project-file:${relativePath}`],
      };
    }
  }

  if (existingManifest) {
    const effectiveFiles = {...existingManifest.files};
    for (const action of annotatedActions) {
      if (["remove-managed", "strip-managed-block", "update-conflict"].includes(action.type)) delete effectiveFiles[action.relativePath];
      else if (["create", "update", "generate", "noop"].includes(action.type) && desiredFiles[action.relativePath]) effectiveFiles[action.relativePath] = action.skillExposure ? {...desiredFiles[action.relativePath], skillExposure: action.skillExposure} : desiredFiles[action.relativePath];
      const kept = desiredFiles[action.relativePath] === existingManifest.files[action.relativePath] || ["skip", "skip-conflict"].includes(action.type) || action.reviewedConflictResolution === "skip" || ownershipItems.some(item => item.path === action.relativePath && item.disposition !== "overwrite");
      if (kept && existingManifest.systemAssetMaterialization.assets[action.relativePath]) systemAssetManifestState.assets[action.relativePath] = existingManifest.systemAssetMaterialization.assets[action.relativePath];
    }
    forceManifestWrite = existingManifest.packageVersion !== packageMeta.version || existingManifest.packageName !== packageMeta.name || !isDeepStrictEqual(existingManifest.files, effectiveFiles) || !isDeepStrictEqual(existingManifest.routerOwnership, routerOwnership) || !isDeepStrictEqual(existingManifest.resourceProjection, selectedProjection.state) || !isDeepStrictEqual(existingManifest.systemAssetMaterialization, systemAssetManifestState) || !isDeepStrictEqual(existingManifest.selections, profile.selections);
  }

  return {
    ownershipItems,
    ...(existingManifest ? { installedAssets: classifyInstalledAssets(targetDir, existingManifest) } : {}),
    packageName: packageMeta.name,
    packageVersion: packageMeta.version,
    profile,
    systemAssetMaterialization: systemAssetManifestState,
    actions: annotatedActions,
    desiredFiles,
    desiredSkillFiles: desiredSkillFiles.sort(),
    conflictsRunId,
    operation,
    routerOwnership,
    resourceProjection: selectedProjection.state,
    classificationSnapshot: createLifecyclePlanSnapshot(
      targetDir,
      annotatedActions,
      [],
    ),
    stops,
    forceManifestWrite,
  };
}

function isPreservedLegacyPlaybook(relativePath: string): boolean {
  return [
    "docs/assets/playbooks/agent/make-docs-lifecycle.playbook.md",
    "docs/assets/playbooks/agent/naive-uat-facilitator.playbook.md",
    "docs/assets/playbooks/user/naive-uat-tester.playbook.md",
  ].includes(relativePath);
}

export async function createSkillsOnlyInstallPlan(options: {
  targetDir: string;
  packageMeta: PackageMeta;
  profile: InstallProfile;
  existingManifest: InstallManifest | null;
  remove: boolean;
  reviewedSkillAdoption?: boolean;
  skillRegistry?: SkillRegistry;
}): Promise<InstallPlan> {
  const { targetDir, packageMeta, profile, existingManifest, remove, skillRegistry } = options;
  if (!remove && !options.reviewedSkillAdoption) assertStandardSkillLayout(existingManifest, targetDir, profile.selections);
  const desiredSkillAssets = remove
    ? []
    : await getDesiredSkillAssets(profile.selections, skillRegistry);
  if (!remove && !options.reviewedSkillAdoption) assertStandardSkillDestinations(existingManifest, desiredSkillAssets);
  const desiredSkillFiles = desiredSkillAssets.map((asset) => asset.relativePath);
  const desiredFiles = Object.fromEntries(
    desiredSkillAssets.map((asset) => [
      asset.relativePath,
      applyP4ManifestOwnership(asset.relativePath, {
        hash: getManifestHashForAsset(asset),
        sourceId: asset.sourceId,
        ...(isSkillExposureAsset(asset)
          ? { skillExposure: asset.skillExposure }
          : {}),
      }),
    ]),
  );
  const previousSkillContent = await getPreviousSkillContentByPath(existingManifest);
  const existingSkillFiles = new Set(existingManifest?.skillFiles ?? []);
  const actions: PlannedAction[] = [];
  let conflictsRunId: string | undefined;

  if (!remove) {
    for (const asset of desiredSkillAssets) {
      const action = planDesiredSkillAsset({
        targetDir,
        asset,
        existingManifest,
        existingSkillFiles,
        previousSkillContent,
      });
      if (action.type === "skip-conflict") {
        conflictsRunId ??= createRunId();
      }
      actions.push(action);
    }
  }

  if (existingManifest) {
    for (const relativePath of existingSkillFiles) {
      if (relativePath in desiredFiles) {
        continue;
      }

      const action = planStaleSkillFile({
        targetDir,
        relativePath,
        existingManifest,
        previousSkillContent,
      });
      if (action.type === "skip-conflict") {
        conflictsRunId ??= createRunId();
      }
      actions.push(action);
    }
  }

  const annotatedActions = actions
    .map(withAgenticRole)
    .sort(comparePlannedActions);

  const needsCurrentOwnershipProof =
    !(remove && !existingManifest) &&
    (!existingManifest?.routerOwnership || !existingManifest.resourceProjection);
  const proofPlan = needsCurrentOwnershipProof
    ? await createInstallPlan({
        targetDir,
        packageMeta,
        profile: {
          ...profile,
          selections: {
            ...profile.selections,
            resourceProjection: [],
          },
        },
        existingManifest,
        operation: existingManifest ? "setup.sync" : "setup",
        reviewedSkillAdoption: options.reviewedSkillAdoption,
      })
    : null;
  const routerActions = proofPlan?.actions.filter((action) =>
    action.sourceId?.startsWith("router:"),
  ) ?? [];
  const routerDesiredFiles = Object.fromEntries(
    Object.entries(proofPlan?.desiredFiles ?? {}).filter(([, entry]) =>
      entry.sourceId.startsWith("router:"),
    ),
  );

  // Only the Skills change here. The kept router and resource records name the version that wrote them.
  const recordPackage = existingManifest && !proofPlan
    ? { name: existingManifest.packageName, version: existingManifest.packageVersion }
    : packageMeta;
  return {
    packageName: recordPackage.name,
    packageVersion: recordPackage.version,
    profile: existingManifest && !proofPlan ? resolveInstallProfile({...profile.selections, skillHarnesses:profile.selections.skillHarnesses ?? profile.selections.harnesses, harnesses:existingManifest.selections.harnesses}) : profile,
    systemAssetMaterialization:
      proofPlan?.systemAssetMaterialization ?? createSkillsOnlySystemAssetMaterializationPlan(),
    actions: [...routerActions, ...annotatedActions].sort(comparePlannedActions),
    desiredFiles: { ...routerDesiredFiles, ...desiredFiles },
    desiredSkillFiles: desiredSkillFiles.sort(),
    conflictsRunId,
    routerOwnership: proofPlan?.routerOwnership ?? existingManifest?.routerOwnership,
    resourceProjection: proofPlan?.resourceProjection ?? existingManifest?.resourceProjection,
  };
}

function withAgenticRole(action: PlannedAction): PlannedAction {
  if (action.skillExposure) {
    return {
      ...action,
      agenticRole:
        action.skillExposure.mode === "copy-mirror"
          ? "copy-mirror"
          : "native-exposure",
    };
  }

  const agenticRole = classifyAgenticSkillFileRole({
    relativePath: action.relativePath,
    sourceId: action.sourceId,
  });

  return agenticRole ? { ...action, agenticRole } : action;
}

function createSkillsOnlySystemAssetMaterializationPlan(): SystemAssetManifestState {
  return {
    mode: DEFAULT_SYSTEM_ASSET_MATERIALIZATION_MODE,
    localBootstrapPaths: [],
    deferredSystemAssetPaths: [],
    materializationClasses: {},
    recoveryGuidance:
      "Skills-only sync preserves existing system asset provenance when a manifest is already present.",
    assets: {},
  };
}

function planDesiredSkillAsset(options: {
  targetDir: string;
  asset: ResolvedInstallAsset;
  existingManifest: InstallManifest | null;
  existingSkillFiles: Set<string>;
  previousSkillContent: Map<string, FileContent>;
}): PlannedAction {
  const { targetDir, asset, existingManifest, existingSkillFiles, previousSkillContent } =
    options;

  const root = asset.relativePath.match(/^(.*(?:^|\/)(?:\.make-docs\/agentics|\.agents|\.claude|\.codex)\/skills\/[^/]+)(?:\/|$)/)?.[1];
  const guardedRoots = [...new Set((isSkillExposureAsset(asset) ? [asset.relativePath, asset.skillExposure.canonicalPayloadPath] : [root]).filter((p):p is string=>!!p))];
  if (guardedRoots.some(root=>lstatSync(relativePathToTarget(targetDir,root),{throwIfNoEntry:false}) && !Object.keys(existingManifest?.files ?? {}).some(p=>p===root || p.startsWith(root+"/")) && ![...existingSkillFiles].some(p=>p===root || p.startsWith(root+"/")))) {
    return {
      type:"skip-conflict",relativePath:asset.relativePath,sourceId:asset.sourceId,
      ...(isSkillExposureAsset(asset) ? {skillExposure:asset.skillExposure,copyMirrorAssets:asset.copyMirrorAssets} : {content:asset.content}),
      reason:"Existing unowned Skill content needs setup skills --adopt-existing and an exact reviewed digest before managed changes.",
    };
  }

  if (isSkillExposureAsset(asset)) {
    return planDesiredSkillExposure({
      targetDir,
      asset,
      existingManifest,
      previousSkillContent,
    });
  }

  const absolutePath = relativePathToTarget(targetDir, asset.relativePath);
  const desiredHash = hashText(asset.content);

  if (!existsSync(absolutePath)) {
    return {
      type: "create",
      relativePath: asset.relativePath,
      sourceId: asset.sourceId,
      content: asset.content,
      contentHash: desiredHash,
    };
  }

  const currentContent = readFileSync(absolutePath);
  if (contentEquals(currentContent, asset.content)) {
    return {
      type: "noop",
      relativePath: asset.relativePath,
      sourceId: asset.sourceId,
      contentHash: desiredHash,
    };
  }

  const currentHash = hashText(currentContent);
  const manifestEntry = existingManifest?.files[asset.relativePath];
  if (manifestEntry && manifestEntry.hash === currentHash) {
    return {
      type: "update",
      relativePath: asset.relativePath,
      sourceId: asset.sourceId,
      content: asset.content,
      contentHash: desiredHash,
    };
  }

  const previousContent = previousSkillContent.get(asset.relativePath);
  if (
    existingSkillFiles.has(asset.relativePath) &&
    previousContent !== undefined &&
    contentEquals(currentContent, previousContent)
  ) {
    return {
      type: "update",
      relativePath: asset.relativePath,
      sourceId: asset.sourceId,
      content: asset.content,
      contentHash: desiredHash,
      reason: "Managed skill file will be refreshed.",
    };
  }

  return {
    type: "skip-conflict",
    relativePath: asset.relativePath,
    sourceId: asset.sourceId,
    content: asset.content,
    contentHash: desiredHash,
    reason: existingSkillFiles.has(asset.relativePath)
      ? "Existing managed skill file differs from the desired skill content."
      : "Unmanaged skill file already exists with different content.",
  };
}

function planDesiredSkillExposure(options: {
  targetDir: string;
  asset: ResolvedSkillExposureAsset;
  existingManifest: InstallManifest | null;
  previousSkillContent: Map<string, FileContent>;
}): PlannedAction {
  const { targetDir, asset, existingManifest, previousSkillContent } = options;
  const absolutePath = relativePathToTarget(targetDir, asset.relativePath);
  const desiredHash = getSkillExposureHash(asset);
  const manifestEntry = existingManifest?.files[asset.relativePath];
  const baseAction = {
    relativePath: asset.relativePath,
    sourceId: asset.sourceId,
    skillExposure: asset.skillExposure,
    copyMirrorAssets: asset.copyMirrorAssets,
    contentHash: desiredHash,
  };

  if (!existsSync(absolutePath)) {
    return {
      ...baseAction,
      type: "create",
    };
  }

  const existingExposure = classifyExistingSkillExposure(targetDir, asset);
  if (existingExposure === "symlink" || existingExposure === "copy-mirror") {
    return {
      ...baseAction,
      type: "noop",
      skillExposure: {
        ...asset.skillExposure,
        mode: existingExposure,
      },
    };
  }

  if (existingExposure === "legacy-clean-managed") {
    return {
      ...baseAction,
      type: "update",
      reason: "Clean managed harness stub or duplicated payload will be replaced with a native skill exposure.",
    };
  }

  if (manifestEntry?.skillExposure?.skillName === asset.skillExposure.skillName && manifestEntry.skillExposure.canonicalPayloadPath === asset.skillExposure.canonicalPayloadPath && isCleanOwnedSkillCopy(targetDir, asset, existingManifest)) {
    return {
      ...baseAction,
      type: "update",
      reason: "Managed native skill exposure will be refreshed.",
    };
  }

  if (
    isCleanManifestOwnedLegacySkillExposureDirectory(
      targetDir,
      asset.relativePath,
      existingManifest,
    )
  ) {
    return {
      ...baseAction,
      type: "update",
      reason:
        "Clean manifest-owned harness stub or duplicated payload will be replaced with a native skill exposure.",
    };
  }

  if (isCleanLegacySkillExposureDirectory(targetDir, asset.relativePath, previousSkillContent)) {
    return {
      ...baseAction,
      type: "update",
      reason: "Clean legacy managed skill directory will be replaced with a native skill exposure.",
    };
  }

  return {
    ...baseAction,
    type: "skip-conflict",
    reason:
      "Existing harness skill path is not a managed native exposure and will not be replaced automatically.",
  };
}

function isCleanOwnedSkillCopy(targetDir: string, asset: Pick<ResolvedSkillExposureAsset,"relativePath"|"skillExposure">, manifest: InstallManifest | null): boolean {
  const absolute = relativePathToTarget(targetDir, asset.relativePath);
  if (!manifest || !lstatSync(absolute).isDirectory()) return false;
  const canonicalRoot = asset.skillExposure.canonicalPayloadPath;
  const expected = Object.keys(manifest.files).filter(p => p.startsWith(canonicalRoot + "/"));
  const files: string[] = [];
  const visit = (directory: string): boolean => readdirSync(directory,{withFileTypes:true}).every(entry => {
    const target=path.join(directory,entry.name);
    const ownedPath=canonicalRoot+"/"+path.relative(absolute,target).split(path.sep).join("/");
    if (entry.isDirectory()) return expected.some(p=>p.startsWith(ownedPath+"/")) && visit(target);
    if (!entry.isFile()) return false;
    files.push(target); return true;
  });
  if (!visit(absolute)) return false;
  if (files.length !== expected.length) return false;
  return files.every(p => {
    if (!lstatSync(p).isFile()) return false;
    const canonicalPath = canonicalRoot + "/" + path.relative(absolute, p).split(path.sep).join("/");
    const entry = manifest.files[canonicalPath];
    return entry !== undefined && hashText(readFileSync(p)) === entry.hash;
  });
}

function planStaleSkillFile(options: {
  targetDir: string;
  relativePath: string;
  existingManifest: InstallManifest;
  previousSkillContent: Map<string, FileContent>;
}): PlannedAction {
  const { targetDir, relativePath, existingManifest, previousSkillContent } = options;
  const manifestEntry = existingManifest.files[relativePath];
  const absolutePath = relativePathToTarget(targetDir, relativePath);

  if (!existsSync(absolutePath)) {
    return {
      type: "remove-managed",
      relativePath,
      sourceId: manifestEntry?.sourceId ?? `skill:${relativePath}`,
    };
  }

  const stats = lstatSync(absolutePath);
  if (!stats.isFile()) {
      if (
        (manifestEntry?.skillExposure || isSkillExposurePath(relativePath)) &&
        ((manifestEntry?.skillExposure && isCleanOwnedSkillCopy(targetDir,{relativePath,skillExposure:manifestEntry.skillExposure},existingManifest)) || isManagedSkillExposurePath(
          absolutePath,
          targetDir,
          relativePath,
          previousSkillContent,
          manifestEntry?.skillExposure,
        ))
      ) {
        return {
          type: "remove-managed",
          relativePath,
          sourceId: manifestEntry?.sourceId ?? `skill:${relativePath}`,
        skillExposure: manifestEntry?.skillExposure,
      };
    }

    return {
      type: "skip-conflict",
      relativePath,
      sourceId: manifestEntry?.sourceId ?? `skill:${relativePath}`,
      reason:
        "Existing managed skill path is no longer a regular file and will not be removed automatically.",
    };
  }

  const currentContent = readFileSync(absolutePath);
  const currentHash = hashText(currentContent);
  if (manifestEntry && manifestEntry.hash === currentHash) {
    return {
      type: "remove-managed",
      relativePath,
      sourceId: manifestEntry.sourceId,
    };
  }

  const previousContent = previousSkillContent.get(relativePath);
  if (!manifestEntry && (previousContent === undefined || contentEquals(currentContent, previousContent))) {
    return {
      type: "remove-managed",
      relativePath,
      sourceId: `skill:${relativePath}`,
    };
  }

  return {
    type: "skip-conflict",
    relativePath,
    sourceId: manifestEntry?.sourceId ?? `skill:${relativePath}`,
    reason:
      "Existing managed file differs from the recorded manifest and will not be removed automatically.",
  };
}

async function getPreviousSkillContentByPath(
  existingManifest: InstallManifest | null,
): Promise<Map<string, FileContent>> {
  if (!existingManifest) {
    return new Map();
  }

  const selections = structuredClone(existingManifest.selections);
  selections.skills = true;
  try {
    const [previousAssets, retiredAssets] = await Promise.all([
      getDesiredSkillAssets(selections),
      getRetiredManagedSkillAssets(selections),
    ]);
    return new Map(
      [...retiredAssets, ...previousAssets]
        .flatMap((asset) =>
          isSkillExposureAsset(asset) ? asset.copyMirrorAssets : [asset],
        )
        .map((asset) => [asset.relativePath, asset.content]),
    );
  } catch {
    return new Map();
  }
}

function classifyExistingSkillExposure(
  targetDir: string,
  asset: ResolvedSkillExposureAsset,
): "symlink" | "copy-mirror" | "legacy-clean-managed" | "conflict" {
  const absolutePath = relativePathToTarget(targetDir, asset.relativePath);
  const stats = lstatSync(absolutePath);

  if (stats.isSymbolicLink()) {
    const currentTarget = path.resolve(
      path.dirname(absolutePath),
      readlinkSync(absolutePath),
    );
    const expectedTarget = relativePathToTarget(
      targetDir,
      asset.skillExposure.canonicalPayloadPath,
    );
    return path.resolve(currentTarget) === path.resolve(expectedTarget)
      ? "symlink"
      : "conflict";
  }

  if (!stats.isDirectory()) {
    return "conflict";
  }

  if (copyMirrorMatches(asset.copyMirrorAssets, targetDir, asset.relativePath)) {
    return "copy-mirror";
  }

  return "conflict";
}

function isCleanManifestOwnedLegacySkillExposureDirectory(
  targetDir: string,
  relativePath: string,
  existingManifest: InstallManifest | null,
): boolean {
  const absolutePath = relativePathToTarget(targetDir, relativePath);
  if (!existingManifest || !existsSync(absolutePath) || !lstatSync(absolutePath).isDirectory()) {
    return false;
  }

  const descendantPaths = listDescendantFilePaths(absolutePath).map((filePath) =>
    normalizeSkillDescendantPath(targetDir, relativePath, filePath),
  );
  if (descendantPaths.length === 0) {
    return false;
  }

  return descendantPaths.every((descendantPath) => {
    const manifestEntry = existingManifest.files[descendantPath];
    return (
      manifestEntry !== undefined &&
      isLegacySkillSourceId(manifestEntry.sourceId) &&
      getManifestFileHash(
        descendantPath,
        readFileSync(relativePathToTarget(targetDir, descendantPath)),
      ) === manifestEntry.hash
    );
  });
}

function isLegacySkillSourceId(sourceId: string): boolean {
  return (
    sourceId.startsWith("skill-stub:") ||
    sourceId.startsWith("skill:") ||
    sourceId.startsWith("skill-asset:") ||
    sourceId.startsWith("retired-skill-asset:")
  );
}

function isCleanLegacySkillExposureDirectory(
  targetDir: string,
  relativePath: string,
  previousSkillContent: Map<string, FileContent>,
): boolean {
  const absolutePath = relativePathToTarget(targetDir, relativePath);
  if (!existsSync(absolutePath) || !lstatSync(absolutePath).isDirectory()) {
    return false;
  }

  const descendantPaths = listDescendantFilePaths(absolutePath).map((filePath) =>
    normalizeSkillDescendantPath(targetDir, relativePath, filePath),
  );
  if (descendantPaths.length === 0) {
    return true;
  }

  return descendantPaths.every((descendantPath) => {
    const expectedContent = previousSkillContent.get(descendantPath);
    return (
      expectedContent !== undefined &&
      contentEquals(readFileSync(relativePathToTarget(targetDir, descendantPath)), expectedContent)
    );
  });
}

function copyMirrorMatches(
  copyMirrorAssets: ResolvedFileAsset[],
  targetDir: string,
  exposurePath: string,
): boolean {
  const absoluteExposurePath = relativePathToTarget(targetDir, exposurePath);
  if (!existsSync(absoluteExposurePath) || !lstatSync(absoluteExposurePath).isDirectory()) {
    return false;
  }

  const expectedContentByPath = new Map(
    copyMirrorAssets.map((asset) => [normalizePlanPath(asset.relativePath), asset.content]),
  );
  const existingFiles = listDescendantFilePaths(absoluteExposurePath).map((filePath) =>
    normalizeSkillDescendantPath(targetDir, exposurePath, filePath),
  );

  if (existingFiles.length !== expectedContentByPath.size) {
    return false;
  }

  return existingFiles.every((relativePath) => {
    const expectedContent = expectedContentByPath.get(relativePath);
    return (
      expectedContent !== undefined &&
      contentEquals(readFileSync(relativePathToTarget(targetDir, relativePath)), expectedContent)
    );
  });
}

function listDescendantFilePaths(root: string): string[] {
  const entries = readdirSync(root, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const entryPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      return listDescendantFilePaths(entryPath);
    }
    if (entry.isFile()) {
      return [entryPath];
    }
    return [];
  });
}

function isManagedSkillExposurePath(
  absolutePath: string,
  targetDir: string,
  relativePath: string,
  previousSkillContent: Map<string, FileContent>,
  manifestSkillExposure?: InstallManifest["files"][string]["skillExposure"],
): boolean {
  const stats = lstatSync(absolutePath);
  if (stats.isSymbolicLink()) {
    if (manifestSkillExposure?.canonicalPayloadPath) {
      return skillExposureSymlinkTargetMatches(
        absolutePath,
        targetDir,
        manifestSkillExposure.canonicalPayloadPath,
      );
    }

    return skillExposureDescendantsMatch(targetDir, relativePath, previousSkillContent);
  }
  return (
    stats.isDirectory() &&
    isCleanLegacySkillExposureDirectory(targetDir, relativePath, previousSkillContent)
  );
}

function skillExposureSymlinkTargetMatches(
  absolutePath: string,
  targetDir: string,
  canonicalPayloadPath: string,
): boolean {
  const currentTarget = path.resolve(path.dirname(absolutePath), readlinkSync(absolutePath));
  const expectedTarget = relativePathToTarget(targetDir, canonicalPayloadPath);
  return path.resolve(currentTarget) === path.resolve(expectedTarget);
}

function skillExposureDescendantsMatch(
  targetDir: string,
  relativePath: string,
  previousSkillContent: Map<string, FileContent>,
): boolean {
  const absolutePath = relativePathToTarget(targetDir, relativePath);
  if (!existsSync(absolutePath) || !statSync(absolutePath).isDirectory()) {
    return false;
  }

  const descendantPaths = listDescendantFilePaths(absolutePath).map((filePath) =>
    normalizeSkillDescendantPath(targetDir, relativePath, filePath),
  );

  return descendantPaths.every((descendantPath) => {
    const expectedContent = previousSkillContent.get(descendantPath);
    return (
      expectedContent !== undefined &&
      contentEquals(readFileSync(relativePathToTarget(targetDir, descendantPath)), expectedContent)
    );
  });
}

function normalizeSkillDescendantPath(
  targetDir: string,
  skillRootPath: string,
  descendantPath: string,
): string {
  return path.isAbsolute(skillRootPath)
    ? normalizePlanPath(descendantPath)
    : normalizePlanPath(path.relative(targetDir, descendantPath));
}

function isSkillExposurePath(relativePath: string): boolean {
  const normalizedPath = normalizePlanPath(relativePath);
  return (
    normalizedPath.startsWith(".claude/skills/") ||
    normalizedPath.startsWith(".agents/skills/") ||
    normalizedPath.includes("/.claude/skills/") ||
    normalizedPath.includes("/.agents/skills/")
  );
}

function comparePlannedActions(left: PlannedAction, right: PlannedAction): number {
  const leftLegacyRemoval = isLegacySystemResourceRemoval(left);
  const rightLegacyRemoval = isLegacySystemResourceRemoval(right);
  if (leftLegacyRemoval !== rightLegacyRemoval) {
    return leftLegacyRemoval ? 1 : -1;
  }
  if (left.relativePath === right.relativePath) {
    return getActionOrder(left) - getActionOrder(right);
  }

  if (isDescendantPath(right.relativePath, left.relativePath)) {
    return getAncestorActionOrder(left) - getDescendantActionOrder(right);
  }

  if (isDescendantPath(left.relativePath, right.relativePath)) {
    return getDescendantActionOrder(left) - getAncestorActionOrder(right);
  }

  return left.relativePath.localeCompare(right.relativePath);
}

function isLegacySystemResourceRemoval(action: PlannedAction): boolean {
  return (
    action.type === "remove-managed" &&
    action.reason?.startsWith("Remove verified legacy system resource after ") === true
  );
}

function hasVerifiedLegacySystemResourceOwnership(
  manifest: InstallManifest,
  relativePath: string,
  entry: InstallManifest["files"][string],
): boolean {
  if (
    manifest.schemaVersion === 1 &&
    isLegacySamePathSource(entry.sourceId, relativePath) &&
    entry.ownershipClass === undefined
  ) {
    return true;
  }
  if (entry.ownershipClass === "managed-projection") {
    return hasVerifiedResourceOwnership(manifest, relativePath, entry.sourceId);
  }
  if (entry.ownershipClass === "managed-block") {
    return (
      entry.sourceId === `file:${relativePath}` ||
      entry.sourceId.startsWith("router:")
    );
  }
  if (
    entry.ownershipClass !== undefined &&
    entry.ownershipClass !== "managed-snapshot"
  ) {
    return false;
  }
  return (
    entry.sourceId === `file:${relativePath}` &&
    entry.systemAsset?.logicalAssetId === relativePath &&
    entry.systemAsset.hashAlgorithm === "sha256" &&
    entry.systemAsset.expectedHashes.includes(entry.hash)
  );
}

function getActionOrder(action: PlannedAction): number {
  return action.type === "remove-managed" ? 0 : 1;
}

function getAncestorActionOrder(action: PlannedAction): number {
  return action.skillExposure && action.type !== "remove-managed" ? 2 : 1;
}

function getDescendantActionOrder(action: PlannedAction): number {
  return action.type === "remove-managed" ? 0 : 1;
}

function isDescendantPath(candidate: string, possibleAncestor: string): boolean {
  const normalizedCandidate = normalizePlanPath(candidate);
  const normalizedAncestor = normalizePlanPath(possibleAncestor);
  return normalizedCandidate.startsWith(`${normalizedAncestor}/`);
}

function getManagedFileConflictResolution(
  relativePath: string,
  classification: ReviewableManagedFileConflictClassification | null,
  managedFileConflictResolutions?: ManagedFileConflictResolutions,
): ManagedFileConflictResolution | null {
  if (!classification) {
    return null;
  }

  return managedFileConflictResolutions?.[relativePath] ?? null;
}

type ReviewableManagedFileConflictClassification = {
  group: ManagedFileConflictGroup;
  instructionKind?: InstructionKind;
  scope?: "file" | "managed-block";
};

export function classifyReviewableManagedFileConflictPath(
  relativePath: string,
  options: { isDesiredSkillAsset?: boolean } = {},
): ReviewableManagedFileConflictClassification | null {
  if (options.isDesiredSkillAsset || isSkillAssetPath(relativePath)) {
    return {
      group: "skills",
      instructionKind: getInstructionKindForPath(relativePath) ?? undefined,
    };
  }

  if (
    relativePath.startsWith(".make-docs/contracts/") ||
    relativePath.startsWith(".make-docs/references/") ||
    relativePath.startsWith("docs/assets/references/")
  ) {
    return {
      group: "references",
      instructionKind: getInstructionKindForPath(relativePath) ?? undefined,
    };
  }

  if (
    relativePath.startsWith(".make-docs/templates/") ||
    relativePath.startsWith("docs/assets/templates/")
  ) {
    return {
      group: "templates",
      instructionKind: getInstructionKindForPath(relativePath) ?? undefined,
    };
  }

  if (relativePath.startsWith("docs/assets/prompts/")) {
    return {
      group: "prompts",
      instructionKind: getInstructionKindForPath(relativePath) ?? undefined,
    };
  }

  const instructionKind = getInstructionKindForPath(relativePath);
  if (instructionKind) {
    return {
      group: "agent-instructions",
      instructionKind,
      scope: "managed-block",
    };
  }

  return {
    group: "managed-files",
  };
}

function getInstructionKindForPath(relativePath: string): InstructionKind | null {
  const basename = path.posix.basename(relativePath);
  return INSTRUCTION_KINDS.includes(basename as InstructionKind)
    ? (basename as InstructionKind)
    : null;
}

function isSkillAssetPath(relativePath: string): boolean {
  return (
    relativePath.startsWith(".make-docs/agentics/skills/") ||
    relativePath.startsWith(".claude/skills/") ||
    relativePath.startsWith(".claude/skill-assets/") ||
    relativePath.startsWith(".agents/skills/") ||
    relativePath.startsWith(".agents/skill-assets/")
  );
}

function getManagedFileConflictOverwriteReason(
  classification: ReviewableManagedFileConflictClassification,
): string {
  if (classification.scope === "managed-block") {
    return "Reassert the make-docs managed block inside the existing agent instruction file.";
  }

  switch (classification.group) {
    case "agent-instructions":
      return "Overwrite existing conflicting agent instruction file.";
    case "managed-files":
      return "Overwrite existing conflicting managed file.";
    case "prompts":
      return "Overwrite existing conflicting prompt file.";
    case "references":
      return "Overwrite existing conflicting reference file.";
    case "skills":
      return "Overwrite existing conflicting skill file.";
    case "templates":
      return "Overwrite existing conflicting template file.";
  }
}

/** Text that an earlier published version shipped is no edit of the person (PRD 18 R-UPGRADE-CLASS-15). */
function olderTextNote(relativePath: string, currentHash: string | null): string {
  const version = currentHash === null ? null : publishedTextVersion(relativePath, currentHash);
  return version ? `This file has older Make Docs text (first in ${version}). The cause is unknown. ` : "";
}

function getManagedFileConflictSkipReason(
  classification: ReviewableManagedFileConflictClassification | null,
  resolution: ManagedFileConflictResolution | null,
  isManifestOwned: boolean,
): string {
  if (!classification) {
    return isManifestOwned
      ? "Existing managed file differs from the recorded manifest."
      : "Unmanaged file already exists with different content.";
  }

  if (resolution === "skip") {
    if (classification.scope === "managed-block") {
      return "Existing conflicting make-docs managed block was explicitly kept.";
    }

    return `Existing conflicting ${getManagedFileConflictGroupLabel(
      classification.group,
    )} was explicitly skipped.`;
  }

  if (classification.scope === "managed-block") {
    return "Existing conflicting make-docs managed block was skipped because no reassert resolution was provided.";
  }

  return `Existing conflicting ${getManagedFileConflictGroupLabel(
    classification.group,
  )} was skipped because no overwrite resolution was provided.`;
}

function getManagedFileConflictGroupLabel(group: ManagedFileConflictGroup): string {
  switch (group) {
    case "agent-instructions":
      return "agent instruction file";
    case "managed-files":
      return "managed file";
    case "prompts":
      return "prompt file";
    case "references":
      return "reference file";
    case "skills":
      return "skill file";
    case "templates":
      return "template file";
  }
}

function getManifestHashForAsset(asset: ResolvedInstallAsset): string {
  if (isSkillExposureAsset(asset)) {
    return getSkillExposureHash(asset);
  }

  const manifestHash = getManifestFileHash(asset.relativePath, asset.content);
  if (manifestHash === null) {
    throw new Error(`Instruction asset ${asset.relativePath} is missing a valid managed block.`);
  }

  return manifestHash;
}

function getSkillExposureHash(asset: ResolvedSkillExposureAsset): string {
  return hashText(
    JSON.stringify({
      canonicalPayloadPath: normalizePlanPath(asset.skillExposure.canonicalPayloadPath),
      copyMirrorHashes: asset.copyMirrorAssets.map((copyAsset) => [
        normalizePlanPath(path.relative(asset.relativePath, copyAsset.relativePath)),
        hashText(copyAsset.content),
      ]),
      exposurePath: normalizePlanPath(asset.skillExposure.exposurePath),
      harness: asset.skillExposure.harness,
      installName: asset.skillExposure.installName,
      preferredMode: asset.skillExposure.preferredMode,
      skillName: asset.skillExposure.skillName,
      symlinkTarget: normalizePlanPath(asset.skillExposure.symlinkTarget),
    }),
  );
}

function isSkillExposureAsset(
  asset: ResolvedInstallAsset,
): asset is ResolvedSkillExposureAsset {
  return asset.kind === "skill-exposure";
}

function normalizePlanPath(relativePath: string): string {
  return relativePath.replace(/\\/g, "/");
}

function getCurrentManifestHash(
  relativePath: string,
  content: string,
  sourceSchemaVersion: number | null,
): string | null {
  return getManifestFileHashForSourceSchema(
    relativePath,
    content,
    sourceSchemaVersion,
  );
}

function getPlannedUpdateContent(asset: ResolvedAsset, currentContent: string): string {
  if (!isInstructionPath(asset.relativePath)) {
    return asset.content;
  }

  const parsed = parseManagedBlock(asset.content);
  if (parsed.state !== "valid" || parsed.body === null) {
    return asset.content;
  }

  return upsertManagedBlock(currentContent, parsed.body).content;
}

function isInstructionPath(relativePath: string): boolean {
  return getInstructionKindForPath(relativePath) !== null;
}

function instructionHasNoOutsideContent(content: string): boolean {
  const parsed = parseManagedBlock(content);
  return (
    parsed.state === "valid" &&
    parsed.prefix.trim().length === 0 &&
    parsed.suffix.trim().length === 0
  );
}

function getInstructionMigrationContent(
  asset: ResolvedAsset,
  currentContent: string,
  manifestEntry: InstallManifest["files"][string] | undefined,
  currentHash: string | null,
): { content: string; reason: string } | null {
  if (!isInstructionPath(asset.relativePath)) {
    return null;
  }

  if (manifestEntry?.ownershipClass === "project-owned") {
    return null;
  }

  const currentBlock = parseManagedBlock(currentContent);
  if (currentBlock.state !== "absent") {
    if (
      currentBlock.state === "valid" &&
      currentHash !== null &&
      manifestEntry?.hash === currentHash
    ) {
      return {
        content: getPlannedUpdateContent(asset, currentContent),
        reason: "Refresh the manifest-owned instruction block to the current routing.",
      };
    }

    return null;
  }

  if (manifestEntry) {
    if (manifestEntry.hash !== hashText(currentContent)) {
      return null;
    }

    return {
      content: asset.content,
      reason: "Migrate legacy instruction file to the managed-block model.",
    };
  }

  return {
    content: getPlannedUpdateContent(asset, currentContent),
    reason: "Insert the make-docs managed block into the existing instruction file.",
  };
}

function getSchemaOneInstructionOwnershipStop(
  manifest: InstallManifest | null,
  relativePath: string,
  currentContent: string,
): string | null {
  if (manifest?.schemaVersion !== 1 || !isInstructionPath(relativePath)) {
    return null;
  }

  const parsed = parseManagedBlock(currentContent);
  if (parsed.state !== "absent") {
    return "Schema-1 instruction ownership is contradictory because V2 managed-block markers are present.";
  }

  const entry = manifest.files[relativePath];
  if (!entry) {
    return null;
  }
  if (entry.hash !== hashText(currentContent)) {
    return "Schema-1 whole-file instruction ownership does not match the recorded path and hash.";
  }

  return null;
}

function hasVerifiedResourceOwnership(
  manifest: InstallManifest | null,
  relativePath: string,
  sourceId: string,
): boolean {
  if (!manifest?.resourceProjection || !sourceId.startsWith("resource:")) {
    return false;
  }
  const uri = sourceId.slice("resource:".length);
  const entry = manifest.resourceProjection.resources[uri];
  const manifestFile = manifest.files[relativePath];
  return Boolean(
    entry &&
      entry.uri === uri &&
      entry.managedDestination === relativePath &&
      entry.ownershipClass === "managed-snapshot" &&
      entry.lifecycleDisposition === "active" &&
      manifestFile?.ownershipClass === "managed-projection" &&
      manifestFile.sourceId === sourceId &&
      manifestFile.hash === entry.installedDigest,
  );
}

function getVerifiedProjectOwnedResourceOverride(
  manifest: InstallManifest | null,
  relativePath: string,
  sourceId: string,
  currentHash: string | null,
): {
  uri: string;
  file: InstallManifest["files"][string];
  resource: NonNullable<InstallManifest["resourceProjection"]>["resources"][string];
} | null {
  if (!manifest?.resourceProjection || !sourceId.startsWith("resource:") || !currentHash) {
    return null;
  }
  const uri = sourceId.slice("resource:".length);
  const resource = manifest.resourceProjection.resources[uri];
  const file = manifest.files[relativePath];
  if (
    !resource ||
    resource.uri !== uri ||
    resource.managedDestination !== relativePath ||
    resource.ownershipClass !== "project-owned" ||
    resource.lifecycleDisposition !== "active" ||
    resource.installedDigest !== currentHash ||
    file?.ownershipClass !== "project-owned" ||
    file.sourceId !== sourceId ||
    file.hash !== currentHash
  ) {
    return null;
  }
  return {
    uri,
    file: { ...file },
    resource: { ...resource },
  };
}

function hasVerifiedCleanLegacyManagedOwnership(
  manifest: InstallManifest | null,
  relativePath: string,
  currentHash: string | null,
): boolean {
  if (!manifest || manifest.schemaVersion >= 4 || !currentHash) return false;
  const entry = manifest.files[relativePath];
  if (
    !entry ||
    entry.hash !== currentHash ||
    !isLegacySamePathSource(entry.sourceId, relativePath) ||
    (entry.ownershipClass !== undefined && entry.ownershipClass !== "managed-snapshot")
  ) {
    return false;
  }
  if (!entry.systemAsset) return manifest.schemaVersion === 1;
  return (
    entry.systemAsset.logicalAssetId === relativePath &&
    entry.systemAsset.localPath === relativePath &&
    entry.systemAsset.sourcePackage === manifest.packageName &&
    entry.systemAsset.hashAlgorithm === "sha256" &&
    entry.systemAsset.expectedHashes.includes(entry.hash)
  );
}

function isLegacySamePathSource(sourceId: string, relativePath: string): boolean {
  return sourceId === `file:${relativePath}` || sourceId === `build:${relativePath}`;
}

function schemaOneSurfaceHasPreservedContent(options: {
  targetDir: string;
  directory: string;
  manifest: InstallManifest;
}): boolean {
  const surfaceRoot = path.join(options.targetDir, options.directory);
  if (!existsSync(surfaceRoot)) return false;

  const surfaceStat = lstatSync(surfaceRoot);
  if (!surfaceStat.isDirectory() || surfaceStat.isSymbolicLink()) return false;

  const visit = (directory: string): boolean =>
    readdirSync(directory, { withFileTypes: true }).some((entry) => {
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) return visit(absolutePath);

      const relativePath = normalizePlanPath(
        path.relative(options.targetDir, absolutePath),
      );
      const manifestEntry = options.manifest.files[relativePath];
      if (!manifestEntry || manifestEntry.ownershipClass === "project-owned") {
        return true;
      }
      if (!entry.isFile()) return true;

      return hashText(readTextFile(absolutePath)) !== manifestEntry.hash;
    });

  return visit(surfaceRoot);
}

function hasPriorPortableAdoptionProof(manifest: InstallManifest | null): boolean {
  if (manifest?.packageVersion !== "2.0.7") return false;
  return Object.entries(manifest.routerOwnership?.routers ?? {}).some(([relativePath, router]) => {
    const file = manifest.files[relativePath];
    return router.ownershipClass === "project-owned" &&
      router.provenanceState === "verified" &&
      router.lifecycleDisposition === "active" &&
      router.adoptionReceipt?.priorOwnershipClass === "unregistered" &&
      router.installedHash === file?.hash &&
      router.sourceId === file?.sourceId &&
      file?.ownershipClass === "project-owned";
  });
}

function getCarriedOnDemandRouterAssets(options: {
  targetDir: string;
  profile: InstallProfile;
  existingManifest: InstallManifest | null;
  adopt?: boolean;
  completedRemovalHandoff?: boolean;
}): ResolvedAsset[] {
  const manifest = options.existingManifest;
  if (
    (!manifest && !options.adopt) ||
    (manifest && !manifest.routerOwnership &&
      !options.completedRemovalHandoff &&
      manifest.schemaVersion !== 1)
  ) {
    return [];
  }
  const surfaceDirectories = {
    archive: ".make-docs/archive",
    assets: "docs/assets",
  } as const;
  const assets: ResolvedAsset[] = [];
  for (const [surface, directory] of Object.entries(surfaceDirectories)) {
    const surfaceExists = existsSync(path.join(options.targetDir, directory));
    const schemaOneSurfaceNeedsRouters =
      manifest?.schemaVersion === 1 &&
      schemaOneSurfaceHasPreservedContent({
        targetDir: options.targetDir,
        directory,
        manifest,
      });
    for (const asset of createProjectSurfaceRouterAssets(
      options.profile,
      surface as keyof typeof surfaceDirectories,
    )) {
      const proof = manifest?.routerOwnership?.routers[asset.relativePath];
      const file = manifest?.files[asset.relativePath];
      const completedRemovalFileProof =
        options.completedRemovalHandoff === true &&
        file?.sourceId === asset.sourceId &&
        (file.ownershipClass === undefined || file.ownershipClass === "managed-block");
      if (
        (options.adopt && surfaceExists) ||
        completedRemovalFileProof ||
        schemaOneSurfaceNeedsRouters ||
        (surfaceExists &&
          (!proof || proof.routerClass === "bootstrap" || proof.routerClass === "on-demand-surface") &&
          (!proof || (proof.provenanceState === "verified" &&
          proof.ownershipClass === "managed-snapshot" &&
          proof.lifecycleDisposition === "active" &&
          proof.sourceId === asset.sourceId &&
          file?.sourceId === asset.sourceId &&
          file.ownershipClass === "managed-block") ||
          (proof.provenanceState === "verified" &&
          proof.ownershipClass === "project-owned" &&
          proof.lifecycleDisposition === "active" &&
          proof.sourceId === asset.sourceId &&
          proof.installedHash === file?.hash &&
          Boolean(proof.adoptionReceipt) &&
          file?.sourceId === asset.sourceId &&
          file.ownershipClass === "project-owned")))
      ) {
        assets.push(asset);
      }
    }
  }
  return assets.sort((left, right) => left.relativePath.localeCompare(right.relativePath));
}

function assertTextDocumentAsset(asset: ResolvedFileAsset): asserts asset is ResolvedAsset {
  if (typeof asset.content !== "string") throw new Error(`Document asset ${asset.relativePath} must contain text.`);
}

/** Legacy ownership is input to explicit reviewed adoption or removal only. */
export function assertStandardSkillLayout(manifest: InstallManifest | null, targetDir?: string, selections?: import("./types").InstallSelections): void {
  if (selections && (!selections.skills || selections.selectedSkills.length === 0)) return;
  if (targetDir && selections) {
    const oldRoot = path.join(selections.skillScope === "global" ? homedir() : targetDir, ".make-docs/agentics");
    if (lstatSync(oldRoot, {throwIfNoEntry:false})) throw new Error(`Existing legacy directory needs inspection and reviewed cutover before Skill changes: ${oldRoot}. Preserve its content. Review named owned Skills with setup skills --adopt-existing <selected names> --dry-run, then --review <digest>. Unowned or unknown legacy content needs an explicit resolution before normal setup.`);
  }

  if ((manifest?.skillFiles ?? []).some(p => /(?:^|\/)\.make-docs\/agentics\/skills(?:\/|$)/.test(p.replace(/\\/g, "/"))) || Object.entries(manifest?.files ?? {}).some(([p, entry]) =>
    /(?:^|\/)\.make-docs\/agentics\/skills(?:\/|$)/.test(p.replace(/\\/g, "/")) ||
    /(?:^|\/)\.make-docs\/agentics\/skills(?:\/|$)/.test(entry.skillExposure?.canonicalPayloadPath ?? ""))) {
    throw new Error("Legacy Skill layout needs reviewed cutover. Run setup skills --adopt-existing <selected names> --dry-run with the same target, scope, and tools; review the result, then repeat with --review <digest>. Existing content is preserved.");
  }
}

function assertStandardSkillDestinations(manifest: InstallManifest | null, assets: ResolvedInstallAsset[]): void {
  if (!manifest) return;
  const entries = Object.entries(manifest.files);
  if (assets.some(asset => isSkillExposureAsset(asset)
    ? entries.some(([p, entry]) => p.startsWith(asset.relativePath + "/") && (entry.sourceId.startsWith("skill:shared:") || entry.sourceId.startsWith("skill-shared-asset:")))
    : entries.some(([p, entry]) => entry.skillExposure && asset.relativePath.startsWith(p + "/")))) {
    throw new Error("The selected Skill tools change a native link or canonical directory. Run setup skills --adopt-existing <selected names> --dry-run with the new target, scope, and tools; review the result, then repeat with --review <digest>. Existing content is preserved.");
  }
}

/** Legacy mirrors duplicate provider/config authority; keep the baseline in the current compact shape. */
function carryResourceProjectionEntry(record: import("./types").ManifestResourceProjectionEntry): import("./types").ManifestResourceProjectionEntry {
  if (!("type" in record)) return record;
  return {uri:record.uri,managedDestination:record.managedDestination,ownershipClass:record.ownershipClass,installedDigest:record.installedDigest,hashAlgorithm:record.hashAlgorithm,lastVerifiedAt:record.lastVerifiedAt,lifecycleDisposition:record.lifecycleDisposition};
}
