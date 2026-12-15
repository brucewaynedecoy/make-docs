import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { runCli } from "../src/cli";
import { runCliEntry } from "../src/run/entry";
import { absentStoreNextAction, applyInstallationCheckoutMove, readInstallationManifest, readInstallationStatus, previewInstallationCheckoutMove, registerSeparateInstallationCheckout, withInstallationDatabase } from "../src/store/installation-state";
import { applyInstallPlan, planInstall } from "../src/install";
import { defaultSelections, resolveInstallProfile } from "../src/profile";
import { createAuditReport } from "../src/audit";
import { createProjectSurfaceRouterAssets } from "../src/project-projection";

const roots: string[] = [];
const setupFlags = [
  "--yes", "--codex-method", "none", "--claude-code-method", "none",
  "--no-github-copilot", "--no-skills", "--project-resources", "all", "--json",
];

async function inStore(store: string, args: string[], hostHome?: string) {
  const prior = process.env.MAKE_DOCS_HOME;
  const priorHome = process.env.HOME;
  const priorExecutable = process.argv[1];
  process.env.MAKE_DOCS_HOME = store;
  if (hostHome) {
    process.env.HOME = hostHome;
    process.argv[1] = path.resolve("dist/index.js");
  }
  const output = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  try {
    await runCli(args);
    const text = output.mock.calls.map(call => String(call[0])).join("");
    return JSON.parse(text) as { status: string; nextAction?: string; project?: { state?: string; actions?: Array<{ action: string }> }; failedCondition?: string };
  } finally {
    output.mockRestore();
    if (prior === undefined) delete process.env.MAKE_DOCS_HOME;
    else process.env.MAKE_DOCS_HOME = prior;
    if (priorHome === undefined) delete process.env.HOME;
    else process.env.HOME = priorHome;
    process.argv[1] = priorExecutable;
  }
}

function git(...args: string[]) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
}

afterEach(() => roots.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })));

test("a configured second Store adopts a clone and keeps tracked project files", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w22-r2-"));
  roots.push(root);
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  const projectC = path.join(root, "project-c");
  const storeA = path.join(root, "store-a");
  const storeB = path.join(root, "store-b");
  mkdirSync(projectA);
  mkdirSync(projectC);
  expect((await inStore(storeA, ["setup", "--target", projectA, ...setupFlags])).status).toBe("complete");
  const configPath = path.join(projectA, ".make-docs", "config.yaml");
  writeFileSync(configPath, readFileSync(configPath, "utf8").replace(/^resourceProjection:.*\n(?:  - .*\n)*/m, ""));
  const routerPath = path.join(projectA, ".make-docs", "AGENTS.md");
  const routerContent = readFileSync(routerPath, "utf8");
  expect(routerContent).toContain("<!-- make-docs:begin -->");
  writeFileSync(routerPath, routerContent.replace("<!-- make-docs:begin -->", "<!-- make-docs:begin -->\nProject router change.") + "\nProject note.\n");
  const resourcePath = path.join(projectA, ".make-docs", "system", "contracts", "naive-uat-contract.md");
  writeFileSync(resourcePath, readFileSync(resourcePath, "utf8") + "\nProject resource note.\n");
  git("init", "-q", projectA);
  git("-C", projectA, "add", "-A");
  git("-C", projectA, "-c", "user.name=Make Docs Proof", "-c", "user.email=proof@example.invalid", "commit", "-qm", "fixture");
  git("clone", "-q", projectA, projectB);
  expect((await inStore(storeB, ["setup", "--target", projectC, "--yes", "--codex-method", "none", "--claude-code-method", "none", "--no-github-copilot", "--no-skills", "--project-resources", "none", "--json"])).status).toBe("complete");

  const installedA = readInstallationStatus(projectA, storeA);
  const projectId = "projectId" in installedA ? installedA.projectId : null;
  expect(projectId).toBeTruthy();
  expect(readInstallationStatus(projectB, storeB)).toMatchObject({ status: "portable-unregistered", projectId });
  expect(previewInstallationCheckoutMove(projectB, undefined, storeB)).toMatchObject({ status: "portable-unregistered" });
  const count = () => withInstallationDatabase(projectB, db =>
    (db.prepare("SELECT count(*) AS total FROM installation_checkouts WHERE project_id=?").get(projectId) as { total: number }).total,
  { storeRoot: storeB, readOnly: true });
  const storeDigest = () => createHash("sha256").update(readFileSync(path.join(storeB, "store.db"))).digest("hex");
  expect(count()).toBe(0);
  const beforePlainSetup = storeDigest();
  for (const args of [
    ["setup", "--target", projectB],
    ["setup", "--target", projectB, "--yes", "--json"],
    ["setup", "--target", projectB, "--dry-run", "--json"],
    ["setup", "--target", projectB, "--dry-run", "--yes", "--json"],
  ]) {
    const blocked = await inStore(storeB, args);
    expect(blocked.status).toBe("blocked");
    expect(blocked.nextAction).toContain("make-docs setup --adopt --yes");
    expect(count()).toBe(0);
    expect(storeDigest()).toBe(beforePlainSetup);
    expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  }
  const unresolved = await inStore(storeB, ["setup", "--target", projectB, ...setupFlags, "--dry-run"]);
  expect(unresolved.status).toBe("blocked");
  const kept = await inStore(storeB, ["setup", "--conflicts", "keep", "--target", projectB, ...setupFlags, "--dry-run"]);
  expect(kept.status).toBe("blocked");
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  const dryRun = await inStore(storeB, ["setup", "--adopt", "--target", projectB, "--dry-run", "--yes", "--json"]);
  expect(dryRun.status).toBe("planned");
  expect(dryRun.project?.actions?.every(action => action.action === "noop")).toBe(true);
  const overwritePreview = await inStore(storeB, ["setup", "--adopt", "--target", projectB, "--conflicts", "overwrite", "--dry-run", "--yes", "--json"]);
  expect(overwritePreview.status).toBe("blocked");
  expect(overwritePreview.nextAction).toContain("--conflicts keep");
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  const result = await inStore(storeB, ["setup", "--adopt", "--target", projectB, "--yes", "--json"]);
  expect(result.status, result.failedCondition).toBe("complete");
  expect(readInstallationStatus(projectB, storeB)).toMatchObject({ status: "ready", projectId });
  expect(count()).toBe(1);
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  expect((await inStore(storeB, ["setup", "--target", projectB, "--yes", "--json"])).status).toBe("complete");
  expect(count()).toBe(1);
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
});

