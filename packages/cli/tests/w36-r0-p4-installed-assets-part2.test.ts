import { mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { planInstall, applyInstallPlan } from "../src/install";
import { defaultSelections } from "../src/profile";
import { getManifestFileHash } from "../src/manifest";
import { classifyInstalledAssets, installedAssetTrust } from "../src/operations/installed-assets";
import { installedAssetHelpers } from "./w36-r0-p4-installed-assets-fixture";

let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w36-p4-"));
  for (const name of ["HOME", "MAKE_DOCS_HOME", "CODEX_HOME", "CLAUDE_CONFIG_DIR", "COPILOT_HOME"]) vi.stubEnv(name, path.join(root, name));
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(root, { recursive: true, force: true }); });
const { fixture, captureAcceptance } = installedAssetHelpers(() => root);

it("MD7-U33/U38: rejects an incoherent planned ledger before reserving an operation", async () => {
  const { targetDir, manifest } = await fixture();
  const { readRawStoreLedger } = await import("./store-ledger-fixture");
  const plan = await planInstall({targetDir, selections: manifest.selections, existingManifest: manifest});
  plan.routerOwnership!.routers["AGENTS.md"].installedHash = "f".repeat(64);
  const before = readRawStoreLedger(targetDir);
  expect(() => applyInstallPlan({targetDir, existingManifest: manifest, plan})).toThrow();
  expect(readRawStoreLedger(targetDir)).toBe(before);
});

it("MD7-U35/U36: explicit and configured resource choices outrank preservation evidence", async () => {
  const { manifest } = await fixture();
  const { resolveResourceSelection } = await import("../src/resource-selection");
  manifest.selections.resourceProjection = ["contract", "prompt", "reference", "template"];
  expect(resolveResourceSelection({manifest}).types).toEqual(manifest.selections.resourceProjection);
  expect(resolveResourceSelection({manifest, configured: []})).toMatchObject({types: [], source: "config", removes: true});
  expect(resolveResourceSelection({manifest, configured: ["prompt"], explicit: []})).toMatchObject({types: [], source: "flag"});
});

it("MD7-U32: a defective committed record is ledger-invalid on status and diagnostics", async () => {
  const { targetDir, manifest } = await fixture();
  const { writeRawStoreLedger } = await import("./store-ledger-fixture");
  const { readInstallationStatus } = await import("../src/store/installation-state");
  const { loadManifest } = await import("../src/manifest");
  manifest.routerOwnership!.routers["AGENTS.md"].installedHash = "f".repeat(64);
  writeRawStoreLedger(targetDir, manifest);
  expect(readInstallationStatus(targetDir)).toMatchObject({status: "ledger-invalid", recovery: null, ledgerDefect: {recordPath: expect.any(String)}});
  expect(() => loadManifest(targetDir)).toThrow(/installation record.*cannot be read/);
});

it.each(["resume", "rollback"] as const)("MD7-U32/U34: %s admission refuses before replay or Store cleanup for dry run and apply", async mode => {
  const { targetDir, manifest } = await fixture();
  const {prepareGenericMcpSetup,applyGenericMcpSetup}=await import("../src/generic-mcp-setup");
  const {verifyMakeDocsExecutable}=await import("../src/harness-access");
  const generic=prepareGenericMcpSetup({clientLabel:"w36-p4-admission",storeRoot:process.env.MAKE_DOCS_HOME!,executable:verifyMakeDocsExecutable({executablePath:path.resolve("dist/index.js")})});
  applyGenericMcpSetup(generic);
  const connection=(generic.configuration as {mcpServers:{"make-docs":{env:Record<string,string>}}}).mcpServers["make-docs"].env;
  for(const [key,value] of Object.entries(connection))vi.stubEnv(key,value);
  const config=path.join(targetDir,".make-docs/config.yaml");
  writeFileSync(config,readFileSync(config,"utf8")+`\nharnessIntegrations:\n  - harness: ${generic.harnessId}\n    mode: narrow\n    method: mcp\n    accessCeiling: {store: write, project: write, hostConfig: none}\n`);
  const state = await import("../src/store/installation-state");
  expect(() => state.withInstallationOperation(targetDir, "fixture.pending", () => { state.sealInstallationOperation(targetDir); throw new Error("fixture stop"); })).toThrow("fixture stop");
  const operationId = state.withInstallationDatabase(targetDir, db => {
    const row = db.prepare("SELECT operation_id FROM installation_operations WHERE status='failed'").get() as {operation_id: string};
    const column = mode === "resume" ? "after_ledger" : "before_ledger";
    db.prepare(`UPDATE installation_operations SET ${column}=? WHERE operation_id=?`).run(JSON.stringify({...manifest, projectId: "different-project"}), row.operation_id);
    return row.operation_id;
  });
  const { readdirSync, lstatSync } = await import("node:fs");
  const snapshot = () => {
    const rows = state.withInstallationDatabase(targetDir, db => {
      const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {name: string}[];
      return tables.map(({name}) => [name, db.prepare(`SELECT * FROM "${name.replace(/"/g, '""')}"`).all().map(row => JSON.stringify(row)).sort()]);
    }, {readOnly: true});
    const files: unknown[] = [];
    const visit = (dir: string) => { for (const entry of readdirSync(dir, {withFileTypes: true})) { const file = path.join(dir, entry.name); if (entry.isDirectory()) visit(file); else files.push([path.relative(targetDir, file), lstatSync(file).mtimeMs, readFileSync(file).toString("base64")]); } };
    visit(targetDir);
    const store = process.env.MAKE_DOCS_HOME!;
    const locks = ["installation-bootstrap.lock", "global-assets.lock", "installation-lease-recovery.lock", "removal.lock"].map(name => {try { return [name, readFileSync(path.join(store, name)).toString("base64")]; } catch { return [name, null]; }});
    return {rows, files, locks};
  };
  const before = snapshot();
  for (const dryRun of [true, false]) {
    expect(state.recoverInstallationOperation(targetDir, operationId, mode, dryRun)).toMatchObject({status: "blocked", changes: [], recovery: null, ledgerDefect: {recordPath: "manifest.projectId"}});
    expect(snapshot()).toEqual(before);
    const {callMakeDocsMcpTool}=await import("../src/mcp/tools");
    const mcp=await callMakeDocsMcpTool("project_state_recover",{targetRoot:targetDir,operationId,mode,dryRun,allowWrite:true},{profile:"setup"});
    expect(mcp.result).toMatchObject({status:"blocked",recovery:null,ledgerDefect:{recordPath:"manifest.projectId"}});
    expect(snapshot()).toEqual(before);
    const {spawnSync}=await import("node:child_process"),{createRequire}=await import("node:module");
    const child=spawnSync(process.execPath,["--import",createRequire(import.meta.url).resolve("tsx"),path.resolve("src/index.ts"),"project","state","recover",operationId,`--${mode}`,...(dryRun?["--dry-run"]:[]),"--target-root",targetDir,"--json"],{cwd:targetDir,env:process.env,encoding:"utf8",timeout:60000});
    expect(child.error).toBeUndefined();
    captureAcceptance(`${mode} admission dryRun=${dryRun}`, JSON.parse(child.stdout));
    expect(JSON.parse(child.stdout)).toMatchObject({status:"blocked",recovery:null,ledgerDefect:{recordPath:"manifest.projectId"}});
    expect(snapshot()).toEqual(before);
  }
});

