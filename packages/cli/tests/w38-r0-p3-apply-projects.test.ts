import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getManifestFileHash, loadManifest, writeManifest } from "../src/manifest";
import { MANAGED_BLOCK_BEGIN, MANAGED_BLOCK_END } from "../src/managed-block";
import { installedAssetTrust } from "../src/operations/installed-assets";
import { createSkillsOnlyInstallPlan } from "../src/planner";
import { resolveInstallProfile } from "../src/profile";
import { applyProjects } from "../src/self/update/apply-projects";
import type { ProjectCommit, ProjectResult, UpdateOutcome } from "../src/self/update/apply-types";
import { buildUpdatePlan, planToJson, type UpdatePlan } from "../src/self/update/plan";
import type { PlannedProject } from "../src/self/update/projects";
import { renderPlan } from "../src/self/update/render";
import { renderEnd } from "../src/self/update/render-end";
import { createSearchScope } from "../src/self/update/search-scope";
import { withInstallationOperation } from "../src/store/installation-state";
import { readPackageMeta } from "../src/utils";
import { cleanupTempDir, createTempDir, installMakeDocsTarget } from "./helpers";

const OLD_BODY = "# Old instructions\n";
let root: string;
let store: string;

const folder = (name: string): string => path.join(root, "work", name);
const read = (name: string, file = "AGENTS.md"): Buffer => readFileSync(path.join(folder(name), file));
const git = (name: string, ...args: string[]): string => {
  const result = spawnSync("git", ["-C", folder(name), "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
};

/** A project whose AGENTS.md has an older block, with a record that matches it. */
async function addOldProject(name: string, own: { before?: string; after?: string } = {}): Promise<void> {
  const target = folder(name);
  mkdirSync(target, { recursive: true });
  spawnSync("git", ["init", "--quiet", "--initial-branch=main", target]);
  await installMakeDocsTarget(target, (selections) => { selections.resourceProjection = []; });
  const text = `${own.before ?? ""}${MANAGED_BLOCK_BEGIN}\n${OLD_BODY}${MANAGED_BLOCK_END}${own.after ?? "\n"}`;
  const manifest = loadManifest(target)!;
  const hash = getManifestFileHash("AGENTS.md", text)!;
  manifest.files["AGENTS.md"]!.hash = hash;
  Object.assign(manifest.routerOwnership!.routers["AGENTS.md"]!, { installedHash: hash, expectedSourceHash: hash });
  withInstallationOperation(target, "setup", () => { writeFileSync(path.join(target, "AGENTS.md"), text); writeManifest(target, manifest); });
  writeFileSync(path.join(target, ".gitignore"), ".make-docs/backup/\n");
  git(name, "add", "-A");
  git(name, "commit", "--quiet", "-m", "Set up");
}

const plan = (): Promise<UpdatePlan> => buildUpdatePlan({ currentFolder: root, storeRoot: store, runningScript: "", scope: createSearchScope({ env: { HOME: path.join(root, "home"), PATH: "", MAKE_DOCS_UPDATE_SEARCH_LIMIT: root } }) });
const apply = async (approved: UpdatePlan, signal?: AbortSignal): Promise<Record<string, ProjectResult>> =>
  Object.fromEntries((await applyProjects({ plan: approved, storeRoot: store, approvedAt: "" }, { signal })).map((result) => [path.basename(result.project.root), result]));
const groups = (value: UpdatePlan): Record<string, string> => Object.fromEntries(value.projects.map((project) => [path.basename(project.root), project.group]));

beforeEach(() => {
  root = createTempDir("make-docs-update-projects-");
  store = path.join(root, "store");
  for (const name of ["home", "work"]) mkdirSync(path.join(root, name));
  vi.stubEnv("MAKE_DOCS_HOME", store);
});
afterEach(() => { vi.unstubAllEnvs(); cleanupTempDir(root); });

describe("applyProjects", () => {
  test("changes only the Make Docs block, gives the commit facts, and leaves nothing for a second run", async () => {
    const own = { before: "﻿# Mine\r\n\r\n", after: "\r\nlast line with no line end" };
    await addOldProject("alpha", own);
    writeFileSync(path.join(folder("alpha"), "AGENTS.md"), Buffer.concat([read("alpha"), Buffer.from("!")]));
    const approved = await plan();
    expect(groups(approved)).toEqual({ alpha: "update" });
    const config = read("alpha", ".make-docs/config.yaml");
    const { alpha } = await apply(approved);
    expect(alpha).toMatchObject({ result: "updated", changedFiles: ["AGENTS.md"], createdFiles: [], removedFiles: [], reason: null });
    expect(alpha!.commit).toMatchObject({ branch: "main", files: ["AGENTS.md"], add: [], ownText: ["AGENTS.md"] });
    const text = read("alpha").toString("utf8");
    expect(text.startsWith(`${own.before}${MANAGED_BLOCK_BEGIN}`)).toBe(true);
    expect(text.endsWith(`${MANAGED_BLOCK_END}${own.after}!`)).toBe(true);
    expect(text).not.toContain(OLD_BODY);
    expect(read("alpha", ".make-docs/config.yaml")).toEqual(config);
    expect(groups(await plan())).toEqual({ alpha: "done" });
  });

  test("skips a project that changed after the screen, and updates the others", async () => {
    for (const name of ["text", "branch", "safe"]) await addOldProject(name);
    const approved = await plan();
    writeFileSync(path.join(folder("text"), "AGENTS.md"), `${read("text").toString("utf8")}My new line.\n`);
    git("branch", "switch", "--quiet", "-c", "other");
    const before = { text: read("text"), branch: read("branch") };
    const results = await apply(approved);
    expect(results.text).toMatchObject({ result: "skipped", reason: "AGENTS.md changed after the screen." });
    expect(results.branch).toMatchObject({ result: "skipped", reason: "The screen showed branch main. Now branch other is open." });
    expect(results.safe).toMatchObject({ result: "updated" });
    expect({ text: read("text"), branch: read("branch") }).toEqual(before);
  });

  test.skipIf(process.platform === "win32" || process.getuid?.() === 0)("puts the old files back when a write fails, and goes on", async () => {
    for (const name of ["closed", "open"]) await addOldProject(name);
    const approved = await plan();
    const before = read("closed");
    chmodSync(path.join(folder("closed"), "AGENTS.md"), 0o444);
    const results = await apply(approved);
    chmodSync(path.join(folder("closed"), "AGENTS.md"), 0o644);
    expect(results.closed).toMatchObject({ result: "failed", reason: expect.stringMatching(/EACCES.*put the old files back\.$/) });
    expect(results.open).toMatchObject({ result: "updated" });
    expect(read("closed")).toEqual(before);
    expect(groups(await plan())).toEqual({ closed: "update", open: "done" });
  });

  test("runs no project after a stop by the person or without the Store", async () => {
    await addOldProject("alpha");
    const approved = await plan();
    const stopped = new AbortController();
    stopped.abort();
    expect(await apply(approved, stopped.signal)).toMatchObject({ alpha: { result: "not-run", reason: "You stopped the run before this project." } });
    vi.stubEnv("MAKE_DOCS_HOME", path.join(root, "other"));
    store = path.join(root, "other");
    expect(await apply(approved)).toMatchObject({ alpha: { result: "not-run", reason: expect.stringContaining("it is not there") } });
    expect(existsSync(store)).toBe(false);
    expect(read("alpha").toString("utf8")).toContain(OLD_BODY);
  });

  test("sends a file that is not UTF-8 to the person", async () => {
    await addOldProject("latin");
    writeFileSync(path.join(folder("latin"), "AGENTS.md"), Buffer.concat([Buffer.from("caf\xe9\n", "latin1"), read("latin")]));
    expect((await plan()).projects[0]).toMatchObject({ group: "needs-you", reasonPaths: ["AGENTS.md"], nextStep: { command: null } });
  });
});

describe("Skills of a project that is not updated yet", () => {
  test("the shared body of a Skill is trusted with the record that setup writes", async () => {
    await addOldProject("alpha");
    const manifest = loadManifest(folder("alpha"))!;
    const file = ".agents/skills/fixture/SKILL.md";
    manifest.files[file] = { sourceId: "skill:shared:fixture", ownershipClass: "managed-snapshot", hash: "x" };
    expect(installedAssetTrust(manifest, file)).toBe("untrusted");
    manifest.skillFiles.push(file);
    expect(installedAssetTrust(manifest, file)).toBe("trusted");
  });

  test("a Skills plan keeps the version of the other records", async () => {
    await addOldProject("alpha");
    const manifest = { ...loadManifest(folder("alpha"))!, packageVersion: "2.1.2" };
    const skills = await createSkillsOnlyInstallPlan({ targetDir: folder("alpha"), packageMeta: readPackageMeta(), profile: resolveInstallProfile({ ...manifest.selections, selectedSkills: [] }), existingManifest: manifest, remove: false });
    expect(skills.packageVersion).toBe("2.1.2");
  });
});

describe("renderEnd", () => {
  const project = (name: string, values: Partial<PlannedProject> = {}): PlannedProject => ({ name, projectId: name, checkoutId: name, root: `/work/${name}`, group: "update", files: [], reasonCode: null, reason: null, reasonPaths: [], nextStep: null, git: null, otherWork: false, proof: null, olderSkills: false, ...values });
  const result = (name: string, values: Partial<ProjectResult> = {}): ProjectResult => ({ project: project(name), result: "updated", changedFiles: [], createdFiles: [], removedFiles: [], reason: null, nextStep: null, ...values });
  const commit = (repository: string, values: Partial<ProjectCommit> = {}): ProjectCommit => ({ repository, branch: "main", behind: null, files: ["AGENTS.md", "CLAUDE.md"], add: [], ownText: [], ignored: [], ...values });
  const outcome = (projects: ProjectResult[], planned: PlannedProject[] = []): UpdateOutcome => ({
    plan: { schemaVersion: 1, version: "9.9.9", invocation: { command: "make-docs", installed: true }, homes: [], copies: [], agentEntryProblems: [], unreadableAgentFiles: [], store: { root: "/store", identity: "1:1", from: 10, to: 10, action: "current", blockers: [], waitsForChange: false, unfinishedToolUpdates: 0 }, toolRecords: [], projects: planned, missingFolders: [], disconnectedDrives: [], unlistedWorktrees: 0 },
    copies: [], store: { result: "current", schemaVersion: 10, backupPath: null, reason: null, nextAction: null }, projects, stopped: false,
  });

  test("warns about stale local counts in the plan", () => {
    const text = renderPlan(outcome([], [project("alpha", {
      files: [{ path: "AGENTS.md", change: "create", currentHash: null }],
      git: { repository: "/work/alpha", branch: "main", upstream: "origin/main", behind: 1, linkedWorktree: false },
    })]).plan);
    expect(text).toContain("1 commit behind (last known). Local Git data may be stale.");
    expect(text).toContain("checks in the update results before committing");
    expect(text.slice(text.indexOf("/work/alpha"))).not.toContain("git pull");
  });

  test("checks once before any commit advice and keeps one count per repository", () => {
    const text = renderEnd(outcome([
      result("alpha", { commit: commit("/work/alpha", { behind: 1, add: ["AGENTS.md"] }) }),
      result("nested", { commit: commit("/work/alpha", { behind: 1 }) }),
      result("beta", { commit: commit("/work/beta", { behind: 2 }) }),
    ]));
    const [terminal, prompt] = text.split("Or paste this text to your agent:");
    for (const surface of [terminal, prompt]) {
      expect(surface.match(/git fetch/g)).toHaveLength(1);
      expect(surface.match(/commits? behind \(last known\)/g)).toHaveLength(2);
      expect(surface).toMatch(/alpha\n(?: +Files: .*\n)? +Branch main is 1 commit behind/);
      expect(surface).toMatch(/beta\n(?: +Files: .*\n)? +Branch main is 2 commits behind/);
      expect(surface.indexOf("rerun status")).toBeLessThan(surface.indexOf("git add"));
    }
    expect(prompt.indexOf("stop and report why")).toBeLessThan(prompt.indexOf("Commit the Make Docs update"));
  });

  test("gives one commit command for each repository, with no folder in it", () => {
    const text = renderEnd(outcome([
      result("root", { commit: commit("/work/my $(x) repo", { behind: 3 }) }),
      result("child", { commit: commit("/work/my $(x) repo", { files: ["a b/AGENTS.md", "new.md"], add: ["new.md"], ownText: ["a b/AGENTS.md"] }) }),
    ]));
    const commands = text.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("git "));
    expect(commands).toEqual(["git add -- new.md", 'git commit -m "Update Make Docs to 9.9.9" -- AGENTS.md CLAUDE.md new.md <file>']);
    const [terminal, prompt] = text.split("Or paste this text to your agent:");
    for (const surface of [terminal, prompt?.split("On your other computers")[0]]) {
      expect(surface).toContain("Branch main is 3 commits behind (last known)");
      expect(surface).toContain("git fetch");
      expect(surface).toContain("Preserve local work and the index");
      expect(surface).not.toContain("git pull");
    }
    expect(text).toContain("Careful: a b/AGENTS.md also has your own text that is not committed.");
    expect(text).toContain("Put each of these names in the place of <file>.");
    expect(text).toContain("On your other computers, run `git pull`");
  });

  test("separates done, failed, and not run, and lists each project that needs the person with its step", () => {
    const text = renderEnd(outcome([
      result("good", { commit: commit("/work/good") }),
      result("bad", { result: "failed", reason: "EIO.", nextStep: { command: null, text: "Repair the cause. Then run update again." } }),
      result("later", { result: "not-run", reason: "Make Docs cannot use the Store: it is not there.", nextStep: { command: null, text: "Run update again." } }),
    ], [project("edited", { group: "needs-you", reason: "Edited.", nextStep: { command: "setup reconfigure", text: "to review it." } })]));
    expect(text).toMatch(/^Not finished\./);
    expect(text).toMatch(/Done\n.*good\n {2}Failed\n.*bad\n {2}Not run\n.*later\n/);
    expect(text).toContain("It continues from here.");
    expect(text).toContain("2 projects need you.");
    expect(text).toContain("In that folder, run `make-docs setup reconfigure` to review it.");
  });

  test("counts the projects with older Skill files and names the command, also on the plan screen", () => {
    const old = project("old", { olderSkills: true });
    const end = outcome([{ ...result("old"), project: old }], [old, project("done", { group: "done" })]);
    const line = "1 project has older Skill files: old. This update does not change Skills. Run `make-docs setup skills` in that project folder.";
    expect(renderEnd(end)).toContain(line);
    expect(renderPlan(end.plan)).toContain(line);
    expect(planToJson(end.plan, true)).toMatchObject({ projectsWithOlderSkills: 1 });
    expect(renderEnd(outcome([result("old")], [project("old")]))).not.toContain("older Skill files");
  });

  test("an update of records only has nothing to commit", () => {
    const text = renderEnd(outcome([result("pulled", { result: "recorded" })]));
    expect(text).toMatch(/^Done\. The record of 1 project is updated\./);
    expect(text).not.toContain("git commit");
  });
});