test("adoption on a computer with no Store stops, names plain setup, and writes nothing", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w22-r2-no-store-"));
  roots.push(root);
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  const storeA = path.join(root, "store-a");
  const storeB = path.join(root, "store-b");
  mkdirSync(projectA);
  expect((await inStore(storeA, ["setup", "--target", projectA, ...setupFlags])).status).toBe("complete");
  git("init", "-q", projectA);
  git("-C", projectA, "add", "-A");
  git("-C", projectA, "-c", "user.name=Make Docs Proof", "-c", "user.email=proof@example.invalid", "commit", "-qm", "fixture");
  git("clone", "-q", projectA, projectB);
  const installedA = readInstallationStatus(projectA, storeA);
  const projectId = "projectId" in installedA ? installedA.projectId : null;
  expect(projectId).toBeTruthy();

  async function refused(args: string[], machineReadable: boolean) {
    const prior = process.env.MAKE_DOCS_HOME;
    process.env.MAKE_DOCS_HOME = storeB;
    const output = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    let text = "";
    try {
      const exitCode = await runCliEntry(runCli, args, { machineReadable, writeError: value => { text += value; } });
      expect(exitCode).toBe(1);
      expect(output.mock.calls.map(call => String(call[0])).join("")).toBe("");
      return text;
    } finally {
      output.mockRestore();
      if (prior === undefined) delete process.env.MAKE_DOCS_HOME;
      else process.env.MAKE_DOCS_HOME = prior;
    }
  }
  for (const args of [
    ["setup", "--adopt", "--target", projectB, "--yes", "--json"],
    ["setup", "--adopt", "--target", projectB, "--dry-run", "--yes", "--json"],
    ["setup", "--adopt", "--target", projectB, ...setupFlags],
  ]) {
    const error = JSON.parse(await refused(args, true)) as { ok: boolean; code: string; message: string; nextAction?: string };
    // The refusal keeps its code. Only the message and the next step changed.
    expect(Object.keys(error).sort()).toEqual(["code", "message", "nextAction", "ok"]);
    expect(error).toMatchObject({ ok: false, code: "operation-error" });
    expect(error.message).toContain("There is no Make Docs Store on this computer.");
    expect(error.message).toContain("Nothing changed.");
    expect(error.message).not.toContain("The Store is absent");
    expect(error.nextAction).toMatch(/^Run `.*make-docs setup` in this clone\. It makes the Store\. The project ID stays\.$/);
    expect(error.message.endsWith(error.nextAction!)).toBe(true);
    expect(existsSync(storeB)).toBe(false);
    expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  }
  const human = await refused(["setup", "--adopt", "--target", projectB, "--yes"], false);
  expect(human).toMatch(/^This checkout cannot be adopted yet\. There is no Make Docs Store on this computer\. Nothing changed\. Run `.*make-docs setup` in this clone\. It makes the Store\. The project ID stays\.\n$/);
  expect(existsSync(storeB)).toBe(false);
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  // The project ID in the clone is the one that the first computer saved.
  expect(readFileSync(path.join(projectB, ".make-docs", "config.yaml"), "utf8")).toContain(projectId!);
  // Batch 9 item 6: the checkout commands also name plain setup when there is no Store, and they write nothing.
  // Batch 9 review finding 4: the command holds no path. The folder path comes after it, as text.
  const noStoreStep = /There is no Make Docs Store on this computer, so it has no saved checkout\. Go to the project folder and run `[^`]*make-docs setup` there\. It makes the Store\. The project ID stays\. Project folder: \S.*project-b$/;
  const movePreview = previewInstallationCheckoutMove(projectB, undefined, storeB);
  expect(movePreview).toMatchObject({ status: "blocked", candidates: [] });
  expect(movePreview.nextAction).toMatch(/^The Store is absent\. Checkout move needs a usable Store\. /);
  expect(movePreview.nextAction).toMatch(noStoreStep);
  for (const write of [
    () => registerSeparateInstallationCheckout(projectB, "a".repeat(64), storeB),
    () => applyInstallationCheckoutMove(projectB, "checkout", projectA, "a".repeat(64), storeB),
  ]) {
    let refusal: (Error & { code?: string; nextAction?: string }) | null = null;
    try { write(); } catch (error) { refusal = error as Error; }
    expect(refusal).toMatchObject({ code: "store-unavailable" });
    expect(refusal!.message).toMatch(/^The Store is absent\. .* needs a usable Store\. No Store state changed\. /);
    expect(refusal!.message).toMatch(noStoreStep);
    expect(refusal!.nextAction).toMatch(noStoreStep);
  }
  expect(existsSync(storeB)).toBe(false);
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  // The next step that the refusal names works: plain setup makes the Store, and the project ID stays.
  expect((await inStore(storeB, ["setup", "--target", projectB, ...setupFlags])).status).toBe("complete");
  expect(existsSync(path.join(storeB, "store.db"))).toBe(true);
  expect(readInstallationStatus(projectB, storeB)).toMatchObject({ projectId });
  // Batch 9 item 5: adoption of a checkout that this Store already has names plain setup as the next step.
  const storeBytes = readFileSync(path.join(storeB, "store.db"));
  for (const args of [
    ["setup", "--adopt", "--target", projectB, "--yes", "--json"],
    ["setup", "--adopt", "--target", projectB, ...setupFlags],
  ]) {
    const bound = JSON.parse(await refused(args, true)) as { ok: boolean; code: string; message: string; nextAction?: string };
    expect(bound).toMatchObject({ ok: false, code: "operation-error" });
    // Batch 9 review finding 5: this run can convert a schema 9 Store first, so the text does not say "Nothing changed".
    expect(bound.message).toContain("This checkout does not need adoption. This Store already has it at this path. No project files changed.");
    expect(bound.message).not.toContain("Nothing changed");
    expect(bound.nextAction).toMatch(/^Run `.*make-docs setup` in this checkout without `--adopt`\.$/);
    expect(bound.message.endsWith(bound.nextAction!)).toBe(true);
  }
  expect(readFileSync(path.join(storeB, "store.db")).equals(storeBytes)).toBe(true);
  // The named next step works.
  expect((await inStore(storeB, ["setup", "--target", projectB, ...setupFlags])).status).toBe("complete");
});

test("a kept two-Store adoption has a clean first saved-choice sync", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w22-r2-first-sync-"));
  roots.push(root);
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  const projectC = path.join(root, "project-c");
  const storeA = path.join(root, "store-a");
  const storeB = path.join(root, "store-b");
  const hostA = path.join(root, "home-a");
  const hostB = path.join(root, "home-b");
  mkdirSync(projectA);
  mkdirSync(projectC);
  mkdirSync(hostA);
  mkdirSync(hostB);
  const savedFlags = [
    "--yes", "--codex-method", "mcp", "--claude-code-method", "mcp",
    "--no-github-copilot", "--no-skills", "--project-resources", "all", "--json",
  ];
  const firstInstall = await inStore(storeA, ["setup", "--target", projectA, ...savedFlags], hostA);
  expect(firstInstall.project?.state, JSON.stringify(firstInstall)).toBe("ready");
  const machineB = await inStore(storeB, ["setup", "--target", projectC, ...savedFlags], hostB);
  expect(machineB.project?.state, JSON.stringify(machineB)).toBe("ready");

  const routerDirectories = [
    ".make-docs", ".make-docs/system", ".make-docs/system/contracts",
    ".make-docs/system/prompts", ".make-docs/system/references",
    ".make-docs/system/templates", "docs",
  ];
  for (const directory of routerDirectories) {
    for (const name of ["AGENTS.md", "CLAUDE.md"]) {
      const router = path.join(projectA, directory, name);
      const content = readFileSync(router, "utf8");
      writeFileSync(router, content.replace(
        "<!-- make-docs:begin -->",
        "<!-- make-docs:begin -->\nProject router change.",
      ));
    }
  }
  for (const directory of [".make-docs/archive", "docs/assets"]) {
    mkdirSync(path.join(projectA, directory), { recursive: true });
    for (const name of ["AGENTS.md", "CLAUDE.md"]) {
      const source = readFileSync(path.join(projectA, ".make-docs", name), "utf8");
      writeFileSync(path.join(projectA, directory, name), source);
    }
  }
  const sourceSelections = readInstallationManifest(projectA, storeA)!.selections;
  const canonicalAssetsRouter = createProjectSurfaceRouterAssets(
    resolveInstallProfile(sourceSelections), "assets",
  ).find(asset => asset.relativePath === "docs/assets/AGENTS.md");
  writeFileSync(path.join(projectA, "docs/assets/AGENTS.md"), canonicalAssetsRouter!.content);
  for (const relativePath of [
    ".make-docs/system/contracts/naive-uat-contract.md",
    ".make-docs/system/contracts/system-resource-contract.md",
    ".make-docs/system/references/path-and-link-hygiene.md",
  ]) {
    const resource = path.join(projectA, relativePath);
    writeFileSync(resource, readFileSync(resource, "utf8") + "\nProject resource note.\n");
  }

  git("init", "-q", projectA);
  git("-C", projectA, "add", "-A");
  git("-C", projectA, "-c", "user.name=Make Docs Proof", "-c", "user.email=proof@example.invalid", "commit", "-qm", "fixture");
  git("clone", "-q", projectA, projectB);
  const installedA = readInstallationStatus(projectA, storeA);
  const projectId = "projectId" in installedA ? installedA.projectId : null;
  expect(projectId).toBeTruthy();

  const adopted = await inStore(storeB, ["setup", "--adopt", "--target", projectB, "--yes", "--json"], hostB);
  expect(adopted.project?.state, JSON.stringify(adopted)).toBe("ready");
  expect(readInstallationStatus(projectB, storeB)).toMatchObject({ status: "ready", projectId });
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");

  const manifest = readInstallationManifest(projectB, storeB);
  expect(manifest).not.toBeNull();
  for (const relativePath of [
    ".make-docs/AGENTS.md", ".make-docs/archive/AGENTS.md", "docs/assets/CLAUDE.md",
    ".make-docs/system/contracts/naive-uat-contract.md",
    ".make-docs/system/contracts/system-resource-contract.md",
    ".make-docs/system/references/path-and-link-hygiene.md",
  ]) {
    expect(manifest?.files[relativePath]?.ownershipClass, relativePath).toBe("project-owned");
  }
  const audit = await createAuditReport({ targetDir: projectB, manifest });
  expect(audit.preservedPaths.some(entry => entry.path === ".make-docs/AGENTS.md")).toBe(true);
  expect(audit.removableFiles.some(entry => entry.path === ".make-docs/AGENTS.md")).toBe(false);
  expect(audit.preservedPaths.some(entry => entry.path === ".make-docs/system/contracts/naive-uat-contract.md")).toBe(true);
  expect(audit.removableFiles.some(entry => entry.path === ".make-docs/system/contracts/naive-uat-contract.md")).toBe(false);

  const firstSync = await inStore(storeB, ["setup", "--target", projectB, "--dry-run", "--json"], hostB);
  expect(firstSync.status, JSON.stringify(firstSync)).toBe("planned");
  expect(firstSync.project?.state, JSON.stringify(firstSync)).toBe("planned");
  expect(firstSync.project?.actions?.length).toBeGreaterThan(0);
  expect(firstSync.project?.actions?.every(action => action.action === "noop")).toBe(true);
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");

  // Simulate an adoption recorded by the released 2.0.7 package, whatever the current package version is.
  const currentVersion = (JSON.parse(readFileSync(path.join(__dirname, "..", "package.json"), "utf8")) as { version: string }).version;
  const priorAdoption = JSON.parse(JSON.stringify(manifest!).replaceAll(currentVersion, "2.0.7")) as NonNullable<typeof manifest>;
  const onDemandRouters = [
    ".make-docs/archive/AGENTS.md", ".make-docs/archive/CLAUDE.md",
    "docs/assets/AGENTS.md", "docs/assets/CLAUDE.md",
  ];
  for (const relativePath of onDemandRouters) {
    delete priorAdoption.files[relativePath];
    if (priorAdoption.routerOwnership) delete priorAdoption.routerOwnership.routers[relativePath];
  }
  const withoutAdoptionProof = structuredClone(priorAdoption);
  for (const router of Object.values(withoutAdoptionProof.routerOwnership?.routers ?? {})) {
    router.adoptionReceipt = null;
  }
  // P4 refuses a defective kept record rather than synthesizing a receipt.
  await expect(planInstall({
    targetDir: projectB, selections: manifest!.selections, existingManifest: withoutAdoptionProof,
    operation: "setup",
  })).rejects.toThrow(/adoptionReceipt|coherent ownership pair/);
  const markerFreePath = path.join(projectB, "docs/assets/AGENTS.md");
  const priorRouterContent = readFileSync(markerFreePath, "utf8");
  writeFileSync(markerFreePath, "Project asset instructions.\n");
  const markerFreePlan = await planInstall({
    targetDir: projectB, selections: manifest!.selections, existingManifest: priorAdoption,
    operation: "setup",
  });
  expect(markerFreePlan.actions.find(action => action.relativePath === "docs/assets/AGENTS.md")?.type)
    .toBe("skip-conflict");
  writeFileSync(markerFreePath, priorRouterContent);
  withInstallationDatabase(projectB, db => {
    const row = db.prepare("SELECT checkout_id FROM installation_checkouts WHERE project_id=?")
      .get(projectId) as { checkout_id: string };
    db.prepare("UPDATE installation_ledgers SET manifest_json=? WHERE checkout_id=?")
      .run(JSON.stringify(priorAdoption), row.checkout_id);
  }, { storeRoot: storeB });
  const gap = await inStore(storeB, ["setup", "--target", projectB, "--yes", "--json"], hostB);
  expect(gap.status).toBe("blocked");
  expect((gap as {ownershipItems?:{classification:string}[]}).ownershipItems?.some(item=>item.classification==="untracked")).toBe(true);
  // P4 does not infer receipts for omitted paths. Restore the coherent adoption
  // fixture for the independent ordinary saved-choice sync proof below.
  withInstallationDatabase(projectB, db => db.prepare("UPDATE installation_ledgers SET manifest_json=? WHERE checkout_id=(SELECT checkout_id FROM installation_checkouts WHERE project_id=?)").run(JSON.stringify(manifest),projectId), {storeRoot:storeB});
  const upgradeDryRun = await inStore(storeB, ["setup", "--target", projectB, "--dry-run", "--json"], hostB);
  expect(upgradeDryRun.status, JSON.stringify(upgradeDryRun)).toBe("planned");
  expect(upgradeDryRun.project?.actions?.every(action => action.action === "noop")).toBe(true);
  const upgrade = await inStore(storeB, ["setup", "--target", projectB, "--yes", "--json"], hostB);
  expect(upgrade.status, JSON.stringify(upgrade)).toBe("complete");
  expect(readInstallationStatus(projectB, storeB)).toMatchObject({ status: "ready", projectId });
  const repairedManifest = readInstallationManifest(projectB, storeB);
  for (const relativePath of onDemandRouters) {
    expect(repairedManifest?.files[relativePath]?.ownershipClass).toBe(manifest!.files[relativePath]?.ownershipClass);
    expect(repairedManifest?.routerOwnership?.routers[relativePath]?.adoptionReceipt)
      .toEqual(manifest!.routerOwnership?.routers[relativePath]?.adoptionReceipt);
  }
  expect(git("-C", projectB, "status", "--porcelain")).toBe("");
  const afterUpgrade = await inStore(storeB, ["setup", "--target", projectB, "--dry-run", "--json"], hostB);
  expect(afterUpgrade.status, JSON.stringify(afterUpgrade)).toBe("planned");
  expect(afterUpgrade.project?.actions?.every(action => action.action === "noop")).toBe(true);

  const changedResource = path.join(projectB, ".make-docs/system/contracts/naive-uat-contract.md");
  writeFileSync(changedResource, readFileSync(changedResource, "utf8") + "\nLater edit.\n");
  const changedSync = await inStore(storeB, ["setup", "--target", projectB, "--dry-run", "--json"], hostB);
  expect(changedSync.status).toBe("blocked");
});

test("later setup keeps a changed router block adopted as project-owned", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w22-r2-router-"));
  roots.push(root);
  const priorStore = process.env.MAKE_DOCS_HOME;
  process.env.MAKE_DOCS_HOME = path.join(root, "store");
  try {
    const project = path.join(root, "project");
    mkdirSync(project);
    const selections = defaultSelections();
    selections.resourceProjection = [];
    const initial = await planInstall({ targetDir: project, selections, existingManifest: null, operation: "setup" });
    const routerPath = ".make-docs/AGENTS.md";
    const initialRouter = initial.actions.find(action => action.relativePath === routerPath);
    expect(initialRouter?.type).toBe("create");
    const changedRouter = String(initialRouter!.content).replace("<!-- make-docs:begin -->", "<!-- make-docs:begin -->\nProject router change.") + "\nProject note.\n";
    mkdirSync(path.join(project, ".make-docs"));
    writeFileSync(path.join(project, routerPath), changedRouter);
    const onDemandRouters = [
      ...createProjectSurfaceRouterAssets(initial.profile, "archive"),
      ...createProjectSurfaceRouterAssets(initial.profile, "assets"),
    ];
    for (const asset of onDemandRouters) {
      mkdirSync(path.dirname(path.join(project, asset.relativePath)), { recursive: true });
      writeFileSync(path.join(project, asset.relativePath),
        asset.content.replace("<!-- make-docs:begin -->", "<!-- make-docs:begin -->\nProject router change."));
    }
    const resolutions = Object.fromEntries([
      routerPath, ...onDemandRouters.map(asset => asset.relativePath),
    ].map(relativePath => [relativePath, "skip" as const]));
    const adopted = await planInstall({
      targetDir: project, selections, existingManifest: null, operation: "setup", adopt: true,
      managedFileConflictResolutions: resolutions,
    });
    expect(adopted.desiredFiles[routerPath]?.ownershipClass).toBe("project-owned");
    for (const asset of onDemandRouters) {
      expect(adopted.actions.find(action => action.relativePath === asset.relativePath)?.type).toBe("noop");
      expect(adopted.desiredFiles[asset.relativePath]?.ownershipClass).toBe("project-owned");
    }
    const applied = applyInstallPlan({ targetDir: project, plan: adopted, existingManifest: null });
    const next = await planInstall({
      targetDir: project, selections, existingManifest: applied.manifest, operation: "setup",
    });
    expect(next.actions.find(action => action.relativePath === routerPath)?.type).toBe("noop");
    expect(next.desiredFiles[routerPath]?.ownershipClass).toBe("project-owned");
    expect(next.routerOwnership?.routers[routerPath]?.ownershipClass).toBe("project-owned");
    expect(next.routerOwnership?.routers[routerPath]?.adoptionReceipt)
      .toEqual(applied.manifest.routerOwnership?.routers[routerPath]?.adoptionReceipt);
    for (const asset of onDemandRouters) {
      expect(next.actions.find(action => action.relativePath === asset.relativePath)?.type).toBe("noop");
      expect(next.routerOwnership?.routers[asset.relativePath]?.ownershipClass).toBe("project-owned");
    }
    expect(readFileSync(path.join(project, routerPath), "utf8")).toBe(changedRouter);

    const replacement = await planInstall({
      targetDir: project, selections, existingManifest: applied.manifest, operation: "setup",
      managedFileConflictResolutions: { [routerPath]: "overwrite" },
    });
    expect(replacement.actions.find(action => action.relativePath === routerPath))
      .toMatchObject({ type: "update", reviewedConflictResolution: "overwrite" });
    applyInstallPlan({ targetDir: project, plan: replacement, existingManifest: applied.manifest });
    const replacedRouter = readFileSync(path.join(project, routerPath), "utf8");
    expect(replacedRouter).not.toContain("Project router change.");
    expect(replacedRouter).toContain("Project note.");
  } finally {
    if (priorStore === undefined) delete process.env.MAKE_DOCS_HOME;
    else process.env.MAKE_DOCS_HOME = priorStore;
  }
});

test("adoption keep does not insert a block into a marker-free assets router", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w22-r2-marker-free-"));
  roots.push(root);
  const priorStore = process.env.MAKE_DOCS_HOME;
  process.env.MAKE_DOCS_HOME = path.join(root, "store");
  try {
    const project = path.join(root, "project");
    const relativePath = "docs/assets/AGENTS.md";
    const content = "Project asset instructions.\n";
    mkdirSync(path.join(project, "docs", "assets"), { recursive: true });
    writeFileSync(path.join(project, relativePath), content);
    const selections = defaultSelections();
    selections.resourceProjection = [];
    const plan = await planInstall({
      targetDir: project, selections, existingManifest: null, operation: "setup", adopt: true,
      managedFileConflictResolutions: { [relativePath]: "skip" },
    });
    expect(plan.actions.find(action => action.relativePath === relativePath)?.type).toBe("skip");
    const applied = applyInstallPlan({ targetDir: project, plan, existingManifest: null });
    expect(readFileSync(path.join(project, relativePath), "utf8")).toBe(content);
    expect(applied.manifest.files[relativePath]).toBeUndefined();
    expect(applied.manifest.routerOwnership?.routers[relativePath]).toBeUndefined();
  } finally {
    if (priorStore === undefined) delete process.env.MAKE_DOCS_HOME;
    else process.env.MAKE_DOCS_HOME = priorStore;
  }
});

// Batch 9 review findings 3 and 4. The four checkout commands stop at the Store admission when this computer has
// no Store. They name plain setup there, through the built CLI and through the MCP tools, and the folder path is
// never part of a command.
const CLI = path.resolve("dist/index.js");
const CHECKOUT_COMMANDS: Array<{ operation: string; cli: string[]; mcp: string; input: Record<string, unknown> }> = [
  { operation: "project.checkout-move.preview", cli: ["project", "move", "preview"], mcp: "project_move_preview", input: {} },
  { operation: "project.checkout-move.apply", cli: ["project", "move", "apply", "--source-checkout", "checkout", "--source-root", "old-folder", "--review", "a".repeat(64)], mcp: "project_move_apply", input: { sourceCheckoutId: "checkout", sourceRoot: "old-folder", reviewDigest: "a".repeat(64), allowWrite: true } },
  { operation: "project.checkout-register.preview", cli: ["project", "checkout", "preview"], mcp: "project_checkout_preview", input: {} },
  { operation: "project.checkout-register.apply", cli: ["project", "checkout", "apply", "--review", "a".repeat(64)], mcp: "project_checkout_apply", input: { reviewDigest: "a".repeat(64), allowWrite: true } },
];
// Folder names that break a command when a path is put into it. Windows does not allow a double quote in a name.
const HOSTILE_FOLDER_NAMES = [
  "my project", "it's here", "$(touch MARK)", "`touch MARK`", "$HOME",
  ...(process.platform === "win32" ? [] : ['say "hi"']),
];

function checkoutFixture(folderName: string) {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w22-r2-"));
  roots.push(root);
  const project = path.join(root, folderName);
  mkdirSync(path.join(project, ".make-docs"), { recursive: true });
  writeFileSync(path.join(project, ".make-docs", "config.yaml"), "projectId: 3f0e8c3a-6f0b-4c53-9d0e-0a8b3d7f1a11\n");
  const home = path.join(root, "home"), store = path.join(root, "no-store-here");
  mkdirSync(home);
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => ["PATH", "TMPDIR", "TMP", "TEMP", "SystemRoot", "WINDIR", "PATHEXT", "LANG", "LC_ALL"].includes(name))) as Record<string, string>,
    HOME: home, USERPROFILE: home, MAKE_DOCS_HOME: store,
    CODEX_HOME: path.join(home, ".codex"), CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
    COPILOT_HOME: path.join(home, ".copilot"), XDG_CONFIG_HOME: path.join(home, ".config"),
    npm_config_prefix: path.join(root, "prefix"), NPM_CONFIG_USERCONFIG: path.join(home, ".npmrc"),
  };
  if (!env.MAKE_DOCS_HOME || !path.isAbsolute(env.MAKE_DOCS_HOME)) throw new Error("Unsafe fixture Store");
  return { root, project, home, store, env };
}

test.each(HOSTILE_FOLDER_NAMES)("batch 9 review: the checkout commands with no Store name plain setup, through the built CLI, for the folder %j", folderName => {
  const f = checkoutFixture(folderName);
  const expectedFolder = realpathSync(f.project);
  for (const command of CHECKOUT_COMMANDS) {
    for (const json of [[], ["--json"]]) {
      const child = spawnSync(process.execPath, [CLI, ...command.cli, "--target-root", f.project, ...json], { env: f.env, cwd: f.root, encoding: "utf8", timeout: 60_000 });
      expect(child.status, command.operation).toBe(1);
      expect(child.stdout).toBe("");
      const error = JSON.parse(child.stderr) as { code: string; operation: string; message: string; reason: string; nextAction: string };
      // The same error code and the same reason as before. Only the next step changed.
      expect(error).toMatchObject({ ok: false, code: "store-unavailable", operation: command.operation, scope: "operation", taskCanContinue: true });
      expect(error.reason).toBe("The Store is absent. No project files changed. Run setup before this command.");
      expect(error.nextAction).toBe(`There is no Make Docs Store on this computer, so it has no saved checkout. Go to the project folder and run \`make-docs setup\` there. It makes the Store. The project ID stays. Project folder: ${expectedFolder}`);
      expect(error.message).not.toContain("Restore access to the configured Make Docs Store");
      expect(error.message.endsWith(`Next: ${error.nextAction}`)).toBe(true);
      // The one command of the text is plain setup. No part of the folder name is in a command.
      expect(/`([^`]*)`/.exec(error.nextAction)![1]).toBe("make-docs setup");
    }
  }
  expect(existsSync(f.store)).toBe(false);
  expect(existsSync(path.join(f.root, "MARK"))).toBe(false);
  // The printed command, as printed, in the folder: the built CLI takes it as setup of this folder. With no
  // terminal, setup asks no question, so it stops at its first input question (a method for each agent tool),
  // and it still makes no Store. In a terminal the same command is the guided setup.
  const printed = spawnSync(process.execPath, [CLI, "setup"], { env: f.env, cwd: f.project, encoding: "utf8", timeout: 60_000 });
  expect(`${printed.stdout}${printed.stderr}`).toContain("is included but has no explicit method");
  expect(existsSync(f.store)).toBe(false);
  // The same command with the answers of a script makes the Store, in the folder, and the project ID stays.
  const scripted = spawnSync(process.execPath, [CLI, "setup", ...setupFlags], { env: f.env, cwd: f.project, encoding: "utf8", timeout: 120_000 });
  expect(JSON.parse(scripted.stdout)).toMatchObject({ status: "complete" });
  expect(existsSync(path.join(f.store, "store.db"))).toBe(true);
  expect(readInstallationStatus(f.project, f.store)).toMatchObject({ projectId: "3f0e8c3a-6f0b-4c53-9d0e-0a8b3d7f1a11" });
  expect(existsSync(path.join(f.root, "MARK"))).toBe(false);
}, 300_000);

test("batch 9 review: a Store that exists but is damaged keeps its own text for the checkout commands", () => {
  const f = checkoutFixture("my project");
  mkdirSync(f.store);
  writeFileSync(path.join(f.store, "store.db"), "this is not a database");
  for (const command of CHECKOUT_COMMANDS) {
    const child = spawnSync(process.execPath, [CLI, ...command.cli, "--target-root", f.project, "--json"], { env: f.env, cwd: f.root, encoding: "utf8", timeout: 60_000 });
    expect(child.status, command.operation).not.toBe(0);
    const text = `${child.stdout}${child.stderr}`;
    expect(text, command.operation).not.toContain("There is no Make Docs Store on this computer");
    expect(text, command.operation).not.toContain("Go to the project folder and run");
  }
  expect(readFileSync(path.join(f.store, "store.db"), "utf8")).toBe("this is not a database");
});

test("batch 9 review: the no-Store text never puts a path into a command, also for a Windows path", () => {
  for (const folder of ["C:\\Users\\A B\\my project", "C:\\work\\$(calc)\\`x`", "/tmp/a \"b\" $(c) `d`"]) {
    const text = absentStoreNextAction(folder);
    expect(text.endsWith(` Project folder: ${folder}`)).toBe(true);
    const commands = [...text.slice(0, text.length - folder.length).matchAll(/`([^`]*)`/g)].map(match => match[1]);
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatch(/^(?:\S.* )?make-docs setup$/);
    expect(text.slice(0, text.length - folder.length)).not.toContain("--target");
  }
});

