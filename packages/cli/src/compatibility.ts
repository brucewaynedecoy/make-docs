import { resolveStoreRoot } from "./store/paths";
import { LedgerInvalidError, loadManifest } from "./manifest";
import { classifyInstalledAssets } from "./operations/installed-assets";
import { previewLegacyInstallationState } from "./store/legacy-installation";
import { readInstallationManifest, readInstallationStatus } from "./store/installation-state";
import { existsSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createAuditReport } from "./audit";
import { parseManagedBlock } from "./managed-block";
import {
  getManifestFileHash,
  getManifestFileHashForSourceSchema,
  getManifestPath,
  validateAndMigrateManifest,
  MANIFEST_RELATIVE_PATH,
} from "./manifest";
import { assertManagedPathHasNoSymlinks, readPackageFile, relativePathToTarget } from "./utils";
import type {
  AuditReport,
  CompatibilityDisposition,
  CompatibilitySourceState,
  InstallManifest,
  InstallPlan,
  ManifestFileEntry,
  ManifestSystemAssetEntry,
} from "./types";

export interface CompatibilityClassification {
  installation?: {projectId?: string | null; projectRoot: string; storeHome: string; missingLocalInstallationFiles: boolean; nextAction?: string};
  installedAssets?: ReturnType<typeof classifyInstalledAssets>;
  state: CompatibilitySourceState;
  disposition: CompatibilityDisposition;
  targetDir: string;
  manifestPath: string;
  auditReport: AuditReport | null;
  evidence: CompatibilityEvidence;
  printableEvidence: string[];
}

export interface CompatibilityEvidence {
  manifestTrust: {
    present: boolean;
    parseable: boolean;
    schemaVersion: number | null;
    packageIdentityTrusted: boolean;
    selectionsTrusted: boolean;
    managedFileRecordsTrusted: boolean;
    skillRecordsTrusted: boolean;
    materializationProvenanceTrusted: boolean;
    reasons: string[];
  };
  filesystemTrust: {
    managedFilesMatch: boolean;
    managedBlocksValid: boolean;
    recognizableManagedPaths: string[];
    modifiedPaths: string[];
    missingPaths: string[];
    ambiguousFallbackPaths: string[];
    nonMakeDocsPathCollisions: string[];
    reasons: string[];
  };
  bootstrapTrust: {
    requiredLocalBootstrapPresent: boolean;
    missingBootstrapPaths: string[];
    reasons: string[];
  };
  skillTrust: {
    selectedSkillsTrusted: boolean;
    missingSkillOutputs: string[];
    modifiedSkillOutputs: string[];
    reasons: string[];
  };
  providerCacheTrust: {
    mode: InstallManifest["systemAssetMaterialization"]["mode"] | null;
    trusted: boolean;
    providerAvailable: boolean;
    cacheUsable: boolean;
    staleHashes: string[];
    reasons: string[];
  };
}

interface RawManifestRead {
  present: boolean;
  parseable: boolean;
  schemaVersion: number | null;
  manifest: InstallManifest | null;
  errorMessage?: string;
}

const STATE_DISPOSITIONS = {
  "clean-v1": "migrate",
  "clean-v2-full-snapshot": "sync",
  "clean-v2-provider-backed": "sync",
  "clean-v2-hybrid-pinned-cache": "sync",
  "modified-v1": "migrate-with-review",
  "partial-install": "migrate-with-review",
  "malformed-manifest": "backup-and-reinstall",
  "missing-manifest-recognizable": "migrate-with-review",
  "unknown-shape": "manual-review-required",
} as const satisfies Record<CompatibilitySourceState, CompatibilityDisposition>;

// Recognition fingerprints are legacy input evidence only. They do not define
// the desired router topology. router-paths.ts remains the desired-state authority.
const LEGACY_RECOGNITION_FINGERPRINT_PATHS = [
  "AGENTS.md",
  "CLAUDE.md",
  "docs/AGENTS.md",
  "docs/CLAUDE.md",
  "docs/assets/AGENTS.md",
  "docs/assets/artifacts/AGENTS.md",
  "docs/assets/archive/AGENTS.md",
  "docs/assets/library/AGENTS.md",
  ".make-docs/system/references/lifecycle.md",
  ".make-docs/system/contracts/guide-contract.md",
  ".make-docs/system/templates/history-record.md",
] as const;

