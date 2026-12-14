import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyInstallPlan, planInstall } from "../src/install";
import { createExecutionContext } from "../src/operations/context";
import { invokeOperation } from "../src/operations/registry";
import { defaultSelections } from "../src/profile";
import { validateMakeDocsCliArgv } from "../src/cli";
import { loadManifest, MANIFEST_RELATIVE_PATH } from "../src/manifest";
import { getLegacyIncompleteRouterPaths } from "../src/router-paths";
import { RESOURCE_PROJECTION_AUTHORITIES } from "../src/project-projection";
import { readRawStoreLedger, writeRawStoreLedger } from "./store-ledger-fixture";
import { installProjection } from "./p4-projection-lifecycle-fixture";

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
  it("keeps one owner for each W22 resource fact", () => {
    expect(RESOURCE_PROJECTION_AUTHORITIES).toEqual({
      desiredSelection: "project-config",
      sourceIdentity: "installed-provider",
      liveBytes: "project-files",
      appliedOwnership: "store-installation-ledger",
    });
  });

  it("accepts none, all, and individual explicit projection selections", () => {
    for (const value of ["none", "all", "contract,prompt", "reference"]) {
      expect(() => validateMakeDocsCliArgv([
        "setup", "--yes", "--project-resources", value,
      ])).not.toThrow();
    }
    expect(() => validateMakeDocsCliArgv([
      "setup", "--yes", "--project-resources", "unknown",
    ])).toThrow("accepts contract, prompt, reference, template");
  });

  it("refuses surface ensure on the exact legacy bootstrap set before writing", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-legacy-surface-"));
    roots.push(targetDir);
    const installed = await installProjection(targetDir, []);
    const legacy = structuredClone(installed.manifest);
    const legacyPaths = new Set([
      ...getLegacyIncompleteRouterPaths("AGENTS.md"),
      ...getLegacyIncompleteRouterPaths("CLAUDE.md"),
    ]);
    for (const relativePath of Object.keys(legacy.routerOwnership!.routers)) {
      if (legacyPaths.has(relativePath)) continue;
      rmSync(path.join(targetDir, relativePath), { force: true });
      delete legacy.routerOwnership!.routers[relativePath];
      delete legacy.files[relativePath];
      delete legacy.systemAssetMaterialization.assets[relativePath];
      delete legacy.systemAssetMaterialization.materializationClasses[relativePath];
    }
    legacy.systemAssetMaterialization.localBootstrapPaths =
      legacy.systemAssetMaterialization.localBootstrapPaths.filter((relativePath) =>
        legacyPaths.has(relativePath)
      );
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    const before = JSON.stringify(legacy);
    writeRawStoreLedger(targetDir, legacy);
    expect(loadManifest(targetDir)).not.toBeNull();

    await expect(invokeOperation(
      "project.surface.ensure",
      { surface: "assets", targetRoot: targetDir },
      createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
    )).rejects.toThrow("Run `make-docs setup reconfigure` first");
    expect(readRawStoreLedger(targetDir)).toBe(before);
    expect(existsSync(path.join(targetDir, "docs/assets/AGENTS.md"))).toBe(false);
    expect(existsSync(path.join(targetDir, "docs/assets/CLAUDE.md"))).toBe(false);
  });

  it("keeps ensured surface routers through setup and reconfigure in every harness mode", async () => {
    const harnessModes = [
      { "claude-code": false, codex: true },
      { "claude-code": true, codex: false },
      { "claude-code": true, codex: true },
    ] as const;
    const surfaces = ["archive", "artifacts", "assets"] as const;
    for (const harnesses of harnessModes) {
      for (const surface of surfaces) {
        for (const operation of ["setup.sync", "setup.reconfigure"] as const) {
          const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-surface-cycle-"));
          roots.push(targetDir);
          const selections = defaultSelections();
          selections.harnesses = { ...harnesses };
          selections.resourceProjection = [];
          const initialPlan = await planInstall({ targetDir, selections, existingManifest: null });
          const initial = applyInstallPlan({ targetDir, plan: initialPlan, existingManifest: null });
          await invokeOperation(
            "project.surface.ensure",
            { surface, targetRoot: targetDir },
            createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
          );
          const ensured = loadManifest(targetDir)!;
          const surfaceDirectory = {
            archive: ".make-docs/archive/",
            artifacts: "docs/assets/",
            assets: "docs/assets/",
          }[surface];
          const expectedRouterClass = "on-demand-surface";
          const ownedPaths = Object.values(ensured.routerOwnership!.routers)
            .filter((entry) =>
              entry.routerClass === expectedRouterClass &&
              entry.relativePath.startsWith(surfaceDirectory)
            )
            .map((entry) => entry.relativePath)
            .sort();
          expect(ownedPaths).toHaveLength(Object.values(harnesses).filter(Boolean).length);

          const nextPlan = await planInstall({
            targetDir,
            selections,
            existingManifest: ensured,
            operation,
          });
          expect(nextPlan.actions.filter((action) =>
            ownedPaths.includes(action.relativePath) && action.type === "remove-managed"
          )).toEqual([]);
          applyInstallPlan({ targetDir, plan: nextPlan, existingManifest: ensured });
          const afterSetup = loadManifest(targetDir)!;
          expect(Object.keys(afterSetup.routerOwnership!.routers)).toEqual(
            expect.arrayContaining(ownedPaths),
          );

          const ensuredAgain = await invokeOperation(
            "project.surface.ensure",
            { surface, targetRoot: targetDir },
            createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
          );
          expect(ensuredAgain.value).toMatchObject({ receipt: null });
          for (const relativePath of ownedPaths) {
            expect(afterSetup.routerOwnership!.routers[relativePath]).toMatchObject({
              ownershipClass: "managed-snapshot",
              provenanceState: "verified",
              materializationMode: "managed-block",
              lifecycleDisposition: "active",
              adoptionReceipt: null,
            });
          }
        }
      }
    }
  }, 240_000);

  it("repairs only the docs/assets root routers and preserves Persona testing content", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-assets-root-"));
    roots.push(targetDir);
    await installProjection(targetDir, []);
    const testingDir = path.join(targetDir, "docs/assets/developer/testing");
    mkdirSync(testingDir, { recursive: true });
    writeFileSync(path.join(testingDir, "evidence.md"), "project evidence\n", "utf8");
    rmSync(path.join(targetDir, "docs/assets/AGENTS.md"), { force: true });
    rmSync(path.join(targetDir, "docs/assets/CLAUDE.md"), { force: true });

    const ensured = await invokeOperation(
      "project.surface.ensure",
      { surface: "assets", targetRoot: targetDir },
      createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
    );
    expect(ensured.value).toMatchObject({ receipt: expect.any(Object) });
    expect(existsSync(path.join(targetDir, "docs/assets/AGENTS.md"))).toBe(true);
    expect(existsSync(path.join(targetDir, "docs/assets/CLAUDE.md"))).toBe(true);
    expect(existsSync(path.join(targetDir, "docs/assets/developer/AGENTS.md"))).toBe(false);
    expect(existsSync(path.join(targetDir, "docs/assets/developer/CLAUDE.md"))).toBe(false);
    expect(readFileSync(path.join(testingDir, "evidence.md"), "utf8"))
      .toBe("project evidence\n");

    const repeated = await invokeOperation(
      "project.surface.ensure",
      { surface: "assets", targetRoot: targetDir },
      createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
    );
    expect(repeated.value).toMatchObject({ receipt: null });
  });

  it("invalidates a reviewed plan when its manifest authority changes", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-stale-"));
    roots.push(targetDir);
    const selections = defaultSelections();
    selections.resourceProjection = [];
    const initialPlan = await planInstall({ targetDir, selections, existingManifest: null });
    const applied = applyInstallPlan({ targetDir, plan: initialPlan, existingManifest: null });
    const reviewedPlan = await planInstall({ targetDir, selections, existingManifest: applied.manifest });
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    const changed = { ...applied.manifest, updatedAt: "2099-01-01T00:00:00.000Z" };
    writeRawStoreLedger(targetDir, changed);
    expect(() => applyInstallPlan({
      targetDir,
      plan: reviewedPlan,
      existingManifest: applied.manifest,
    })).toThrow("Installation state changed after plan review");
  });

  it("classifies ownership from proved source roles", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-owner-"));
    roots.push(targetDir);
    const legacyPlan = await planInstall({
      targetDir,
      selections: defaultSelections(),
      existingManifest: null,
    });
    expect(legacyPlan.desiredFiles[".make-docs/system/contracts/output-contract.md"]?.ownershipClass)
      .toBe("managed-snapshot");
    expect(legacyPlan.desiredFiles["docs/AGENTS.md"]?.ownershipClass).toBe("managed-block");

    const projectedSelections = defaultSelections();
    projectedSelections.resourceProjection = ["prompt"];
    const projectedPlan = await planInstall({
      targetDir,
      selections: projectedSelections,
      existingManifest: null,
    });
    const projectedFile = Object.values(projectedPlan.desiredFiles).find((entry) =>
      entry.sourceId.startsWith("resource:"),
    );
    expect(projectedFile?.ownershipClass).toBe("managed-projection");
  });

  it("rejects inconsistent or unsafe projection manifest identities", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-manifest-"));
    roots.push(targetDir);
    const selections = defaultSelections();
    selections.resourceProjection = ["prompt"];
    const plan = await planInstall({ targetDir, selections, existingManifest: null });
    const applied = applyInstallPlan({ targetDir, plan, existingManifest: null });
    const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
    const [uri, entry] = Object.entries(applied.manifest.resourceProjection!.resources)[0]!;
    const invalidCases = [
      { label: "map key", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.uri = `${uri}-other`; } },
      {
        label: "canonical system URI",
        mutate: (copy: typeof applied.manifest) => {
          const resource = copy.resourceProjection!.resources[uri]!;
          const wrongUri = uri.replace("/prompt/", "/unknown/");
          delete copy.resourceProjection!.resources[uri];
          copy.resourceProjection!.resources[wrongUri] = { ...resource, uri: wrongUri };
        },
      },
      { label: "must be selected by project config", mutate: (copy: typeof applied.manifest) => { copy.selections.resourceProjection = []; } },
      { label: "duplicates config or provider authority", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.type = "reference"; } },
      { label: "duplicates config or provider authority", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.providerPackage = "wrong-package"; } },
      { label: "duplicates config or provider authority", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.resourcePath = "../escape.md"; } },
      { label: "managedDestination", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.managedDestination = ".make-docs/system/references/wrong.md"; } },
      { label: "sha256", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.installedDigest = "bad"; } },
      { label: "lastVerifiedAt", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.lastVerifiedAt = "not-a-time"; } },
      { label: "lifecycleDisposition", mutate: (copy: typeof applied.manifest) => { delete (copy.resourceProjection!.resources[uri] as Partial<typeof entry>).lifecycleDisposition; } },
      { label: "must match managed manifest.files ownership", mutate: (copy: typeof applied.manifest) => { copy.resourceProjection!.resources[uri]!.installedDigest = "c".repeat(64); } },
    ];
    expect(entry.installedDigest).toMatch(/^[a-f0-9]{64}$/);
    for (const invalidCase of invalidCases) {
      const copy = structuredClone(applied.manifest);
      invalidCase.mutate(copy);
      writeRawStoreLedger(targetDir, copy);
      expect(() => loadManifest(targetDir), invalidCase.label).toThrow(invalidCase.label);
    }
  });
});
