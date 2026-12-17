import { SYSTEM_RESOURCE_TYPE_DIRECTORIES } from "./resource/types";
import { platform } from "../platform";
import { isPlainCommandWord, projectFolderNextAction } from "../project-folder-next-action";
import { resolveResourceSelection } from "../resource-selection";
import { makeDocsInvocation, makeDocsInvocationArgs } from "../self/invocation";
import { publishedTextVersion } from "../self/update/published-texts";
import { updateAdvice } from "./update-advice";
import { loadMakeDocsConfigOrThrow } from "../config";
import { loadGlobalConfig } from "../store/global-config";
import { resolveStoreRoot } from "../store/paths";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { getManifestFileHash, loadManifest } from "../manifest";
import { getDesiredAssetsForMaterializationMode } from "../catalog";
import { createThinRouterAssets, getThinRouterManagedBody } from "../project-projection";
import { resolveInstallProfile } from "../profile";
import { skillExposureProblem } from "../skill-exposure-proof";
import { hashText, readPackageMeta } from "../utils";
import { loadInstalledSystemResourceProvider } from "./resource/provider";
import type { InstallManifest, ManifestFileEntry } from "../types";
import { OperationError } from "./types";

export type AssetTrust = "trusted" | "project-owned" | "untrusted" | "untracked";
export interface InstalledAssetClassification {
  path: string;
  kind: "router-block" | "system-resource" | "other-managed";
  assetClass: "router-block" | "system-resource" | "other-managed";
  runningVersion: string;
  protected: boolean;
  reason: string;
  trust: AssetTrust;
  integrity: "not-checked" | "unsafe" | "missing" | "malformed" | "edited" | "intact";
  freshness: "not-checked" | "fresh" | "stale";
  recordedSourceVersion: string;
  missingProof: string[];
  /**
   * Set when the text differs from its record, or has no record (PRD 18 R-UPGRADE-CLASS-15).
   * `running`: it is the text of this version. `published`: an earlier published version
   * shipped it. `none`: neither. It never says who changed the file, and it changes no state.
   */
  knownText?: "running" | "published" | "none";
  /** The first published version that shipped the text. Only with `published`. */
  knownTextVersion?: string;
  /** The hash of the managed text in the file now. Only with `knownText`. */
  currentHash?: string;
}

