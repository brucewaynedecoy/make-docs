import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyInstallPlan, planInstall } from "../src/install";
import { classifyCompatibilityState } from "../src/compatibility";
import { createExecutionContext } from "../src/operations/context";
import { invokeOperation } from "../src/operations/registry";
import { defaultSelections } from "../src/profile";
import { loadManifest, MANIFEST_RELATIVE_PATH } from "../src/manifest";
import { getLegacyIncompleteRouterPaths } from "../src/router-paths";

import { readRawStoreLedger, writeRawStoreLedger } from "./store-ledger-fixture";

import { installProjection, firstProjectedPath } from "./p4-projection-lifecycle-fixture";

const roots: string[] = [];

beforeEach(() => {
  const storeRoot = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-store-"));
  const userDataRoot = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-user-data-"));
  roots.push(storeRoot, userDataRoot);
  vi.stubEnv("MAKE_DOCS_HOME", storeRoot);
  vi.stubEnv("LOCALAPPDATA", userDataRoot);
  vi.stubEnv("APPDATA", userDataRoot);
});

afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("W19 R1 P4 projection and lifecycle", () => {
  it("projects only selected resources, preserves router bytes, and proves an unchanged no-write rerun", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-"));
    roots.push(targetDir);
    writeFileSync(path.join(targetDir, "AGENTS.md"), "user bytes\n", "utf8");
    const selections = defaultSelections();
    selections.resourceProjection = ["prompt"];

    const plan = await planInstall({ targetDir, selections, existingManifest: null });
    const applied = applyInstallPlan({ targetDir, plan, existingManifest: null });
    expect(readFileSync(path.join(targetDir, "AGENTS.md"), "utf8").startsWith("user bytes\n")).toBe(true);
    expect(applied.manifest.selections.resourceProjection).toEqual(["prompt"]);
    expect(applied.manifest.resourceProjection).not.toHaveProperty("selectedTypes");
    expect(applied.manifest.resourceProjection).not.toHaveProperty("provider");
    expect(Object.values(applied.manifest.resourceProjection?.resources ?? {})).not.toHaveLength(0);
    expect(Object.entries(applied.manifest.resourceProjection?.resources ?? {}).every(([uri, entry]) =>
      uri.startsWith("make-docs://system/prompt/") &&
      entry.ownershipClass === "managed-snapshot" &&
      Object.keys(entry).sort().join(",") === [
        "hashAlgorithm",
        "installedDigest",
        "lastVerifiedAt",
        "lifecycleDisposition",
        "managedDestination",
        "ownershipClass",
        "uri",
      ].join(","),
    )).toBe(true);
    expect(existsSync(path.join(targetDir, ".make-docs/system/prompts"))).toBe(true);
    expect(existsSync(path.join(targetDir, ".make-docs/system/references"))).toBe(true);
    expect(existsSync(path.join(targetDir, ".make-docs/system/references/AGENTS.md"))).toBe(true);
    expect(existsSync(path.join(targetDir, ".make-docs/system/references/lifecycle.md"))).toBe(false);

    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    const beforeManifest = readRawStoreLedger(targetDir);
    const rerun = await planInstall({ targetDir, selections, existingManifest: applied.manifest });
    const result = applyInstallPlan({ targetDir, plan: rerun, existingManifest: applied.manifest });
    expect(rerun.actions.every((action) => action.type === "noop")).toBe(true);
    expect(result.mutationApplied).toBe(false);
    expect(result.receipt).toBeUndefined();
    expect(result.manifest.projectId).toBe(applied.manifest.projectId);
    expect(readRawStoreLedger(targetDir)).toBe(beforeManifest);
  });

  it.each(["setup.sync", "setup.reconfigure"] as const)(
    "repairs the exact legacy 16-router manifest during %s and rejects arbitrary partial sets",
    async (operation) => {
      const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-legacy-router-"));
      roots.push(targetDir);
      const installed = await installProjection(targetDir, []);
      const legacyPaths = new Set([
        ...getLegacyIncompleteRouterPaths("AGENTS.md"),
        ...getLegacyIncompleteRouterPaths("CLAUDE.md"),
      ]);
      const legacy = structuredClone(installed.manifest);
      const removedPaths = Object.keys(legacy.routerOwnership!.routers)
        .filter((relativePath) => !legacyPaths.has(relativePath))
        .sort();
      expect(removedPaths).toHaveLength(8);
      for (const relativePath of removedPaths) {
        rmSync(path.join(targetDir, relativePath), { force: true });
        delete legacy.routerOwnership!.routers[relativePath];
        delete legacy.files[relativePath];
        delete legacy.systemAssetMaterialization.assets[relativePath];
        delete legacy.systemAssetMaterialization.materializationClasses[relativePath];
      }
      legacy.systemAssetMaterialization.localBootstrapPaths =
        legacy.systemAssetMaterialization.localBootstrapPaths.filter((relativePath) =>
          !removedPaths.includes(relativePath)
        );
      const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
      writeRawStoreLedger(targetDir, legacy);

      const acceptedLegacy = loadManifest(targetDir)!;
      expect(Object.keys(acceptedLegacy.routerOwnership!.routers)).toHaveLength(16);
      const selections = structuredClone(acceptedLegacy.selections);
      const repairPlan = await planInstall({
        targetDir,
        selections,
        existingManifest: acceptedLegacy,
        operation,
      });
      expect(repairPlan.actions.filter((action) =>
        removedPaths.includes(action.relativePath) && action.type === "create"
      )).toHaveLength(8);
      const repaired = applyInstallPlan({
        targetDir,
        plan: repairPlan,
        existingManifest: acceptedLegacy,
      });
      expect(Object.keys(repaired.manifest.routerOwnership!.routers)).toHaveLength(24);
      for (const relativePath of removedPaths) {
        expect(existsSync(path.join(targetDir, relativePath)), relativePath).toBe(true);
      }

      const arbitraryPartial = structuredClone(legacy);
      const arbitraryMissingPath = getLegacyIncompleteRouterPaths("AGENTS.md")[0]!;
      delete arbitraryPartial.routerOwnership!.routers[arbitraryMissingPath];
      delete arbitraryPartial.files[arbitraryMissingPath];
      delete arbitraryPartial.systemAssetMaterialization.assets[arbitraryMissingPath];
      delete arbitraryPartial.systemAssetMaterialization.materializationClasses[arbitraryMissingPath];
      arbitraryPartial.systemAssetMaterialization.localBootstrapPaths =
        arbitraryPartial.systemAssetMaterialization.localBootstrapPaths.filter(
          (relativePath) => relativePath !== arbitraryMissingPath,
        );
      writeRawStoreLedger(targetDir, arbitraryPartial);
      expect(() => loadManifest(targetDir)).toThrow(
        "must include bootstrap router",
      );
    },
  );

  it("accepts the exact legacy bootstrap set with valid archive and artifacts routers", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-legacy-on-demand-"));
    roots.push(targetDir);
    await installProjection(targetDir, []);
    for (const surface of ["archive", "artifacts"] as const) {
      await invokeOperation(
        "project.surface.ensure",
        { surface, targetRoot: targetDir },
        createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
      );
    }
    const legacy = loadManifest(targetDir)!;
    const legacyPaths = new Set([
      ...getLegacyIncompleteRouterPaths("AGENTS.md"),
      ...getLegacyIncompleteRouterPaths("CLAUDE.md"),
    ]);
    const removedPaths = Object.values(legacy.routerOwnership!.routers)
      .filter((entry) => entry.routerClass === "bootstrap" && !legacyPaths.has(entry.relativePath))
      .map((entry) => entry.relativePath);
    for (const relativePath of removedPaths) {
      rmSync(path.join(targetDir, relativePath), { force: true });
      delete legacy.routerOwnership!.routers[relativePath];
      delete legacy.files[relativePath];
      delete legacy.systemAssetMaterialization.assets[relativePath];
      delete legacy.systemAssetMaterialization.materializationClasses[relativePath];
    }
    legacy.systemAssetMaterialization.localBootstrapPaths =
      legacy.systemAssetMaterialization.localBootstrapPaths.filter(
        (relativePath) => !removedPaths.includes(relativePath),
      );
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    writeRawStoreLedger(targetDir, legacy);

    const accepted = loadManifest(targetDir)!;
    expect(Object.values(accepted.routerOwnership!.routers)
      .filter((entry) => entry.routerClass === "bootstrap")).toHaveLength(16);
    expect(Object.values(accepted.routerOwnership!.routers)
      .filter((entry) => entry.routerClass === "on-demand-surface")).toHaveLength(4);
    const repairPlan = await planInstall({
      targetDir,
      selections: accepted.selections,
      existingManifest: accepted,
      operation: "setup.sync",
    });
    const repaired = applyInstallPlan({ targetDir, plan: repairPlan, existingManifest: accepted });
    expect(Object.values(repaired.manifest.routerOwnership!.routers)
      .filter((entry) => entry.routerClass === "bootstrap")).toHaveLength(24);
    expect(Object.values(repaired.manifest.routerOwnership!.routers)
      .filter((entry) => entry.routerClass === "on-demand-surface")).toHaveLength(4);
  });

  it("accepts legacy docs/assets on-demand routers only as exact legacy repair input", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-legacy-assets-"));
    roots.push(targetDir);
    await installProjection(targetDir, []);
    await invokeOperation("project.surface.ensure", {surface: "assets", targetRoot: targetDir}, createExecutionContext({surface: "test", cwd: targetDir, writesAllowed: true}));
    const legacy = structuredClone(loadManifest(targetDir)!);
    const legacyPaths = new Set([
      ...getLegacyIncompleteRouterPaths("AGENTS.md"),
      ...getLegacyIncompleteRouterPaths("CLAUDE.md"),
    ]);
    for (const relativePath of ["docs/assets/AGENTS.md", "docs/assets/CLAUDE.md"]) {
      legacy.routerOwnership!.routers[relativePath]!.routerClass = "on-demand-surface";
    }
    const removedPaths = Object.values(legacy.routerOwnership!.routers)
      .filter((entry) => entry.routerClass === "bootstrap" && !legacyPaths.has(entry.relativePath))
      .map((entry) => entry.relativePath);
    for (const relativePath of removedPaths) {
      rmSync(path.join(targetDir, relativePath), { force: true });
      delete legacy.routerOwnership!.routers[relativePath];
      delete legacy.files[relativePath];
      delete legacy.systemAssetMaterialization.assets[relativePath];
      delete legacy.systemAssetMaterialization.materializationClasses[relativePath];
    }
    legacy.systemAssetMaterialization.localBootstrapPaths =
      legacy.systemAssetMaterialization.localBootstrapPaths.filter(
        (relativePath) => !removedPaths.includes(relativePath),
      );
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    writeRawStoreLedger(targetDir, legacy);

    const accepted = loadManifest(targetDir)!;
    expect(accepted.routerOwnership!.routers["docs/assets/AGENTS.md"]!.routerClass)
      .toBe("on-demand-surface");
    const repairPlan = await planInstall({
      targetDir,
      selections: accepted.selections,
      existingManifest: accepted,
      operation: "setup.sync",
    });
    const repaired = applyInstallPlan({ targetDir, plan: repairPlan, existingManifest: accepted });
    expect(repaired.manifest.routerOwnership!.routers["docs/assets/AGENTS.md"]!.routerClass)
      .toBe("on-demand-surface");
    expect(repaired.manifest.routerOwnership!.routers["docs/assets/CLAUDE.md"]!.routerClass)
      .toBe("on-demand-surface");

    const partial = structuredClone(legacy);
    const missingPath = getLegacyIncompleteRouterPaths("AGENTS.md")[0]!;
    delete partial.routerOwnership!.routers[missingPath];
    delete partial.files[missingPath];
    delete partial.systemAssetMaterialization.assets[missingPath];
    delete partial.systemAssetMaterialization.materializationClasses[missingPath];
    partial.systemAssetMaterialization.localBootstrapPaths =
      partial.systemAssetMaterialization.localBootstrapPaths.filter(
        (relativePath) => relativePath !== missingPath,
      );
    writeRawStoreLedger(targetDir, partial);
    expect(() => loadManifest(targetDir)).toThrow(
      "must include bootstrap router",
    );
  });

  it("requires explicit adoption when snapshot bytes equal the package but differ from the recorded baseline", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-stale-snapshot-proof-"));
    roots.push(targetDir);
    const installed = await installProjection(targetDir);
    const relativePath = ".make-docs/system-resources.catalog.json";
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    const stale = structuredClone(installed.manifest);
    const staleHash = "a".repeat(64);
    stale.files[relativePath]!.hash = staleHash;
    stale.files[relativePath]!.systemAsset!.expectedHashes = [staleHash];
    stale.systemAssetMaterialization.assets[relativePath]!.expectedHashes = [staleHash];
    writeRawStoreLedger(targetDir, stale);
    const beforeBytes = readFileSync(path.join(targetDir, relativePath), "utf8");
    const staleManifest = loadManifest(targetDir)!;
    const selections = structuredClone(staleManifest.selections);
    selections.resourceProjection = ["prompt"];

    const plan = await planInstall({
      targetDir,
      selections,
      existingManifest: staleManifest,
      operation: "setup.reconfigure",
    });
    expect(plan.actions.find((action) => action.relativePath === relativePath)?.type).toBe("skip-conflict");
    expect(() => applyInstallPlan({targetDir, plan, existingManifest: staleManifest})).toThrow("unresolved managed-file conflicts");
    const reviewed = await planInstall({targetDir, selections, existingManifest: staleManifest, operation: "setup.reconfigure", managedFileConflictResolutions: {[relativePath]: "overwrite"}});
    const result = applyInstallPlan({targetDir, plan: reviewed, existingManifest: staleManifest});

    expect(result.mutationApplied).toBe(true);
    expect(readFileSync(path.join(targetDir, relativePath), "utf8")).toBe(beforeBytes);
    expect(result.manifest.files[relativePath]!.hash).not.toBe(staleHash);
    expect(result.manifest.files[relativePath]!.systemAsset!.expectedHashes).toEqual([
      result.manifest.files[relativePath]!.hash,
    ]);
    expect(result.manifest.systemAssetMaterialization.assets[relativePath]!.expectedHashes).toEqual([
      result.manifest.files[relativePath]!.hash,
    ]);
  });

  it("requires exact harness coverage and complete schema-4 ownership proof", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-proof-"));
    roots.push(targetDir);
    const installed = await installProjection(targetDir, ["prompt"]);
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    const writeCopy = (copy: typeof installed.manifest) => {
      writeRawStoreLedger(targetDir, copy);
    };
    const rejectCases = [
      {
        label: "exactly equal selections.harnesses",
        mutate(copy: typeof installed.manifest) {
          copy.routerOwnership!.configuredHarnesses = [];
        },
      },
      {
        label: "exactly equal selections.harnesses",
        mutate(copy: typeof installed.manifest) {
          copy.routerOwnership!.configuredHarnesses = ["codex"];
        },
      },
      {
        label: "must not contain duplicates",
        mutate(copy: typeof installed.manifest) {
          copy.routerOwnership!.configuredHarnesses = ["claude-code", "codex", "codex"];
        },
      },
      {
        label: "harness must be configured",
        mutate(copy: typeof installed.manifest) {
          copy.selections.harnesses["claude-code"] = false;
          copy.routerOwnership!.configuredHarnesses = ["codex"];
        },
      },
      {
        label: "must include bootstrap router",
        mutate(copy: typeof installed.manifest) {
          delete copy.routerOwnership!.routers["AGENTS.md"];
        },
      },
      {
        label: "expectedSourceHash",
        mutate(copy: typeof installed.manifest) {
          copy.routerOwnership!.routers["AGENTS.md"]!.expectedSourceHash = "bad";
        },
      },
      {
        label: "hashes must match manifest.files",
        mutate(copy: typeof installed.manifest) {
          const stale = "b".repeat(64);
          copy.routerOwnership!.routers["AGENTS.md"]!.expectedSourceHash = stale;
          copy.routerOwnership!.routers["AGENTS.md"]!.installedHash = stale;
        },
      },
      {
        label: "provenanceEvidence must not be empty",
        mutate(copy: typeof installed.manifest) {
          copy.routerOwnership!.routers["AGENTS.md"]!.provenanceEvidence = [];
        },
      },
    ];
    for (const rejectCase of rejectCases) {
      const copy = structuredClone(installed.manifest);
      rejectCase.mutate(copy);
      writeCopy(copy);
      expect(() => loadManifest(targetDir), rejectCase.label).toThrow(rejectCase.label);
    }

    for (const field of ["routerOwnership", "resourceProjection"] as const) {
      const missingTopLevel = structuredClone(installed.manifest);
      delete missingTopLevel[field];
      writeCopy(missingTopLevel);
      expect(() => loadManifest(targetDir)).toThrow(
        `manifest.${field} is required for schemaVersion 4`,
      );
    }

    const missingResourceProof = structuredClone(installed.manifest);
    const selectedUri = Object.keys(missingResourceProof.resourceProjection!.resources)[0]!;
    delete missingResourceProof.resourceProjection!.resources[selectedUri];
    writeCopy(missingResourceProof);
    expect(() => loadManifest(targetDir)).toThrow(
      "manifest.resourceProjection.resources must include managed resource",
    );

    writeCopy(structuredClone(installed.manifest));
    await invokeOperation(
      "project.surface.ensure",
      { surface: "archive", targetRoot: targetDir },
      createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
    );
    const ensured = loadManifest(targetDir)!;
    const onDemandPath = Object.values(ensured.routerOwnership!.routers)
      .find((entry) => entry.routerClass === "on-demand-surface")!.relativePath;
    delete ensured.routerOwnership!.routers[onDemandPath];
    writeCopy(ensured);
    expect(() => loadManifest(targetDir)).toThrow(
      `manifest.routerOwnership.routers must include managed router ${onDemandPath}`,
    );

    const incomplete = structuredClone(installed.manifest);
    incomplete.routerOwnership!.routers["AGENTS.md"]!.provenanceState = "incomplete";
    writeCopy(incomplete);
    expect(loadManifest(targetDir)?.routerOwnership?.routers["AGENTS.md"]?.provenanceState)
      .toBe("incomplete");
    const classification = await classifyCompatibilityState({ targetDir });
    expect(classification.state).toBe("partial-install");
    expect(classification.evidence.filesystemTrust.modifiedPaths).toContain("AGENTS.md");
  });

  it("keeps projected resources safe during clean, modified, missing, and legacy updates", async () => {
    const cleanDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-update-clean-"));
    const modifiedDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-update-modified-"));
    const missingDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-update-missing-"));
    const legacyDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-update-legacy-"));
    roots.push(cleanDir, modifiedDir, missingDir, legacyDir);

    const clean = await installProjection(cleanDir, ["prompt"]);
    const cleanPath = firstProjectedPath(clean.manifest);
    const deselected = defaultSelections();
    deselected.resourceProjection = [];
    const deselectPlan = await planInstall({
      targetDir: cleanDir,
      selections: deselected,
      existingManifest: clean.manifest,
      operation: "setup.reconfigure",
    });
    expect(deselectPlan.actions).toContainEqual(expect.objectContaining({
      relativePath: cleanPath,
      type: "remove-managed",
    }));
    const deselectResult = applyInstallPlan({
      targetDir: cleanDir,
      plan: deselectPlan,
      existingManifest: clean.manifest,
    });
    expect(existsSync(path.join(cleanDir, cleanPath))).toBe(false);
    expect(deselectResult.mutationApplied).toBe(true);
    expect(deselectResult.receipt).toMatchObject({
      operation: "setup.reconfigure",
      projectId: clean.manifest.projectId,
      selectedResourceTypes: [],
      claims: { validated: false, accepted: false, published: false, released: false },
    });

    const modified = await installProjection(modifiedDir, ["prompt"]);
    const modifiedPath = firstProjectedPath(modified.manifest);
    writeFileSync(path.join(modifiedDir, modifiedPath), "local resource change\n", "utf8");
    await expect(planInstall({
      targetDir: modifiedDir,
      selections: deselected,
      existingManifest: modified.manifest,
      operation: "setup.reconfigure",
    })).rejects.toThrow("Planned installation ledger");
    expect(readFileSync(path.join(modifiedDir, modifiedPath), "utf8")).toBe("local resource change\n");

    const missing = await installProjection(missingDir, ["prompt"]);
    const missingPath = firstProjectedPath(missing.manifest);
    rmSync(path.join(missingDir, missingPath), { force: true });
    const selected = defaultSelections();
    selected.resourceProjection = ["prompt"];
    const restorePlan = await planInstall({
      targetDir: missingDir,
      selections: selected,
      existingManifest: missing.manifest,
      operation: "setup.sync",
    });
    expect(restorePlan.actions).toContainEqual(expect.objectContaining({
      relativePath: missingPath,
      type: "create",
    }));
    const restoreResult = applyInstallPlan({
      targetDir: missingDir,
      plan: restorePlan,
      existingManifest: missing.manifest,
    });
    expect(existsSync(path.join(missingDir, missingPath))).toBe(true);
    expect(restoreResult.mutationApplied).toBe(true);
    expect(restoreResult.receipt).toMatchObject({
      operation: "setup.sync",
      projectId: missing.manifest.projectId,
      selectedResourceTypes: ["prompt"],
      claims: { validated: false, accepted: false, published: false, released: false },
    });

    const legacy = await installProjection(legacyDir);
    const legacyPlan = await planInstall({
      targetDir: legacyDir,
      selections: defaultSelections(),
      existingManifest: legacy.manifest,
      operation: "setup.sync",
    });
    const legacyResult = applyInstallPlan({
      targetDir: legacyDir,
      plan: legacyPlan,
      existingManifest: legacy.manifest,
    });
    expect(legacyResult.mutationApplied).toBe(false);
    expect(legacyResult.receipt).toBeUndefined();
    expect(legacyResult.manifest.projectId).toBe(legacy.manifest.projectId);
  });
});