it("MD7-U14/U15: each shell reads the recovery command as the same words", async () => {
  const { renderRecoveryCommand } = await import("../src/operations/installed-assets");
  const { spawnSync } = await import("node:child_process");
  const words = ["npx", "@brucewaynedecoy/make-docs@2.2.0", "setup", "reconfigure", "--codex-method", "command-rules", "--no-github-copilot", "--project-resources", "contract,prompt", "--yes"];
  const rendered = renderRecoveryCommand(words);
  // Double quotes are the one form that POSIX shells, PowerShell, and Command Prompt share.
  expect(rendered).toBe('npx "@brucewaynedecoy/make-docs@2.2.0" setup reconfigure --codex-method command-rules --no-github-copilot --project-resources "contract,prompt" --yes');
  const roundTrip = spawnSync("sh", ["-c", `set -- ${rendered}; printf '%s\\n' "$@"`], {encoding: "utf8"});
  if (process.platform !== "win32") expect(roundTrip.stdout.trim().split("\n")).toEqual(words);
});

it("#88 second review: the refusal of changed managed files gives the folder as text, and recovery.argv keeps it", async () => {
  const { assertInstalledAssetsCompatible } = await import("../src/operations/installed-assets");
  const { rename } = await import("node:fs/promises");
  const { targetDir, manifest } = await fixture();
  // A folder name that no one quoting makes safe in every shell.
  const hostile = path.join(path.dirname(targetDir), process.platform === "win32" ? "it's $x and more" : "it's $x `y` \"z\"");
  await rename(targetDir, hostile);
  rmSync(path.join(hostile, "AGENTS.md"));
  let error: any;
  try { assertInstalledAssetsCompatible(hostile, manifest); } catch (caught) { error = caught; }
  expect(error).toMatchObject({code: "managed-asset-conflict"});
  expect(error.recovery.argv.slice(error.recovery.argv.indexOf("setup"))).toEqual(["setup", "reconfigure", "--target", hostile, "--codex-method", "none", "--claude-code-method", "none", "--no-github-copilot", "--project-resources", "none"]);
  expect(error.recovery.command).toMatch(/setup reconfigure --codex-method none --claude-code-method none --no-github-copilot --project-resources none$/);
  expect(error.message).toContain(`Nothing was changed. Go to the project folder and run \`${error.recovery.command}\` there and review the plan. This keeps your current tool choices. Alternatively, add --conflict-resolution <path>=keep`);
  expect(error.message).toMatch(/Then run your command again\. Project folder: /);
  expect(error.message.endsWith(` Project folder: ${hostile}`)).toBe(true);
  expect(error.message.split(hostile)).toHaveLength(2);
  expect(error.message).not.toMatch(/--target/);
});