/** Ownership proof is independent of the current package and of matching bytes. */
export function installedAssetTrust(manifest: InstallManifest, relativePath: string, currentHash?: string | null): AssetTrust {
  const file = manifest.files[relativePath];
  if (!file) return "untracked";
  const router = manifest.routerOwnership?.routers[relativePath];
  if (router || file.sourceId.startsWith("router:")) {
    if (!router || router.sourceId !== file.sourceId || router.installedHash !== file.hash || router.provenanceState !== "verified" || router.lifecycleDisposition !== "active") return "untrusted";
    if (router.ownershipClass === "project-owned" && file.ownershipClass === "project-owned" && router.adoptionReceipt) return "project-owned";
    return router.ownershipClass === "managed-snapshot" && file.ownershipClass === "managed-block" ? "trusted" : "untrusted";
  }
  if (file.sourceId.startsWith("resource:")) {
    const uri = file.sourceId.slice(9);
    const resource = manifest.resourceProjection?.resources[uri];
    if (!resource || resource.uri !== uri || resource.managedDestination !== relativePath || resource.lifecycleDisposition !== "active") return "untrusted";
    if (resource.ownershipClass === "project-owned" && file.ownershipClass === "project-owned" && currentHash === file.hash && currentHash === resource.installedDigest) return "project-owned";
    return resource.ownershipClass === "managed-snapshot" && file.ownershipClass === "managed-projection" && file.hash === resource.installedDigest ? "trusted" : "untrusted";
  }
  if (file.ownershipClass === "project-owned") return "project-owned";
  if (isSkill(file)) return hasSkillOwnership(file) && manifest.skillFiles.includes(relativePath) ? "trusted" : "untrusted";
  if (file.ownershipClass !== "managed-snapshot") return "untrusted";
  const system = file.systemAsset;
  return !system || (system.logicalAssetId === relativePath && system.localPath === relativePath && system.expectedHashes.includes(file.hash)) ? "trusted" : "untrusted";
}
export function installedAssetMissingProof(manifest: InstallManifest, relativePath: string, currentHash?: string | null): string[] {
  const file = manifest.files[relativePath];
  if (!file) return ["file-record"];
  const router = manifest.routerOwnership?.routers[relativePath];
  if (router || file.sourceId.startsWith("router:")) {
    if (!router) return ["router-record"];
    const missing: string[] = [];
    if (router.provenanceState !== "verified") missing.push("provenanceState:verified");
    if (router.lifecycleDisposition !== "active") missing.push("lifecycleDisposition:active");
    if (router.sourceId !== file.sourceId) missing.push("sourceId-pair");
    if (router.installedHash !== file.hash) missing.push("installedHash-pair");
    if (router.ownershipClass === "project-owned" ? file.ownershipClass !== "project-owned" || !router.adoptionReceipt : file.ownershipClass !== "managed-block") missing.push("ownership-pair");
    return missing;
  }
  const missing: string[] = [];
  if (file.sourceId.startsWith("resource:")) {
    const uri = file.sourceId.slice(9);
    const resource = manifest.resourceProjection?.resources[uri];
    if (!resource) return ["resource-record"];
    if (resource.uri !== uri) missing.push("uri-pair");
    if (resource.managedDestination !== relativePath) missing.push("managedDestination-pair");
    if (resource.lifecycleDisposition !== "active") missing.push("lifecycleDisposition:active");
    if (resource.ownershipClass === "project-owned") {
      if (file.ownershipClass !== "project-owned") missing.push("ownership-pair");
      if (currentHash !== file.hash || currentHash !== resource.installedDigest) missing.push("currentHash-pair");
    } else {
      if (file.ownershipClass !== "managed-projection") missing.push("file.ownershipClass:managed-projection");
      if (file.hash !== resource.installedDigest) missing.push("installedDigest-pair");
    }
    return missing;
  }
  if (file.ownershipClass === "project-owned") return [];
  if (isSkill(file)) {
    if (!hasSkillOwnership(file)) missing.push("file.ownershipClass:selected-skill");
    if (!manifest.skillFiles.includes(relativePath)) missing.push("skillFiles-membership");
    return missing;
  }
  if (file.ownershipClass !== "managed-snapshot") missing.push("file.ownershipClass:managed-snapshot");
  if (file.systemAsset) {
    if (file.systemAsset.logicalAssetId !== relativePath) missing.push("systemAsset.logicalAssetId-pair");
    if (file.systemAsset.localPath !== relativePath) missing.push("systemAsset.localPath-pair");
    if (!file.systemAsset.expectedHashes.includes(file.hash)) missing.push("systemAsset.expectedHashes-membership");
  }
  return missing;
}

function isSkill(file: ManifestFileEntry): boolean {
  return file.sourceId.startsWith("skill:") || !!file.skillExposure || !!file.agenticOwnership;
}

/** Setup records the shared body of a Skill as `managed-snapshot`, and its link or copy for one agent tool as `selected-skill`. */
function hasSkillOwnership(file: ManifestFileEntry): boolean {
  return file.ownershipClass === "selected-skill" || (file.ownershipClass === "managed-snapshot" && !file.skillExposure && !file.agenticOwnership);
}

/** The missing proof of a Skill link that points to another place, and of a copy with other files. */
const SKILL_EXPOSURE_PROOF = { link: "skillExposure.linkTarget", copy: "skillExposure.copyFiles" } as const;

/** True for the link or the copy of a Skill that is not the one that Make Docs recorded. */
export function isWrongSkillExposure(item: InstalledAssetClassification): boolean {
  return item.trust === "untrusted" && Object.values(SKILL_EXPOSURE_PROOF).some((proof) => item.missingProof.includes(proof));
}

function untrustedReason(item: InstalledAssetClassification): string {
  return item.missingProof.includes(SKILL_EXPOSURE_PROOF.link) ? "This Skill link does not point to the place that Make Docs recorded."
    : item.missingProof.includes(SKILL_EXPOSURE_PROOF.copy) ? "This Skill copy does not have the files that Make Docs recorded."
    : `The Make Docs record is not verified: ${item.missingProof.join(", ")}.`;
}

