import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { runCli } from "../src/cli";
import { classifyCompatibilityState, scopeCompatibilityToInstallPlan } from "../src/compatibility";
import { applyInstallPlan, planInstall } from "../src/install";
import { loadManifest } from "../src/manifest";
import { parseManagedBlock } from "../src/managed-block";
import { defaultSelections } from "../src/profile";
import { readInstallationStatus, reviewCompletedRemovalHandoff } from "../src/store/installation-state";
import { PROJECT_RESOURCE_TYPES } from "../src/types";
import { readPackageMeta } from "../src/utils";
import { cleanupTempDir, setTTY } from "./helpers";

import { NONE_METHODS, createCompletedRemovalFixture, assertFileMapUnchanged, captureStdout } from "./w22-r0-p8-router-reinstall-fixture";

const {
  runSelectionWizardMock,
  promptForManagedFileConflictResolutionsMock,
  confirmMock,
  selectMock,
} = vi.hoisted(() => ({
  runSelectionWizardMock: vi.fn(),
  promptForManagedFileConflictResolutionsMock: vi.fn(),
  confirmMock: vi.fn(),
  selectMock: vi.fn(),
}));

vi.mock("../src/wizard", () => ({
  runSelectionWizard: runSelectionWizardMock,
  promptForManagedFileConflictResolutions: promptForManagedFileConflictResolutionsMock,
}));

vi.mock("@clack/prompts", async () => {
  const actual = await vi.importActual<typeof import("@clack/prompts")>("@clack/prompts");
  return {
    ...actual,
    confirm: confirmMock,
    select: selectMock,
    isCancel: (value: unknown) => value === "cancelled",
  };
});

