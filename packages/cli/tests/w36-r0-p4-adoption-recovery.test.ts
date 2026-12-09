import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
const fault=vi.hoisted(()=>({target:""}));
vi.mock("node:fs",async original=>{
  const actual=await original<typeof import("node:fs")>();
  return {...actual,writeFileSync:(...args:Parameters<typeof actual.writeFileSync>)=>{
    actual.writeFileSync(...args);
    if(args[0]===fault.target){fault.target="";throw new Error("Fixture fault after file write before ledger publish");}
  }};
});
import { applyInstallPlan, planInstall } from "../src/install";
import { defaultSelections } from "../src/profile";
import { getManifestFileHash, loadManifest } from "../src/manifest";
import { readInstallationStatus, recoverInstallationOperation } from "../src/store/installation-state";
import { writeRawStoreLedger } from "./store-ledger-fixture";
import { classifyInstalledAssets } from "../src/operations/installed-assets";
let root:string;
afterEach(()=>{fault.target="";vi.unstubAllEnvs();if(root)rmSync(root,{recursive:true,force:true});});
it("MD7-U40: a fault after adoption writes recover to one coherent managed pair",async()=>{
  root=mkdtempSync(path.join(os.tmpdir(),"make-docs-w36-p4-fault-"));
  for(const [name,directory]of Object.entries({HOME:"home",USERPROFILE:"home",MAKE_DOCS_HOME:"store",CODEX_HOME:"codex",CLAUDE_CONFIG_DIR:"claude",COPILOT_HOME:"copilot",XDG_CONFIG_HOME:"config"}))vi.stubEnv(name,path.join(root,directory));
  const targetDir=path.join(root,"project"),selections=defaultSelections();selections.resourceProjection=[];
  const initial=await planInstall({targetDir,selections,existingManifest:null});
  const {manifest}=applyInstallPlan({targetDir,plan:initial,existingManifest:null});
  const file=path.join(targetDir,"AGENTS.md");
  const old="User text stays.\n"+readFileSync(file,"utf8").replace("# Agent Instructions","# Prior instructions");
  writeFileSync(file,old);
  const hash=getManifestFileHash("AGENTS.md",old)!;
  manifest.files["AGENTS.md"].hash=hash;manifest.files["AGENTS.md"].ownershipClass="project-owned";
  Object.assign(manifest.routerOwnership!.routers["AGENTS.md"],{ownershipClass:"project-owned",installedHash:hash,adoptionReceipt:{receiptId:"fixture-kept",adoptedAt:manifest.updatedAt,priorOwnershipClass:"managed-snapshot",evidenceRefs:["fixture:keep"]}});
  writeRawStoreLedger(targetDir,manifest);
  const plan=await planInstall({targetDir,selections,existingManifest:manifest,managedFileConflictResolutions:{"AGENTS.md":"overwrite"}});
  fault.target=file;
  expect(()=>applyInstallPlan({targetDir,plan,existingManifest:manifest})).toThrow("Fixture fault");
  const status=readInstallationStatus(targetDir) as {status:string;pendingOperation?:{candidates:unknown[];operation_id:string}};
  expect(status.status).toBe("recovery-required");
  if(!("pendingOperation"in status)||!status.pendingOperation)throw new Error("Missing recovery record");
  expect(status.pendingOperation.candidates).toContainEqual(expect.objectContaining({mode:"resume",ledger:"valid"}));
  const id=status.pendingOperation.operation_id;
  expect(recoverInstallationOperation(targetDir,id,"resume",true)).toMatchObject({status:"ready"});
  expect(recoverInstallationOperation(targetDir,id,"resume",false)).toMatchObject({status:"completed"});
  const repaired=loadManifest(targetDir)!;
  expect(repaired.files["AGENTS.md"].hash).toBe(getManifestFileHash("AGENTS.md",readFileSync(file,"utf8")));
  expect(repaired.routerOwnership!.routers["AGENTS.md"]).toMatchObject({installedHash:repaired.files["AGENTS.md"].hash,ownershipClass:"managed-snapshot",provenanceState:"verified",lifecycleDisposition:"active",adoptionReceipt:null});
  expect(readFileSync(file,"utf8")).toContain("User text stays.\n");
  expect(classifyInstalledAssets(targetDir,repaired).state).toBe("compatible");
});