/** Read-only: inspect every ancestor before reading bytes, and never dereference links. */
export function classifyInstalledAssets(targetRoot: string, manifest: InstallManifest) {
  const runningVersion = readPackageMeta().version;
  const profile = resolveInstallProfile(manifest.selections);
  const desired = new Map([...getDesiredAssetsForMaterializationMode(profile, manifest.systemAssetMaterialization.mode), ...createThinRouterAssets(profile)].map(asset => [asset.relativePath, asset]));
  const provider = loadInstalledSystemResourceProvider();
  if (!provider.ok && ((manifest.selections.resourceProjection?.length ?? 0) > 0 || Object.values(manifest.files).some(file => file.sourceId.startsWith("resource:")))) throw Object.assign(new OperationError(provider.error.message), {code: provider.error.code, recovery: provider.error.recovery});
  const resources = new Map(provider.ok ? provider.value.resources.map(entry => [entry.identity.uri, entry.digest]) : []);
  const resourcePaths = new Map(provider.ok ? provider.value.resources.filter(entry => manifest.selections.resourceProjection?.includes(entry.identity.type)).map(entry => [`.make-docs/system/${SYSTEM_RESOURCE_TYPE_DIRECTORIES[entry.identity.type]}/${entry.identity.path}`, entry.identity.uri]) : []);
  const items: InstalledAssetClassification[] = [];
  for (const relativePath of [...new Set([...Object.keys(manifest.files), ...desired.keys(), ...resourcePaths.keys(), ...manifest.skillFiles])].sort()) {
    const file = manifest.files[relativePath];
    const router = manifest.routerOwnership?.routers[relativePath];
    const sourceId = file?.sourceId ?? desired.get(relativePath)?.sourceId;
    const kind = router || sourceId?.startsWith("router:") ? "router-block" : sourceId?.startsWith("resource:") || resourcePaths.has(relativePath) ? "system-resource" : "other-managed";
    const item: InstalledAssetClassification = { path: relativePath, kind, assetClass: kind, runningVersion, protected: false, reason: "Not checked.", trust: installedAssetTrust(manifest, relativePath), integrity: "not-checked", freshness: "not-checked", recordedSourceVersion: "unknown", missingProof: installedAssetMissingProof(manifest, relativePath) };
    if (item.trust === "trusted" && kind === "system-resource") item.recordedSourceVersion = manifest.resourceProjection?.resources[file.sourceId.slice(9)]?.providerVersion ?? "unknown";
    if (item.trust === "trusted" && kind === "other-managed" && !isSkill(file)) item.recordedSourceVersion = file.systemAsset?.sourceVersion ?? "unknown";
    items.push(item);
    const inspectionRoot = path.isAbsolute(relativePath) && (manifest.skillFiles.includes(relativePath) || (file && isSkill(file))) ? platform.userHome() : targetRoot;
    const inspectedPath = path.isAbsolute(relativePath) ? path.relative(inspectionRoot, relativePath) : relativePath;
    const parts = inspectedPath.split(/[\\/]/);
    if ((path.isAbsolute(relativePath) && inspectionRoot === targetRoot) || path.isAbsolute(inspectedPath) || parts.includes("..")) { item.integrity = "unsafe"; continue; }
    let safe = true;
    try { if (!lstatSync(inspectionRoot).isDirectory() || lstatSync(inspectionRoot).isSymbolicLink()) { item.integrity = "unsafe"; continue; } } catch { item.integrity = "missing"; continue; }
    for (let i = 1; i <= parts.length; i++) {
      try {
        const stat = lstatSync(path.join(inspectionRoot, ...parts.slice(0, i)));
        const exposureLink = i === parts.length && file?.skillExposure?.mode === "symlink";
        const exposureDirectory = i === parts.length && !!file?.skillExposure && file.skillExposure.mode === "copy-mirror";
        if ((exposureLink ? !stat.isSymbolicLink() : stat.isSymbolicLink()) || (i < parts.length && !stat.isDirectory()) || (i === parts.length && (exposureDirectory ? !stat.isDirectory() : !stat.isFile() && !exposureLink))) { item.integrity = "unsafe"; safe = false; break; }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        item.integrity = "missing"; safe = false; break;
      }
    }
    if (!safe) continue;
    if (file?.skillExposure) {
      const problem = item.trust === "trusted" ? skillExposureProblem(inspectionRoot, relativePath, manifest) : null;
      if (problem) { item.trust = "untrusted"; item.missingProof = [SKILL_EXPOSURE_PROOF[problem]]; }
      continue;
    }
    const content = readFileSync(path.resolve(inspectionRoot, inspectedPath), "utf8");
    const digest = getManifestFileHash(relativePath, content);
    item.trust = installedAssetTrust(manifest, relativePath, digest);
    item.missingProof = installedAssetMissingProof(manifest, relativePath, digest);
    const runningText = (): string | null | undefined => kind === "router-block" ? hashText(getThinRouterManagedBody(relativePath, profile)) : kind === "system-resource" ? resources.get(file?.sourceId.slice(9) ?? resourcePaths.get(relativePath) ?? "") : file && isSkill(file) ? undefined : desired.get(relativePath) ? getManifestFileHash(relativePath, desired.get(relativePath)!.content) : undefined;
    const setKnownText = (): void => {
      if (digest === null || (file && isSkill(file))) return;
      let running: string | null | undefined;
      // A path that this version no longer ships has no running text.
      try { running = runningText(); } catch { running = null; }
      const version = digest === running ? null : publishedTextVersion(relativePath, digest);
      item.knownText = digest === running ? "running" : version ? "published" : "none";
      if (version) item.knownTextVersion = version;
      item.currentHash = digest;
    };
    if (item.trust === "untracked") setKnownText();
    if (item.trust === "project-owned" || item.trust !== "trusted") continue;
    item.integrity = digest === null ? "malformed" : digest !== file.hash ? "edited" : "intact";
    if (item.integrity === "edited") setKnownText();
    if (item.integrity !== "intact") continue;
    const expected = runningText();
    if (expected) item.freshness = expected === digest ? "fresh" : "stale";
    if (kind === "router-block" && item.freshness === "fresh" && manifest.packageVersion === readPackageMeta().version) item.recordedSourceVersion = manifest.packageVersion;
  }
  for (const item of items) {
    item.protected = item.integrity === "edited";
    item.reason = item.integrity === "unsafe" ? "A symbolic link or unexpected file form makes this path unsafe." : item.integrity === "missing" ? "The file is missing." : item.trust === "project-owned" ? "Kept as your file." : item.trust === "untracked" ? `Make Docs has no record for this file.${item.knownText === "running" ? " It has the text of this version." : item.knownText === "published" ? ` It has older Make Docs text (first in ${item.knownTextVersion}).` : ""}` : item.trust === "untrusted" ? untrustedReason(item) : item.integrity === "edited" ? changedTextReason(item, "You edited the Make Docs block or managed file.") : item.integrity === "malformed" ? "The managed block markers are broken." : item.freshness === "stale" ? "The installed instructions differ from this version." : item.freshness === "fresh" ? "The recorded baseline is intact and matches this version." : "Freshness is not checked for this recorded asset.";
  }
  const state = items.some(item => item.integrity === "unsafe") ? "unsafe" : items.some(item => item.trust === "untrusted" || item.trust === "untracked" || ["missing", "malformed", "edited"].includes(item.integrity)) ? "conflict" : items.some(item => item.freshness === "stale") ? "upgrade-required" : "compatible";
  return { state, runningVersion, items };
}

