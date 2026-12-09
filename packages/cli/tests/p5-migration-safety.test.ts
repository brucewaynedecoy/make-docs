import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  acquireProjectMigrationLock,
  assertProjectMigrationLockActive,
  assertReviewedMigrationSnapshotCurrent,
  classifyMigrationCompatibility,
  createReviewedMigrationSnapshot,
  createVerifiedMigrationBackup,
  enterLegacyCompatibilityOperation,
  executeInstallPlanMigration,
  ImmutableMigrationCoordinator,
  MIGRATION_CHECKPOINTS,
  LEGACY_COMPATIBILITY_OPERATION_IDS,
  MigrationSafetyError,
  releaseProjectMigrationLock,
  restoreMigrationBackup,
  verifyMigrationBackup,
} from "../src/migration";
import { planInstall } from "../src/install";
import type { CompatibilityClassification } from "../src/compatibility";
import { createExecutionContext } from "../src/operations/context";
import {
  invokeOperation,
  getOperation,
  operationCliCommand,
} from "../src/operations/registry";
import { callMakeDocsMcpTool, deriveMcpToolName } from "../src/mcp/tools";
import { runCli } from "../src/cli";
import { defaultSelections } from "../src/profile";
import { loadMakeDocsConfig, planProjectHarnessIntegrationWrite } from "../src/config";
import { renderManagedBlock } from "../src/managed-block";
import {
  failingPathHygieneFindings,
  fixRepositoryRootPaths,
  scanPathHygieneText,
  validateProjectPathHygiene,
} from "../src/path-hygiene";

import { readMigrationState, listMigrationState, readInstallationManifest, readInstallationStatus, withInstallationDatabase } from "../src/store/installation-state";

const roots: string[] = [];
const stores = new Map<string, string>();
function fixtureStore(root: string): string {
  if (!stores.has(root)) { const store = `${root}-store`; stores.set(root, store); roots.push(store); }
  return stores.get(root)!;
}
const originalStoreRoot = process.env.MAKE_DOCS_HOME;
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