const OPTIONAL_LOCAL_BOOTSTRAP_PATHS = new Set([
  ".make-docs/config.yaml",
  ".make-docs/contracts/custom",
  ".make-docs/references/custom",
  ".make-docs/scripts/custom",
  ".make-docs/templates/custom",
]);

export async function classifyCompatibilityState(options: {
  targetDir: string;
  homeDir?: string;
  /** Authenticated MCP diagnostics without a project grant may inspect identity only. */
  identityOnly?: boolean;
  /** Setup before a Store conversion: read the ledger from this schema 9 Store. No other caller reads a legacy Store. */
  reviewSchema9StoreRoot?: string;
}): Promise<CompatibilityClassification> {
  const targetDir = path.resolve(options.targetDir);
  const homeDir = path.resolve(options.homeDir ?? os.homedir());
  const manifestPath = getManifestPath(targetDir);
  if (options.identityOnly) {
    const status = readInstallationStatus(targetDir, resolveStoreRoot());
    const projectId = "projectId" in status && typeof status.projectId === "string" ? status.projectId : null;
    const evidence = createFallbackEvidence({present: false, parseable: false, schemaVersion: null, manifestReason: status.nextAction, fallback: {recognizableManagedPaths: [], ambiguousFallbackPaths: [], nonMakeDocsPathCollisions: [], reasons: [status.nextAction]}});
    return {...createClassification({state: projectId ? "partial-install" : "unknown-shape", disposition: projectId ? "migrate-with-review" : "manual-review-required", targetDir, manifestPath, auditReport: null, evidence}), installation: {projectId, projectRoot: status.projectRoot, storeHome: resolveStoreRoot(), missingLocalInstallationFiles: true, nextAction: status.nextAction}};
  }
  const rawManifest = readRawManifest(targetDir, options.reviewSchema9StoreRoot);

  if (!rawManifest.present) {
    return classifyManifestMissing({ targetDir, homeDir, manifestPath });
  }

  if (!rawManifest.parseable || rawManifest.manifest === null) {
    return classifyMalformedManifest({
      targetDir,
      homeDir,
      manifestPath,
      rawManifest,
    });
  }

  const localStatus = !existsSync(path.join(targetDir, ".make-docs/config.yaml")) ? readInstallationStatus(targetDir, resolveStoreRoot()) : null;
  if (localStatus && "missingLocalInstallationFiles" in localStatus && localStatus.missingLocalInstallationFiles) {
    // This diagnostic has no project grant: report its own Store identity only,
    // without auditing project bodies, global Skills, or host configuration.
    const evidence = createFallbackEvidence({present: true, parseable: true, schemaVersion: rawManifest.manifest.schemaVersion, manifestReason: localStatus.nextAction, fallback: {recognizableManagedPaths: [], ambiguousFallbackPaths: [], nonMakeDocsPathCollisions: [], reasons: [localStatus.nextAction]}});
    return {...createClassification({state: "partial-install", disposition: "migrate-with-review", targetDir, manifestPath, auditReport: null, evidence}), installation: {projectId: rawManifest.manifest.projectId, projectRoot: targetDir, storeHome: resolveStoreRoot(), missingLocalInstallationFiles: true, nextAction: localStatus.nextAction}};
  }
  const installedAssets = classifyInstalledAssets(targetDir, rawManifest.manifest);
  const installation = {projectId: rawManifest.manifest.projectId, projectRoot: targetDir, storeHome: resolveStoreRoot(), missingLocalInstallationFiles: installedAssets.items.some(item => item.integrity === "missing")};
  if (installedAssets.state === "unsafe") {
    const evidence = createFallbackEvidence({present: true, parseable: true, schemaVersion: rawManifest.manifest.schemaVersion, manifestReason: "The installation record loads; unsafe paths were inspected without reading through links.", fallback: {recognizableManagedPaths: [], ambiguousFallbackPaths: installedAssets.items.filter(item => item.integrity === "unsafe").map(item => item.path), nonMakeDocsPathCollisions: [], reasons: ["Unsafe managed paths require review before file reads."]}});
    return {...createClassification({state: "partial-install", disposition: "migrate-with-review", targetDir, manifestPath, auditReport: null, evidence}), installedAssets, installation};
  }
  const classification = await classifyManifestPresent({
    targetDir,
    homeDir,
    manifestPath,
    rawManifest,
    manifest: rawManifest.manifest,
  });
  return { ...classification, installedAssets, installation };
}

