import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { runCli } from "../src/cli";
import { runCliEntry } from "../src/run/entry";
import { applyInstallationCheckoutMove, readInstallationManifest, readInstallationStatus, previewInstallationCheckoutMove, registerSeparateInstallationCheckout, withInstallationDatabase } from "../src/store/installation-state";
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
  const noStoreStep = /There is no Make Docs Store on this computer, so it has no saved checkout\. Run `.*make-docs setup --target ".*project-b"`\. It makes the Store\. The project ID stays\.$/;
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
    expect(bound.message).toContain("This checkout does not need adoption. This Store already has it at this path. Nothing changed.");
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
