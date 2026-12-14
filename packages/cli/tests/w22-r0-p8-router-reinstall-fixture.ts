import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, vi } from "vitest";
import { createAuditReport } from "../src/audit";
import { applyInstallPlan, planInstall } from "../src/install";
import { createAuditPathMetadata, getManifestFileHash, loadManifest } from "../src/manifest";
import { parseManagedBlock } from "../src/managed-block";
import { defaultSelections } from "../src/profile";
import { createProjectSurfaceRouterAssets } from "../src/project-projection";
import { readInstallationStatus, saveInstallationManifest } from "../src/store/installation-state";
import { PROJECT_RESOURCE_TYPES, type AuditRemovableFile } from "../src/types";
import { runUninstallCommand } from "../src/uninstall";
import { hashText } from "../src/utils";
import { createTempDir } from "./helpers";

export const NONE_METHODS = [
  "--codex-method",
  "none",
  "--claude-code-method",
  "none",
] as const;
const BACKUP_ROUTER_COUNT = 52;
const LEGACY_BACKUP_ROUTER_COUNT = BACKUP_ROUTER_COUNT - 2;
const UNRELATED_ROUTER_COUNT = 36;
const NOW = new Date("2026-09-23T12:00:00.000Z");
interface CompletedRemovalFixture {
  fixtureRoot: string;
  targetDir: string;
  homeDir: string;
  storeRoot: string;
  backupRoot: string;
  projectId: string;
  checkoutId: string;
  sharedRouterPath: string;
  sharedRouterContent: string;
  assetRouterPaths: string[];
  unrelatedRouters: Map<string, string>;
  backupRouters: Map<string, string>;
}

