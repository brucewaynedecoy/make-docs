import { mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { planInstall, applyInstallPlan } from "../src/install";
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

it("separates an intact stale router from an edited router, including edited-to-current", async () => {
  const { targetDir, manifest } = await fixture();
  expect(classifyInstalledAssets(targetDir, manifest).state).toBe("compatible");
  const file = path.join(targetDir, "AGENTS.md");
  const current = readFileSync(file, "utf8");
  const older = current.replace("# Agent Instructions", "# Prior Agent Instructions");
  expect(older).not.toBe(current);
  writeFileSync(file, older);
  const hash = getManifestFileHash("AGENTS.md", older)!;
  manifest.files["AGENTS.md"].hash = hash;
  manifest.routerOwnership!.routers["AGENTS.md"].installedHash = hash;
  let result = classifyInstalledAssets(targetDir, manifest);
  expect(result.state).toBe("upgrade-required");
  expect(result.items.find(item => item.path === "AGENTS.md")).toMatchObject({ trust: "trusted", integrity: "intact", freshness: "stale", recordedSourceVersion: "unknown" });
  writeFileSync(file, current);
  result = classifyInstalledAssets(targetDir, manifest);
  expect(result.state).toBe("conflict");
  expect(result.items.find(item => item.path === "AGENTS.md")).toMatchObject({ integrity: "edited", freshness: "not-checked" });
});
it("does not turn equal bytes into trusted ownership", async () => {
  const { targetDir, manifest } = await fixture();
  manifest.routerOwnership!.routers["AGENTS.md"].provenanceState = "incomplete";
  expect(installedAssetTrust(manifest, "AGENTS.md")).toBe("untrusted");
  expect(classifyInstalledAssets(targetDir, manifest).state).toBe("conflict");
});
it("never reads a symlink target", async () => {
  const { targetDir, manifest } = await fixture();
  rmSync(path.join(targetDir, "AGENTS.md"));
  symlinkSync(path.join(root, "absent"), path.join(targetDir, "AGENTS.md"));
  expect(classifyInstalledAssets(targetDir, manifest).items.find(item => item.path === "AGENTS.md")).toMatchObject({ integrity: "unsafe", freshness: "not-checked" });
});

it.each(["incomplete", "ambiguous", "contradictory", "preserved-export", "superseded-managed", "conflict"])("MD7-U28/U29/U31: %s remains protected until an explicit per-path adoption", async state => {
  const { targetDir, manifest } = await fixture();
  manifest.packageVersion="2.0.0";
  for(const record of Object.values(manifest.routerOwnership!.routers)) {record.sourceVersion="2.0.0";record.sourceImmutableRef=`package:${manifest.packageName}@2.0.0`;}
  const entry = manifest.routerOwnership!.routers["AGENTS.md"];
  if (["incomplete", "ambiguous", "contradictory"].includes(state)) entry.provenanceState = state as typeof entry.provenanceState;
  else entry.lifecycleDisposition = state as typeof entry.lifecycleDisposition;
  if (state === "ambiguous" || state === "contradictory") entry.competingClaims = ["one", "two"].map(id => ({sourcePackage: manifest.packageName, sourceVersion: manifest.packageVersion, sourceImmutableRef: `fixture:${id}`, evidenceRefs: [`fixture:${id}`]}));
  const { writeRawStoreLedger, readRawStoreLedger } = await import("./store-ledger-fixture");
  writeRawStoreLedger(targetDir, manifest);
  const before = readRawStoreLedger(targetDir);
  const args = { targetDir, selections: manifest.selections, existingManifest: manifest, operation: "setup.reconfigure" as const };
  const unresolved = await planInstall(args);
  expect(unresolved.ownershipItems).toContainEqual(expect.objectContaining({path: "AGENTS.md", classification: "untrusted", disposition: null}));
  expect(() => applyInstallPlan({...args, plan: unresolved})).toThrow(/Ownership needs/);
  expect(readRawStoreLedger(targetDir)).toBe(before);
  const kept = await planInstall({...args, managedFileConflictResolutions: {"AGENTS.md": "skip"}});
  applyInstallPlan({...args, plan: kept});
  const { loadManifest } = await import("../src/manifest");
  const afterKeep = loadManifest(targetDir)!;
  const currentVersion = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
  expect(afterKeep.packageVersion).toBe(currentVersion);
  expect(afterKeep.routerOwnership!.routers["AGENTS.md"]).toMatchObject({installedHash: entry.installedHash, expectedSourceHash: entry.expectedSourceHash, provenanceState: entry.provenanceState, lifecycleDisposition: entry.lifecycleDisposition});
  expect(classifyInstalledAssets(targetDir, afterKeep).state).toBe("conflict");
  const adopted = await planInstall({...args, existingManifest: afterKeep, managedFileConflictResolutions: {"AGENTS.md": "overwrite"}});
  expect(adopted.actions.find(action => action.relativePath === "AGENTS.md")?.type).toBe("noop");
  applyInstallPlan({...args, existingManifest: afterKeep, plan: adopted});
  expect(classifyInstalledAssets(targetDir, loadManifest(targetDir)!).state).toBe("compatible");
});

it.each(["stale", "edited", "malformed", "missing", "unsafe", "other-edited", "system-asset-edited", "system-asset-stale", "system-asset-untrusted", "skill-missing", "skill-edited", "skill-unsafe", "skill-untracked", "ledger-invalid"])("MD7-U6/U8/U9/U10/U12/U25: %s refusal matches across CLI and MCP transport", async variant => {
  const { targetDir, manifest } = await fixture(["system-asset-stale","system-asset-untrusted"].includes(variant));
  const { prepareGenericMcpSetup, applyGenericMcpSetup } = await import("../src/generic-mcp-setup");
  const { verifyMakeDocsExecutable } = await import("../src/harness-access");
  const { appendFileSync } = await import("node:fs");
  const generic = prepareGenericMcpSetup({clientLabel: "w36-p4-proof", storeRoot: process.env.MAKE_DOCS_HOME!, executable: verifyMakeDocsExecutable({executablePath: path.resolve("dist/index.js")})});
  const connection = (generic.configuration as {mcpServers: {"make-docs": {env: Record<string,string>}}}).mcpServers["make-docs"].env;
  applyGenericMcpSetup(generic);
  appendFileSync(path.join(targetDir, ".make-docs/config.yaml"), `\nharnessIntegrations:\n  - harness: ${generic.harnessId}\n    mode: narrow\n    method: mcp\n    accessCeiling: {store: write, project: write, hostConfig: none}\n`);
  const {mkdirSync,realpathSync}=await import("node:fs");
  mkdirSync(path.join(targetDir,"docs/artifacts"),{recursive:true});writeFileSync(path.join(targetDir,"docs/artifacts/fixture.md"),"User content.\n");
  const managed="docs/managed.txt", managedContent=`[Local](${realpathSync(targetDir)}/user.txt)\n`;
  writeFileSync(path.join(targetDir,managed),managedContent);manifest.files[managed]={sourceId:"file:docs/managed.txt",ownershipClass:"managed-snapshot",hash:getManifestFileHash(managed,managedContent)!};
  (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  const {previewProjectLayout}=await import("../src/layout-plan"),{prepareProjectLayout}=await import("../src/store/layout-state");
  const layout=previewProjectLayout(targetDir), preparedLayout=prepareProjectLayout(targetDir,layout.digest,"cli");
  const file = path.join(targetDir, "AGENTS.md");
  const current = readFileSync(file, "utf8");
  if (variant === "stale" || variant === "edited") writeFileSync(file, current.replace("# Agent Instructions", "# Prior Agent Instructions"));
  if (variant === "stale") {
    const hash = getManifestFileHash("AGENTS.md", readFileSync(file,"utf8"))!;
    manifest.files["AGENTS.md"].hash = hash;
    manifest.routerOwnership!.routers["AGENTS.md"].installedHash = hash;
    manifest.routerOwnership!.routers["AGENTS.md"].expectedSourceHash = hash;
    (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir, manifest);
  }
  if (variant === "malformed") writeFileSync(file, current.replace("<!-- make-docs:end -->", ""));
  if (variant === "missing" || variant === "unsafe") rmSync(file);
  if (variant === "unsafe") symlinkSync(path.join(root, "not-present"), file);
  if (variant === "other-edited" || variant === "system-asset-edited") {
    const other = ".make-docs/fixture.txt";
    const hash = (await import("../src/utils")).hashText("recorded baseline");
    writeFileSync(path.join(targetDir, other), "edited managed file");
    manifest.files[other] = {sourceId: `file:${other}`, ownershipClass: "managed-snapshot", hash};
    if (variant === "system-asset-edited") manifest.files[other].systemAsset = {materializationMode: "full-snapshot", hashAlgorithm: "sha256", expectedHashes: [hash], logicalAssetId: other, localPath: other, materializationClass: "always-local-bootstrap", offlineExpectation: "local", recoveryGuidance: "Review setup.", selectionTrigger: "local-bootstrap"};
    (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir, manifest);
  }
  if (variant === "system-asset-stale" || variant === "system-asset-untrusted") {
    const other=".make-docs/system-resources.catalog.json", entry=manifest.files[other];
    if(variant==="system-asset-stale") {const content=readFileSync(path.join(targetDir,other),"utf8")+"\n";writeFileSync(path.join(targetDir,other),content);entry.hash=getManifestFileHash(other,content)!;entry.systemAsset!.expectedHashes=[entry.hash];}
    else entry.systemAsset!.expectedHashes=["f".repeat(64)];
    (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  }
  if(variant.startsWith("skill-")) {
    const {mkdirSync}=await import("node:fs"), {hashText}=await import("../src/utils");
    const relative=".agents/skills/fixture/SKILL.md";mkdirSync(path.dirname(path.join(targetDir,relative)),{recursive:true});
    if(variant!=="skill-missing")writeFileSync(path.join(targetDir,relative),variant==="skill-edited"?"edited skill":"fixture skill");
    manifest.skillFiles.push(relative);
    if(variant!=="skill-untracked")manifest.files[relative]={sourceId:"skill:fixture",ownershipClass:"selected-skill",hash:hashText("fixture skill")};
    if(variant==="skill-unsafe") {rmSync(path.join(targetDir,".agents/skills/fixture"),{recursive:true});symlinkSync(path.join(root,"absent-payload"),path.join(targetDir,".agents/skills/fixture"));}
    (await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);
  }
  if(variant==="ledger-invalid") {manifest.routerOwnership!.routers["AGENTS.md"].installedHash="f".repeat(64);(await import("./store-ledger-fixture")).writeRawStoreLedger(targetDir,manifest);}
  const {withInstallationDatabase}=await import("../src/store/installation-state");
  const {readdirSync,lstatSync}=await import("node:fs");
  const frozen=()=>{
    const files:unknown[]=[];const visit=(directory:string)=>{for(const entry of readdirSync(directory,{withFileTypes:true})){const full=path.join(directory,entry.name),stat=lstatSync(full);if(entry.isDirectory())visit(full);else files.push([path.relative(targetDir,full),stat.mtimeMs,stat.isFile()?readFileSync(full).toString("base64"):"link"]);}};visit(targetDir);
    const rows=withInstallationDatabase(targetDir,db=>(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {name:string}[]).map(({name})=>[name,db.prepare(`SELECT * FROM "${name.replaceAll('"','""')}"`).all().map(row=>JSON.stringify(row)).sort()]),{readOnly:true});
    const locks=["installation-bootstrap.lock","global-assets.lock","installation-lease-recovery.lock","removal.lock"].map(name=>{try{return[name,readFileSync(path.join(process.env.MAKE_DOCS_HOME!,name)).toString("base64")];}catch{return[name,null];}});
    return {files,rows,locks};
  };
  const frozenBefore=frozen();
  const { spawnSync } = await import("node:child_process");
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const env = Object.fromEntries(Object.entries({...process.env, ...connection}).filter((entry):entry is [string,string] => entry[1] !== undefined));
  const source = path.resolve("src/index.ts");
  const args = process.env.MAKE_DOCS_P4_TEST_CLI ? [process.env.MAKE_DOCS_P4_TEST_CLI] : ["--import", require.resolve("tsx"), source];
  const cli = spawnSync(process.execPath, [...args, "project", "surface", "ensure", "assets", "--target-root", targetDir, "--json"], {env, cwd: targetDir, encoding: "utf8", timeout: 60000});
  expect(cli.error).toBeUndefined();
  const cliText = (cli.stdout || cli.stderr).split("\n").find(line => line.startsWith("{"));
  expect(cliText, cli.stderr).toBeDefined();
  const refused = JSON.parse(cliText!);
  captureAcceptance(`${variant} CLI refusal`, refused);
  expect(refused.code).toBe(variant === "ledger-invalid" ? "ledger-invalid" : ["stale","system-asset-stale"].includes(variant) ? "upgrade-required" : ["unsafe","skill-unsafe"].includes(variant) ? "managed-asset-unsafe" : "managed-asset-conflict");
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");
  const client = new Client({name: "w36-p4-proof", version: "1"}, {capabilities: {}});
  const transport = new StdioClientTransport({command: process.execPath, args: [...args, "mcp", "--profile", "setup"], env, cwd: targetDir, stderr: "pipe"});
  await client.connect(transport);
  try {
    const result = await client.callTool({name: "project_surface_ensure", arguments: {targetRoot: targetDir, surface: "assets", allowWrite: true}});
    expect(result.isError).toBe(true);
    const text = (result.content as {type: string; text?: string}[]).find(block => block.type === "text")!.text!;
    const mcp = JSON.parse(text);
    captureAcceptance(`${variant} MCP refusal`, mcp);
    expect(mcp.code).toBe(refused.code);
    expect(mcp.compatibility).toEqual(refused.compatibility);
    expect(mcp.recovery).toEqual(refused.recovery);
    expect(frozen()).toEqual(frozenBefore);
    for(const [argv,name,input] of [
      [["resource","ensure","make-docs://system/reference/lifecycle.md","--target",targetDir,"--allow-write","--approve","resource-projection-write"],"resource_ensure",{targetRoot:targetDir,uri:"make-docs://system/reference/lifecycle.md",approvals:["resource-projection-write"],allowWrite:true}],
      [["project","layout","apply",preparedLayout.operationId,"--target-root",targetDir,"--json"],"project_layout_apply",{targetRoot:targetDir,operationId:preparedLayout.operationId,allowWrite:true}],
      [["project","paths","repair","--scope","content","--path",managed,"--apply","--target-root",targetDir,"--format","json"],"project_paths_repair",{targetRoot:targetDir,scope:"content",paths:[managed],apply:true,allowWrite:true}],
    ] as const) {
      const result=spawnSync(process.execPath,[...args,...argv],{env,cwd:targetDir,encoding:"utf8",timeout:60000});expect(result.error).toBeUndefined();
      expect(result.stdout+result.stderr).toContain(`"code":"${refused.code}"`);
      const tool=await client.callTool({name,arguments:input});expect(tool.isError).toBe(true);
      const value=JSON.parse((tool.content as {type:string;text?:string}[]).find(block=>block.type==="text")!.text!);
      expect(value.code).toBe(refused.code);expect(value.compatibility).toEqual(refused.compatibility);expect(value.recovery).toEqual(JSON.parse((result.stdout+result.stderr).split("\n").find(line=>line.startsWith("{"))!).recovery);
      expect(readFileSync(path.join(targetDir,managed),"utf8")).toBe(managedContent);
      expect(frozen()).toEqual(frozenBefore);
    }
    const {callMakeDocsMcpTool}=await import("../src/mcp/tools");
    const diagnostic=variant==="ledger-invalid"?null:await callMakeDocsMcpTool("setup_compatibility_check",{targetDir},{profile:"setup"});
    if(variant==="ledger-invalid") await expect(callMakeDocsMcpTool("setup_compatibility_check",{targetDir},{profile:"setup"})).rejects.toMatchObject({code:"ledger-invalid",recovery:null});
    const {invokeOperation}=await import("../src/operations/registry"),{createExecutionContext}=await import("../src/operations/context");
    const status=await invokeOperation("project.state.status",{targetRoot:targetDir},createExecutionContext({cwd:targetDir,surface:"test",writesAllowed:false}));
    if(diagnostic) expect((diagnostic.result as {installedAssets:unknown}).installedAssets).toEqual((status.value as {installedAssets:unknown}).installedAssets);
    else expect(status.value).toMatchObject({ledgerDefect:{rule:expect.any(String)}});
  } finally { await client.close(); }
});