/**
 * Why a file differs from its record. The text says "edited" only when no published version shipped
 * the text. After `git pull` or a branch change, the file is Make Docs text, and nobody edited it
 * (PRD 07 R-SETUP-CLI-30, PRD 18 R-UPGRADE-CLASS-15).
 */
function changedTextReason(item: InstalledAssetClassification, edited: string): string {
  return item.knownText === "running" ? "This file has the new text, but this computer's record is older."
    : item.knownText === "published" ? `This file has older Make Docs text (first in ${item.knownTextVersion}). The cause is unknown.`
    : edited;
}

/**
 * The recovery command for a person. It runs in the project folder and never holds the folder path
 * (`projectFolderNextAction`). The words are fixed flags, method names, resource types, and the package name of the
 * runner. A list with commas and a word that starts with `@` get double quotes, which every shell reads the same way:
 * PowerShell splits a bare list and expands a bare `@` word, and Command Prompt does not know single quotes.
 */
export function renderRecoveryCommand(words: readonly string[]): string {
  return words.map(word => word.startsWith("--") || isPlainCommandWord(word) ? word : `"${word}"`).join(" ");
}

export function installedAssetRecovery(targetRoot: string, manifest: InstallManifest, review = false) {
  const { config } = loadMakeDocsConfigOrThrow(targetRoot);
  const machine = loadGlobalConfig(resolveStoreRoot()).config.settings.harnesses;
  const invocation = makeDocsInvocationArgs();
  const flags: string[] = [];
  let interactive = review;
  const keeps: Record<string, string> = {};
  const methodDisagreements: Array<{harness: string; project: string; machine: string}> = [];
  for (const harness of ["codex", "claude-code", "github-copilot"] as const) {
    if (!manifest.selections.harnesses[harness]) { flags.push(`--no-${harness}`); keeps[harness] = "none"; continue; }
    const project = config.harnessIntegrations.find(record => record.harness === harness);
    const saved = machine[harness]?.maximumMethod;
    const method = project?.mode === "disable" ? "none" : project?.method ?? saved ?? "none";
    if (!method || (project?.method && saved && project.method !== saved)) { interactive = true; if (project?.method && saved) methodDisagreements.push({harness, project: project.method, machine: saved}); }
    else { flags.push(`--${harness}-method`, method); keeps[harness] = method; }
  }
  const resourceChoice = resolveResourceSelection({configured: config.resourceProjection, manifest, targetRoot});
  const selected = resourceChoice.source === "proposed-from-files" || resourceChoice.source === "unresolved" ? undefined : resourceChoice.types;
  if (resourceChoice.source === "unset" || resourceChoice.source === "unresolved" || resourceChoice.source === "proposed-from-files") interactive = true;
  if (selected !== undefined && resourceChoice.source !== "proposed-from-files" && resourceChoice.source !== "unresolved") flags.push("--project-resources", selected.join(",") || "none");
  if (!interactive) flags.push("--yes");

  const classification = classifyInstalledAssets(targetRoot, manifest);
  const byPath = new Map(classification.items.map(item => [item.path, item]));
  const appliedResources = resolveResourceSelection({manifest}).types;
  // `argv` is for a program: it names the folder. `command` is for a person, who runs it in the folder.
  const argv = [...invocation, "setup", "reconfigure", "--target", targetRoot, ...flags];
  return { argv, command: renderRecoveryCommand([...invocation, "setup", "reconfigure", ...flags]), interactive, methodDisagreements, resourceProposal: resourceChoice.source === "proposed-from-files" || resourceChoice.source === "unresolved" ? {types: resourceChoice.types, paths: resourceChoice.paths, nextAction:"Choose --project-resources <types|none> explicitly; physical presence does not prove ownership."} : undefined, keeps: {...keeps, resources: selected ?? "unset", resourcesSource: resourceChoice.source === "unset" ? "unresolved" : resourceChoice.source}, resourcesPending: resourceChoice.source === "config" && appliedResources !== undefined && JSON.stringify(selected) !== JSON.stringify(appliedResources) ? {applied: appliedResources, desired: selected ?? [], removals: Object.values(manifest.resourceProjection?.resources ?? {}).filter(resource => !selected?.some(type => resource.uri.startsWith(`make-docs://system/${type}/`)) && resource.ownershipClass === "managed-snapshot" && byPath.get(resource.managedDestination)?.trust === "trusted" && ["intact", "missing"].includes(byPath.get(resource.managedDestination)?.integrity ?? "")).map(resource => resource.managedDestination)} : undefined, writes: classification.items.filter(item => item.freshness === "stale" || item.integrity === "missing").map(item => item.path) };
}