it("MD7-U5/U21/U26/U27/U39(r): freshness and source versions do not manufacture trust or carried provenance", async () => {
  const { targetDir, manifest } = await fixture();
  const olderLedger = structuredClone(manifest);
  olderLedger.packageVersion = "2.0.0";
  for (const record of Object.values(olderLedger.routerOwnership!.routers)) record.sourceVersion = "2.0.0";
  const before = JSON.stringify(olderLedger);
  expect(classifyInstalledAssets(targetDir, olderLedger).state).toBe("compatible");
  expect(classifyInstalledAssets(targetDir, olderLedger).items.filter(item => item.kind === "router-block").every(item => item.recordedSourceVersion === "unknown")).toBe(true);
  expect(JSON.stringify(olderLedger)).toBe(before);
  const { hashText } = await import("../src/utils");
  const { loadInstalledSystemResourceProvider } = await import("../src/operations/resource/provider");
  const provider = loadInstalledSystemResourceProvider();
  if (!provider.ok) throw new Error(provider.error.code);
  const resource = provider.value.resources[0];
  const { SYSTEM_RESOURCE_TYPE_DIRECTORIES } = await import("../src/operations/resource/types");
  const relative = `.make-docs/system/${SYSTEM_RESOURCE_TYPE_DIRECTORIES[resource.identity.type]}/${resource.identity.path}`;
  const { mkdirSync } = await import("node:fs");
  mkdirSync(path.dirname(path.join(targetDir, relative)), {recursive: true});
  writeFileSync(path.join(targetDir, relative), resource.readContent());
  manifest.files[relative] = {sourceId: `resource:${resource.identity.uri}`, hash: resource.digest, ownershipClass: "managed-projection"};
  manifest.resourceProjection!.resources[resource.identity.uri] = {uri: resource.identity.uri, managedDestination: relative, ownershipClass: "managed-snapshot", installedDigest: resource.digest, hashAlgorithm: "sha256", lastVerifiedAt: manifest.updatedAt, lifecycleDisposition: "active", providerVersion: "2.0.0"};
  expect(classifyInstalledAssets(targetDir, manifest).items.find(item => item.path === relative)?.recordedSourceVersion).toBe("2.0.0");
  delete manifest.resourceProjection!.resources[resource.identity.uri].providerVersion;
  expect(classifyInstalledAssets(targetDir, manifest).items.find(item => item.path === relative)?.recordedSourceVersion).toBe("unknown");
});

it.each(["bytes", "record"])("MD7-U19/U40: changed %s refuse before opening a new write operation", async changed => {
  const { targetDir, manifest } = await fixture();
  const plan = await planInstall({targetDir, selections: manifest.selections, existingManifest: manifest, managedFileConflictResolutions: {"AGENTS.md": "overwrite"}});
  const { withInstallationDatabase } = await import("../src/store/installation-state");
  const operations = () => withInstallationDatabase(targetDir, db => db.prepare("SELECT * FROM installation_operations ORDER BY operation_id").all(), {readOnly: true});
  const before = operations();
  if (changed === "bytes") writeFileSync(path.join(targetDir,"AGENTS.md"), readFileSync(path.join(targetDir,"AGENTS.md"),"utf8") + "\nNew user text.\n");
  else { const next = structuredClone(manifest); next.routerOwnership!.routers["AGENTS.md"].lastVerifiedAt = "2026-12-01T00:00:00.000Z"; (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,next); }
  expect(() => applyInstallPlan({targetDir, existingManifest: manifest, plan})).toThrow(/stale|changed/);
  expect(operations()).toEqual(before);
});

it("MD7-U24/U35/U38: recovery names recorded choices and asks on differing methods", async () => {
  const { targetDir, manifest } = await fixture();
  const { loadGlobalConfig, writeGlobalConfig } = await import("../src/store/global-config");
  const store = process.env.MAKE_DOCS_HOME!;
  const global = loadGlobalConfig(store).config;
  global.settings.harnesses.codex = {selected: true, maximumMethod: "mcp", accessCeiling: {store: "write", project: "write", hostConfig: "none"}};
  writeGlobalConfig(store,global);
  const { installedAssetRecovery } = await import("../src/operations/installed-assets");
  expect(installedAssetRecovery(targetDir, manifest).keeps).toMatchObject({codex: "mcp", "claude-code": "none", "github-copilot": "none", resources: [], resourcesSource: "ledger"});
  const { appendFileSync } = await import("node:fs");
  appendFileSync(path.join(targetDir,".make-docs/config.yaml"), "\nharnessIntegrations:\n  - harness: codex\n    mode: narrow\n    method: command-rules\n    accessCeiling: {store: write, project: write, hostConfig: none}\n");
  const recovery = installedAssetRecovery(targetDir, manifest);
  expect(recovery.argv).not.toContain("--yes");
  expect(recovery.methodDisagreements).toEqual([{harness: "codex", project: "command-rules", machine: "mcp"}]);
});