export function scopeCompatibilityToInstallPlan(options: {
  classification: CompatibilityClassification;
  plan: InstallPlan;
  completedRemovalHandoff: boolean;
}): CompatibilityClassification {
  const { classification, plan, completedRemovalHandoff } = options;
  if (!completedRemovalHandoff) {
    return classification;
  }

  const plannedActions = new Map(
    plan.actions.map((action) => [action.relativePath, action]),
  );
  const isUnresolvedPlannedPath = (relativePath: string): boolean => {
    const action = plannedActions.get(relativePath);
    return Boolean(
      action &&
      (action.type === "skip-conflict" || plan.stops?.includes(relativePath)),
    );
  };
  const filesystemTrust = classification.evidence.filesystemTrust;
  const ambiguousFallbackPaths = filesystemTrust.ambiguousFallbackPaths.filter((relativePath) =>
    isUnresolvedPlannedPath(relativePath)
  );
  const nonMakeDocsPathCollisions = filesystemTrust.nonMakeDocsPathCollisions.filter((relativePath) =>
    isUnresolvedPlannedPath(relativePath)
  );
  const reasons = filesystemTrust.reasons.filter(
    (reason) =>
      !reason.startsWith("Ambiguous fallback paths:") &&
      !reason.startsWith("Non-make-docs path collisions:") &&
      !reason.startsWith("Completed reviewed removal:"),
  );
  if (ambiguousFallbackPaths.length > 0) {
    reasons.push(`Ambiguous planned fallback paths: ${ambiguousFallbackPaths.join(", ")}.`);
  }
  if (nonMakeDocsPathCollisions.length > 0) {
    reasons.push(`Non-make-docs planned path collisions: ${nonMakeDocsPathCollisions.join(", ")}.`);
  }
  if (completedRemovalHandoff) {
    reasons.push(
      "Completed reviewed removal: the same verified checkout and backup provide the plain-setup reinstall handoff.",
    );
  }

  const disposition =
    (classification.state === "missing-manifest-recognizable" ||
      classification.state === "unknown-shape") &&
      ambiguousFallbackPaths.length === 0 &&
      nonMakeDocsPathCollisions.length === 0
      ? "migrate-with-review"
      : classification.disposition;
  const evidence: CompatibilityEvidence = {
    ...classification.evidence,
    filesystemTrust: {
      ...filesystemTrust,
      managedBlocksValid:
        classification.state === "missing-manifest-recognizable" ||
        classification.state === "unknown-shape"
          ? ambiguousFallbackPaths.length === 0
          : filesystemTrust.managedBlocksValid,
      ambiguousFallbackPaths,
      nonMakeDocsPathCollisions,
      reasons,
    },
  };

  return {
    ...classification,
    disposition,
    evidence,
    printableEvidence: [
      `state=${classification.state}`,
      `disposition=${disposition}`,
      ...formatAuditSkillSelectionEvidence(classification.auditReport),
      ...evidence.manifestTrust.reasons.map((reason) => `manifest: ${reason}`),
      ...evidence.filesystemTrust.reasons.map((reason) => `filesystem: ${reason}`),
      ...evidence.bootstrapTrust.reasons.map((reason) => `bootstrap: ${reason}`),
      ...evidence.skillTrust.reasons.map((reason) => `skills: ${reason}`),
      ...evidence.providerCacheTrust.reasons.map((reason) => `provider-cache: ${reason}`),
    ],
  };
}

export function formatCompatibilityClassification(
  classification: CompatibilityClassification,
): string[] {
  return classification.printableEvidence;
}

function classifyManifestPresent(options: {
  targetDir: string;
  homeDir: string;
  manifestPath: string;
  rawManifest: RawManifestRead;
  manifest: InstallManifest;
}): Promise<CompatibilityClassification> {
  return classifyManifestPresentAsync(options);
}

