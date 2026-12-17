import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { afterEach, expect, it, vi } from "vitest";
import { applyInstallPlan, planInstall } from "../src/install";
import { defaultSelections } from "../src/profile";
import { withInstallationDatabase } from "../src/store/installation-state";
import { createExecutionContext } from "../src/operations/context";
import { invokeOperation } from "../src/operations/registry";
import { callMakeDocsMcpTool } from "../src/mcp/tools";
import { SYSTEM_RESOURCE_ENSURE_APPROVAL } from "../src/operations/resource/types";

let root: string;
afterEach(() => { vi.unstubAllEnvs(); if(root) rmSync(root,{recursive:true,force:true}); });
it("MD7-U23: a synthetic newer journal keeps the existing Store refusal ahead of classification", async () => {
  root=mkdtempSync(path.join(os.tmpdir(),"make-docs-w36-p4-newer-"));
  const project=path.join(root,"project"), store=path.join(root,"store");
  for(const [name,directory] of Object.entries({HOME:"home",USERPROFILE:"home",MAKE_DOCS_HOME:"store",CODEX_HOME:"codex",CLAUDE_CONFIG_DIR:"claude",COPILOT_HOME:"copilot",XDG_CONFIG_HOME:"config"})) vi.stubEnv(name,path.join(root,directory));
  const selections=defaultSelections();selections.resourceProjection=[];
  const plan=await planInstall({targetDir:project,selections,existingManifest:null});
  applyInstallPlan({targetDir:project,plan,existingManifest:null});
  // Add only a journal marker for a future version; create no future-schema tables.
  const newer = withInstallationDatabase(project, db => {
    const version = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version + 1;
    db.prepare("INSERT INTO store_schema_journal VALUES (?, 'Synthetic newer journal', '2026-12-09T00:00:00.000Z')").run(version);
    db.exec(`PRAGMA user_version=${version}`);
    return version;
  });
  const before=readFileSync(path.join(store,"store.db"));
  const context=createExecutionContext({cwd:project,surface:"test",writesAllowed:true,approvals:[SYSTEM_RESOURCE_ENSURE_APPROVAL]});
  for(const [operation,input] of [["project.surface.ensure",{surface:"assets",targetRoot:project}],["resource.ensure",{uri:"make-docs://system/reference/lifecycle.md",targetRoot:project}]] as const) {
    await expect(invokeOperation(operation,input,context)).rejects.toMatchObject({code:expect.stringMatching(/^store-/)});
    expect(readFileSync(path.join(store,"store.db"))).toEqual(before);
  }
  const status=await invokeOperation("project.state.status",{targetRoot:project},context);
  expect(status.value).toMatchObject({status:expect.stringMatching(/^store-/),storeAvailable:false});
  expect(JSON.stringify(status.value)).toMatch(new RegExp(`newer|schema ${newer}|version ${newer}`));
  expect(readFileSync(path.join(store,"store.db"))).toEqual(before);
  await expect(callMakeDocsMcpTool("setup_compatibility_check",{targetDir:project},{profile:"setup"})).rejects.toMatchObject({code:"store-unavailable"});
  const require=createRequire(import.meta.url);
  const child=spawnSync(process.execPath,["--import",require.resolve("tsx"),path.resolve("src/index.ts"),"setup","reconfigure","--yes","--codex-method","none","--claude-code-method","none","--target",project,"--json"],{env:process.env,cwd:project,encoding:"utf8",timeout:60000});
  expect(child.error).toBeUndefined();
  expect(child.stdout+child.stderr).toMatch(new RegExp(`newer|version ${newer}`));
  expect(child.stdout+child.stderr).not.toContain("upgrade-required");
  expect(readFileSync(path.join(store,"store.db"))).toEqual(before);
});
