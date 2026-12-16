import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, linkSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MANAGED_BLOCK_BEGIN, MANAGED_BLOCK_END } from "../src/managed-block";
import { getManifestFileHash, loadManifest, writeManifest } from "../src/manifest";
import { assertInstalledAssetsCompatible, classifyInstalledAssets } from "../src/operations/installed-assets";
import { applyProjects } from "../src/self/update/apply-projects";
import { buildUpdatePlan, type UpdatePlan } from "../src/self/update/plan";
import { createSearchScope } from "../src/self/update/search-scope";
import { withInstallationOperation } from "../src/store/installation-state";
import { cleanupTempDir, createTempDir, installMakeDocsTarget } from "./helpers";

/** W38 R0 P3: `update` and the guarded commands never trust or write through a second name of a file. */
let root: string;
let store: string;
let project: string;
const at = (...parts: string[]): string => path.join(project, ...parts);

async function addProject(skills: boolean): Promise<void> {
  mkdirSync(project, { recursive: true });
  spawnSync("git", ["init", "--quiet", "--initial-branch=main", project]);
  await installMakeDocsTarget(project, (selections) => {
    selections.resourceProjection = [];
    selections.skills = skills;
    selections.selectedSkills = skills ? ["archive-docs"] : [];
  });
  const text = `${MANAGED_BLOCK_BEGIN}\n# Old instructions\n${MANAGED_BLOCK_END}\n`;
  const manifest = loadManifest(project)!;
  const hash = getManifestFileHash("AGENTS.md", text)!;
  manifest.files["AGENTS.md"]!.hash = hash;
  Object.assign(manifest.routerOwnership!.routers["AGENTS.md"]!, { installedHash: hash, expectedSourceHash: hash });
  withInstallationOperation(project, "setup", () => { writeFileSync(at("AGENTS.md"), text); writeManifest(project, manifest); });
}

const plan = (): Promise<UpdatePlan> => buildUpdatePlan({ currentFolder: root, storeRoot: store, runningScript: "", scope: createSearchScope({ env: { HOME: path.join(root, "home"), PATH: "", MAKE_DOCS_UPDATE_SEARCH_LIMIT: root } }) });
const apply = async (approved: UpdatePlan) => (await applyProjects({ plan: approved, storeRoot: store, approvedAt: "" }, {}))[0];

beforeEach(() => {
  root = createTempDir("make-docs-update-links-");
  store = path.join(root, "store");
  project = path.join(root, "work", "alpha");
  for (const name of ["home", "work"]) mkdirSync(path.join(root, name));
  vi.stubEnv("MAKE_DOCS_HOME", store);
  vi.stubEnv("HOME", path.join(root, "home"));
});
afterEach(() => { vi.unstubAllEnvs(); cleanupTempDir(root); });

describe("a file with a second name (hard link)", () => {
  test("goes to the person, and the step on the screen works", async () => {
    await addProject(false);
    const other = path.join(root, "other-name.md");
    linkSync(at("AGENTS.md"), other);
    const before = readFileSync(other);
    const [entry] = (await plan()).projects;
    expect(entry).toMatchObject({ group: "needs-you", reasonCode: "hard-link", files: [], reasonPaths: ["AGENTS.md"], nextStep: { command: null } });

    // The step: copy the file, delete the old name, and give the copy that name.
    copyFileSync(at("AGENTS.md"), at("AGENTS.md.copy"));
    rmSync(at("AGENTS.md"));
    renameSync(at("AGENTS.md.copy"), at("AGENTS.md"));
    const approved = await plan();
    expect(approved.projects[0]).toMatchObject({ group: "update" });
    expect(await apply(approved)).toMatchObject({ result: "updated" });
    expect(readFileSync(other)).toEqual(before);
    expect(readFileSync(at("AGENTS.md"), "utf8")).not.toContain("# Old instructions");
  });

  test("that appears after the screen stops the write", async () => {
    await addProject(false);
    const approved = await plan();
    const other = path.join(root, "other-name.md");
    linkSync(at("AGENTS.md"), other);
    const before = readFileSync(other);
    expect(await apply(approved)).toMatchObject({ result: "skipped", reason: expect.stringContaining("second name") });
    expect(readFileSync(other)).toEqual(before);
  });

  test("stops nothing when update does not write that file", async () => {
    await addProject(false);
    linkSync(at("CLAUDE.md"), path.join(root, "other-name.md"));
    expect((await plan()).projects[0]).toMatchObject({ group: "update", files: [{ path: "AGENTS.md" }] });
  });
});