export async function createCompletedRemovalFixture(
  routerMode: "managed-block" | "missing-managed-block" = "managed-block",
  backup = true,
  legacyResourceProjection: "all" | "unknown" = "all",
  disableDesigns = false,
): Promise<CompletedRemovalFixture> {
  const fixtureRoot = createTempDir("make-docs-p8-router-reinstall-");
  const targetDir = path.join(fixtureRoot, "project");
  const homeDir = path.join(fixtureRoot, "home");
  const storeRoot = path.join(fixtureRoot, "store");
  mkdirSync(targetDir, { recursive: true });
  mkdirSync(homeDir, { recursive: true });
  process.env.HOME = homeDir;
  process.env.MAKE_DOCS_HOME = storeRoot;
  vi.spyOn(os, "homedir").mockReturnValue(homeDir);

  const selections = defaultSelections();
  selections.skills = false;
  if (disableDesigns) selections.capabilities.designs = false;
  if (legacyResourceProjection === "all") {
    selections.resourceProjection = [...PROJECT_RESOURCE_TYPES];
  }
  const installPlan = await planInstall({
    targetDir,
    selections,
    existingManifest: null,
  });
  applyInstallPlan({ targetDir, plan: installPlan, existingManifest: null });

  const installedStatus = readInstallationStatus(targetDir, storeRoot);
  if (
    installedStatus.status !== "ready" ||
    !("projectId" in installedStatus) ||
    !("checkoutId" in installedStatus) ||
    typeof installedStatus.projectId !== "string" ||
    typeof installedStatus.checkoutId !== "string"
  ) {
    throw new Error("The P8 fixture did not create a ready installation identity.");
  }

  const sharedRouterPath = path.join(targetDir, "AGENTS.md");
  let sharedRouterContent = [
    "# BuildOS project instructions",
    "",
    "Keep this project-owned prefix byte for byte.",
    "",
    readFileSync(sharedRouterPath, "utf8"),
    "Keep this project-owned suffix byte for byte.",
    "",
  ].join("\n");
  if (routerMode === "missing-managed-block") {
    const parsed = parseManagedBlock(sharedRouterContent);
    if (parsed.state !== "valid") {
      throw new Error("The P8 router fixture did not contain a valid managed block.");
    }
    sharedRouterContent = `${parsed.prefix}${parsed.suffix}`;
  }
  writeFileSync(sharedRouterPath, sharedRouterContent, "utf8");

  const assetRouterAssets = createProjectSurfaceRouterAssets(
    installPlan.profile,
    "assets",
  );
  const assetRouterPaths = assetRouterAssets.map((asset) => asset.relativePath);
  const installedManifest = loadManifest(targetDir);
  if (!installedManifest) {
    throw new Error("The P8 fixture lost its installation manifest before legacy conversion.");
  }
  const legacyFiles = { ...installedManifest.files };
  for (const asset of assetRouterAssets) {
    const absolutePath = path.join(targetDir, asset.relativePath);
    const content = typeof asset.content === "string"
      ? asset.content
      : Buffer.from(asset.content).toString("utf8");
    mkdirSync(path.dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, content, "utf8");
    legacyFiles[asset.relativePath] = {
      hash: getManifestFileHash(asset.relativePath, content) ?? hashText(content),
      sourceId: asset.sourceId,
      ownershipClass: "managed-block",
    };
  }
  const {
    resourceProjection: _resourceProjection,
    routerOwnership: _routerOwnership,
    ...legacyManifestBase
  } = installedManifest;
  const {
    resourceProjection: _resourceProjectionSelection,
    ...legacySelections
  } = installedManifest.selections;
  saveInstallationManifest(targetDir, {
    ...legacyManifestBase,
    schemaVersion: 3,
    selections: legacySelections,
    files: legacyFiles,
  });

  const unrelatedRouters = new Map<string, string>();
  for (let index = 0; index < UNRELATED_ROUTER_COUNT; index += 1) {
    const relativePath = `services/service-${String(index).padStart(2, "0")}/AGENTS.md`;
    const absolutePath = path.join(targetDir, relativePath);
    const content = `# BuildOS service ${index}\n\nThis router is not owned by Make Docs.\n`;
    mkdirSync(path.dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, content, "utf8");
    unrelatedRouters.set(absolutePath, content);
  }

  const syntheticManagedRouters: AuditRemovableFile[] = [];
  for (let index = 0; index < LEGACY_BACKUP_ROUTER_COUNT; index += 1) {
    const relativePath = `legacy/managed-${String(index).padStart(2, "0")}/AGENTS.md`;
    const absolutePath = path.join(targetDir, relativePath);
    const content = [
      "<!-- make-docs:begin -->",
      `# Legacy managed router ${index}`,
      "<!-- make-docs:end -->",
      "",
    ].join("\n");
    mkdirSync(path.dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, content, "utf8");
    const currentHash = getManifestFileHash(relativePath, content) ?? hashText(content);
    syntheticManagedRouters.push({
      ...createAuditPathMetadata(targetDir, relativePath, "file", homeDir),
      kind: "file",
      ownershipSource: "manifest-file",
      sourceId: `fixture:legacy-router-${index}`,
      reason: "Exact P8 completed-removal router fixture.",
      reasonCode: "managed-file-hash-match",
      expectedHash: currentHash,
      currentHash,
    });
  }

  const manifest = loadManifest(targetDir);
  if (!manifest) throw new Error("The P8 fixture lost its installation manifest.");
  const audit = await createAuditReport({ targetDir, manifest, homeDir });
  audit.removableFiles.push(...syntheticManagedRouters);

  const removal = await captureStdout(() =>
    runUninstallCommand({
      targetDir,
      homeDir,
      storeRoot,
      auditReport: audit,
      backup,
      permissions: "allow-all",
      now: NOW,
    }),
  );
  expect(removal).toContain("make-docs setup remove");

  const backupRoot = path.join(targetDir, ".make-docs/backup/2026-09-23");
  expect(existsSync(backupRoot)).toBe(backup);
  rmSync(path.join(targetDir, "docs/assets"), { recursive: true, force: true });
  const backupRouters = new Map<string, string>();
  if (backup) {
    for (const relativePath of assetRouterPaths) {
      const backupPath = path.join(backupRoot, relativePath);
      expect(existsSync(path.join(targetDir, relativePath))).toBe(false);
      backupRouters.set(backupPath, readFileSync(backupPath, "utf8"));
    }
    for (let index = 0; index < LEGACY_BACKUP_ROUTER_COUNT; index += 1) {
      const relativePath = `legacy/managed-${String(index).padStart(2, "0")}/AGENTS.md`;
      const sourcePath = path.join(targetDir, relativePath);
      const backupPath = path.join(backupRoot, relativePath);
      expect(existsSync(sourcePath)).toBe(false);
      const content = readFileSync(backupPath, "utf8");
      backupRouters.set(backupPath, content);
    }
  }
  expect(backupRouters.size).toBe(backup ? BACKUP_ROUTER_COUNT : 0);

  return {
    fixtureRoot,
    targetDir,
    homeDir,
    storeRoot,
    backupRoot,
    projectId: installedStatus.projectId,
    checkoutId: installedStatus.checkoutId,
    sharedRouterPath,
    sharedRouterContent,
    assetRouterPaths,
    unrelatedRouters,
    backupRouters,
  };
}

export async function captureStdout<T>(run: () => Promise<T>): Promise<string> {
  let output = "";
  const spy = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    output += String(chunk);
    return true;
  });
  try {
    await run();
    return output;
  } finally {
    spy.mockRestore();
  }
}

export function assertFileMapUnchanged(files: Map<string, string>): void {
  for (const [file, expected] of files) {
    expect(readFileSync(file, "utf8")).toBe(expected);
  }
}