describe("W22 R0 P8 router ownership and reviewed reinstall", () => {
  let previousHome: string | undefined;
  let previousMakeDocsHome: string | undefined;

  beforeEach(() => {
    previousHome = process.env.HOME;
    previousMakeDocsHome = process.env.MAKE_DOCS_HOME;
    runSelectionWizardMock.mockReset();
    promptForManagedFileConflictResolutionsMock.mockReset();
    confirmMock.mockReset();
    confirmMock.mockResolvedValue(true);
    selectMock.mockReset();
    selectMock.mockResolvedValue("none");
    setTTY(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (previousHome === undefined) delete process.env.HOME;
    else process.env.HOME = previousHome;
    if (previousMakeDocsHome === undefined) delete process.env.MAKE_DOCS_HOME;
    else process.env.MAKE_DOCS_HOME = previousMakeDocsHome;
  });

  test(
    "plans and applies an exact managed-block insertion in a project-owned router",
    async () => {
      const fixture = await createCompletedRemovalFixture("missing-managed-block");

      try {
        const handoff = reviewCompletedRemovalHandoff(
          fixture.targetDir,
          fixture.storeRoot,
        );
        if (handoff.status !== "ready") {
          throw new Error("The missing-block fixture did not produce a reviewed handoff.");
        }
        const selections = defaultSelections();
        selections.skills = false;
        const plan = await planInstall({
          targetDir: fixture.targetDir,
          selections,
          existingManifest: handoff.beforeManifest,
          managedFileConflictResolutions: { "AGENTS.md": "overwrite" },
        });
        const routerAction = plan.actions.find(
          (action) => action.relativePath === "AGENTS.md",
        );
        expect(routerAction?.type).toBe("update");
        expect(
          plan.actions.some(
            (action) => action.relativePath === "services/service-00/AGENTS.md",
          ),
        ).toBe(false);
        const classification = scopeCompatibilityToInstallPlan({
          classification: await classifyCompatibilityState({
            targetDir: fixture.targetDir,
            homeDir: fixture.homeDir,
          }),
          plan,
          completedRemovalHandoff: true,
        });
        expect(classification).toMatchObject({
          state: "unknown-shape",
          disposition: "migrate-with-review",
        });

        applyInstallPlan({
          targetDir: fixture.targetDir,
          plan,
          existingManifest: null,
        });

        const installedRouter = readFileSync(fixture.sharedRouterPath, "utf8");
        const parsed = parseManagedBlock(installedRouter);
        expect(parsed.state).toBe("valid");
        expect(parsed.prefix).toBe(fixture.sharedRouterContent);
        expect(parsed.suffix).toBe("\n");
        assertFileMapUnchanged(fixture.unrelatedRouters);
        assertFileMapUnchanged(fixture.backupRouters);
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "uses the exact completed removal as a plain-setup handoff and ignores inactive and unrelated routers",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const handoff = reviewCompletedRemovalHandoff(
          fixture.targetDir,
          fixture.storeRoot,
        );
        expect(handoff).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          backupRoot: path.relative(fixture.targetDir, fixture.backupRoot),
        });

        setTTY(true);
        const humanPreview = await captureStdout(() =>
          runCli([
            "setup",
            "--dry-run",
            "--yes",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );
        expect(humanPreview).toContain("Disposition: migrate-with-review");
        expect(humanPreview).toContain(
          "Local resource projection: contract, prompt, reference, template",
        );
        expect(humanPreview).toContain("Dry run complete.");
        expect(humanPreview).not.toContain("legacy/managed-00/AGENTS.md");
        expect(humanPreview).not.toContain("services/service-00/AGENTS.md");

        setTTY(false);
        const jsonPreview = JSON.parse(
          await captureStdout(() =>
            runCli([
              "setup",
              "--dry-run",
              "--yes",
              "--json",
              ...NONE_METHODS,
              "--target",
              fixture.targetDir,
            ]),
          ),
        ) as {
          status: string;
          project: { actions: Array<{ path: string; action: string }> };
        };
        expect(jsonPreview.status).toBe("planned");
        expect(
          jsonPreview.project.actions.map((action) => action.path),
        ).not.toContain("services/service-00/AGENTS.md");

        setTTY(true);
        const appliedOutput = await captureStdout(() =>
          runCli([
            "setup",
            "--yes",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );
        expect(appliedOutput).toContain(
          `Synced make-docs ${readPackageMeta().version}`,
        );
        expect(readFileSync(fixture.sharedRouterPath, "utf8")).toBe(
          fixture.sharedRouterContent,
        );
        assertFileMapUnchanged(fixture.unrelatedRouters);
        assertFileMapUnchanged(fixture.backupRouters);

        const manifest = loadManifest(fixture.targetDir);
        expect(manifest).not.toBeNull();
        expect(manifest?.projectId).toBe(fixture.projectId);
        expect(manifest?.selections.resourceProjection).toEqual(PROJECT_RESOURCE_TYPES);
        for (const relativePath of fixture.assetRouterPaths) {
          expect(existsSync(path.join(fixture.targetDir, relativePath))).toBe(true);
        }
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });

        setTTY(false);
        const repeat = JSON.parse(
          await captureStdout(() =>
            runCli([
              "setup",
              "--yes",
              "--json",
              ...NONE_METHODS,
              "--target",
              fixture.targetDir,
            ]),
          ),
        ) as {
          status: string;
          project: { changed: boolean; actions: Array<{ action: string }> };
        };
        expect(repeat.status).toBe("complete");
        expect(repeat.project.changed).toBe(false);
        expect(repeat.project.actions.every((action) => action.action === "noop")).toBe(true);
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "requires an explicit resource choice when completed-removal evidence cannot recover it",
    async () => {
      const fixture = await createCompletedRemovalFixture(
        "managed-block",
        true,
        "unknown",
      );
      try {
        await expect(
          captureStdout(() =>
            runCli([
              "setup",
              "--yes",
              ...NONE_METHODS,
              "--target",
              fixture.targetDir,
            ]),
          ),
        ).rejects.toThrow(
          "The completed removal does not contain enough evidence to recover the prior local resource selection.",
        );

        const explicitSelectionOutput = await captureStdout(() =>
          runCli([
            "setup",
            "--yes",
            ...NONE_METHODS,
            "--project-resources",
            "none",
            "--target",
            fixture.targetDir,
          ]),
        );
        expect(JSON.parse(explicitSelectionOutput)).toMatchObject({
          status: "complete",
          project: { changed: true, mutationState: "applied" },
        });
        expect(loadManifest(fixture.targetDir)?.selections.resourceProjection ?? []).toEqual([]);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "routes unknown completed-removal resource intent through the interactive state review",
    async () => {
      const fixture = await createCompletedRemovalFixture(
        "managed-block",
        true,
        "unknown",
      );
      try {
        const reviewedSelections = defaultSelections();
        reviewedSelections.skills = false;
        reviewedSelections.resourceProjection = ["contract"];
        runSelectionWizardMock.mockResolvedValue(reviewedSelections);
        setTTY(true);

        const output = await captureStdout(() =>
          runCli([
            "setup",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );

        expect(runSelectionWizardMock).toHaveBeenCalledWith(
          expect.objectContaining({
            projectState: "partial",
            introTitle: "Let's reconfigure your make-docs install",
          }),
        );
        expect(output).toContain(`Synced make-docs ${readPackageMeta().version}`);
        expect(loadManifest(fixture.targetDir)?.selections.resourceProjection).toEqual([
          "contract",
        ]);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "preserves disabled capabilities from the completed-removal manifest",
    async () => {
      const fixture = await createCompletedRemovalFixture(
        "managed-block",
        true,
        "unknown",
        true,
      );
      try {
        const output = JSON.parse(
          await captureStdout(() =>
            runCli([
              "setup",
              "--yes",
              "--json",
              ...NONE_METHODS,
              "--project-resources",
              "none",
              "--target",
              fixture.targetDir,
            ]),
          ),
        ) as { status: string };
        expect(output.status).toBe("complete");

        const manifest = loadManifest(fixture.targetDir);
        expect(manifest?.selections.capabilities.designs).toBe(false);
        expect(manifest?.effectiveCapabilities).not.toContain("designs");
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "uses ordinary guarded setup after a completed removal without backup",
    async () => {
      const fixture = await createCompletedRemovalFixture("managed-block", false);
      try {
        expect(
          reviewCompletedRemovalHandoff(fixture.targetDir, fixture.storeRoot),
        ).toEqual({ status: "none" });

        await captureStdout(() =>
          runCli([
            "setup",
            "--yes",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
        assertFileMapUnchanged(fixture.unrelatedRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "uses ordinary guarded setup when the completed removal backup root is absent",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        rmSync(fixture.backupRoot, { recursive: true, force: true });
        expect(
          reviewCompletedRemovalHandoff(fixture.targetDir, fixture.storeRoot),
        ).toEqual({ status: "none" });

        await captureStdout(() =>
          runCli([
            "setup",
            "--yes",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
        assertFileMapUnchanged(fixture.unrelatedRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );
});