describe("the link or the copy of a Skill", () => {
  const SKILL = ".claude/skills/archive-docs";
  const type = process.platform === "win32" ? "junction" : "dir";
  const item = () => classifyInstalledAssets(project, loadManifest(project)!).items.find((entry) => entry.path === SKILL);
  const refusal = (): string => { try { assertInstalledAssetsCompatible(project); return ""; } catch (error) { return (error as Error).message; } };
  const other = (): string => {
    const folder = path.join(root, "other-skill");
    mkdirSync(folder);
    writeFileSync(path.join(folder, "SKILL.md"), "Not the Skill of Make Docs.\n");
    return folder;
  };

  test("a link to the recorded place is trusted, also with a full path", async () => {
    await addProject(true);
    expect(item()).toMatchObject({ trust: "trusted" });
    expect((await plan()).projects[0]).toMatchObject({ group: "update" });
    rmSync(at(SKILL), { recursive: true });
    symlinkSync(at(".agents/skills/archive-docs"), at(SKILL), type);
    expect(item()).toMatchObject({ trust: "trusted" });
  });

  test.each(["outside the project", "another place in the project"])("a link to %s is not trusted", async (place) => {
    await addProject(true);
    const target = place === "outside the project" ? other() : at("docs");
    rmSync(at(SKILL), { recursive: true });
    symlinkSync(target, at(SKILL), type);
    expect(item()).toMatchObject({ trust: "untrusted" });
    expect(refusal()).toMatch(/^managed-asset-conflict: .*this Skill link does not point to/);
    expect((await plan()).projects[0]).toMatchObject({ group: "needs-you", reasonCode: "skill-files", reasonPaths: [SKILL], nextStep: { command: "setup skills" } });
  });

  test("a record that names another place does not make a link to it trusted", async () => {
    await addProject(true);
    const manifest = loadManifest(project)!;
    const target = other();
    Object.assign(manifest.files[SKILL]!.skillExposure!, { symlinkTarget: path.relative(at(".claude/skills"), target), canonicalPayloadPath: path.relative(project, target) });
    rmSync(at(SKILL), { recursive: true });
    symlinkSync(target, at(SKILL), type);
    expect(classifyInstalledAssets(project, manifest).items.find((entry) => entry.path === SKILL)).toMatchObject({ trust: "untrusted" });
  });

  test.each(["changed", "extra", "missing"])("a copy with a file that is %s is not trusted", async (state) => {
    vi.stubEnv("MAKE_DOCS_DISABLE_SKILL_SYMLINKS", "1");
    await addProject(true);
    expect(lstatSync(at(SKILL)).isDirectory()).toBe(true);
    expect(item()).toMatchObject({ trust: "trusted" });
    if (state === "missing") rmSync(at(SKILL, "SKILL.md"));
    else writeFileSync(at(SKILL, state === "changed" ? "SKILL.md" : "more.md"), "Not the text of Make Docs.\n");
    expect(item()).toMatchObject({ trust: "untrusted" });
    expect(refusal()).toMatch(/^managed-asset-conflict: .*this Skill copy does not have the files/);
    expect((await plan()).projects[0]).toMatchObject({ group: "needs-you", reasonCode: "skill-files", reasonPaths: [SKILL] });
    expect(existsSync(at(SKILL))).toBe(true);
  });
});
