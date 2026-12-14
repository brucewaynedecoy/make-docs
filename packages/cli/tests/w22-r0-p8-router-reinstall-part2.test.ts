import { readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { runCli } from "../src/cli";
import { readInstallationStatus, recoverInstallationOperation, reviewCompletedRemovalHandoff } from "../src/store/installation-state";
import * as fileUtils from "../src/utils";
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
    "rejects changed backup evidence before a new project operation starts",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const [changedBackupPath] = fixture.backupRouters.keys();
        writeFileSync(changedBackupPath!, "changed backup bytes\n", "utf8");

        const review = reviewCompletedRemovalHandoff(
          fixture.targetDir,
          fixture.storeRoot,
        );
        expect(review).toMatchObject({ status: "blocked" });
        expect(
          review.status === "blocked" ? review.blockers.join("\n") : "",
        ).toContain("completed removal output changed");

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
        ).rejects.toThrow("completed make-docs removal cannot be used");
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "unregistered",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
        expect(readFileSync(fixture.sharedRouterPath, "utf8")).toBe(
          fixture.sharedRouterContent,
        );
        assertFileMapUnchanged(fixture.unrelatedRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "rejects a symlink in the reviewed backup before a new project operation starts",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const backupPaths = [...fixture.backupRouters.keys()];
        const changedBackupPath = backupPaths[0]!;
        const linkTarget = backupPaths[1]!;
        rmSync(changedBackupPath);
        symlinkSync(linkTarget, changedBackupPath);

        const review = reviewCompletedRemovalHandoff(
          fixture.targetDir,
          fixture.storeRoot,
        );
        expect(review).toMatchObject({ status: "blocked" });
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "unregistered",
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
    "rejects a changed project identity before a new project operation starts",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const configPath = path.join(fixture.targetDir, ".make-docs/config.yaml");
        const config = readFileSync(configPath, "utf8");
        const changedConfig = config.replace(
          /projectId: [^\n]+/,
          "projectId: 00000000-0000-4000-8000-000000000008",
        );
        expect(changedConfig).not.toBe(config);
        writeFileSync(configPath, changedConfig, "utf8");

        const review = reviewCompletedRemovalHandoff(
          fixture.targetDir,
          fixture.storeRoot,
        );
        expect(review).toMatchObject({ status: "blocked" });
        expect(
          review.status === "blocked" ? review.blockers.join("\n") : "",
        ).toContain("project identity");
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ownership-unverified",
        });
        assertFileMapUnchanged(fixture.unrelatedRouters);
        assertFileMapUnchanged(fixture.backupRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "rejects malformed target router markers before a new project operation starts",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const malformed = `${fixture.sharedRouterContent}\n<!-- make-docs:begin -->\n`;
        writeFileSync(fixture.sharedRouterPath, malformed, "utf8");

        const output = await captureStdout(() =>
          runCli([
            "setup",
            "--yes",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );
        const result = JSON.parse(output);
        expect(result).toMatchObject({
          status: "blocked",
          project: { changed: false, mutationState: "none" },
          failedCondition: expect.stringContaining("AGENTS.md"),
          nextAction: expect.stringContaining("Review and repair the listed files"),
        });
        expect(result.failedCondition).toContain(
          "does not permit migration (ambiguous-ownership)",
        );
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "unregistered",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
        expect(readFileSync(fixture.sharedRouterPath, "utf8")).toBe(malformed);
        assertFileMapUnchanged(fixture.unrelatedRouters);
        assertFileMapUnchanged(fixture.backupRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "rejects a target change after review without creating a project operation",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const setupSystem = await import("../src/setup-system");
        const applySystem = setupSystem.applyPreparedSystemSetup;
        const changedTarget = `${fixture.sharedRouterContent}\nChanged after review.\n`;
        vi.spyOn(setupSystem, "applyPreparedSystemSetup").mockImplementation(
          async (prepared) => {
            const result = await applySystem(prepared);
            writeFileSync(fixture.sharedRouterPath, changedTarget, "utf8");
            return result;
          },
        );

        setTTY(true);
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
        ).rejects.toThrow(/changed after review|snapshot|plan is stale/i);
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "unregistered",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
        expect(readFileSync(fixture.sharedRouterPath, "utf8")).toBe(changedTarget);
        assertFileMapUnchanged(fixture.unrelatedRouters);
        assertFileMapUnchanged(fixture.backupRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "resumes an interrupted reviewed reinstall and leaves repeat setup unchanged",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const writeContentFile = fileUtils.writeContentFile;
        let writeCount = 0;
        vi.spyOn(fileUtils, "writeContentFile").mockImplementation((target, content) => {
          writeCount += 1;
          if (writeCount === 2) throw new Error("simulated P8 interrupted writer");
          return writeContentFile(target, content);
        });

        setTTY(false);
        const interrupted = JSON.parse(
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
        ) as { status: string; project: { mutationState: string } };
        expect(interrupted).toMatchObject({
          status: "blocked",
          project: { mutationState: "partial" },
        });
        const interruptedStatus = readInstallationStatus(
          fixture.targetDir,
          fixture.storeRoot,
        );
        expect(interruptedStatus.status).toBe("recovery-required");
        if (
          !("pendingOperation" in interruptedStatus) ||
          !interruptedStatus.pendingOperation ||
          typeof interruptedStatus.pendingOperation !== "object" ||
          !("operation_id" in interruptedStatus.pendingOperation) ||
          typeof interruptedStatus.pendingOperation.operation_id !== "string"
        ) {
          throw new Error("The P8 interrupted fixture has no pending operation.");
        }

        vi.restoreAllMocks();
        process.env.HOME = fixture.homeDir;
        process.env.MAKE_DOCS_HOME = fixture.storeRoot;
        vi.spyOn(os, "homedir").mockReturnValue(fixture.homeDir);
        const recovered = recoverInstallationOperation(
          fixture.targetDir,
          interruptedStatus.pendingOperation.operation_id,
          "resume",
          false,
          fixture.storeRoot,
        );
        expect(recovered.status).toBe("completed");
        expect(readInstallationStatus(fixture.targetDir, fixture.storeRoot)).toMatchObject({
          status: "ready",
          projectId: fixture.projectId,
          checkoutId: fixture.checkoutId,
          pendingOperation: null,
        });
        assertFileMapUnchanged(fixture.unrelatedRouters);
        assertFileMapUnchanged(fixture.backupRouters);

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
        ) as { status: string; project: { changed: boolean } };
        expect(repeat).toMatchObject({
          status: "complete",
          project: { changed: false },
        });
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );

  test(
    "rolls back an interrupted reviewed reinstall and can run plain setup again",
    async () => {
      const fixture = await createCompletedRemovalFixture();
      try {
        const writeContentFile = fileUtils.writeContentFile;
        let writeCount = 0;
        vi.spyOn(fileUtils, "writeContentFile").mockImplementation((target, content) => {
          writeCount += 1;
          if (writeCount === 2) throw new Error("simulated P8 rollback writer");
          return writeContentFile(target, content);
        });

        setTTY(false);
        await captureStdout(() =>
          runCli([
            "setup",
            "--yes",
            "--json",
            ...NONE_METHODS,
            "--target",
            fixture.targetDir,
          ]),
        );
        const interruptedStatus = readInstallationStatus(
          fixture.targetDir,
          fixture.storeRoot,
        );
        if (
          interruptedStatus.status !== "recovery-required" ||
          !("pendingOperation" in interruptedStatus) ||
          !interruptedStatus.pendingOperation ||
          typeof interruptedStatus.pendingOperation !== "object" ||
          !("operation_id" in interruptedStatus.pendingOperation) ||
          typeof interruptedStatus.pendingOperation.operation_id !== "string"
        ) {
          throw new Error("The P8 rollback fixture has no pending operation.");
        }

        vi.restoreAllMocks();
        process.env.HOME = fixture.homeDir;
        process.env.MAKE_DOCS_HOME = fixture.storeRoot;
        vi.spyOn(os, "homedir").mockReturnValue(fixture.homeDir);
        const rolledBack = recoverInstallationOperation(
          fixture.targetDir,
          interruptedStatus.pendingOperation.operation_id,
          "rollback",
          false,
          fixture.storeRoot,
        );
        expect(rolledBack.status).toBe("rolled-back");
        expect(reviewCompletedRemovalHandoff(
          fixture.targetDir,
          fixture.storeRoot,
        )).toMatchObject({ status: "ready" });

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
        assertFileMapUnchanged(fixture.backupRouters);
      } finally {
        cleanupTempDir(fixture.fixtureRoot);
      }
    },
    120_000,
  );
});