type AssetsResult = ReturnType<typeof classifyInstalledAssets>;

function needsAttention(item: InstalledAssetClassification): boolean {
  return item.integrity === "unsafe" || item.trust === "untrusted" || item.trust === "untracked" || ["missing", "malformed", "edited"].includes(item.integrity) || item.freshness === "stale";
}

/** `setup reconfigure` does not change Skills, so it cannot repair this state. */
function onlyWrongSkillExposures(result: AssetsResult): boolean {
  return result.items.filter(needsAttention).every(isWrongSkillExposure);
}

function nextActionText(targetRoot: string, manifest: InstallManifest, result: AssetsResult, recovery: ReturnType<typeof installedAssetRecovery> | null): string {
  if (result.state !== "unsafe" && onlyWrongSkillExposures(result)) {
    const paths = result.items.filter(needsAttention).map(item => item.path);
    return `First move ${paths.join(", ")} to another place. ${projectFolderNextAction(`${makeDocsInvocation()} setup skills`, "to make the Make Docs link or copy again. Then run your command again.", targetRoot)}`;
  }
  if (!recovery) return "Restore a plain file at each unsafe path before retrying.";
  const advice = updateAdvice(targetRoot, result.items.filter(needsAttention), manifest);
  if (advice?.gitFirst) return `${advice.text} Then run your command again. Project folder: ${targetRoot}`;
  return `${advice ? `${advice.text} For this project only: ` : ""}${projectFolderNextAction(recovery.command, `and review the plan. This keeps your current tool choices. ${recovery.methodDisagreements.map(item => `${item.harness} records disagree: project ${item.project}, machine ${item.machine}; choose interactively. `).join("")}${result.state === "conflict" && !advice ? "Alternatively, add --conflict-resolution <path>=keep for each file that you want to keep, and update the rest; guarded commands will still refuse kept files. " : ""}Then run your command again.`, targetRoot)}`;
}