async function classifyManifestPresentAsync(options: {
  targetDir: string;
  homeDir: string;
  manifestPath: string;
  rawManifest: RawManifestRead;
  manifest: InstallManifest;
}): Promise<CompatibilityClassification> {
  const { targetDir, homeDir, manifestPath, rawManifest, manifest } = options;
  const auditReport = await createAuditReport({
    targetDir,
    homeDir,
    manifest,
  });
  const filesystemTrust = evaluateFilesystemTrust(targetDir, manifest);
  const bootstrapTrust = evaluateBootstrapTrust(targetDir, manifest);
  const skillTrust = evaluateSkillTrust(targetDir, manifest, filesystemTrust);
  const providerCacheTrust = evaluateProviderCacheTrust(manifest);
  const manifestTrust = {
    present: true,
    parseable: true,
    schemaVersion: rawManifest.schemaVersion,
    packageIdentityTrusted: Boolean(manifest.packageName && manifest.packageVersion),
    selectionsTrusted: manifest.selections !== null,
    managedFileRecordsTrusted: Object.keys(manifest.files).length > 0,
    skillRecordsTrusted: Array.isArray(manifest.skillFiles),
    materializationProvenanceTrusted: providerCacheTrust.trusted,
    reasons: [] as string[],
  };

  pushReason(
    manifestTrust.reasons,
    manifestTrust.packageIdentityTrusted,
    "Manifest package identity is present.",
    "Manifest package identity is missing.",
  );
  pushReason(
    manifestTrust.reasons,
    manifestTrust.managedFileRecordsTrusted,
    "Manifest includes managed-file records.",
    "Manifest has no managed-file records.",
  );
  pushReason(
    manifestTrust.reasons,
    manifestTrust.materializationProvenanceTrusted,
    "System asset provenance is trusted.",
    "System asset provenance is incomplete or unavailable.",
  );

  const trustedFilesystem =
    filesystemTrust.managedFilesMatch &&
    filesystemTrust.managedBlocksValid &&
    bootstrapTrust.requiredLocalBootstrapPresent &&
    skillTrust.selectedSkillsTrusted;
  const schemaVersion = rawManifest.schemaVersion;
  const mode = manifest.systemAssetMaterialization?.mode ?? "full-snapshot";

  let state: CompatibilitySourceState;
  if (!trustedFilesystem) {
    state = schemaVersion === 1 ? "modified-v1" : "partial-install";
  } else if (!providerCacheTrust.trusted) {
    state = "partial-install";
  } else if (schemaVersion === 1) {
    state = "clean-v1";
  } else if (mode === "provider-backed") {
    state = "clean-v2-provider-backed";
  } else if (mode === "hybrid-pinned-cache") {
    state = "clean-v2-hybrid-pinned-cache";
  } else {
    state = "clean-v2-full-snapshot";
  }

  return createClassification({
    state,
    disposition: STATE_DISPOSITIONS[state],
    targetDir,
    manifestPath,
    auditReport,
    evidence: {
      manifestTrust,
      filesystemTrust,
      bootstrapTrust,
      skillTrust,
      providerCacheTrust,
    },
  });
}

async function classifyManifestMissing(options: {
  targetDir: string;
  homeDir: string;
  manifestPath: string;
}): Promise<CompatibilityClassification> {
  const { targetDir, homeDir, manifestPath } = options;
  const auditReport = await createAuditReport({
    targetDir,
    homeDir,
    manifest: null,
  });
  const fallback = evaluateFallbackRecognition(targetDir);
  const state: CompatibilitySourceState =
    fallback.recognizableManagedPaths.length > 0
      ? "missing-manifest-recognizable"
      : "unknown-shape";
  const disposition: CompatibilityDisposition =
    state === "missing-manifest-recognizable" && fallback.ambiguousFallbackPaths.length > 0
      ? "backup-and-reinstall"
      : STATE_DISPOSITIONS[state];

  return createClassification({
    state,
    disposition,
    targetDir,
    manifestPath,
    auditReport,
    evidence: createFallbackEvidence({
      present: false,
      parseable: false,
      schemaVersion: null,
      fallback,
      manifestReason: "Manifest is missing.",
    }),
  });
}

async function classifyMalformedManifest(options: {
  targetDir: string;
  homeDir: string;
  manifestPath: string;
  rawManifest: RawManifestRead;
}): Promise<CompatibilityClassification> {
  const { targetDir, homeDir, manifestPath, rawManifest } = options;
  const auditReport = await createAuditReport({
    targetDir,
    homeDir,
    manifest: null,
  });
  const fallback = evaluateFallbackRecognition(targetDir);
  const disposition: CompatibilityDisposition =
    fallback.recognizableManagedPaths.length > 0
      ? "backup-and-reinstall"
      : "manual-review-required";

  return createClassification({
    state: "malformed-manifest",
    disposition,
    targetDir,
    manifestPath,
    auditReport,
    evidence: createFallbackEvidence({
      present: true,
      parseable: false,
      schemaVersion: rawManifest.schemaVersion,
      fallback,
      manifestReason:
        rawManifest.errorMessage ?? "Manifest exists but could not be trusted.",
    }),
  });
}