test("batch 9 review: with no Store, the MCP tools of the checkout commands stop at the MCP access check, which names setup", async () => {
  // A Store holds the MCP keys. So with no Store no MCP call has a valid key, and no MCP call reaches the Store
  // admission of these operations. The MCP access check stops the call first, with its own code, and its next
  // action already names setup. This test pins that fact for the four tools, with and without an agent tool record
  // and with and without a key in the environment. The shared admission text itself is under test through the CLI.
  const { callMakeDocsMcpTool } = await import("../src/mcp/tools");
  for (const configured of [false, true]) {
    for (const withKey of [false, true]) {
      const f = checkoutFixture("my project");
      if (configured) writeFileSync(path.join(f.project, ".make-docs", "config.yaml"), JSON.stringify({
        projectId: "3f0e8c3a-6f0b-4c53-9d0e-0a8b3d7f1a11",
        harnessIntegrations: [{ harness: "codex", mode: "narrow", method: "mcp", accessCeiling: { store: "write", project: "write", hostConfig: "none" } }],
      }));
      vi.stubEnv("HOME", f.home); vi.stubEnv("MAKE_DOCS_HOME", f.store);
      vi.stubEnv("MAKE_DOCS_MCP_CONNECTION_ID", withKey ? "6f9619ff-8b86-4d01-b42d-00cf4fc964ff" : "");
      vi.stubEnv("MAKE_DOCS_MCP_CONNECTION_KEY", withKey ? "k".repeat(43) : "");
      try {
        for (const command of CHECKOUT_COMMANDS) {
          let refusal: { code?: string; message?: string; nextAction?: string } | null = null;
          try { await callMakeDocsMcpTool(command.mcp, { targetRoot: f.project, ...command.input }, { profile: "setup" }); } catch (error) { refusal = error as typeof refusal; }
          expect(refusal, command.mcp).not.toBeNull();
          expect(refusal!.code, command.mcp).toBe(configured ? "store-denied" : "store-not-configured");
          expect(refusal!.nextAction).toContain("make-docs setup");
          expect(refusal!.message).not.toContain("Restore access to the configured Make Docs Store");
        }
      } finally { vi.unstubAllEnvs(); }
      expect(existsSync(f.store)).toBe(false);
    }
  }
});