/** The next step for a project whose managed files are not those of this version, or null when they are. It changes nothing. */
export function installedAssetsNextAction(targetRoot: string, manifest: InstallManifest, result: AssetsResult): string | null {
  if (result.state === "compatible") return null;
  const count = result.items.filter(needsAttention).length;
  const lead = `${count} Make Docs ${count === 1 ? "file does" : "files do"} not match ${result.state === "upgrade-required" ? `version ${result.runningVersion}` : "the record of this computer or this version"}. `;
  try {
    return lead + nextActionText(targetRoot, manifest, result, result.state === "unsafe" ? null : installedAssetRecovery(targetRoot, manifest, result.state === "conflict")).replace(" Then run your command again.", "");
  } catch (error) {
    return `${lead}Make Docs cannot give the repair command: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export function assertInstalledAssetsCompatible(targetRoot: string, manifest = loadManifest(targetRoot)): void {
  if (!manifest) return;
  const result = classifyInstalledAssets(targetRoot, manifest);
  if (result.state === "compatible") return;
  const code = result.state === "unsafe" ? "managed-asset-unsafe" : result.state === "conflict" ? "managed-asset-conflict" : "upgrade-required";
  const assets = result.items.filter(needsAttention);
  const lower = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1).replace(/\.$/, "")}`;
  const reason = (item: InstalledAssetClassification) => item.integrity === "unsafe" ? "a symbolic link or an unexpected file form makes this path unsafe" : item.trust === "untracked" ? "Make Docs has no record for this file" : isWrongSkillExposure(item) ? lower(untrustedReason(item)) : item.trust === "untrusted" ? `the Make Docs record is not verified (${item.missingProof.join(", ")})` : item.integrity === "edited" ? lower(changedTextReason(item, "you edited the Make Docs block")) : item.integrity === "malformed" ? "the block markers are broken" : item.integrity === "missing" ? "the file is missing" : "instructions differ from this version";
  const recovery = result.state === "unsafe" || onlyWrongSkillExposures(result) ? null : installedAssetRecovery(targetRoot, manifest, result.state === "conflict");
  const compatibility = {...result, assets, recordedSourceVersions: [...new Set(assets.map(item => item.recordedSourceVersion))]};
  const message = `${code}: Make Docs is running ${result.runningVersion}. ${assets.map(item => `${item.path}: ${reason(item)}${item.recordedSourceVersion !== "unknown" ? ` (recorded source ${item.recordedSourceVersion})` : ""}`).join("; ")}. Nothing was changed. ${nextActionText(targetRoot, manifest, result, recovery)}`;
  throw Object.assign(new OperationError(message), { code, compatibility, recovery });
}