function evaluateFilesystemTrust(
  targetDir: string,
  manifest: InstallManifest,
): CompatibilityEvidence["filesystemTrust"] {
  const modifiedPaths: string[] = [];
  const missingPaths: string[] = [];
  const malformedManagedBlockPaths: string[] = [];

  for (const [relativePath, entry] of Object.entries(manifest.files)) {
    const absolutePath = relativePathToTarget(targetDir, relativePath);
    if (!existsSync(absolutePath)) {
      missingPaths.push(relativePath);
      continue;
    }

    if (entry.skillExposure) {
      continue;
    }

    const content = readFileSync(absolutePath, "utf8");
    const currentHash = getManifestFileHashForSourceSchema(
      relativePath,
      content,
      manifest.schemaVersion,
    );
    if (currentHash === null) {
      malformedManagedBlockPaths.push(relativePath);
      continue;
    }

    if (
      (entry.sourceId.startsWith("router:") || entry.sourceId.startsWith("resource:")) &&
      !hasTrustedLocalOwnershipProof(relativePath, entry, manifest)
    ) {
      modifiedPaths.push(relativePath);
      continue;
    }

    if (
      !manifestEntryMatches(entry, currentHash) &&
      !isTrustedCurrentPackageRefresh(relativePath, entry, currentHash, manifest)
    ) {
      modifiedPaths.push(relativePath);
    }
  }

  const reasons: string[] = [];
  pushReason(
    reasons,
    missingPaths.length === 0,
    "All manifest-managed files are present.",
    `Missing managed files: ${missingPaths.join(", ")}.`,
  );
  pushReason(
    reasons,
    modifiedPaths.length === 0,
    "Manifest-managed file hashes match.",
    `Modified managed files: ${modifiedPaths.join(", ")}.`,
  );
  pushReason(
    reasons,
    malformedManagedBlockPaths.length === 0,
    "Managed instruction blocks are parseable.",
    `Malformed managed blocks: ${malformedManagedBlockPaths.join(", ")}.`,
  );

  return {
    managedFilesMatch: modifiedPaths.length === 0 && missingPaths.length === 0,
    managedBlocksValid: malformedManagedBlockPaths.length === 0,
    recognizableManagedPaths: Object.keys(manifest.files).sort(),
    modifiedPaths,
    missingPaths,
    ambiguousFallbackPaths: [],
    nonMakeDocsPathCollisions: [],
    reasons,
  };
}

function hasTrustedLocalOwnershipProof(
  relativePath: string,
  entry: ManifestFileEntry,
  manifest: InstallManifest,
): boolean {
  if (entry.sourceId.startsWith("router:")) {
    const router = manifest.routerOwnership?.routers[relativePath];
    const commonProof =
      router?.sourceId === entry.sourceId &&
      router.provenanceState === "verified" &&
      router.lifecycleDisposition === "active" &&
      router.installedHash === entry.hash;
    if (entry.ownershipClass === "project-owned") {
      return Boolean(commonProof && router.ownershipClass === "project-owned" &&
        router.adoptionReceipt);
    }
    return Boolean(commonProof && router.ownershipClass === "managed-snapshot" &&
      router.adoptionReceipt === null && router.expectedSourceHash === entry.hash);
  }
  if (entry.sourceId.startsWith("resource:")) {
    const uri = entry.sourceId.slice("resource:".length);
    const resource = manifest.resourceProjection?.resources[uri];
    const commonProof =
      resource?.managedDestination === relativePath &&
      resource.lifecycleDisposition === "active" &&
      resource.installedDigest === entry.hash;
    if (entry.ownershipClass === "project-owned") {
      return Boolean(commonProof && resource.ownershipClass === "project-owned");
    }
    return Boolean(commonProof && resource.ownershipClass === "managed-snapshot" &&
      entry.ownershipClass === "managed-projection");
  }
  return true;
}