it("W36-I13: other managed assets use installed integrity; recorded Skill exposure links are never followed", async () => {
  const { targetDir, manifest } = await fixture();
  const { mkdirSync } = await import("node:fs");
  const { hashText } = await import("../src/utils");
  const file = ".agents/skills/fixture/SKILL.md";
  mkdirSync(path.dirname(path.join(targetDir,file)),{recursive:true});
  writeFileSync(path.join(targetDir,file),"fixture skill");
  manifest.files[file] = {sourceId:"skill:fixture",ownershipClass:"selected-skill",hash:hashText("fixture skill")};
  manifest.skillFiles.push(file);
  const exposure = ".agents/skills/exposure";
  symlinkSync("fixture",path.join(targetDir,exposure));
  manifest.files[exposure] = {sourceId:"skill:fixture",ownershipClass:"selected-skill",hash:hashText("exposure"),skillExposure:{skillName:"fixture",installName:"fixture",harness:"codex",scope:"project",canonicalPayloadPath:path.posix.dirname(file),exposurePath:exposure,symlinkTarget:"fixture",preferredMode:"symlink",mode:"symlink"}};
  manifest.skillFiles.push(exposure);
  let result=classifyInstalledAssets(targetDir,manifest);
  expect(result.items.find(item=>item.path===file)).toMatchObject({trust:"trusted",integrity:"intact",freshness:"not-checked"});
  expect(result.items.find(item=>item.path===exposure)).toMatchObject({trust:"trusted",integrity:"not-checked",freshness:"not-checked"});
  // W38 R0 P3: the link is read and not followed, and another target is not the recorded link.
  rmSync(path.join(targetDir,exposure));symlinkSync(path.join(root,"absent-payload"),path.join(targetDir,exposure));
  expect(classifyInstalledAssets(targetDir,manifest).items.find(item=>item.path===exposure)).toMatchObject({trust:"untrusted",integrity:"not-checked",missingProof:["skillExposure.linkTarget"]});
  rmSync(path.join(targetDir,exposure));symlinkSync("fixture",path.join(targetDir,exposure));
  writeFileSync(path.join(targetDir,file),"edited skill");
  expect(classifyInstalledAssets(targetDir,manifest).state).toBe("conflict");
  expect(classifyInstalledAssets(targetDir,manifest).items.find(item=>item.path===file)?.integrity).toBe("edited");
  const {getDesiredAssetsForMaterializationMode}=await import("../src/catalog");
  const {resolveInstallProfile}=await import("../src/profile");
  const asset=getDesiredAssetsForMaterializationMode(resolveInstallProfile(manifest.selections),"full-snapshot").find(asset=>!asset.relativePath.endsWith("AGENTS.md")&&!asset.relativePath.endsWith("CLAUDE.md"))!;
  const managed=asset.relativePath;
  mkdirSync(path.dirname(path.join(targetDir,managed)),{recursive:true});
  writeFileSync(path.join(targetDir,managed),asset.content);
  manifest.files[managed]={sourceId:asset.sourceId,ownershipClass:"managed-snapshot",hash:getManifestFileHash(managed,asset.content)!};
  manifest.systemAssetMaterialization.mode="full-snapshot";
  expect(classifyInstalledAssets(targetDir,manifest).items.find(item=>item.path===managed)).toMatchObject({trust:"trusted",integrity:"intact",freshness:"fresh"});
  const entry=manifest.files[managed];
  entry.ownershipClass="project-owned";
  expect(installedAssetTrust(manifest,managed)).toBe("project-owned");
  delete manifest.files[managed];
  expect(classifyInstalledAssets(targetDir,manifest).items.find(item=>item.path===managed)?.trust).toBe("untracked");
});

it("MD7-U42: nested diagnostic identifies its own missing installation, without loading its parent", async () => {
  const parent=await fixture();
  const child=path.join(parent.targetDir,"child");
  const selections=defaultSelections();selections.resourceProjection=[];
  const plan=await planInstall({targetDir:child,selections,existingManifest:null});
  const {manifest}=applyInstallPlan({targetDir:child,plan,existingManifest:null});
  for (const relative of Object.keys(manifest.files)) rmSync(path.join(child,relative),{force:true});
  rmSync(path.join(child,".make-docs"),{recursive:true,force:true});
  const {mkdirSync}=await import("node:fs");
  mkdirSync(path.join(child,".make-docs/backup"),{recursive:true});
  writeFileSync(path.join(child,".make-docs/backup/saved.txt"),"Backup evidence only.");
  const {readInstallationStatus}=await import("../src/store/installation-state");
  expect(readInstallationStatus(child)).toMatchObject({status:"ownership-unverified",projectId:manifest.projectId,missingLocalInstallationFiles:true});
  const {classifyCompatibilityState}=await import("../src/compatibility");
  const diagnostic=await classifyCompatibilityState({targetDir:child});
  expect(diagnostic.installation).toMatchObject({projectId:manifest.projectId,projectRoot:child,storeHome:process.env.MAKE_DOCS_HOME});
  expect(diagnostic.installation?.projectId).not.toBe(parent.manifest.projectId);
  expect(diagnostic.installation?.missingLocalInstallationFiles).toBe(true);
  const {callMakeDocsMcpTool}=await import("../src/mcp/tools");
  const mcp=await callMakeDocsMcpTool("setup_compatibility_check",{targetDir:child},{profile:"setup"});
  expect(mcp.result).toMatchObject({installation:{projectId:manifest.projectId,projectRoot:child,missingLocalInstallationFiles:true}});
});