afterEach(() => {
  if (originalStoreRoot === undefined) delete process.env.MAKE_DOCS_HOME;
  else process.env.MAKE_DOCS_HOME = originalStoreRoot;
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixtureRoot(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-p5-"));
  roots.push(root);
  process.env.MAKE_DOCS_HOME = fixtureStore(root);
  mkdirSync(path.join(root, ".make-docs"), { recursive: true });
  writeFileSync(
    path.join(root, ".make-docs/manifest.json"),
    `${JSON.stringify({ schemaVersion: 3, projectId: "project-p5", files: {}, skillFiles: [] }, null, 2)}\n`,
  );
  return root;
}

function safeClassification() {
  return classifyMigrationCompatibility({
    state: "clean-v1",
    disposition: "migrate",
    facets: {
      resource: "managed-clean",
      filesystem: "managed-clean",
      manifestProvenance: "verified",
      store: "supported-legacy",
      legacyAssets: "project-owned",
      pathSafety: "safe",
      optionalAgentics: "absent",
    },
  });
}

function reviewedCompatibility(root: string): CompatibilityClassification {
  process.env.MAKE_DOCS_HOME = fixtureStore(root);
  return {
    state: "clean-v1",
    disposition: "migrate",
    targetDir: root,
    manifestPath: path.join(root, ".make-docs/manifest.json"),
    auditReport: {
      mode: "manifest-present",
      targetDir: root,
      manifestPath: path.join(root, ".make-docs/manifest.json"),
      removableFiles: [],
      prunableDirectories: [],
      preservedPaths: [],
      skippedPaths: [],
    },
    evidence: {
      manifestTrust: {
        present: true,
        parseable: true,
        schemaVersion: 1,
        packageIdentityTrusted: true,
        selectionsTrusted: true,
        managedFileRecordsTrusted: true,
        skillRecordsTrusted: true,
        materializationProvenanceTrusted: true,
        reasons: [],
      },
      filesystemTrust: {
        managedFilesMatch: true,
        managedBlocksValid: true,
        recognizableManagedPaths: [],
        modifiedPaths: [],
        missingPaths: [],
        ambiguousFallbackPaths: [],
        nonMakeDocsPathCollisions: [],
        reasons: [],
      },
      bootstrapTrust: {
        requiredLocalBootstrapPresent: true,
        missingBootstrapPaths: [],
        reasons: [],
      },
      skillTrust: {
        selectedSkillsTrusted: true,
        missingSkillOutputs: [],
        modifiedSkillOutputs: [],
        reasons: [],
      },
      providerCacheTrust: {
        mode: "full-snapshot",
        trusted: true,
        providerAvailable: true,
        cacheUsable: true,
        staleHashes: [],
        reasons: [],
      },
    },
    printableEvidence: [],
  };
}

function missingManifestCompatibility(
  root: string,
  recognizableManagedPaths: string[],
  options: {
    modifiedPaths?: string[];
    ambiguousFallbackPaths?: string[];
  } = {},
): CompatibilityClassification {
  process.env.MAKE_DOCS_HOME = fixtureStore(root);
  return {
    state: "missing-manifest-recognizable",
    disposition: "migrate-with-review",
    targetDir: root,
    manifestPath: path.join(root, ".make-docs/manifest.json"),
    auditReport: {
      mode: "manifest-missing",
      targetDir: root,
      manifestPath: path.join(root, ".make-docs/manifest.json"),
      removableFiles: [],
      prunableDirectories: [],
      preservedPaths: [],
      skippedPaths: [],
    },
    evidence: {
      manifestTrust: {
        present: false,
        parseable: false,
        schemaVersion: null,
        packageIdentityTrusted: false,
        selectionsTrusted: false,
        managedFileRecordsTrusted: false,
        skillRecordsTrusted: false,
        materializationProvenanceTrusted: false,
        reasons: ["Manifest is missing."],
      },
      filesystemTrust: {
        managedFilesMatch: false,
        managedBlocksValid: true,
        recognizableManagedPaths,
        modifiedPaths: options.modifiedPaths ?? [],
        missingPaths: [],
        ambiguousFallbackPaths: options.ambiguousFallbackPaths ?? [],
        nonMakeDocsPathCollisions: [],
        reasons: [],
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
    },
    printableEvidence: [],
  };
}

async function reviewedMissingManifestPlan(
  root: string,
  managedFileConflictResolutions?: Record<string, "overwrite" | "skip">,
) {
  const selections = defaultSelections();
  selections.resourceProjection = [];
  return planInstall({
    targetDir: root,
    selections,
    existingManifest: null,
    operation: "setup",
    managedFileConflictResolutions,
  });
}

function reviewedFixture(relativePath = "managed.txt") {
  const root = fixtureRoot();
  writeFileSync(path.join(root, relativePath), "before\n", "utf8");
  const lock = acquireProjectMigrationLock({ projectRoot: root });
  const snapshot = createReviewedMigrationSnapshot({
    lock,
    classification: safeClassification(),
    affectedPaths: [
      {
        relativePath,
        ownership: "managed-clean",
        disposition: "overwrite-managed-clean",
        reason: "P5 fixture",
      },
    ],
  });
  const backup = createVerifiedMigrationBackup({ lock, snapshot, backupId: "fixture" });
  return { root, lock, snapshot, backup };
}

async function fixedProductFixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-p5-product-"));
  roots.push(root);
  const selections = defaultSelections();
  selections.resourceProjection = [];
  const plan = await planInstall({
    targetDir: root,
    selections,
    existingManifest: null,
    operation: "setup",
  });
  return { root, plan };
}

describe("W19 R1 P5 migration and safety fixtures", () => {
  it("fixture 1: classifies the full facet set and fails closed by default", () => {
    expect(safeClassification()).toMatchObject({
      blockers: [],
      unattendedSafe: true,
      reviewedMigrationAllowed: true,
    });
    const blocked = classifyMigrationCompatibility({
      state: "partial-install",
      disposition: "migrate-with-review",
    });
    expect(blocked.reviewedMigrationAllowed).toBe(false);
    expect(blocked.blockers).toContain("ambiguous-ownership");
  });

  it("fixture 2: rejects ambiguous ownership before freezing a destructive plan", () => {
    const root = fixtureRoot();
    writeFileSync(path.join(root, "mixed.txt"), "user bytes\n");
    const lock = acquireProjectMigrationLock({ projectRoot: root });
    expect(() => createReviewedMigrationSnapshot({
      lock,
      classification: safeClassification(),
      affectedPaths: [{
        relativePath: "mixed.txt",
        ownership: "mixed",
        disposition: "overwrite-managed-clean",
        reason: "unsafe",
      }],
    })).toThrowError(MigrationSafetyError);
  });

  it("admits a reviewed AGENTS.md overwrite as export then replace", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-reviewed-overwrite-"));
    roots.push(root);
    writeFileSync(
      path.join(root, "AGENTS.md"),
      `${renderManagedBlock("- Locally edited make-docs routing.\n")}\n`,
      "utf8",
    );
    const plan = await reviewedMissingManifestPlan(root, { "AGENTS.md": "overwrite" });
    const reviewedAction = plan.actions.find((action) => action.relativePath === "AGENTS.md");
    expect(reviewedAction).toMatchObject({
      type: "update",
      reviewedConflictResolution: "overwrite",
    });

    const result = executeInstallPlanMigration({
      projectRoot: root,
      storeRoot: fixtureStore(root),
      compatibility: missingManifestCompatibility(root, ["AGENTS.md"]),
      installPlan: plan,
      existingManifest: null,
      backupId: "reviewed-overwrite",
    });

    const backup = readMigrationState(
      root,
      "backup",
      "reviewed-overwrite",
      fixtureStore(root),
    ) as { entries: Array<{ relativePath: string; original: { disposition: string; ownership: string } }> };
    expect(backup.entries.find((entry) => entry.relativePath === "AGENTS.md")?.original)
      .toMatchObject({ ownership: "project-owned", disposition: "export-then-replace" });
    expect(result.manifest.files["AGENTS.md"]).toBeDefined();
    expect(readFileSync(path.join(root, "AGENTS.md"), "utf8"))
      .not.toContain("Locally edited make-docs routing");
    expect(readInstallationStatus(root, fixtureStore(root))).toMatchObject({
      status: "ready",
      pendingOperation: null,
    });
  });

  it("adopts exact desired bytes from a recognized older install", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-noop-adoption-"));
    roots.push(root);
    const initialPlan = await reviewedMissingManifestPlan(root);
    const agentsCreate = initialPlan.actions.find((action) => action.relativePath === "AGENTS.md");
    expect(agentsCreate).toMatchObject({ type: "create" });
    writeFileSync(path.join(root, "AGENTS.md"), agentsCreate!.content!, "utf8");
    const plan = await reviewedMissingManifestPlan(root);
    expect(plan.actions.find((action) => action.relativePath === "AGENTS.md"))
      .toMatchObject({ type: "noop", contentHash: plan.desiredFiles["AGENTS.md"]!.hash });

    const result = executeInstallPlanMigration({
      projectRoot: root,
      storeRoot: fixtureStore(root),
      compatibility: missingManifestCompatibility(root, ["AGENTS.md"]),
      installPlan: plan,
      existingManifest: null,
      backupId: "noop-adoption",
    });

    expect(result.manifest.files["AGENTS.md"]).toEqual(plan.desiredFiles["AGENTS.md"]);
    expect(readInstallationStatus(root, fixtureStore(root))).toMatchObject({
      status: "ready",
      pendingOperation: null,
    });
  });

  it("keeps the reviewed resource choice when migration rebuilds project config", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-reviewed-projection-"));
    roots.push(root);
    mkdirSync(path.join(root, ".make-docs"));
    writeFileSync(path.join(root, ".make-docs/config.yaml"), "projectId: project-p5\nresourceProjection: []\n");
    const selections = defaultSelections();
    selections.resourceProjection = ["contract"];
    const plan = await planInstall({
      targetDir: root,
      selections,
      existingManifest: null,
      operation: "setup",
    });
    const projectHarnessConfig = planProjectHarnessIntegrationWrite({
      targetDir: root,
      reviewed: [],
      reviewedResourceProjection: selections.resourceProjection,
      contentWhenMissing: "{}\n",
    });

    executeInstallPlanMigration({
      projectRoot: root,
      storeRoot: fixtureStore(root),
      compatibility: reviewedCompatibility(root),
      installPlan: plan,
      existingManifest: null,
      projectHarnessConfig,
      backupId: "reviewed-projection",
    });

    expect(loadMakeDocsConfig(root).config.resourceProjection).toEqual(["contract"]);
  });

  it("blocks incomplete reviewed coverage before creating a pending operation", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-incomplete-admission-"));
    roots.push(root);
    const initialPlan = await reviewedMissingManifestPlan(root);
    const agentsCreate = initialPlan.actions.find((action) => action.relativePath === "AGENTS.md");
    writeFileSync(path.join(root, "AGENTS.md"), agentsCreate!.content!, "utf8");
    writeFileSync(path.join(root, "uncovered.md"), "unreviewed bytes\n", "utf8");
    const plan = await reviewedMissingManifestPlan(root);
    const storeRoot = fixtureStore(root);

    expect(() => executeInstallPlanMigration({
      projectRoot: root,
      storeRoot,
      compatibility: missingManifestCompatibility(
        root,
        ["AGENTS.md", "uncovered.md"],
        { modifiedPaths: ["uncovered.md"] },
      ),
      installPlan: plan,
      existingManifest: null,
      backupId: "incomplete-admission",
    })).toThrow("The reviewed plan does not permit migration (ambiguous-ownership)");

    expect(readInstallationStatus(root, storeRoot)).toMatchObject({ status: "unregistered" });
    expect(existsSync(storeRoot)).toBe(false);
    expect(existsSync(path.join(root, ".make-docs/config.yaml"))).toBe(false);
  });

  it("blocks a non-directory backup path before creating a pending operation", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-backup-path-admission-"));
    roots.push(root);
    const initialPlan = await reviewedMissingManifestPlan(root);
    const agentsCreate = initialPlan.actions.find((action) => action.relativePath === "AGENTS.md");
    writeFileSync(path.join(root, "AGENTS.md"), agentsCreate!.content!, "utf8");
    const plan = await reviewedMissingManifestPlan(root);
    mkdirSync(path.join(root, ".make-docs"), { recursive: true });
    writeFileSync(path.join(root, ".make-docs/backup"), "not a directory\n", "utf8");
    const storeRoot = fixtureStore(root);

    let failure: unknown;
    try {
      executeInstallPlanMigration({
        projectRoot: root,
        storeRoot,
        compatibility: missingManifestCompatibility(root, ["AGENTS.md"]),
        installPlan: plan,
        existingManifest: null,
        backupId: "blocked-backup-path",
      });
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(MigrationSafetyError);
    expect(failure).toMatchObject({ code: "backup-incomplete" });
    expect(readInstallationStatus(root, storeRoot)).toMatchObject({ status: "unregistered" });
    expect(existsSync(storeRoot)).toBe(false);
  });

  it("uses the explicit Store root during migration admission", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-explicit-store-"));
    roots.push(root);
    writeFileSync(
      path.join(root, "AGENTS.md"),
      `${renderManagedBlock("- Locally edited make-docs routing.\n")}\n`,
      "utf8",
    );
    const plan = await reviewedMissingManifestPlan(root, { "AGENTS.md": "overwrite" });
    const compatibility = missingManifestCompatibility(root, ["AGENTS.md"]);
    const explicitStoreRoot = fixtureStore(root);
    const defaultStoreRoot = `${root}-default-store`;
    roots.push(defaultStoreRoot);
    mkdirSync(defaultStoreRoot, { recursive: true });
    writeFileSync(path.join(defaultStoreRoot, "store.db"), "corrupt default Store", "utf8");
    process.env.MAKE_DOCS_HOME = defaultStoreRoot;

    const result = executeInstallPlanMigration({
      projectRoot: root,
      storeRoot: explicitStoreRoot,
      compatibility,
      installPlan: plan,
      existingManifest: null,
      backupId: "explicit-store",
    });

    expect(result.manifest.files["AGENTS.md"]).toBeDefined();
    expect(readInstallationStatus(root, explicitStoreRoot)).toMatchObject({ status: "ready" });
    expect(readFileSync(path.join(defaultStoreRoot, "store.db"), "utf8"))
      .toBe("corrupt default Store");
  });

  it("fixture 3: rejects path escape, Windows path forms, and case collisions", () => {
    const root = fixtureRoot();
    const lock = acquireProjectMigrationLock({ projectRoot: root });
    for (const relativePath of ["../escape", "C:\\repo\\file", "//server/share"]) {
      expect(() => createReviewedMigrationSnapshot({
        lock,
        classification: safeClassification(),
        affectedPaths: [{ relativePath, ownership: "unknown", disposition: "stop", reason: "unsafe" }],
      })).toThrowError(MigrationSafetyError);
    }
    expect(() => createReviewedMigrationSnapshot({
      lock,
      classification: safeClassification(),
      affectedPaths: [
        { relativePath: "A.txt", ownership: "project-owned", disposition: "preserve-project-owned", reason: "one" },
        { relativePath: "a.txt", ownership: "project-owned", disposition: "preserve-project-owned", reason: "two" },
      ],
    })).toThrow("Case-folding collision");
  });

  it("fixture 4: rejects an active writer and blocks new frozen legacy operations", async () => {
    const root = fixtureRoot();
    const leave = enterLegacyCompatibilityOperation({
      projectRoot: root,
      operationId: "playbook.start",
      mutates: true,
    });
    expect(() => acquireProjectMigrationLock({ projectRoot: root })).toThrow("legacy writers are active");
    leave();
    const lock = acquireProjectMigrationLock({ projectRoot: root });
    expect(LEGACY_COMPATIBILITY_OPERATION_IDS).toHaveLength(18);
    for (const id of LEGACY_COMPATIBILITY_OPERATION_IDS) expect(() => getOperation(id)).toThrow("Unknown operation");
    await expect(invokeOperation(
      "playbook.catalog",
      { repoRoot: root },
      createExecutionContext({ cwd: root }),
    )).rejects.toThrow("Unknown operation");
    expect(() => assertProjectMigrationLockActive(lock)).not.toThrow();
    expect(existsSync(path.join(root, ".make-docs/state"))).toBe(false);
    releaseProjectMigrationLock(lock);
    expect(() => enterLegacyCompatibilityOperation({
      projectRoot: root,
      operationId: "package.write",
      mutates: true,
    })).toThrow("quiesced for migration");
  });

  it("fixture 5: rejects lock loss and changed lock identity", () => {
    const root = fixtureRoot();
    const lock = acquireProjectMigrationLock({ projectRoot: root });
    withInstallationDatabase(root, db => { db.prepare("UPDATE installation_locks SET token=? WHERE root_path=?").run("changed-token", realpathSync(root)); }, {storeRoot: fixtureStore(root)});
    expect(() => assertProjectMigrationLockActive(lock)).toThrow("token changed");
  });

  it("fixture 6: keeps the frozen snapshot binding after checkpoint 2", () => {
    const { root, lock, snapshot, backup } = reviewedFixture();
    const coordinator = new ImmutableMigrationCoordinator(lock, snapshot, backup);
    expect(coordinator.advance(1).status).toBe("completed");
    expect(coordinator.advance(2).status).toBe("completed");
    writeFileSync(path.join(root, "managed.txt"), "changed\n");
    expect(coordinator.advance(3)).toMatchObject({
      status: "rollback-required",
      code: "snapshot-drift",
      rollback: { attempted: true, completed: false },
    });
    expect(readFileSync(path.join(root, "managed.txt"), "utf8")).toBe("changed\n");
  });

  it("fixture 7: rejects an incomplete or changed backup", () => {
    const { lock, snapshot, backup } = reviewedFixture();
    const copied = backup.entries.find((entry) => entry.relativePath === "managed.txt")!;
    rmSync(path.join(backup.backupRoot, copied.backupPath!));
    expect(() => verifyMigrationBackup(lock, snapshot, backup)).toThrow("restore entry changed");
  });

  it("fixture 8: reports real permission and fixed platform behavior failures", () => {
    const permission = classifyMigrationCompatibility({
      state: "clean-v1",
      disposition: "migrate",
      facets: { ...safeClassification().facets, pathSafety: "permission-denied" },
    });
    const platform = classifyMigrationCompatibility({
      state: "clean-v1",
      disposition: "migrate",
      facets: { ...safeClassification().facets, pathSafety: "cross-platform-mismatch" },
    });
    expect(permission.blockers).toContain("permission-denied");
    expect(platform.blockers).toContain("cross-platform-mismatch");
    const root = fixtureRoot();
    mkdirSync(path.join(root, "restricted"));
    writeFileSync(path.join(root, "restricted/managed.txt"), "bytes\n");
    const lock = acquireProjectMigrationLock({ projectRoot: root });
    chmodSync(path.join(root, "restricted"), 0o000);
    try {
      expect(() => createReviewedMigrationSnapshot({
        lock,
        classification: safeClassification(),
        affectedPaths: [{
          relativePath: "restricted/managed.txt",
          ownership: "managed-clean",
          disposition: "overwrite-managed-clean",
          reason: "permission fixture",
        }],
      })).toThrowError(MigrationSafetyError);
    } finally {
      chmodSync(path.join(root, "restricted"), 0o700);
    }
    symlinkSync("/tmp", path.join(root, "external-link"));
    const linkSnapshot = createReviewedMigrationSnapshot({
      lock,
      classification: safeClassification(),
      affectedPaths: [{
        relativePath: "external-link",
        ownership: "unknown",
        disposition: "stop",
        reason: "external link fixture",
      }],
    });
    expect(linkSnapshot.paths.find((entry) => entry.relativePath === "external-link")).toMatchObject({
      entryType: "symlink",
      linkTarget: "external",
    });
  });

  it("fixture 9: runs fixed checkpoints through 11, stays monotonic, and locks 12 through 13", async () => {
    const product = await fixedProductFixture();
    const result = executeInstallPlanMigration({
      projectRoot: product.root,
      storeRoot: fixtureStore(product.root),
      compatibility: reviewedCompatibility(product.root),
      installPlan: product.plan,
      existingManifest: null,
      backupId: "fixed-product",
    });
    expect(result.migrationReceipts.map((receipt) => [receipt.checkpoint, receipt.status])).toEqual([
      [1, "completed"], [2, "completed"], [3, "completed"], [4, "completed"],
      [5, "completed"], [6, "completed"], [7, "completed"], [8, "completed"],
      [9, "completed"], [10, "completed"], [11, "completed"],
    ]);
    expect(readInstallationManifest(product.root)).toEqual(result.manifest);
    expect(existsSync(path.join(product.root, ".make-docs/manifest.json"))).toBe(false);
    expect(existsSync(path.join(product.root, ".make-docs/state"))).toBe(false);
    expect(existsSync(path.join(product.root, ".make-docs/archive"))).toBe(false);
    expect(existsSync(path.join(product.root, "docs/artifacts"))).toBe(false);
    expect(existsSync(path.join(product.root, "docs/assets"))).toBe(false);
    expect(existsSync(path.join(product.root, "docs/assets/developer"))).toBe(false);
    const directHygiene = await invokeOperation(
      "project.path-hygiene.validate",
      { targetRoot: product.root },
      createExecutionContext({ surface: "test", cwd: product.root }),
    );
    const mcpHygiene = await callMakeDocsMcpTool(
      deriveMcpToolName("project.path-hygiene.validate"),
      { targetRoot: product.root },
    );
    expect(mcpHygiene.result).toEqual(directHygiene.value);
    expect(operationCliCommand("project.path-hygiene.validate")).toBe(
      "make-docs project paths validate [--target <dir>] [--scope content|managed] [--path <path>] [--format text|json] [--include-skills] [--manifest <path>] [--allow-comment-token <text>]",
    );
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await runCli(["project", "paths", "validate", "--target", product.root]);
    expect(JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join(""))).toEqual(
      directHygiene.value,
    );
    stdout.mockRestore();

    const { lock, snapshot, backup } = reviewedFixture();
    const coordinator = new ImmutableMigrationCoordinator(lock, snapshot, backup);
    expect(coordinator.advance(2)).toMatchObject({ status: "blocked", code: "out-of-order-checkpoint" });
    expect(coordinator.advance(1)).toMatchObject({ status: "completed" });
    expect(coordinator.advance(2)).toMatchObject({ status: "completed" });
    expect(coordinator.advance(3)).toMatchObject({
      status: "failed",
      code: "product-operation-unavailable",
    });
    expect(coordinator.advance(12)).toMatchObject({ status: "blocked", code: "downstream-checkpoint-locked" });
    expect(MIGRATION_CHECKPOINTS.slice(8).map((item) => item.state)).toEqual([
      "implemented", "implemented", "implemented", "locked", "locked",
    ]);
  });

  it("fixture 10: restores managed bytes and removes originally absent paths after failure", async () => {
    const { root, plan } = await fixedProductFixture();
    writeFileSync(path.join(root, "managed.txt"), "before\n");
    const contentHash = createHash("sha256").update("created\n").digest("hex");
    plan.desiredFiles["managed.txt"] = { hash: contentHash, sourceId: "legacy:managed" };
    plan.desiredFiles["created-during-migration.txt"] = { hash: contentHash, sourceId: "legacy:create" };
    plan.desiredFiles["fail-after-create.txt"] = { hash: contentHash, sourceId: "legacy:fail" };
    plan.actions.push(
      { type: "update", relativePath: "managed.txt", sourceId: "legacy:managed", content: "mutated\n" },
      { type: "create", relativePath: "created-during-migration.txt", sourceId: "legacy:create", content: "created\n" },
      { type: "create", relativePath: "fail-after-create.txt", sourceId: "legacy:fail" },
    );
    expect(() => executeInstallPlanMigration({
      projectRoot: root,
      storeRoot: fixtureStore(root),
      compatibility: reviewedCompatibility(root),
      installPlan: plan,
      existingManifest: null,
      backupId: "rollback-absent",
    })).toThrow("Migration checkpoint 7 ended with status failed");
    expect(readFileSync(path.join(root, "managed.txt"), "utf8")).toBe("before\n");
    expect(existsSync(path.join(root, "created-during-migration.txt"))).toBe(false);
    expect(existsSync(path.join(root, "fail-after-create.txt"))).toBe(false);
    expect(existsSync(path.join(root, ".make-docs/manifest.json"))).toBe(false);

    const preserveRoot = fixtureRoot();
    const lock = acquireProjectMigrationLock({ projectRoot: preserveRoot });
    const snapshot = createReviewedMigrationSnapshot({
      lock,
      classification: safeClassification(),
      affectedPaths: [{
        relativePath: "created-during-failed-checkpoint",
        ownership: "managed-clean",
        disposition: "overwrite-managed-clean",
        reason: "absent before the reviewed checkpoint",
      }],
    });
    const backup = createVerifiedMigrationBackup({ lock, snapshot, backupId: "preserve-new" });
    mkdirSync(path.join(preserveRoot, "created-during-failed-checkpoint"));
    writeFileSync(
      path.join(preserveRoot, "created-during-failed-checkpoint/unmanaged.txt"),
      "keep\n",
    );
    expect(restoreMigrationBackup({ lock, snapshot, backup })).toEqual({
      restoredPaths: [".make-docs/manifest.json"],
      unrestoredPaths: ["created-during-failed-checkpoint"],
    });
    expect(readFileSync(
      path.join(preserveRoot, "created-during-failed-checkpoint/unmanaged.txt"),
      "utf8",
    )).toBe("keep\n");
  });

  it("fixture 11: persists every fixed checkpoint failure and all typed receipt shapes", async () => {
    const { root, lock, snapshot, backup } = reviewedFixture();
    const coordinator = new ImmutableMigrationCoordinator(lock, snapshot, backup);
    const receipts = [
      coordinator.pause("paused"),
      coordinator.block("classification-blocked", "blocked"),
      coordinator.advance(1),
    ];
    expect(receipts.map((receipt) => receipt.status)).toEqual(["paused", "blocked", "completed"]);
    for (const receipt of receipts) {
      if (receipt.status === "receipt-projection-failed") {
        throw new Error("Expected a persisted checkpoint receipt, not a projection failure.");
      }
      expect(receipt.claims).toEqual({
        validated: false,
        accepted: false,
        downstreamAuthorized: false,
        released: false,
      });
      expect(readMigrationState(root, "receipt", receipt.receiptId, fixtureStore(root))).toEqual(receipt);
      expect(existsSync(path.join(root, ".make-docs/state"))).toBe(false);
    }
    const rollbackFixture = reviewedFixture("rollback-required.txt");
    const rollbackCoordinator = new ImmutableMigrationCoordinator(
      rollbackFixture.lock,
      rollbackFixture.snapshot,
      rollbackFixture.backup,
    );
    expect(rollbackCoordinator.advance(1).status).toBe("completed");
    expect(rollbackCoordinator.advance(2).status).toBe("completed");
    const copied = rollbackFixture.backup.entries.find(
      (entry) => entry.relativePath === "rollback-required.txt",
    )!;
    rmSync(path.join(rollbackFixture.backup.backupRoot, copied.backupPath!));
    expect(rollbackCoordinator.advance(3)).toMatchObject({
      status: "rollback-required",
      checkpoint: 3,
      rollback: {
        attempted: true,
        completed: false,
        unrestoredPaths: expect.arrayContaining(["rollback-required.txt"]),
      },
    });

    const checkpointOne = reviewedFixture("checkpoint-one.txt");
    writeFileSync(path.join(checkpointOne.root, "checkpoint-one.txt"), "drift\n");
    expect(new ImmutableMigrationCoordinator(
      checkpointOne.lock,
      checkpointOne.snapshot,
      checkpointOne.backup,
    ).advance(1)).toMatchObject({ status: "failed", checkpoint: 1, code: "snapshot-drift" });

    const checkpointTwo = reviewedFixture("checkpoint-two.txt");
    const checkpointTwoCoordinator = new ImmutableMigrationCoordinator(
      checkpointTwo.lock,
      checkpointTwo.snapshot,
      checkpointTwo.backup,
    );
    expect(checkpointTwoCoordinator.advance(1).status).toBe("completed");
    const checkpointTwoCopy = checkpointTwo.backup.entries.find(
      (entry) => entry.relativePath === "checkpoint-two.txt",
    )!;
    rmSync(path.join(checkpointTwo.backup.backupRoot, checkpointTwoCopy.backupPath!));
    expect(checkpointTwoCoordinator.advance(2)).toMatchObject({
      status: "failed",
      checkpoint: 2,
      code: "backup-incomplete",
    });

    for (const checkpoint of [4, 5, 6, 7, 8] as const) {
      const product = await fixedProductFixture();
      const relativePath = checkpoint === 4
        ? "router-failure.md"
        : checkpoint === 5
          ? ".make-docs/system/prompts/AGENTS.md"
          : checkpoint === 6
            ? ".make-docs/system/references/resource-failure.md"
            : checkpoint === 7
              ? "legacy-failure.md"
              : "path-hygiene-failure.md";
      const content = checkpoint === 8 ? `${product.root}/private/path\n` : undefined;
      const sourceId = checkpoint === 4
        ? "router:failure"
        : checkpoint === 6
          ? "resource:reference:failure"
          : `legacy:checkpoint-${checkpoint}`;
      // A checkpoint-5 write fault must not first invalidate the router pair
      // already created at checkpoint 4. Keep that path's reviewed metadata.
      if (!(relativePath in product.plan.desiredFiles)) {
      product.plan.desiredFiles[relativePath] = {
        hash: createHash("sha256").update(content ?? "missing-content").digest("hex"),
        sourceId,
      };
      }
      product.plan.actions.push({
        type: "create",
        relativePath,
        sourceId,
        ...(content !== undefined ? { content } : {}),
      });
      expect(() => executeInstallPlanMigration({
        projectRoot: product.root,
        storeRoot: fixtureStore(product.root),
        compatibility: reviewedCompatibility(product.root),
        installPlan: product.plan,
        existingManifest: null,
        backupId: `checkpoint-${checkpoint}`,
      })).toThrow(`Migration checkpoint ${checkpoint} ended with status failed`);
      const checkpointReceipt = listMigrationState(product.root, "receipt", fixtureStore(product.root))
        .map((entry) => entry as any)
        .find((receipt) => receipt.checkpoint === checkpoint && receipt.status !== "completed");
      expect(checkpointReceipt).toMatchObject({
        checkpoint,
        status: "failed",
        rollback: { attempted: true, completed: true, unrestoredPaths: [] },
      });
    }
  }, 20_000);

  it("fixture 13: reports fixed path classes using the real project root", () => {
    const root = fixtureRoot();
    const realRoot = realpathSync(root);
    const relativePath = "docs/fixture.md";
    mkdirSync(path.join(root, "docs"), { recursive: true });
    const text = [
      `${realRoot}/docs/guide.md`,
      "/home/alice/project/file.md",
      "C:\\Users\\alice\\project\\file.md",
      "/mnt/c/Users/alice/project/file.md",
      "/private/var/folders/aa/temp/file.md",
      `[bad](${realRoot}/docs/guide.md)`,
      "[absolute](/docs/prd/00-index.md)",
      "<home>/safe.md",
    ].join("\n");
    writeFileSync(path.join(root, relativePath), text, "utf8");
    writeFileSync(
      path.join(root, ".make-docs/manifest.json"),
      `${JSON.stringify({
        schemaVersion: 3,
        projectId: "project-p5",
        files: { [relativePath]: { hash: "unused", sourceId: `file:${relativePath}` } },
        skillFiles: [],
      }, null, 2)}\n`,
      "utf8",
    );

    const typescript = validateProjectPathHygiene({ projectRoot: root });
    expect(typescript.targetRoot).toBe(realRoot);
    if (root.startsWith("/var/")) {
      expect(realRoot).toMatch(/^\/private\/var\//);
    }
    expect(typescript.findings).toContainEqual(
      expect.objectContaining({
        kind: "repo_root_absolute_path",
        match: `${realRoot}/docs/guide.md`,
      }),
    );
    expect(typescript.checkedFiles).toBe(1);
    expect(typescript.failingFindings).toBe(7);
    expect(typescript.ioErrors).toEqual([]);
    expect(new Set(typescript.findings.map((finding) => finding.kind))).toEqual(new Set([
      "repo_root_absolute_path",
      "posix_user_home_path",
      "windows_user_home_path",
      "wsl_user_home_path",
      "macos_temp_path",
      "absolute_markdown_link_destination",
    ]));
  });

  it("fixture 14: preserves explicit allow comments and fixes only repository-root paths", () => {
    const root = "/Users/example/work/repo";
    const text = [
      "<!-- make-docs-path-hygiene: allow: needed evidence -->",
      "/Users/alice/private.txt",
      `${root}/docs/guide.md`,
    ].join("\n");
    const findings = scanPathHygieneText({ file: "fixture.md", text, repoRoot: root });
    expect(findings.find((finding) => finding.match.includes("private.txt"))?.allowed).toBe(true);
    expect(fixRepositoryRootPaths(text, root)).toContain("docs/guide.md");
    expect(fixRepositoryRootPaths(text, root)).toContain("/Users/alice/private.txt");
  });
});
