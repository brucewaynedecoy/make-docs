import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyInstallPlan, planInstall } from "../src/install";
import { createExecutionContext } from "../src/operations/context";
import { invokeOperation, listAdmittedOperations } from "../src/operations/registry";
import { defaultSelections } from "../src/profile";
import { runCli } from "../src/cli";
import { loadLegacyManifest } from "../src/manifest";
import { runUninstallCommand } from "../src/uninstall";
import { readPackageFile } from "../src/utils";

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
  it("installs the full router skeleton from the upstream template authority", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-router-source-"));
    roots.push(targetDir);
    const installed = await installProjection(targetDir, []);
    const surfaces = [
      "",
      "docs",
      "docs/designs",
      "docs/plans",
      "docs/prd",
      "docs/work",
      ".make-docs",
      ".make-docs/system",
      ".make-docs/system/contracts",
      ".make-docs/system/prompts",
      ".make-docs/system/references",
      ".make-docs/system/templates",
    ];
    const relativePaths = surfaces.flatMap((surface) =>
      ["AGENTS.md", "CLAUDE.md"].map((fileName) => surface ? `${surface}/${fileName}` : fileName),
    );
    for (const relativePath of relativePaths) {
      expect(readFileSync(path.join(targetDir, relativePath), "utf8")).toBe(
        readPackageFile(relativePath),
      );
      expect(installed.manifest.files[relativePath]).toMatchObject({
        ownershipClass: "managed-block",
      });
    }
    expect(Object.keys(installed.manifest.routerOwnership?.routers ?? {}).sort()).toEqual(
      relativePaths.sort(),
    );
    expect(installed.manifest.resourceProjection?.resources).toEqual({});
  });

  it("fails closed on managed-file and managed-parent symbolic links", async () => {
    const selections = defaultSelections();
    selections.resourceProjection = ["prompt"];

    const matchingDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-match-"));
    const matchingOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-match-out-"));
    roots.push(matchingDir, matchingOutside);
    const matchingOutsideFile = path.join(matchingOutside, "AGENTS.md");
    const matchingBytes = readPackageFile("AGENTS.md");
    writeFileSync(matchingOutsideFile, matchingBytes, "utf8");
    symlinkSync(matchingOutsideFile, path.join(matchingDir, "AGENTS.md"));
    await expect(planInstall({
      targetDir: matchingDir,
      selections,
      existingManifest: null,
    })).rejects.toThrow("symbolic link");
    expect(readFileSync(matchingOutsideFile, "utf8")).toBe(matchingBytes);

    const danglingDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-dangling-"));
    const danglingOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-dangling-out-"));
    roots.push(danglingDir, danglingOutside);
    const danglingTarget = path.join(danglingOutside, "missing.md");
    symlinkSync(danglingTarget, path.join(danglingDir, "CLAUDE.md"));
    await expect(planInstall({
      targetDir: danglingDir,
      selections,
      existingManifest: null,
    })).rejects.toThrow("symbolic link");
    expect(existsSync(danglingTarget)).toBe(false);

    const parentDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-parent-"));
    const parentOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-parent-out-"));
    roots.push(parentDir, parentOutside);
    symlinkSync(parentOutside, path.join(parentDir, "docs"));
    await expect(planInstall({
      targetDir: parentDir,
      selections,
      existingManifest: null,
    })).rejects.toThrow("symbolic link");
    expect(existsSync(path.join(parentOutside, "AGENTS.md"))).toBe(false);

    const applyDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-apply-"));
    const applyOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-apply-out-"));
    roots.push(applyDir, applyOutside);
    const reviewedPlan = await planInstall({
      targetDir: applyDir,
      selections,
      existingManifest: null,
    });
    symlinkSync(applyOutside, path.join(applyDir, "docs"));
    expect(() => applyInstallPlan({
      targetDir: applyDir,
      plan: reviewedPlan,
      existingManifest: null,
    })).toThrow("symbolic link");
    expect(existsSync(path.join(applyOutside, "AGENTS.md"))).toBe(false);
    expect(existsSync(path.join(applyDir, "AGENTS.md"))).toBe(false);

    const manifestParentDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-state-"));
    const manifestOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-symlink-state-out-"));
    roots.push(manifestParentDir, manifestOutside);
    symlinkSync(manifestOutside, path.join(manifestParentDir, ".make-docs"));
    await expect(planInstall({
      targetDir: manifestParentDir,
      selections,
      existingManifest: null,
    })).rejects.toThrow("symbolic link");
    expect(existsSync(path.join(manifestOutside, "manifest.json"))).toBe(false);
  });

  it("rejects symlinked setup authority and existing outside project surfaces before reads or writes", async () => {
    const setupDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-cli-state-link-"));
    const setupOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-cli-state-out-"));
    roots.push(setupDir, setupOutside);
    const outsideManifestPath = path.join(setupOutside, "manifest.json");
    const outsideManifestBytes = "outside manifest bytes that must not be parsed\n";
    writeFileSync(outsideManifestPath, outsideManifestBytes, "utf8");
    symlinkSync(setupOutside, path.join(setupDir, ".make-docs"));
    expect(() => loadLegacyManifest(setupDir)).toThrow("symbolic link");
    await expect(runCli(["setup", "--yes", "--target", setupDir])).rejects.toThrow(
      "symbolic link",
    );
    expect(readFileSync(outsideManifestPath, "utf8")).toBe(outsideManifestBytes);
    expect(existsSync(path.join(setupDir, "AGENTS.md"))).toBe(false);

    const surfaceDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-surface-link-"));
    const surfaceOutside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-surface-out-"));
    roots.push(surfaceDir, surfaceOutside);
    await installProjection(surfaceDir, []);
    rmSync(path.join(surfaceDir, "docs"), { recursive: true, force: true });
    mkdirSync(path.join(surfaceOutside, "assets"), { recursive: true });
    writeFileSync(path.join(surfaceOutside, "AGENTS.md"), readPackageFile("docs/AGENTS.md"), "utf8");
    writeFileSync(path.join(surfaceOutside, "CLAUDE.md"), readPackageFile("docs/CLAUDE.md"), "utf8");
    const outsideSentinel = path.join(surfaceOutside, "assets", "sentinel.txt");
    writeFileSync(outsideSentinel, "outside surface bytes\n", "utf8");
    symlinkSync(surfaceOutside, path.join(surfaceDir, "docs"));
    await expect(invokeOperation(
      "project.surface.ensure",
      { surface: "assets", targetRoot: surfaceDir },
      createExecutionContext({ surface: "test", cwd: surfaceDir, writesAllowed: true }),
    )).rejects.toThrow("managed-asset-unsafe");
    expect(readFileSync(outsideSentinel, "utf8")).toBe("outside surface bytes\n");
    expect(readFileSync(path.join(surfaceOutside, "AGENTS.md"), "utf8")).toBe(
      readPackageFile("docs/AGENTS.md"),
    );
    expect(readFileSync(path.join(surfaceOutside, "CLAUDE.md"), "utf8")).toBe(
      readPackageFile("docs/CLAUDE.md"),
    );
  });

  it("keeps projected resources safe during uninstall and omits no-op receipts", async () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      for (const state of ["clean", "modified", "missing", "legacy"] as const) {
        const targetDir = mkdtempSync(path.join(os.tmpdir(), `make-docs-p4-uninstall-${state}-`));
        const homeDir = mkdtempSync(path.join(os.tmpdir(), `make-docs-p4-home-${state}-`));
        roots.push(targetDir, homeDir);
        const installed = state === "legacy"
          ? await installProjection(targetDir)
          : await installProjection(targetDir, ["prompt"]);
        const selectedPath = state === "legacy" ? null : firstProjectedPath(installed.manifest);
        if (state === "modified") {
          writeFileSync(path.join(targetDir, selectedPath!), "local resource change\n", "utf8");
        } else if (state === "missing") {
          rmSync(path.join(targetDir, selectedPath!), { force: true });
        }

        const result = await runUninstallCommand({
          targetDir,
          backup: false,
          permissions: "allow-all",
          homeDir,
        });
        expect(result.status).toBe("completed");
        if (result.status !== "completed") throw new Error("Expected completed uninstall.");
        expect(result.removedFiles.length).toBeGreaterThan(0);
        expect(result.storeHandling.status).toBe("preserved");
        expect(result.receipt).toMatchObject({
          operation: "setup.remove",
          projectId: installed.manifest.projectId,
          selectedResourceTypes: state === "legacy" ? [] : ["prompt"],
          claims: { validated: false, accepted: false, published: false, released: false },
        });
        expect(result.receipt?.receiptId).toMatch(/^sha256:[a-f0-9]{64}$/);
        expect(result.receipt?.outcomes.remove).toBe(result.removedFiles.length);
        if (state === "modified") {
          expect(readFileSync(path.join(targetDir, selectedPath!), "utf8")).toBe("local resource change\n");
        } else if (selectedPath) {
          expect(existsSync(path.join(targetDir, selectedPath))).toBe(false);
        }
      }

      const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-uninstall-noop-"));
      const homeDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-home-noop-"));
      roots.push(targetDir, homeDir);
      const noOp = await runUninstallCommand({
        targetDir,
        backup: false,
        permissions: "allow-all",
        homeDir,
      });
      expect(noOp.status).toBe("completed");
      if (noOp.status !== "completed") throw new Error("Expected completed uninstall.");
      expect(noOp.removedFiles).toEqual([]);
      expect(noOp.prunedDirectories).toEqual([]);
      expect(noOp.receipt).toBeUndefined();
      expect(noOp.storeHandling.status).toBe("preserved");
    } finally {
      write.mockRestore();
    }
  }, 240_000);

  it("stops on malformed managed blocks and unsafe surface parents", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-stop-"));
    roots.push(targetDir);
    writeFileSync(path.join(targetDir, "AGENTS.md"), "<!-- make-docs:begin -->\nbroken\n", "utf8");
    const selections = defaultSelections();
    selections.resourceProjection = [];
    await expect(planInstall({ targetDir, selections, existingManifest: null })).rejects.toThrow("Planned installation ledger");
    expect(readFileSync(path.join(targetDir, "AGENTS.md"), "utf8")).toBe("<!-- make-docs:begin -->\nbroken\n");

    const cleanDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-surface-"));
    roots.push(cleanDir);
    const cleanPlan = await planInstall({ targetDir: cleanDir, selections, existingManifest: null });
    const clean = applyInstallPlan({ targetDir: cleanDir, plan: cleanPlan, existingManifest: null });
    rmSync(path.join(cleanDir, "docs"), { recursive: true, force: true });
    const outside = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-outside-"));
    roots.push(outside);
    symlinkSync(outside, path.join(cleanDir, "docs"));
    await expect(invokeOperation(
      "project.surface.ensure",
      { surface: "assets", targetRoot: cleanDir },
      createExecutionContext({ surface: "test", cwd: cleanDir, writesAllowed: true }),
    )).rejects.toThrow("managed-asset-unsafe");
    expect(clean.manifest.files["AGENTS.md"]?.ownershipClass).toBe("managed-block");
  });

  it("activates the registry operation for CLI and derived MCP projection", () => {
    const operation = listAdmittedOperations().find((entry) => entry.id === "project.surface.ensure");
    expect(operation).toMatchObject({ status: "active", mutates: "write" });
    expect(operation?.cli.command).toBe("make-docs project surface ensure <archive|artifacts|assets> [--dry-run] [--target-root <path>] [--json]");
  });

  it("renders the structured project surface result through the CLI adapter", async () => {
    const targetDir = mkdtempSync(path.join(os.tmpdir(), "make-docs-p4-cli-"));
    roots.push(targetDir);
    const selections = defaultSelections();
    selections.resourceProjection = [];
    const plan = await planInstall({ targetDir, selections, existingManifest: null });
    applyInstallPlan({ targetDir, plan, existingManifest: null });
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(targetDir);
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      await runCli(["project", "surface", "ensure", "assets"]);
      const rendered = stdout.mock.calls.map(([chunk]) => String(chunk)).join("");
      expect(rendered).toContain(`Target: ${targetDir}`);
      expect(rendered).toContain("Project surface: assets");
      expect(rendered).toContain("State: applied");
      expect(rendered).toContain("- create: docs/assets");
      expect(rendered).toContain("Receipt: sha256:");
      expect(rendered).toContain("Next: Run `make-docs setup --yes --dry-run`");

      stdout.mockClear();
      await runCli(["project", "--help"]);
      const help = stdout.mock.calls.map(([chunk]) => String(chunk)).join("");
      // W33 R0 P5 owner decision: short, plain group help, one line per command.
      expect(help).toContain("  make-docs project surface ensure [write]\n      Make one project support folder and its instruction files.\n");
      expect(help).toContain("  make-docs project state status\n      Show this project's install state from the Store and the next safe step. Changes nothing.\n");
      expect(help).toContain("Install state is kept in the Make Docs Store.");

      stdout.mockClear();
      const unchanged = await invokeOperation(
        "project.surface.ensure",
        { surface: "assets", targetRoot: targetDir },
        createExecutionContext({ surface: "test", cwd: targetDir, writesAllowed: true }),
      );
      expect(unchanged.value).toMatchObject({
        dryRun: false,
        receipt: null,
        plan: {
          actions: expect.arrayContaining([
            expect.objectContaining({ type: "noop", relativePath: "docs/assets" }),
          ]),
        },
      });

      await runCli(["project", "surface", "ensure", "assets"]);
      const unchangedRendered = stdout.mock.calls.map(([chunk]) => String(chunk)).join("");
      expect(unchangedRendered).toContain("State: unchanged");
      expect(unchangedRendered).toContain("- preserve: docs/assets");
      expect(unchangedRendered).toContain("Receipt: none (no write)");
    } finally {
      stdout.mockRestore();
      cwd.mockRestore();
    }
  });
});