function isTrustedCurrentPackageRefresh(
  relativePath: string,
  entry: ManifestFileEntry,
  currentHash: string,
  manifest: InstallManifest,
): boolean {
  let ownershipTrusted = false;
  if (entry.sourceId.startsWith("router:")) {
    const router = manifest.routerOwnership?.routers[relativePath];
    ownershipTrusted =
      router?.sourceId === entry.sourceId &&
      router.ownershipClass === "managed-snapshot" &&
      router.provenanceState === "verified" &&
      router.lifecycleDisposition === "active" &&
      router.installedHash === entry.hash &&
      router.expectedSourceHash === entry.hash;
  } else if (entry.sourceId.startsWith("resource:")) {
    ownershipTrusted = Object.values(manifest.resourceProjection?.resources ?? {}).some(
      (resource) =>
        resource.managedDestination === relativePath &&
        `resource:${resource.uri}` === entry.sourceId &&
        resource.ownershipClass === "managed-snapshot" &&
        resource.provenanceState === "verified" &&
        resource.lifecycleDisposition === "active" &&
        resource.installedDigest === entry.hash,
    );
  } else if (entry.sourceId === `file:${relativePath}`) {
    ownershipTrusted =
      entry.systemAsset?.logicalAssetId === relativePath &&
      entry.systemAsset.localPath === relativePath &&
      entry.systemAsset.expectedHashes.includes(entry.hash);
  }

  if (!ownershipTrusted) {
    return false;
  }

  try {
    const packageHash = getManifestFileHash(relativePath, readPackageFile(relativePath));
    return packageHash !== null && currentHash === packageHash;
  } catch {
    return false;
  }
}

function evaluateBootstrapTrust(
  targetDir: string,
  manifest: InstallManifest,
): CompatibilityEvidence["bootstrapTrust"] {
  const localBootstrapPaths =
    manifest.systemAssetMaterialization?.localBootstrapPaths ?? [];
  const missingBootstrapPaths = localBootstrapPaths.filter(
    (relativePath) =>
      !OPTIONAL_LOCAL_BOOTSTRAP_PATHS.has(relativePath) &&
      !existsSync(path.join(targetDir, relativePath)),
  );
  const reasons: string[] = [];
  pushReason(
    reasons,
    missingBootstrapPaths.length === 0,
    "Required local bootstrap files are present.",
    `Missing local bootstrap files: ${missingBootstrapPaths.join(", ")}.`,
  );
  return {
    requiredLocalBootstrapPresent: missingBootstrapPaths.length === 0,
    missingBootstrapPaths,
    reasons,
  };
}

function evaluateSkillTrust(
  targetDir: string,
  manifest: InstallManifest,
  filesystemTrust: CompatibilityEvidence["filesystemTrust"],
): CompatibilityEvidence["skillTrust"] {
  const missingSkillOutputs = manifest.skillFiles.filter(
    (relativePath) => !existsSync(relativePathToTarget(targetDir, relativePath)),
  );
  const skillFileSet = new Set(manifest.skillFiles);
  const modifiedSkillOutputs = filesystemTrust.modifiedPaths.filter((relativePath) =>
    skillFileSet.has(relativePath),
  );
  const reasons: string[] = [];
  pushReason(
    reasons,
    missingSkillOutputs.length === 0,
    "Selected skill outputs are present.",
    `Missing selected skill outputs: ${missingSkillOutputs.join(", ")}.`,
  );
  pushReason(
    reasons,
    modifiedSkillOutputs.length === 0,
    "Selected skill outputs match manifest records.",
    `Modified selected skill outputs: ${modifiedSkillOutputs.join(", ")}.`,
  );
  return {
    selectedSkillsTrusted:
      missingSkillOutputs.length === 0 && modifiedSkillOutputs.length === 0,
    missingSkillOutputs,
    modifiedSkillOutputs,
    reasons,
  };
}

function evaluateProviderCacheTrust(
  manifest: InstallManifest,
): CompatibilityEvidence["providerCacheTrust"] {
  const materialization = manifest.systemAssetMaterialization;
  const mode = materialization?.mode ?? null;
  const assets = Object.values(materialization?.assets ?? {});
  const requiresRemoteEvidence =
    mode === "provider-backed" || mode === "hybrid-pinned-cache";
  const providerAvailable =
    !requiresRemoteEvidence ||
    assets.every((asset) => isProviderEvidenceAvailable(asset));
  const staleHashes = assets
    .flatMap((asset) => asset.expectedHashes)
    .filter((hash) => hash.includes("stale"));
  const cacheUsable = mode !== "hybrid-pinned-cache" || staleHashes.length === 0;
  const hasPinnedHashes =
    !requiresRemoteEvidence ||
    assets.length > 0 && assets.every((asset) => asset.expectedHashes.length > 0);
  const trusted =
    mode !== null && providerAvailable && cacheUsable && hasPinnedHashes;
  const reasons: string[] = [];

  pushReason(
    reasons,
    mode !== null,
    `Materialization mode is ${mode}.`,
    "Materialization mode is missing.",
  );
  pushReason(
    reasons,
    providerAvailable,
    "Provider evidence is available or not required.",
    "Provider evidence is unavailable.",
  );
  pushReason(
    reasons,
    cacheUsable,
    "Pinned cache hashes are current or not required.",
    `Stale pinned cache hashes: ${staleHashes.join(", ")}.`,
  );
  pushReason(
    reasons,
    hasPinnedHashes,
    "Remote materialization assets include pinned hashes.",
    "Remote materialization assets are missing pinned hashes.",
  );

  return {
    mode,
    trusted,
    providerAvailable,
    cacheUsable,
    staleHashes,
    reasons,
  };
}