it("MD7-U11/U20 and W36-I8: stale project guards do not spread to reads, Store work, or another project", async () => {
  const {targetDir,manifest}=await fixture();
  const file=path.join(targetDir,"AGENTS.md");
  const old=readFileSync(file,"utf8").replace("# Agent Instructions","# Prior Agent Instructions");
  writeFileSync(file,old);
  const hash=getManifestFileHash("AGENTS.md",old)!;
  manifest.files["AGENTS.md"].hash=hash;
  manifest.routerOwnership!.routers["AGENTS.md"].installedHash=hash;
  manifest.routerOwnership!.routers["AGENTS.md"].expectedSourceHash=hash;
  (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  const {invokeOperation}=await import("../src/operations/registry");
  const {createExecutionContext}=await import("../src/operations/context");
  const context=createExecutionContext({cwd:targetDir,surface:"test",writesAllowed:true});
  for(const operation of ["project.state.status","project.checkpoint.run","setup.store.check"]) await expect(invokeOperation(operation,{targetRoot:targetDir},context)).resolves.toBeDefined();
  const {loadInstalledSystemResourceProvider}=await import("../src/operations/resource/provider");
  const provider=loadInstalledSystemResourceProvider();if(!provider.ok)throw new Error(provider.error.code);
  await expect(invokeOperation("resource.read",{targetRoot:targetDir,uri:provider.value.resources[0].identity.uri},context)).resolves.toBeDefined();
  const other=path.join(root,"other-project");
  const selections=defaultSelections();selections.resourceProjection=[];
  const plan=await planInstall({targetDir:other,selections,existingManifest:null});
  applyInstallPlan({targetDir:other,plan,existingManifest:null});
  await expect(invokeOperation("project.surface.ensure",{targetRoot:other,surface:"assets"},createExecutionContext({cwd:other,surface:"test",writesAllowed:true}))).resolves.toBeDefined();
  expect(classifyInstalledAssets(targetDir,manifest).state).toBe("upgrade-required");
});

it.each(["older","equal"])("MD7-U28/U29/U31: a kept %s router remains the person's file until explicit adoption", async body => {
  const {targetDir,manifest}=await fixture();
  const file=path.join(targetDir,"AGENTS.md");
  const content="User prefix stays.\n"+readFileSync(file,"utf8").replace("# Agent Instructions",body==="older"?"# Prior Agent Instructions":"# Agent Instructions");
  writeFileSync(file,content);
  manifest.files["AGENTS.md"].ownershipClass="project-owned";
  const router=manifest.routerOwnership!.routers["AGENTS.md"];
  router.ownershipClass="project-owned";
  router.adoptionReceipt={receiptId:"fixture-kept",adoptedAt:manifest.updatedAt,priorOwnershipClass:"managed-snapshot",evidenceRefs:["fixture:keep"]};
  const {writeRawStoreLedger}=await import("./store-ledger-fixture");writeRawStoreLedger(targetDir,manifest);
  expect(classifyInstalledAssets(targetDir,manifest).items.find(item=>item.path==="AGENTS.md")).toMatchObject({trust:"project-owned",integrity:"not-checked",freshness:"not-checked",reason:"Kept as your file."});
  const kept=await planInstall({targetDir,selections:manifest.selections,existingManifest:manifest});
  expect(kept.ownershipItems).toContainEqual(expect.objectContaining({path:"AGENTS.md",classification:"project-owned",disposition:null}));
  expect(kept.routerOwnership!.routers["AGENTS.md"]).toEqual(router);
  expect(kept.forceManifestWrite).toBe(false);
  const {findReviewableManagedFileConflicts}=await import("../src/install");
  expect(findReviewableManagedFileConflicts(kept)).toEqual([]);
  expect(findReviewableManagedFileConflicts(kept,{includeKeptOwnership:true})).toContainEqual(expect.objectContaining({relativePath:"AGENTS.md"}));
  const reviewed=await planInstall({targetDir,selections:manifest.selections,existingManifest:manifest,managedFileConflictResolutions:{"AGENTS.md":"overwrite"}});
  expect(reviewed.ownershipItems?.find(item=>item.path==="AGENTS.md")?.priorAdoptionReceipt).toEqual(router.adoptionReceipt);
  expect(reviewed.actions.find(action=>action.relativePath==="AGENTS.md")?.type).toBe(body==="equal"?"noop":"update");
  const applied=applyInstallPlan({targetDir,plan:reviewed,existingManifest:manifest});
  expect(readFileSync(file,"utf8")).toContain("User prefix stays.\n");
  expect(applied.manifest.routerOwnership!.routers["AGENTS.md"]).toMatchObject({ownershipClass:"managed-snapshot",provenanceState:"verified",lifecycleDisposition:"active",adoptionReceipt:null});
  if(body==="older") expect(applied.conflictFiles.some(exported=>readFileSync(exported,"utf8")===content)).toBe(true);
  else expect(applied.conflictFiles).toEqual([]);
  expect(classifyInstalledAssets(targetDir,applied.manifest).state).toBe("compatible");
  const again=await planInstall({targetDir,selections:applied.manifest.selections,existingManifest:applied.manifest});
  expect(again.actions.every(action=>action.type==="noop")).toBe(true);
});

it("MD7-U29(g): contradictory per-path choices refuse as usage errors", async () => {
  const {validateMakeDocsCliArgv}=await import("../src/cli");
  expect(()=>validateMakeDocsCliArgv(["setup","reconfigure","--yes","--conflict-resolution","./AGENTS.md=keep","--conflict-resolution","AGENTS.md=overwrite"])).toThrow("Contradictory conflict resolutions");
  expect(()=>validateMakeDocsCliArgv(["setup","reconfigure","--yes","--conflict-resolution","AGENTS.md=overwrite","--conflict-resolution","AGENTS.md=overwrite"])).not.toThrow();
});

it("MD7-U37: resource inference preserves evidence and refuses unsafe or partial evidence", async () => {
  const {targetDir,manifest}=await fixture();
  const {resolveResourceSelection}=await import("../src/resource-selection");
  const {loadInstalledSystemResourceProvider}=await import("../src/operations/resource/provider");
  const {SYSTEM_RESOURCE_TYPE_DIRECTORIES}=await import("../src/operations/resource/types");
  const {mkdirSync}=await import("node:fs");
  const provider=loadInstalledSystemResourceProvider();if(!provider.ok)throw new Error(provider.error.code);
  delete manifest.selections.resourceProjection;
  const resources=provider.value.resources.filter(resource=>resource.identity.type==="reference");
  for(const resource of resources) {
    const relative=`.make-docs/system/${SYSTEM_RESOURCE_TYPE_DIRECTORIES.reference}/${resource.identity.path}`;
    mkdirSync(path.dirname(path.join(targetDir,relative)),{recursive:true});writeFileSync(path.join(targetDir,relative),resource.readContent());
    manifest.files[relative]={sourceId:`resource:${resource.identity.uri}`,ownershipClass:"managed-projection",hash:resource.digest};
    manifest.resourceProjection!.resources[resource.identity.uri]={uri:resource.identity.uri,managedDestination:relative,ownershipClass:"managed-snapshot",installedDigest:resource.digest,hashAlgorithm:"sha256",lastVerifiedAt:manifest.updatedAt,lifecycleDisposition:"active"};
  }
  expect(resolveResourceSelection({manifest,targetRoot:targetDir})).toMatchObject({types:["reference"],source:"records",removes:false});
  const first=resources[0], record=manifest.resourceProjection!.resources[first.identity.uri], file=path.join(targetDir,record.managedDestination);
  writeFileSync(file,"User body");expect(resolveResourceSelection({manifest,targetRoot:targetDir}).source).toBe("unresolved");
  writeFileSync(file,first.readContent());
  delete manifest.resourceProjection!.resources[first.identity.uri];expect(resolveResourceSelection({manifest,targetRoot:targetDir}).source).toBe("unresolved");
  manifest.resourceProjection!.resources={};expect(resolveResourceSelection({manifest,targetRoot:targetDir})).toMatchObject({types:["reference"],source:"proposed-from-files",removes:false});
  rmSync(file);expect(resolveResourceSelection({manifest,targetRoot:targetDir}).source).toBe("unresolved");
  symlinkSync(path.join(root,"absent"),file);expect(()=>resolveResourceSelection({manifest,targetRoot:targetDir})).toThrow(expect.objectContaining({code:"managed-asset-unsafe",recovery:null}));
});

it("W36-I8: resource ensure and managed-path repair refuse before writes; content-only repair stays unguarded", async () => {
  const {targetDir,manifest}=await fixture();
  const canonicalRoot=(await import("node:fs")).realpathSync(targetDir);
  const file=path.join(targetDir,"AGENTS.md"), old=readFileSync(file,"utf8").replace("# Agent Instructions","# Prior instructions");
  writeFileSync(file,old);const hash=getManifestFileHash("AGENTS.md",old)!;manifest.files["AGENTS.md"].hash=hash;manifest.routerOwnership!.routers["AGENTS.md"].installedHash=hash;manifest.routerOwnership!.routers["AGENTS.md"].expectedSourceHash=hash;
  writeFileSync(path.join(targetDir,"docs/managed.txt"),`[Local](${canonicalRoot}/README.md)\n`);
  manifest.files["docs/managed.txt"]={sourceId:"file:docs/managed.txt",ownershipClass:"managed-snapshot",hash:getManifestFileHash("docs/managed.txt",readFileSync(path.join(targetDir,"docs/managed.txt"),"utf8"))!};
  (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  const {invokeOperation}=await import("../src/operations/registry"),{createExecutionContext}=await import("../src/operations/context");
  const context=createExecutionContext({cwd:targetDir,surface:"test",writesAllowed:true,approvals:["resource-projection-write"]});
  await expect(invokeOperation("resource.ensure",{targetRoot:targetDir,uri:"make-docs://system/reference/lifecycle.md"},context)).rejects.toMatchObject({code:"upgrade-required"});
  const {repairProjectPathHygiene}=await import("../src/path-hygiene");
  writeFileSync(file,old+`\n[Local](${canonicalRoot}/README.md)\n`);
  expect(()=>repairProjectPathHygiene({projectRoot:targetDir,scope:"managed",apply:true})).toThrow(expect.objectContaining({code:"upgrade-required"}));
  const user=path.join(targetDir,"README.md");writeFileSync(user,`[Local](${canonicalRoot}/user.txt)\n`);
  expect(repairProjectPathHygiene({projectRoot:targetDir,scope:"content",paths:["README.md"],apply:true}).changedFiles).toEqual(["README.md"]);
});

it("W36-I9: a prepared layout retains its byte proof across an independently repaired router", async () => {
  const {targetDir,manifest}=await fixture();
  const {mkdirSync}=await import("node:fs");mkdirSync(path.join(targetDir,"docs/artifacts"),{recursive:true});writeFileSync(path.join(targetDir,"docs/artifacts/note.md"),"User note.\n");
  const file=path.join(targetDir,"AGENTS.md"), current=readFileSync(file,"utf8"), suffix="\n[Note](docs/artifacts/note.md)\n";
  const old=current.replace("# Agent Instructions","# Prior instructions");writeFileSync(file,old+suffix);
  const hash=getManifestFileHash("AGENTS.md",old)!;manifest.files["AGENTS.md"].hash=hash;Object.assign(manifest.routerOwnership!.routers["AGENTS.md"],{installedHash:hash,expectedSourceHash:hash});
  const {writeRawStoreLedger}=await import("./store-ledger-fixture");writeRawStoreLedger(targetDir,manifest);
  const {previewProjectLayout}=await import("../src/layout-plan"),{prepareProjectLayout,applyProjectLayout}=await import("../src/store/layout-state");
  const preview=previewProjectLayout(targetDir);expect(preview.blockers).toEqual([]);
  const prepared=prepareProjectLayout(targetDir,preview.digest,"cli");
  expect(()=>applyProjectLayout(targetDir,prepared.operationId,"apply")).toThrow(expect.objectContaining({code:"upgrade-required"}));
  // EB1 boundary injection: a separately authorized repair changed the router.
  writeFileSync(file,current+suffix);const repairedHash=getManifestFileHash("AGENTS.md",current)!;manifest.files["AGENTS.md"].hash=repairedHash;Object.assign(manifest.routerOwnership!.routers["AGENTS.md"],{installedHash:repairedHash,expectedSourceHash:repairedHash});writeRawStoreLedger(targetDir,manifest);
  expect(()=>applyProjectLayout(targetDir,prepared.operationId,"apply")).toThrow(/changed files|differs|snapshot/i);
  expect(readFileSync(path.join(targetDir,"docs/artifacts/note.md"),"utf8")).toBe("User note.\n");
  // Retire the injected old snapshot, then exercise the ordinary fresh prepare.
  const {withInstallationDatabase}=await import("../src/store/installation-state");
  withInstallationDatabase(targetDir,db=>db.prepare("UPDATE installation_operations SET status='rolled-back' WHERE operation_id=?").run(prepared.operationId));
  const fresh=previewProjectLayout(targetDir), next=prepareProjectLayout(targetDir,fresh.digest,"cli");
  expect(applyProjectLayout(targetDir,next.operationId,"apply")).toMatchObject({status:"completed"});
  expect(readFileSync(path.join(targetDir,"docs/assets/project/note.md"),"utf8")).toBe("User note.\n");
});

it("MD7-U32(d-f): status and setup review qualify saved candidates independently of the committed ledger", async () => {
  const {targetDir,manifest}=await fixture();
  const state=await import("../src/store/installation-state"),{writeRawStoreLedger}=await import("./store-ledger-fixture");
  expect(()=>state.withInstallationOperation(targetDir,"fixture.pending",()=>{state.sealInstallationOperation(targetDir);throw new Error("fixture stop");})).toThrow("fixture stop");
  const id=state.withInstallationDatabase(targetDir,db=>{
    const op=db.prepare("SELECT operation_id FROM installation_operations WHERE status='failed'").get() as {operation_id:string};
    db.prepare("UPDATE installation_operations SET before_ledger=?,after_ledger=?,plan_complete=1 WHERE operation_id=?").run(JSON.stringify(manifest),JSON.stringify(manifest),op.operation_id);return op.operation_id;
  });
  const bad=structuredClone(manifest);bad.routerOwnership!.routers["AGENTS.md"].installedHash="f".repeat(64);writeRawStoreLedger(targetDir,bad);
  const priorExecutable = process.argv[1];
  process.argv[1] = "/cache/_npx/fixture/node_modules/@brucewaynedecoy/make-docs/dist/index.js";
  try { expect(state.readInstallationStatus(targetDir).nextAction).toContain('npx "@brucewaynedecoy/make-docs@'); }
  finally { process.argv[1] = priorExecutable; }
  expect(state.readInstallationStatus(targetDir)).toMatchObject({status:"recovery-required",pendingOperation:{operation_id:id,operation:"fixture.pending",planComplete:true}});
  const {prepareSetupProjectRecoveryReview}=await import("../src/setup-project-recovery");
  expect(prepareSetupProjectRecoveryReview(targetDir)).toMatchObject({recommendation:"resume",choices:[{mode:"resume",available:true},{mode:"restore",available:true}]});
  writeRawStoreLedger(targetDir,manifest);
  state.withInstallationDatabase(targetDir,db=>db.prepare("UPDATE installation_operations SET after_ledger=? WHERE operation_id=?").run(JSON.stringify(bad),id));
  expect(prepareSetupProjectRecoveryReview(targetDir)).toMatchObject({recommendation:"restore",choices:[{mode:"resume",available:false},{mode:"restore",available:true}]});
  state.withInstallationDatabase(targetDir,db=>db.prepare("UPDATE installation_operations SET before_ledger=? WHERE operation_id=?").run(JSON.stringify(bad),id));
  expect(state.readInstallationStatus(targetDir)).toMatchObject({status:"ledger-invalid",recovery:null,ledgerDefect:{rule:expect.any(String),recordPath:expect.any(String)}});
  expect(prepareSetupProjectRecoveryReview(targetDir)).toBeNull();
});

it.each(["keep","overwrite"] as const)("MD7-U31: machine partial preserves the truthful %s ownership outcome", async disposition => {
  const {targetDir,manifest}=await fixture();
  manifest.routerOwnership!.routers["AGENTS.md"].provenanceState="incomplete";
  (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  const machine=await import("../src/setup-system"), original=machine.applyPreparedSystemSetup;
  const partial=vi.spyOn(machine,"applyPreparedSystemSetup").mockImplementation(async prepared=>({...await original(prepared),status:"partial",projectMayProceed:true,mutationState:"partial",blocked:[{harness:"codex",reason:"Fixture unfinished machine work.",nextAction:"Review the fixture machine work."}],nextAction:"Review the fixture machine work."}));
  let text="";const output=vi.spyOn(process.stdout,"write").mockImplementation(chunk=>{text+=String(chunk);return true;});
  try {
    const {runCli}=await import("../src/cli");
    await runCli(["setup","reconfigure","--yes","--target",targetDir,"--project-resources","none","--codex-method","none","--claude-code-method","none","--github-copilot-method","none","--conflict-resolution",`AGENTS.md=${disposition}`,"--json"]);
    const result=JSON.parse(text.trim().split("\n").find(line=>line.startsWith("{"))!);
    expect(result.status).toBe("partial");expect(result.nextAction).toContain("fixture machine work");
    const item=result.ownershipItems.find((entry:{path:string})=>entry.path==="AGENTS.md");
    expect(item.disposition).toBe(disposition);expect(item.outcome).toMatch(disposition==="keep"?/guarded commands still refuse/:/Adopt a new managed baseline/);
    const {loadManifest}=await import("../src/manifest");
    expect(classifyInstalledAssets(targetDir,loadManifest(targetDir)!).state).toBe(disposition==="keep"?"conflict":"compatible");
  } finally {output.mockRestore();partial.mockRestore();process.exitCode=0;}
});

it("MD7-U37: physical resource evidence is a read-only proposal and never an implicit selection or refresh", async () => {
  const {targetDir,manifest}=await fixture(true);
  const relative=".make-docs/system/references/lifecycle.md", file=path.join(targetDir,relative);
  const older=readFileSync(file,"utf8")+"\nRecorded older resource body.\n";writeFileSync(file,older);
  const hash=getManifestFileHash(relative,older)!;manifest.files[relative].hash=hash;manifest.files[relative].systemAsset!.expectedHashes=[hash];manifest.systemAssetMaterialization.assets[relative].expectedHashes=[hash];
  (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  const {statSync}=await import("node:fs"), before=statSync(file).mtimeMs;
  const plan=await planInstall({targetDir,selections:manifest.selections,existingManifest:manifest});
  expect(plan.resourcesSource).toBe("proposed-from-files");expect(plan.profile.selections.resourceProjection).toBeUndefined();
  expect(plan.resourceProposal).toMatchObject({nextAction:expect.stringContaining("--project-resources")});
  expect(plan.actions.find(action=>action.relativePath===relative)).toMatchObject({type:"noop",reason:expect.stringContaining("Keep this body")});
  expect(plan.actions.some(action=>action.type==="remove-managed")).toBe(false);
  const {callMakeDocsMcpTool}=await import("../src/mcp/tools");
  const diagnostic=await callMakeDocsMcpTool("setup_plan",{targetDir,methods:{codex:"none","claude-code":"none","github-copilot":"none"}},{profile:"setup"});
  expect(diagnostic.result).toMatchObject({resourcesSource:"proposed-from-files",resourceProposal:{nextAction:expect.stringContaining("--project-resources")},writesFiles:false});
  expect(readFileSync(file,"utf8")).toBe(older);expect(statSync(file).mtimeMs).toBe(before);
  const result=applyInstallPlan({targetDir,plan,existingManifest:manifest});
  expect(result.manifest.selections.resourceProjection).toBeUndefined();expect(readFileSync(file,"utf8")).toBe(older);expect(statSync(file).mtimeMs).toBe(before);
  expect(classifyInstalledAssets(targetDir,result.manifest).state).toBe("upgrade-required");
});

it("W36-I13: an untracked global Skill output is a conflict within the home boundary", async () => {
  const {targetDir,manifest}=await fixture();
  const {platform}=await import("../src/platform"),{mkdirSync}=await import("node:fs");
  const file=path.join(platform.userHome(),".agents/skills/untracked/SKILL.md");
  mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file,"User Skill body.\n");
  manifest.skillFiles.push(file);
  const result=classifyInstalledAssets(targetDir,manifest);
  expect(result.state).toBe("conflict");
  expect(result.items.find(item=>item.path===file)).toMatchObject({trust:"untracked",integrity:"not-checked",freshness:"not-checked",missingProof:["file-record"]});
  const outside=path.join(root,"outside-home.md");writeFileSync(outside,"Outside the allowed home boundary.\n");manifest.skillFiles.push(outside);
  expect(classifyInstalledAssets(targetDir,manifest).items.find(item=>item.path===outside)?.integrity).toBe("unsafe");
});

it("review: kept conflicts name the path and guarded refusal in the completed result", async () => {
  const {targetDir}=await fixture();
  const file=path.join(targetDir,"AGENTS.md");writeFileSync(file,readFileSync(file,"utf8").replace("# Agent Instructions","# My Instructions"));
  const {assertInstalledAssetsCompatible}=await import("../src/operations/installed-assets");
  expect(()=>assertInstalledAssetsCompatible(targetDir)).toThrow("--conflict-resolution <path>=keep");
  let text="";const output=vi.spyOn(process.stdout,"write").mockImplementation(chunk=>{text+=String(chunk);return true;});
  try {
    const {runCli}=await import("../src/cli");
    await runCli(["setup","reconfigure","--yes","--target",targetDir,"--project-resources","none","--codex-method","none","--claude-code-method","none","--github-copilot-method","none","--conflict-resolution","AGENTS.md=keep","--json"]);
    const result=JSON.parse(text.trim().split("\n").find(line=>line.startsWith("{"))!);
    expect(result.status).toBe("complete");expect(result.nextAction).toContain("AGENTS.md is kept unchanged");expect(result.nextAction).toContain("Guarded commands still refuse");
  } finally {output.mockRestore();process.exitCode=0;}
});
