import { mkdirSync, unlinkSync, realpathSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import * as install from "../src/install";
import { getManifestFileHash, loadManifest, writeManifest } from "../src/manifest";
import { MANAGED_BLOCK_BEGIN, MANAGED_BLOCK_END } from "../src/managed-block";
import { renderDryRun } from "../src/self/update/render";
import { renderEnd } from "../src/self/update/render-end";
import { createSearchScope } from "../src/self/update/search-scope";
import { withInstallationOperation } from "../src/store/installation-state";
import { cleanupTempDir, createTempDir, installMakeDocsTarget } from "./helpers";
import { applyUpdate } from "../src/self/update/apply";
import { buildUpdatePlan, planToJson } from "../src/self/update/plan";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test("update explains a nested setup conflict and updates only the surrounding project", async ({ onTestFinished }) => {
  const root = realpathSync(createTempDir("make-docs-conflict-95-"));
  onTestFinished(() => cleanupTempDir(root));
  const storeRoot = path.join(root, "store");
  vi.stubEnv("MAKE_DOCS_HOME", storeRoot);
  const target = path.join(root, "outer");
  const nested = path.join(target, "nested");
  for (const project of [target, nested]) {
    mkdirSync(project, { recursive: true });
    await installMakeDocsTarget(project, (selections) => { selections.resourceProjection = []; });
  }
  const text = `${MANAGED_BLOCK_BEGIN}\n# Old instructions\n${MANAGED_BLOCK_END}\n`;
  const manifest = loadManifest(target)!;
  const hash = getManifestFileHash("AGENTS.md", text)!;
  manifest.files["AGENTS.md"]!.hash = hash;
  Object.assign(manifest.routerOwnership!.routers["AGENTS.md"]!, { installedHash: hash, expectedSourceHash: hash });
  withInstallationOperation(target, "setup", () => { writeFileSync(path.join(target, "AGENTS.md"), text); writeManifest(target, manifest); });

  const file = "docs/assets/AGENTS.md";
  mkdirSync(path.dirname(path.join(nested, file)), { recursive: true });
  writeFileSync(path.join(nested, file), "Local instructions\r\n");
  const readNested = () => readFileSync(path.join(nested, file));
  const before = readNested();

  const scope = createSearchScope({ env: { HOME: root, PATH: "", MAKE_DOCS_UPDATE_SEARCH_LIMIT: root } });
  const preview = () => buildUpdatePlan({ currentFolder: target, storeRoot, runningScript: "", scope });
  const plan = await preview();
  const explanation = `${file} is already here, and Make Docs has no record of it.`;
  expect(planToJson(plan, true).projects).toContainEqual(expect.objectContaining({
    root: nested, group: "needs-you", reasonCode: "conflict", reasonPaths: [file],
    reason: explanation, nextAction: expect.stringContaining("setup reconfigure"),
  }));
  const dryRun = renderDryRun(plan);
  expect(readNested()).toEqual(before);
  const outcome = await applyUpdate({ plan, storeRoot, approvedAt: "" }, () => {});
  for (const report of [dryRun, renderEnd(outcome)]) {
    expect(report).toContain("nested");
    expect(report).toContain(explanation);
    expect(report).toContain("setup reconfigure");
  }
  expect(readNested()).toEqual(before);
  expect(readFileSync(path.join(target, "AGENTS.md"))).toEqual(readFileSync(path.join(nested, "AGENTS.md")));
});

test("update explains a recorded file that disappears before setup plans to create it", async ({ onTestFinished }) => {
  const root = realpathSync(createTempDir("make-docs-missing-95-"));
  onTestFinished(() => cleanupTempDir(root));
  const storeRoot = path.join(root, "store");
  vi.stubEnv("MAKE_DOCS_HOME", storeRoot);
  const target = path.join(root, "project");
  mkdirSync(target);
  await installMakeDocsTarget(target, (selections) => { selections.resourceProjection = []; });

  // Remove the file after update checks it, leaving setup to plan the real create action.
  const original = install.planInstall;
  vi.spyOn(install, "planInstall").mockImplementationOnce(async (options) => {
    unlinkSync(path.join(target, "AGENTS.md"));
    return original(options);
  });
  const scope = createSearchScope({ env: { HOME: root, PATH: "", MAKE_DOCS_UPDATE_SEARCH_LIMIT: root } });
  const plan = await buildUpdatePlan({ currentFolder: target, storeRoot, runningScript: "", scope });
  expect(planToJson(plan, true).projects).toContainEqual(expect.objectContaining({
    root: target, group: "needs-you", reasonCode: "conflict", reasonPaths: ["AGENTS.md"],
    reason: "AGENTS.md is missing. Review whether to create it again.",
  }));
});

const replacement = "The proposed replacement for example.md needs your review.";
test.each([
  ["update-conflict", true, "Make Docs cannot verify its ownership record for example.md."],
  ["update-conflict", false, replacement],
  ["update", false, replacement],
  ["skip-conflict", false, "Make Docs cannot verify that it can safely change example.md."],
] as const)("update explains %s with untrusted ownership %s", async (type, untrusted, reason) => {
  const root = realpathSync(createTempDir("make-docs-reason-95-"));
  try {
    const storeRoot = path.join(root, "store");
    vi.stubEnv("MAKE_DOCS_HOME", storeRoot);
    const target = path.join(root, "project");
    mkdirSync(target);
    await installMakeDocsTarget(target, (selections) => { selections.resourceProjection = []; });

    const file = "example.md";
    const original = install.planInstall;
    vi.spyOn(install, "planInstall").mockImplementationOnce(async (options) => ({
      ...await original(options),
      actions: [{ type, relativePath: file }],
      ownershipItems: untrusted ? [{
        path: file, classification: "untrusted", priorAdoptionReceipt: null, missingProof: [],
        competingClaims: [], allowedDispositions: [], disposition: null, outcome: "blocked", argv: [],
      }] : [],
    }));
    const scope = createSearchScope({ env: { HOME: root, PATH: "", MAKE_DOCS_UPDATE_SEARCH_LIMIT: root } });
    const plan = await buildUpdatePlan({ currentFolder: target, storeRoot, runningScript: "", scope });
    expect(planToJson(plan, true).projects).toContainEqual(expect.objectContaining({
      root: target, group: "needs-you", reasonCode: "conflict", reasonPaths: [file], reason,
    }));
  } finally {
    cleanupTempDir(root);
  }
});