function createFallbackEvidence(options: {
  present: boolean;
  parseable: boolean;
  schemaVersion: number | null;
  fallback: ReturnType<typeof evaluateFallbackRecognition>;
  manifestReason: string;
}): CompatibilityEvidence {
  const { fallback } = options;
  return {
    manifestTrust: {
      present: options.present,
      parseable: options.parseable,
      schemaVersion: options.schemaVersion,
      packageIdentityTrusted: false,
      selectionsTrusted: false,
      managedFileRecordsTrusted: false,
      skillRecordsTrusted: false,
      materializationProvenanceTrusted: false,
      reasons: [options.manifestReason],
    },
    filesystemTrust: {
      managedFilesMatch: false,
      managedBlocksValid: fallback.ambiguousFallbackPaths.length === 0,
      recognizableManagedPaths: fallback.recognizableManagedPaths,
      modifiedPaths: [],
      missingPaths: [],
      ambiguousFallbackPaths: fallback.ambiguousFallbackPaths,
      nonMakeDocsPathCollisions: fallback.nonMakeDocsPathCollisions,
      reasons: fallback.reasons,
    },
    bootstrapTrust: {
      requiredLocalBootstrapPresent: false,
      missingBootstrapPaths: [],
      reasons: ["Bootstrap trust requires a trusted manifest."],
    },
    skillTrust: {
      selectedSkillsTrusted: false,
      missingSkillOutputs: [],
      modifiedSkillOutputs: [],
      reasons: ["Skill trust requires a trusted manifest."],
    },
    providerCacheTrust: {
      mode: null,
      trusted: false,
      providerAvailable: false,
      cacheUsable: false,
      staleHashes: [],
      reasons: ["Provider/cache trust requires a trusted manifest."],
    },
  };
}

function evaluateFallbackRecognition(targetDir: string): {
  recognizableManagedPaths: string[];
  ambiguousFallbackPaths: string[];
  nonMakeDocsPathCollisions: string[];
  reasons: string[];
} {
  const recognizableManagedPaths: string[] = [];
  const ambiguousFallbackPaths: string[] = [];
  const nonMakeDocsPathCollisions: string[] = [];

  for (const relativePath of LEGACY_RECOGNITION_FINGERPRINT_PATHS) {
    const absolutePath = path.join(targetDir, relativePath);
    if (!existsSync(absolutePath) || !statSync(absolutePath).isFile()) {
      continue;
    }
    const content = readFileSync(absolutePath, "utf8");
    if (looksCanonicalMakeDocsContent(relativePath, content)) {
      recognizableManagedPaths.push(relativePath);
    } else {
      ambiguousFallbackPaths.push(relativePath);
    }
  }

  const reasons: string[] = [];
  pushReason(
    reasons,
    recognizableManagedPaths.length > 0,
    `Recognized make-docs fallback paths: ${recognizableManagedPaths.join(", ")}.`,
    "No canonical make-docs fallback paths were recognized.",
  );
  if (ambiguousFallbackPaths.length > 0) {
    reasons.push(`Ambiguous fallback paths: ${ambiguousFallbackPaths.join(", ")}.`);
  }
  if (nonMakeDocsPathCollisions.length > 0) {
    reasons.push(
      `Non-make-docs path collisions: ${nonMakeDocsPathCollisions.join(", ")}.`,
    );
  }

  return {
    recognizableManagedPaths: recognizableManagedPaths.sort(),
    ambiguousFallbackPaths: ambiguousFallbackPaths.sort(),
    nonMakeDocsPathCollisions: nonMakeDocsPathCollisions.sort(),
    reasons,
  };
}

function readRawManifest(targetDir: string, reviewSchema9StoreRoot?: string): RawManifestRead {
  // Store availability errors must stop classification. Malformed ledger
  // contents remain a reviewable classification, with no local fallback.
  const installed = reviewSchema9StoreRoot === undefined
    ? loadManifest(targetDir)
    : loadManifest(targetDir, reviewSchema9StoreRoot, "review-schema-9");
  if (installed) return { present: true, parseable: true, schemaVersion: installed.schemaVersion, manifest: installed };
  assertManagedPathHasNoSymlinks(targetDir, MANIFEST_RELATIVE_PATH);
  const manifestPath = getManifestPath(targetDir);
  if (!existsSync(manifestPath)) {
    return {
      present: false,
      parseable: false,
      schemaVersion: null,
      manifest: null,
    };
  }

  try {
    const raw = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      schemaVersion?: unknown;
    };
    return {
      present: true,
      parseable: true,
      schemaVersion:
        typeof raw.schemaVersion === "number" ? raw.schemaVersion : null,
      manifest: previewLegacyInstallationState(targetDir).manifest,
    };
  } catch (error) {
    return {
      present: true,
      parseable: false,
      schemaVersion: null,
      manifest: null,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

function createClassification(options: {
  state: CompatibilitySourceState;
  disposition: CompatibilityDisposition;
  targetDir: string;
  manifestPath: string;
  auditReport: AuditReport | null;
  evidence: CompatibilityEvidence;
}): CompatibilityClassification {
  const printableEvidence = [
    `state=${options.state}`,
    `disposition=${options.disposition}`,
    ...formatAuditSkillSelectionEvidence(options.auditReport),
    ...options.evidence.manifestTrust.reasons.map((reason) => `manifest: ${reason}`),
    ...options.evidence.filesystemTrust.reasons.map(
      (reason) => `filesystem: ${reason}`,
    ),
    ...options.evidence.bootstrapTrust.reasons.map(
      (reason) => `bootstrap: ${reason}`,
    ),
    ...options.evidence.skillTrust.reasons.map((reason) => `skills: ${reason}`),
    ...options.evidence.providerCacheTrust.reasons.map(
      (reason) => `provider-cache: ${reason}`,
    ),
  ];

  return {
    ...options,
    printableEvidence,
  };
}

function formatAuditSkillSelectionEvidence(
  auditReport: AuditReport | null,
): string[] {
  const review = auditReport?.skillSelectionReview;
  if (!review) {
    return [];
  }

  if (!review.skillsEnabled) {
    return ["selection: skills disabled"];
  }

  const manifest = review.skillManifest
    ? `${review.skillManifest.displayName} (${review.skillManifest.sourcePolicyKind})`
    : "legacy selections without manifest provenance";
  const selectedSkills =
    review.selectedSkills.length === 0 ? "(none)" : review.selectedSkills.join(", ");
  const provenance =
    review.skillSelectionProvenance.length === 0
      ? "no saved provenance metadata"
      : review.skillSelectionProvenance
          .map((entry) => `${entry.skillName}:${entry.provenanceKind}`)
          .join(", ");

  return [
    `selection: skills ${review.skillScope}; manifest ${manifest}; selected ${selectedSkills}; provenance ${provenance}`,
  ];
}

function manifestEntryMatches(
  entry: ManifestFileEntry,
  currentHash: string,
): boolean {
  return entry.hash === currentHash;
}

function isProviderEvidenceAvailable(asset: ManifestSystemAssetEntry): boolean {
  return Boolean(
    asset.sourceProvider &&
      !asset.sourceProvider.includes("unavailable") &&
      asset.sourceVersion &&
      asset.sourceImmutableRef &&
      asset.expectedHashes.length > 0,
  );
}

function looksCanonicalMakeDocsContent(relativePath: string, content: string): boolean {
  const parsed = parseManagedBlock(content);
  if (
    parsed.state === "valid" ||
    content.includes("make-docs") ||
    content.includes("Make Docs")
  ) {
    return true;
  }

  if (relativePath === ".make-docs/system/references/lifecycle.md") {
    return content.includes("# Lifecycle Anchor") && content.includes("## Lifecycle Arc");
  }

  if (relativePath === ".make-docs/system/templates/history-record.md") {
    return (
      content.includes("ONE_LINE_SUMMARY") &&
      content.includes("## Changes")
    );
  }

  return false;
}

function pushReason(
  reasons: string[],
  condition: boolean,
  success: string,
  failure: string,
): void {
  reasons.push(condition ? success : failure);
}
