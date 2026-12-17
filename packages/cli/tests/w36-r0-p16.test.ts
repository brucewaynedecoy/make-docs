import {parseDocument} from 'yaml';
import {randomUUID} from 'node:crypto';
import {platform} from '../src/platform';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {withInstallationOperation,withInstallationDatabase,previewInstallationCheckoutMove,readInstallationStatus,readProjectRegisterList,validateMachineStoreRoot} from '../src/store/installation-state';
import {findOtherProjectWithName} from '../src/store/project-register';
import {inspectStoreGuardAndVersion} from '../src/store/database';
let temp:string,root:string,store:string,checkoutId:string,holder:string;
beforeEach(()=>{temp=mkdtempSync(path.join(os.tmpdir(),'p16-'));root=path.join(temp,'project');store=path.join(temp,'store');mkdirSync(path.join(root,'.make-docs'),{recursive:true});vi.stubEnv('HOME',temp);vi.stubEnv('MAKE_DOCS_HOME',store);vi.stubEnv('CODEX_HOME',path.join(temp,'codex'));vi.stubEnv('CLAUDE_CONFIG_DIR',path.join(temp,'claude'));vi.stubEnv('XDG_CONFIG_HOME',path.join(temp,'copilot'));vi.stubEnv('npm_config_prefix',path.join(temp,'npm'));holder=randomUUID();writeFileSync(path.join(root,'.make-docs/config.yaml'),`projectId: ${holder}\n`);withInstallationOperation(root,'test.seed',()=>{},{storeRoot:store});checkoutId=withInstallationDatabase(root,db=>(db.prepare('SELECT checkout_id FROM installation_checkouts').get() as {checkout_id:string}).checkout_id,{storeRoot:store,readOnly:true});});
afterEach(()=>{vi.unstubAllEnvs();rmSync(temp,{recursive:true,force:true});});
function releaseFixture(){withInstallationDatabase(root,db=>{db.exec('BEGIN IMMEDIATE');try{db.prepare("UPDATE installation_checkouts SET root_path=NULL,root_path_key=NULL,claim_state='released',claim_generation=1 WHERE checkout_id=?").run(checkoutId);db.prepare('INSERT INTO installation_checkout_releases (release_id,checkout_id,generation,project_id,released_root_path,released_root_key,occupant_project_id,occupant_config_digest,review_digest,ledger_digest,evidence_digest,released_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run('release',checkoutId,1,holder,root,root,'occupant','config','review',null,'schema-requires-evidence','now');db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}},{storeRoot:store,skipPreparation:true});}
it('MD10-K21/K22: released rows never reach lookup, containment or folder probes',()=>{releaseFixture();writeFileSync(path.join(root,'.make-docs/config.yaml'),`projectId: ${randomUUID()}\n`);expect(readInstallationStatus(root,store)).not.toHaveProperty('pathClaim');expect(previewInstallationCheckoutMove(root,undefined,store).status).toBe('portable-unregistered');expect(()=>validateMachineStoreRoot(store)).not.toThrow();expect(readProjectRegisterList(root,store).projects.flatMap(p=>p.checkouts)).toEqual([expect.objectContaining({folder:'released',rootPath:null,released:{formerRoot:root,releasedAt:'now'},folderNote:expect.stringContaining(JSON.stringify(root))})]);const notice=withInstallationDatabase(root,db=>findOtherProjectWithName(db,holder,root),{storeRoot:store,readOnly:true});expect(notice?.checkouts.join(' ')).toContain(JSON.stringify(root));expect(notice?.checkouts.join(' ')).toContain('released now');});
it('MD10-K11: open release on bound row is unsafe',()=>{withInstallationDatabase(root,db=>{db.prepare('INSERT INTO installation_checkout_releases (release_id,checkout_id,generation,project_id,released_root_path,released_root_key,occupant_project_id,occupant_config_digest,review_digest,evidence_digest,released_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run('release',checkoutId,0,holder,root,root,'occupant','config','review','evidence','now');expect(inspectStoreGuardAndVersion(db).join(' ')).toContain('inconsistent release state');},{storeRoot:store,skipPreparation:true});expect(readInstallationStatus(root,store).status).toBe('store-unsafe');});
it('MD10-K21 EB1: CLI and MCP status handlers agree after release',async()=>{releaseFixture();writeFileSync(path.join(root,'.make-docs/config.yaml'),`projectId: ${randomUUID()}\n`);await import('../src/operations/registry');const {projectOperations}=await import('../src/operations/project/ops');const {createExecutionContext}=await import('../src/operations/context');const handler=projectOperations.find(op=>op.id==='project.state.status')!.handler!;const values=await Promise.all((['cli','mcp'] as const).map(surface=>handler({targetRoot:root},createExecutionContext({surface,cwd:root,storeRoot:store}))));expect(values[0]).toEqual(values[1]);expect(values[0]).not.toHaveProperty('pathClaim');});

import {createHash} from 'node:crypto';
import {readFileSync,renameSync,cpSync,symlinkSync,statSync,readdirSync,existsSync} from 'node:fs';
import {defaultGlobalConfig,writeGlobalConfig} from '../src/store/global-config';
import {spawnSync,spawn} from 'node:child_process';
import {previewInstallationCheckoutRelease,applyInstallationCheckoutRelease,applyInstallationCheckoutMove,registerSeparateInstallationCheckout,saveInstallationManifest,getInstallationCheckoutId,canonicalInstallationPath} from '../src/store/installation-state';
import {createExecutionContext} from '../src/operations/context';
import {invokeOperation,getOperation} from '../src/operations/registry';
import {callMakeDocsMcpTool,listMakeDocsMcpTools} from '../src/mcp/tools';
import {prepareGenericMcpSetup,applyGenericMcpSetup} from '../src/generic-mcp-setup';
import {verifyMakeDocsExecutable} from '../src/harness-access/contract';
import {MCP_CONNECTION_ID_ENV,MCP_CONNECTION_KEY_ENV} from '../src/mcp-connection';
import {defaultSelections,resolveInstallProfile} from '../src/profile';
import {createEmptySystemAssetManifestState} from '../src/system-assets';
import {checkStore,defaultStoreMaintenanceEnvironment,evaluateStoreDecisions} from '../src/store/maintenance';
import {STORE_DECISION_ITEMS} from '../src/store/table-catalog';
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
const binary=path.resolve(import.meta.dirname,'../dist/index.js');
function foreign(name?:string){const id=randomUUID();writeFileSync(path.join(root,'.make-docs/config.yaml'),JSON.stringify({projectId:id,...(name?{projectName:name}:{})}));return id;}
function applyReview(p=previewInstallationCheckoutRelease(root,store),extra:Parameters<typeof applyInstallationCheckoutRelease>[4]={route:'direct-cli'}){return applyInstallationCheckoutRelease(root,p.claim!.checkoutId,p.reviewDigest!,store,extra);}
function snapshot(){return withInstallationDatabase(root,db=>Object.fromEntries((db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {name:string}[]).map(({name})=>[name,db.prepare(`SELECT * FROM ${name} ORDER BY rowid`).all()])),{storeRoot:store,readOnly:true});}
function grant(){
 const plan=prepareGenericMcpSetup({clientLabel:'p16-proof',storeRoot:store,executable:verifyMakeDocsExecutable({executablePath:binary})});applyGenericMcpSetup(plan);
 const env=(plan.configuration as any).mcpServers['make-docs'].env;
 vi.stubEnv(MCP_CONNECTION_ID_ENV,env.MAKE_DOCS_MCP_CONNECTION_ID);vi.stubEnv(MCP_CONNECTION_KEY_ENV,env.MAKE_DOCS_MCP_CONNECTION_KEY);
 const config=JSON.parse(readFileSync(path.join(root,'.make-docs/config.yaml'),'utf8'));config.harnessIntegrations=[{harness:'generic-mcp-p16-proof',mode:'narrow',method:'mcp',accessCeiling:{store:'write',project:'write',hostConfig:'none'}}];writeFileSync(path.join(root,'.make-docs/config.yaml'),JSON.stringify(config));
}
function seedProof(){
 const profile=resolveInstallProfile(defaultSelections());writeFileSync(path.join(root,'owned.md'),'holder proof');
 const manifest={schemaVersion:2 as const,packageName:'@brucewaynedecoy/make-docs',packageVersion:'2.1.1',projectId:holder,updatedAt:'2026-12-09T00:00:00.000Z',profileId:profile.profileId,selections:profile.selections,effectiveCapabilities:profile.effectiveCapabilities,systemAssetMaterialization:createEmptySystemAssetManifestState(),skillFiles:[],files:{'owned.md':{hash:digest('holder proof'),sourceId:'provider:owned.md',ownershipClass:'managed-snapshot' as const}}};
 withInstallationOperation(root,'test.ledger',()=>saveInstallationManifest(root,manifest),{storeRoot:store,projectId:holder});
 const intermediate=path.join(temp,'proof-source');renameSync(root,intermediate);
 let preview=previewInstallationCheckoutMove(intermediate,checkoutId,store);applyInstallationCheckoutMove(intermediate,checkoutId,root,preview.candidates[0].reviewDigest!,store);
 renameSync(intermediate,root);preview=previewInstallationCheckoutMove(root,checkoutId,store);applyInstallationCheckoutMove(root,checkoutId,intermediate,preview.candidates[0].reviewDigest!,store);
}
function reclaimTarget(){const target=path.join(temp,'reclaimed');mkdirSync(path.join(target,'.make-docs'),{recursive:true});writeFileSync(path.join(target,'.make-docs/config.yaml'),JSON.stringify({projectId:holder}));writeFileSync(path.join(target,'owned.md'),'holder proof');return target;}

it('MD10-K1/K2/K3: preview is read-only, release changes only the claim and two records, follow-up reaches adoption',()=>{
 const occupant=foreign('occupant'),before=snapshot(),config=readFileSync(path.join(root,'.make-docs/config.yaml')),mtime=statSync(path.join(root,'.make-docs/config.yaml')).mtimeMs;
 const p=previewInstallationCheckoutRelease(root,store);expect(p).toMatchObject({status:'ready',eligible:true,callerAdmitted:true,admittedRoute:'direct-cli',occupant:{projectId:occupant},reclaim:{prerequisitesSaved:false},claim:{claimGeneration:0,evidenceDigest:null}});expect(p.nextAction).toContain('If you changed projectId');expect(p.nextAction).toContain("If the person's current instruction does not ask to release this claim, ask them. If it does, do this in a terminal: Go to the project folder and run `");expect(p.nextAction).toMatch(/make-docs project release apply --checkout "[^"]+" --review [a-f0-9]{64}` there to release the claim\. Project folder: [^\n]+$/);expect(p.nextAction).not.toMatch(/--target-root/);expect(snapshot()).toEqual(before);
 const dry=applyReview(p,{route:'direct-cli',dryRun:true});expect(dry).toMatchObject({dryRun:true});expect(snapshot()).toEqual(before);
 const result=applyReview(p);expect(result).toMatchObject({release:{status:'completed',receiptIsCurrent:true},current:{claimState:'released',generation:1},followUp:{status:'ok',preview:{status:'portable-unregistered'}},projectFilesChanged:false,nextAction:expect.stringContaining('setup --adopt')});
 const after=snapshot();for(const key of Object.keys(before))if(!['installation_checkouts','installation_checkout_releases','store_request_receipts'].includes(key))expect(after[key]).toEqual(before[key]);
 expect(after.installation_checkouts).toEqual([expect.objectContaining({checkout_id:checkoutId,project_id:holder,root_path:null,root_path_key:null,claim_state:'released',claim_generation:1})]);expect(after.installation_checkout_releases).toHaveLength(1);expect(after.store_request_receipts).toHaveLength(1);
 expect(readFileSync(path.join(root,'.make-docs/config.yaml'))).toEqual(config);expect(statSync(path.join(root,'.make-docs/config.yaml')).mtimeMs).toBe(mtime);
 expect(applyReview(p)).toMatchObject({release:{status:'already-recorded',receiptIsCurrent:true}});expect(applyReview(p,{route:'direct-cli',dryRun:true})).toMatchObject({dryRun:true,release:{status:'already-recorded'}});expect(snapshot()).toEqual(after);
});
it('MD10-K4/K12: held name survives and follow-up names the exact file and field',()=>{
 withInstallationDatabase(root,db=>db.prepare('UPDATE project_register SET project_name=? WHERE project_id=?').run('shared-name',holder),{storeRoot:store});foreign('shared-name');const p=previewInstallationCheckoutRelease(root,store);expect(p.nameNotice).toMatchObject({file:'.make-docs/config.yaml',field:'projectName',heldBy:holder});expect(applyReview(p)).toMatchObject({nextAction:expect.stringContaining('.make-docs/config.yaml field projectName')});expect(readProjectRegisterList(root,store).projects.find(p=>p.projectId===holder)?.name).toBe('shared-name');
});
it('MD10-K5/K6/K7/K11: stale, wrong checkout, interleaving and precommit faults change no unreviewed data',()=>{
 foreign();const p=previewInstallationCheckoutRelease(root,store),before=snapshot();
 expect(()=>applyReview({...p,reviewDigest:'a'.repeat(64)})).toThrow(/stale/);expect(snapshot()).toEqual(before);
 for(const hook of ['afterClaimUpdate','afterReleaseRecord'] as const){expect(()=>applyReview(p,{route:'direct-cli',testHooks:{[hook]:()=>{throw Error('injected fault');}}})).toThrow('injected fault');expect(snapshot()).toEqual(before);}
 let other:unknown;const result=applyReview(p,{route:'direct-cli',testHooks:{beforeTransaction:()=>{other=applyReview(p);}}});expect(other).toMatchObject({release:{status:'completed'}});expect(result).toMatchObject({release:{status:'already-recorded'}});
 expect(()=>applyInstallationCheckoutRelease(root,'different-checkout',p.reviewDigest!,store,{route:'direct-cli'})).toThrow(/different digest/);expect(snapshot().installation_checkout_releases).toHaveLength(1);
});
it('MD10-K8/K9/K10: committed release survives follow-up failure and postcommit occupant changes',()=>{
 foreign();const p=previewInstallationCheckoutRelease(root,store);expect(applyReview(p,{route:'direct-cli',testHooks:{beforeFollowUp:()=>{throw Error('follow-up unavailable');}}})).toMatchObject({release:{status:'completed'},followUp:{status:'failed'},nextAction:expect.stringContaining('project move preview')});expect(applyReview(p)).toMatchObject({release:{status:'already-recorded'}});
});
it.each(['pending','failed'])('MD10-K13: holder %s operation blocks both preview and apply without mutation',status=>{
 foreign();const p=previewInstallationCheckoutRelease(root,store);withInstallationDatabase(root,db=>db.prepare('UPDATE installation_operations SET status=? WHERE checkout_id=?').run(status,checkoutId),{storeRoot:store});const before=snapshot();expect(previewInstallationCheckoutRelease(root,store)).toMatchObject({status:'blocked',blocker:'holder-operation-unfinished'});expect(()=>applyReview(p)).toThrow(/stale/);expect(snapshot()).toEqual(before);
});
it('MD10-K13: a lock blocks release and reports active, dead or uncertain ownership honestly',()=>{
 foreign();withInstallationDatabase(root,db=>db.prepare('INSERT INTO installation_locks(root_path,token,pid,hostname,acquired_at) VALUES (?,?,?,?,?)').run(canonicalInstallationPath(root),'lock',process.pid,os.hostname(),'now'),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('writer-active');
 withInstallationDatabase(root,db=>db.prepare("UPDATE installation_locks SET pid=2147483647").run(),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('dead-lock');
 withInstallationDatabase(root,db=>db.prepare("UPDATE installation_locks SET hostname='other-machine'").run(),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('owner-uncertain');
});
it('MD10-K18/K19/K20/K6: proof permits reclaim once; historical release replay reports the new generation separately',()=>{
 seedProof();foreign();const p=previewInstallationCheckoutRelease(root,store);expect(p.reclaim.prerequisitesSaved).toBe(true);const first=applyReview(p) as any;
 const target=reclaimTarget(),preview=previewInstallationCheckoutMove(target,checkoutId,store),candidate=preview.candidates[0];expect(preview.status).toBe('ready');expect(candidate.source).toMatchObject({kind:'released',releaseId:first.release.releaseId,generation:1});expect(candidate.sourceRoot).toBeNull();
 expect(()=>applyInstallationCheckoutMove(target,checkoutId,root,candidate.reviewDigest!,store)).toThrow(/stale or blocked/);
 const moved=applyInstallationCheckoutMove(target,checkoutId,{kind:'released',releaseId:candidate.source!.releaseId},candidate.reviewDigest!,store);expect(moved).toMatchObject({status:'completed',sourceRoot:null,sourceState:'released',generation:2});expect(applyInstallationCheckoutMove(target,checkoutId,{kind:'released',releaseId:candidate.source!.releaseId},candidate.reviewDigest!,store)).toMatchObject({status:'already-completed'});
 const replay=applyReview(p) as any;expect(replay).toMatchObject({release:{status:'already-recorded',receiptIsCurrent:false},current:{claimState:'bound',generation:2}});
 const oldRoot=root;root=target;foreign();const second=previewInstallationCheckoutRelease(root,store);applyReview(second);root=oldRoot;expect(applyReview(p)).toMatchObject({release:{status:'already-recorded',receiptIsCurrent:false},current:{claimState:'released',generation:3}});
});
it('MD10-K19/K20: no saved proof means separate registration, and setup refuses automatic rebinding',()=>{
 foreign();applyReview();const target=reclaimTarget();expect(()=>getInstallationCheckoutId(target,store)).toThrow(/released/);const p=previewInstallationCheckoutMove(target,checkoutId,store);expect(p.status).toBe('blocked');expect(p.nextAction).toContain('register a separate checkout');expect(p.candidates[0].reviewDigest).toBeNull();const registered=registerSeparateInstallationCheckout(target,p.separateReviewDigest!,store);expect(registered.checkoutId).not.toBe(checkoutId);expect(getInstallationCheckoutId(target,store)).toBe(registered.checkoutId);
});
it('MD10-K14/K24/K25: admitted MCP preview shares CLI facts, apply is denied with the terminal command, profiles hold',async()=>{
 foreign();grant();const args={targetRoot:root};const cli=(await invokeOperation('project.checkout-release.preview',args,createExecutionContext({surface:'cli',route:'direct-cli',cwd:root,storeRoot:store}))).value as any;
 const mcp=(await callMakeDocsMcpTool('project_release_preview',args,{profile:'setup'})).result as any;expect(mcp).toMatchObject({status:'ready',reviewDigest:cli.reviewDigest,callerAdmitted:false,admittedRoute:'direct-cli'});const before=snapshot();
 for (const allowWrite of [false, true]) {
  await expect(callMakeDocsMcpTool('project_release_apply',{...args,checkoutId,reviewDigest:cli.reviewDigest,allowWrite},{profile:'setup'})).rejects.toMatchObject({code:'store-denied',message:expect.stringContaining('terminal')});
  expect(snapshot()).toEqual(before);
 }
 expect(()=>applyReview(cli,{route:'native-rule'})).toThrow(/terminal/);expect(snapshot()).toEqual(before);
 for(const profile of ['core','backlog'] as const) {await expect(callMakeDocsMcpTool('project_release_preview',args,{profile})).rejects.toThrow();expect(listMakeDocsMcpTools(root,{profile}).some(t=>t.name==='project_release_preview')).toBe(false);}for(const profile of ['setup','all'] as const)expect(listMakeDocsMcpTools(root,{profile}).filter(t=>t.name.startsWith('project_release_')).map(t=>t.name).sort()).toEqual(['project_release_apply','project_release_preview']);expect(getOperation('project.checkout-release.preview').mcp).toMatchObject({profiles:['setup'],defaultExposure:'deferred'});
});
it('MD10-K23: a real local symlink and spaced Unicode target select one claim and digest',()=>{
 foreign();const alias=path.join(temp,'alias space é');symlinkSync(root,alias);expect(previewInstallationCheckoutRelease(alias,store).reviewDigest).toBe(previewInstallationCheckoutRelease(root,store).reviewDigest);
});
it('MD10-K21/K22: maintenance neither probes released folders nor treats them as missing checkouts',()=>{
 foreign();applyReview();const env=defaultStoreMaintenanceEnvironment({snapshotSchemaVersion:2,ruleCatalogVersion:1,skillVersion:1});const original=env.folderMissing;env.folderMissing=p=>{expect(p).not.toBe(root);expect(p).not.toBe(canonicalInstallationPath(root));expect(p).not.toBe('');return original(p);};const report=checkStore(store,env);expect(JSON.stringify(report)).not.toContain('Checkout folder is missing');
 const derive=STORE_DECISION_ITEMS.find(x=>x.id==='STORE-DECISION-005')!.candidates[0].derive!;expect(derive({project_id:holder,assignment_id:'assignment',backup_path:`${root}/.make-docs/backup/factory/assignment/owned.md`,original_path:`${root}/owned.md`,checkout_released:1} as any)).toMatchObject({root_path:null,checkout_released:1});
});

function seedAssignment(status='offered') {
 withInstallationDatabase(root,db=>{
  db.prepare("INSERT INTO factory_workflow_bindings(project_id,workflow_name,roles_json,worktree_method,wake_method,known_losses_json,readiness,entry_version) VALUES (?,'proof','{}','checkout','person','[]','draft',1)").run(holder);
  db.prepare("INSERT INTO factory_assignments(assignment_id,project_id,workflow_name,checkout_id,unit_store_id,role,part_label,tool_id,run_id,status,checked_at,round_count,plan_revision,plan_digest,history_json,entry_version) VALUES ('fa-p16assign1',?,'proof',?,'wu-p16phase1','builder','part','fixture','run',?,'2026-12-09T00:00:00.000Z',0,1,?,'[{}]',1)").run(holder,checkoutId,status,digest('plan'));
 },{storeRoot:store});
}
it('MD10-K13: pending tools and every non-terminal factory state block; terminal state does not',()=>{
 foreign();withInstallationDatabase(root,db=>db.prepare("INSERT INTO tool_operations VALUES ('tool','update','pending',1,'fixture','{}','now',NULL)").run(),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('tool-operation-pending');
 withInstallationDatabase(root,db=>db.prepare("UPDATE tool_operations SET status='completed'").run(),{storeRoot:store});seedAssignment();
 for(const status of ['offered','running','returned','in-review','needs-correction','unknown']){withInstallationDatabase(root,db=>db.prepare('UPDATE factory_assignments SET status=?').run(status),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('holder-assignment-open');}
 withInstallationDatabase(root,db=>db.prepare("UPDATE factory_assignments SET status='accepted'").run(),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).status).toBe('ready');
});
it('MD10-K22: released factory backups stay kept and are not missing-folder decision items',()=>{
 seedAssignment('accepted');withInstallationDatabase(root,db=>db.prepare('INSERT INTO factory_backups VALUES (?,?,?,?,?,?)').run(holder,'fa-p16assign1',path.join(root,'owned.md'),`${root}/.make-docs/backup/factory/fa-p16assign1/owned.md`,digest('body'),'2026-12-09T00:00:00.000Z'),{storeRoot:store});foreign();applyReview();
 const env=defaultStoreMaintenanceEnvironment({snapshotSchemaVersion:2,ruleCatalogVersion:1,skillVersion:1});env.folderMissing=p=>{expect(p).not.toBe(root);expect(p).not.toBe(canonicalInstallationPath(root));expect(p).not.toBe('');return 'refuted';};
 const items=withInstallationDatabase(root,db=>evaluateStoreDecisions(db,env),{storeRoot:store,readOnly:true});expect(items.some(x=>x.id==='STORE-DECISION-005')).toBe(false);
});
it.each(['cli','mcp'] as const)('MD10-K18: %s move uses the typed released source and the same proof',async surface=>{
 seedProof();foreign();const released=applyReview() as any;root=reclaimTarget();if(surface==='mcp')grant();
 const p=previewInstallationCheckoutMove(root,checkoutId,store);expect(p.status).toBe('ready');expect(p.nextAction).toContain(`--source-release "${released.release.releaseId}"`);expect(p.nextAction).toContain(p.candidates[0].reviewDigest);const input={targetRoot:root,sourceCheckoutId:checkoutId,source:{kind:'released',releaseId:released.release.releaseId},reviewDigest:p.candidates[0].reviewDigest!};
 const result=surface==='cli'?(await invokeOperation('project.checkout-move.apply',input,createExecutionContext({surface:'cli',route:'direct-cli',cwd:root,storeRoot:store,writesAllowed:true}))).value:(await callMakeDocsMcpTool('project_move_apply',{...input,allowWrite:true},{profile:'setup'})).result;
 expect(result).toMatchObject({status:'completed',sourceState:'released',sourceRoot:null,projectFilesChanged:false});
});
it('MD10-K13/K15: no identity, same identity and ambiguous claims are honest stops',()=>{
 expect(previewInstallationCheckoutRelease(root,store).status).toBe('none');writeFileSync(path.join(root,'.make-docs/config.yaml'),'{}');expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('no-occupant-identity');writeFileSync(path.join(root,'.make-docs/config.yaml'),'[bad');expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('no-occupant-identity');
 foreign();withInstallationDatabase(root,db=>db.prepare('INSERT INTO installation_checkouts(checkout_id,project_id,root_path,root_path_key,created_at) VALUES (?,?,?,?,?)').run('alias',holder,path.join(temp,'unread-alias'),platform.comparisonKey(root),'now'),{storeRoot:store});expect(previewInstallationCheckoutRelease(root,store).blocker).toBe('claim-ambiguous');
});
it('MD10-K10/K24: follow-up observes separate registration; moved backup bytes and times stay unchanged',()=>{
 const moved=path.join(temp,'unread-moved');mkdirSync(moved);writeFileSync(path.join(moved,'sentinel'),'keep');const before=statSync(path.join(moved,'sentinel'));foreign();const p=previewInstallationCheckoutRelease(root,store);
 const result=applyReview(p,{route:'direct-cli',testHooks:{beforeFollowUp:()=>{withInstallationOperation(root,'test.separate-occupant',()=>{},{storeRoot:store});}}});expect(result).toMatchObject({release:{status:'completed'},followUp:{status:'ok',preview:{status:'portable-unregistered',checkoutId:expect.any(String)}}});expect(readFileSync(path.join(moved,'sentinel'),'utf8')).toBe('keep');expect(statSync(path.join(moved,'sentinel')).mtimeMs).toBe(before.mtimeMs);
});

import {DatabaseSync} from 'node:sqlite';
import {STORE_MIGRATIONS,registerStoreWriteGuard,classifyStoreCheckpoint9State} from '../src/store/database';
import {runCli} from '../src/cli';
function legacyStore(version:number,tables=['installation_checkouts','installation_operations']){
 const replacement=path.join(temp,'legacy');mkdirSync(replacement);const old=new DatabaseSync(path.join(replacement,'store.db')),current=new DatabaseSync(path.join(store,'store.db'),{readOnly:true});
 try{registerStoreWriteGuard(old as any);for(const m of STORE_MIGRATIONS.filter(m=>m.version<=version)){for(const sql of m.statements)old.exec(sql);old.exec(`PRAGMA user_version=${m.version}`);}
 for(const table of tables){const columns=old.prepare(`PRAGMA table_info(${table})`).all() as {name:string;notnull:number}[];const insert=old.prepare(`INSERT INTO ${table} (${columns.map(c=>c.name).join(',')}) VALUES (${columns.map(()=>'?').join(',')})`);for(const row of current.prepare(`SELECT * FROM ${table}`).all() as Record<string,any>[])insert.run(...columns.map(c=>row[c.name]??(c.notnull?'fixture':null)));}}
 finally{old.close();current.close();}rmSync(store,{recursive:true});renameSync(replacement,store);
}
it('schema 10 requires conversion before reviewing a released checkout move',()=>{
 seedProof();foreign();applyReview();
 const target=reclaimTarget();
 legacyStore(10,['installation_checkouts','installation_operations','installation_ledgers','installation_checkout_releases']);
 const preview=previewInstallationCheckoutMove(target,checkoutId,store);
 expect(preview).toMatchObject({status:'blocked',candidates:[{available:false,reviewDigest:null,source:{kind:'released'}}]});
 expect(preview.nextAction).toContain('update');
});
it.each([5,6,7,8,9,10])('MD10-K15: schema %s stays read-only and names conversion before release',version=>{
 foreign();legacyStore(version);const before=readFileSync(path.join(store,'store.db')),p=previewInstallationCheckoutRelease(root,store);expect(p).toMatchObject({status:'blocked',blocker:'store-conversion-needed',reviewDigest:null});expect(p.pathClaim!==null).toBe(version>=6);expect(()=>applyInstallationCheckoutRelease(root,checkoutId,'a'.repeat(64),store,{route:'direct-cli'})).toThrow(/conversion/);expect(readFileSync(path.join(store,'store.db'))).toEqual(before);
});
it.each(['factory_assignments','installation_checkout_releases'])('MD10-K15: missing %s is unsafe, never empty facts',table=>{
 foreign();withInstallationDatabase(root,db=>db.exec(`DROP TABLE ${table}`),{storeRoot:store});expect(()=>previewInstallationCheckoutRelease(root,store)).toThrow(/Store|facts|missing/);expect(readInstallationStatus(root,store).storeAvailable).toBe(false);
});
it.skipIf(!process.env.W36_PUBLISHED_STORE)('MD10-K16: actual setup commits the published schema-9 conversion before the foreign claim stop',async()=>{
 foreign('occupant');const cfg=readFileSync(path.join(root,'.make-docs/config.yaml'));const pristine=readFileSync(process.env.W36_PUBLISHED_STORE!);rmSync(store,{recursive:true});mkdirSync(store);writeFileSync(path.join(store,'store.db'),pristine);
 const db=new DatabaseSync(path.join(store,'store.db'));registerStoreWriteGuard(db as any);const row=db.prepare('SELECT checkout_id,project_id FROM installation_checkouts LIMIT 1').get() as {checkout_id:string;project_id:string};db.prepare('UPDATE installation_checkouts SET root_path=?,root_path_key=? WHERE checkout_id=?').run(canonicalInstallationPath(root),platform.comparisonKey(root),row.checkout_id);db.close();
 const before=readFileSync(path.join(store,'store.db'));const output=vi.spyOn(process.stdout,'write').mockImplementation(()=>true);const errors=vi.spyOn(process.stderr,'write').mockImplementation(()=>true);
 try{await runCli(['setup','--target',root,'--yes','--dry-run','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json']).catch(()=>{});expect(readFileSync(path.join(store,'store.db'))).toEqual(before);expect(readFileSync(path.join(root,'.make-docs/config.yaml'))).toEqual(cfg);
 await runCli(['setup','--target',root,'--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json']);expect(readFileSync(path.join(store,'store.db'))).toEqual(before);expect(readFileSync(path.join(root,'.make-docs/config.yaml'))).toEqual(cfg);
 await runCli(['setup','--target',root,'--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json']).catch(()=>{});
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-current',schemaVersion:11});expect(readFileSync(path.join(root,'.make-docs/config.yaml'))).toEqual(cfg);expect(previewInstallationCheckoutRelease(root,store)).toMatchObject({status:'ready',pathClaim:{holder:{projectId:row.project_id}}});
 const check=new DatabaseSync(path.join(store,'store.db'),{readOnly:true});try{expect(check.prepare('SELECT checkout_id,project_id FROM installation_checkouts').all()).toEqual([{checkout_id:row.checkout_id,project_id:row.project_id}]);}finally{check.close();}}
 finally{output.mockRestore();errors.mockRestore();process.exitCode=0;}
});
// 2.2.1 fix 1: `setup --yes` checks the machine inputs before it converts a schema 9 Store.
const QUIET_BASE=['--yes','--json','--no-skills','--no-git-hooks'],QUIET=[...QUIET_BASE,'--project-resources','none'];
const LEDGER_TABLES=['installation_checkouts','installation_operations','installation_ledgers'];
const codexRecord=(method:string)=>({harness:'codex',mode:'narrow',method,accessCeiling:{store:'write',project:'write',hostConfig:'none'}});
function seedLedger(harnesses:{codex:boolean;'claude-code':boolean}){
 const profile=resolveInstallProfile({...defaultSelections(),harnesses});
 const manifest={schemaVersion:2 as const,packageName:'@brucewaynedecoy/make-docs',packageVersion:'2.1.2',projectId:holder,updatedAt:'2026-12-09T00:00:00.000Z',profileId:profile.profileId,selections:profile.selections,effectiveCapabilities:profile.effectiveCapabilities,systemAssetMaterialization:createEmptySystemAssetManifestState(),skillFiles:[],files:{}};
 withInstallationOperation(root,'test.ledger',()=>saveInstallationManifest(root,manifest),{storeRoot:store,projectId:holder});
}
function portableClone(config:Record<string,unknown>={}){const portable=path.join(temp,'portable');mkdirSync(path.join(portable,'.make-docs'),{recursive:true});writeFileSync(path.join(portable,'.make-docs/config.yaml'),JSON.stringify({projectId:randomUUID(),...config}));return portable;}
function schema9Target(kind:string){
 if(kind==='fresh'){legacyStore(9);const fresh=path.join(temp,'fresh');mkdirSync(fresh);return fresh;}
 // A clone of another project: a valid project ID, and no row for it or for its path in this Store.
 if(kind==='adopt'){legacyStore(9);return portableClone();}
 if(kind==='adopt-all-disabled'){legacyStore(9);return portableClone({harnessIntegrations:['codex','claude-code'].map(harness=>({harness,mode:'disable',accessCeiling:{store:'none',project:'none',hostConfig:'none'}}))});}
 seedLedger(kind==='installed-all-disabled'?{codex:false,'claude-code':false}:kind==='installed-saved-method'||kind==='installed-codex'?{codex:true,'claude-code':false}:{codex:true,'claude-code':true});
 if(kind==='installed-saved-method')writeFileSync(path.join(root,'.make-docs/config.yaml'),JSON.stringify({projectId:holder,harnessIntegrations:[codexRecord('mcp')]}));
 legacyStore(9,LEDGER_TABLES);return root;
}
/** The machine record of one agent tool method, in the Store folder. Write it after `schema9Target`, which replaces that folder. */
function machineCodexMethod(maximumMethod:string){const config=defaultGlobalConfig();config.settings.harnesses.codex={selected:true,maximumMethod,accessCeiling:{store:'write',project:'write',hostConfig:'none'}};writeGlobalConfig(store,config);}
const storeFacts=()=>({bytes:readFileSync(path.join(store,'store.db')),names:readdirSync(store).sort()});
/** Runs setup in this process. Returns the rejection and everything that setup printed. */
async function quietSetup(args:string[]){let text='';const take=(chunk:unknown)=>{text+=String(chunk);return true;},output=vi.spyOn(process.stdout,'write').mockImplementation(take),errors=vi.spyOn(process.stderr,'write').mockImplementation(take);try{let error:any=null;await runCli(args).catch(e=>{error=e;});return {error,text};}finally{output.mockRestore();errors.mockRestore();process.exitCode=0;}}
/** No Store change: schema 9, no backup, the same file names, the same database bytes. The cheap checks come first, so a failure is small. */
function expectStoreUnchanged(before:ReturnType<typeof storeFacts>){
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-legacy',schemaVersion:9});
 const actual=storeFacts();expect(actual.names.filter(name=>name.includes('backup'))).toEqual([]);expect(actual.names).toEqual(before.names);
 expect(actual.bytes.equals(before.bytes)).toBe(true);
}
/** One conversion: schema 11, and one backup that holds the schema 9 Store. */
function expectConvertedOnce(){
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-current',schemaVersion:11});
 const backups=readdirSync(store).filter(name=>name.endsWith('.backup'));expect(backups).toHaveLength(1);
 const backup=new DatabaseSync(path.join(store,backups[0]!),{readOnly:true});try{expect((backup.prepare('PRAGMA user_version').get() as {user_version:number}).user_version).toBe(9);}finally{backup.close();}
}
it.each([
 ['fresh',[],/Codex is included but has no explicit method/],
 ['installed',[],/Codex is included but has no explicit method/],
 ['installed',['--codex-method','none'],/Claude Code is included but has no explicit method/],
 ['fresh',['--codex-method','none','--claude-code-method','none','--rotate-mcp'],/MCP key rotation needs a selected MCP method/],
 ['adopt',['--adopt'],/Codex is included but has no explicit method/],
 ['adopt',['--adopt','--codex-method','none'],/Claude Code is included but has no explicit method/],
] as const)('fix 1: setup --yes on schema 9 (%s, %j) stops on the machine input error before any Store change',async(kind,flags,message)=>{
 const target=schema9Target(kind),before=storeFacts(),config=readFileSync(path.join(root,'.make-docs/config.yaml')),targetConfig=path.join(target,'.make-docs/config.yaml'),targetBefore=existsSync(targetConfig)?readFileSync(targetConfig):null;
 const run=await quietSetup(['setup','--target',target,...QUIET,...flags]);expect(run.error?.message).toMatch(message);
 expectStoreUnchanged(before);
 expect(readFileSync(path.join(root,'.make-docs/config.yaml')).equals(config)).toBe(true);expect(readdirSync(target).filter(name=>name!=='.make-docs')).toEqual([]);
 if(targetBefore){expect(readFileSync(targetConfig).equals(targetBefore)).toBe(true);expect(readdirSync(path.join(target,'.make-docs'))).toEqual(['config.yaml']);}
});
it.each([
 ['fresh',['--codex-method','none','--claude-code-method','none']],
 ['fresh',['--no-codex','--no-claude-code','--no-github-copilot']],
 ['installed-all-disabled',[]],
 ['installed-saved-method',[]],
 ['adopt',['--adopt','--codex-method','none','--claude-code-method','none']],
 ['adopt-all-disabled',['--adopt']],
] as const)('fix 1: setup --yes on schema 9 (%s, %j) with usable machine inputs converts once with one backup',async(kind,flags)=>{
 const target=schema9Target(kind);
 // Only the conversion is under test. A later setup step may still stop this fixture.
 const run=await quietSetup(['setup','--target',target,...QUIET,...flags]);
 expect(run.error?.message??'').not.toMatch(/has no explicit method|MCP key rotation needs/);expectConvertedOnce();
});
it.each([[[]],[['--adopt']]] as const)('fix 1: the foreign claim stop still comes after the schema 9 conversion (MD10-K16 order, %j)',async flags=>{
 seedLedger({codex:true,'claude-code':true});const occupant=foreign('occupant');legacyStore(9,LEDGER_TABLES);
 // No method flag: the check must decide nothing here, so the stop is the foreign claim stop and never a method error.
 const run=await quietSetup(['setup','--target',root,...QUIET,...flags]);
 expectConvertedOnce();
 const report=`${run.error?.message??''}\n${run.error?.nextAction??''}\n${run.text}`;
 expect(report).not.toMatch(/has no explicit method/);
 expect(run.error).toMatchObject({pathClaim:{holder:{projectId:holder}}});
 expect(report).toContain(`Project ${occupant} is in this folder, but this Store binds it to project ${holder}`);
 expect(report).toMatch(/Go to the project folder and run `.*make-docs project release preview` there to review the release\. /);expect(report).not.toMatch(/--target-root/);expect(report).toContain('Nothing was changed.');
 expect(previewInstallationCheckoutRelease(root,store)).toMatchObject({status:'ready',pathClaim:{holder:{projectId:holder}}});
});
it('fix 1: an adoption that the check cannot decide still converts first (another checkout of the same project)',async()=>{
 legacyStore(9);const portable=path.join(temp,'portable');mkdirSync(path.join(portable,'.make-docs'),{recursive:true});writeFileSync(path.join(portable,'.make-docs/config.yaml'),`projectId: ${holder}\n`);
 const run=await quietSetup(['setup','--target',portable,...QUIET,'--adopt']);
 expectConvertedOnce();expect(run.error?.message??'').not.toMatch(/has no explicit method/);
});
it('fix 1: setup reconfigure --yes on schema 9 stops when the project and machine methods disagree',async()=>{
 const target=schema9Target('installed-saved-method');machineCodexMethod('command-rules');const before=storeFacts();
 const run=await quietSetup(['setup','reconfigure','--target',target,...QUIET]);
 expect(run.error?.message).toMatch(/Recorded methods disagree for codex/);expectStoreUnchanged(before);
});
it('fix 1: setup reconfigure --yes on schema 9 stops when no project, machine, or flag method exists',async()=>{
 const target=schema9Target('installed-codex'),before=storeFacts();
 const run=await quietSetup(['setup','reconfigure','--target',target,...QUIET]);
 expect(run.error?.message).toMatch(/Codex is included but has no explicit method/);expectStoreUnchanged(before);
});
it.each([
 ['the machine method fills a missing project method','installed-codex',[]],
 ['an explicit method flag overrides a disagreement','installed-saved-method',['--codex-method','mcp']],
] as const)('fix 1: setup reconfigure --yes on schema 9 converts when %s',async(_name,kind,flags)=>{
 const target=schema9Target(kind);machineCodexMethod('command-rules');
 const run=await quietSetup(['setup','reconfigure','--target',target,...QUIET,...flags]);
 expect(run.error?.message??'').not.toMatch(/has no explicit method|Recorded methods disagree/);expectConvertedOnce();
});
// Batch 9 item 1: the other input errors of `setup reconfigure --yes` also stop before the schema 9 conversion.
const RECONFIGURE_YES=['--yes','--json'];
it.each([
 ['a folder with no install','fresh',QUIET,/No make-docs manifest was found in the target directory/],
 ['a clone with a project ID and no install','adopt',QUIET,/No make-docs manifest was found in the target directory/],
 ['an installed project and no selection flag','installed',RECONFIGURE_YES,/requires at least one selection flag/],
 ['no selection flag, before a method error','installed-codex',RECONFIGURE_YES,/requires at least one selection flag/],
] as const)('batch 9: setup reconfigure --yes on schema 9 (%s) stops on the input error before any Store change',async(_name,kind,flags,message)=>{
 const target=schema9Target(kind),before=storeFacts(),targetConfig=path.join(target,'.make-docs/config.yaml'),targetBefore=existsSync(targetConfig)?readFileSync(targetConfig):null;
 const run=await quietSetup(['setup','reconfigure','--target',target,...flags]);expect(run.error?.message).toMatch(message);
 expectStoreUnchanged(before);
 if(targetBefore)expect(readFileSync(targetConfig).equals(targetBefore)).toBe(true);else expect(readdirSync(target)).toEqual([]);
});
it('batch 9: the selection flag error comes before the "methods disagree" error, as in the real run',async()=>{
 const target=schema9Target('installed-saved-method');machineCodexMethod('command-rules');const before=storeFacts();
 const run=await quietSetup(['setup','reconfigure','--target',target,...RECONFIGURE_YES]);
 expect(run.error?.message).toMatch(/requires at least one selection flag/);expectStoreUnchanged(before);
});
it.each([
 ['fresh',QUIET,/No make-docs manifest was found in the target directory/],
 ['installed',RECONFIGURE_YES,/requires at least one selection flag/],
] as const)('batch 9: the error before the conversion is the error of the real run on a schema 11 Store (%s)',async(kind,flags,message)=>{
 // The same fixture with no schema 9 step: the real run gives the same first error.
 let target=root;if(kind==='fresh'){target=path.join(temp,'fresh');mkdirSync(target);}else seedLedger({codex:true,'claude-code':true});
 const run=await quietSetup(['setup','reconfigure','--target',target,...flags]);expect(run.error?.message).toMatch(message);
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-current',schemaVersion:11});
});
// Batch 9 review finding 1: an installed project can also hold legacy state that needs review. The real run gives
// that stop before the input errors. So the check before the conversion decides nothing, and the first error is the
// same on both schemas.
it.each([
 ['setup reconfigure --yes with no selection flag',['setup','reconfigure'],RECONFIGURE_YES],
 ['setup --yes with no method',['setup'],QUIET],
] as const)('batch 9 review: an installed project with a legacy manifest that cannot be read gives the same first error on schema 11 and schema 9 (%s)',async(_name,command,flags)=>{
 seedLedger({codex:true,'claude-code':true});writeFileSync(path.join(root,'.make-docs/manifest.json'),'{ not a manifest');
 const folder=()=>readdirSync(path.join(root,'.make-docs')).sort().map(name=>[name,readFileSync(path.join(root,'.make-docs',name),'utf8')]),before=folder();
 const onSchema10=await quietSetup([...command,'--target',root,...flags]);
 expect(onSchema10.error?.message).toMatch(/^Legacy installation state requires review before setup: Legacy manifest: /);
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-current',schemaVersion:11});
 // The same folder state on a schema 9 Store.
 legacyStore(9,LEDGER_TABLES);
 const onSchema9=await quietSetup([...command,'--target',root,...flags]);
 expect(onSchema9.error?.message).toBe(onSchema10.error?.message);
 expect(onSchema9.error?.message).not.toMatch(/requires at least one selection flag|has no explicit method/);
 // The check decided nothing, so the conversion came first, as on every run that the check cannot decide.
 expectConvertedOnce();expect(folder()).toEqual(before);
});
it('batch 9: a reconfigure that the check cannot decide still converts first (another checkout of the same project)',async()=>{
 legacyStore(9);const portable=path.join(temp,'portable');mkdirSync(path.join(portable,'.make-docs'),{recursive:true});writeFileSync(path.join(portable,'.make-docs/config.yaml'),`projectId: ${holder}\n`);
 await quietSetup(['setup','reconfigure','--target',portable,...QUIET]);
 expectConvertedOnce();
});
it('batch 9: the foreign claim stop of setup reconfigure still comes after the schema 9 conversion (MD10-K16 order)',async()=>{
 seedLedger({codex:true,'claude-code':true});foreign('occupant');legacyStore(9,LEDGER_TABLES);
 // No selection flag and no method flag: the check must decide nothing, so the stop is the foreign claim stop.
 const run=await quietSetup(['setup','reconfigure','--target',root,...RECONFIGURE_YES]);
 expectConvertedOnce();
 expect(`${run.error?.message??''}\n${run.text}`).not.toMatch(/requires at least one selection flag|has no explicit method/);
 expect(run.error).toMatchObject({pathClaim:{holder:{projectId:holder}}});
});
// Issue #87: three more input errors of `setup --yes` stop before the schema 9 conversion.
const NO_METHODS=['--codex-method','none','--claude-code-method','none'];
/** A folder state for issue #87. With `schema9`, the Store is a schema 9 Store; without it, the same state on schema 11. */
function issue87Target(kind:string,schema9:boolean){
 if(kind==='fresh'){if(schema9)legacyStore(9);const fresh=path.join(temp,'fresh');mkdirSync(fresh);return fresh;}
 // A folder with a config file that has no project ID.
 if(kind==='no-project-id'){if(schema9)legacyStore(9);const folder=path.join(temp,'no-id');mkdirSync(path.join(folder,'.make-docs'),{recursive:true});writeFileSync(path.join(folder,'.make-docs/config.yaml'),'projectName: no-id\n');return folder;}
 if(kind==='adopt'){if(schema9)legacyStore(9);return portableClone();}
 seedLedger({codex:true,'claude-code':true});
 // An installed project with unfinished work: its operation is pending.
 if(kind==='installed-unfinished')withInstallationDatabase(root,db=>db.prepare("UPDATE installation_operations SET status='pending' WHERE checkout_id=? AND operation='test.ledger'").run(checkoutId),{storeRoot:store});
 if(schema9)legacyStore(9,LEDGER_TABLES);return root;
}
const ISSUE_87_CASES=[
 ['a document-type flag on a fresh target','fresh',['--no-designs'],/^Fresh setup always installs Designs, Plans, PRD, and Work\. Remove the document-type flags\./],
 ['a document-type flag on a fresh target','fresh',['--no-plans'],/^Fresh setup always installs Designs, Plans, PRD, and Work\./],
 ['a document-type flag on a fresh target','fresh',['--no-prd'],/^Fresh setup always installs Designs, Plans, PRD, and Work\./],
 ['a document-type flag on a fresh target','fresh',['--no-work'],/^Fresh setup always installs Designs, Plans, PRD, and Work\./],
 ['a document-type flag, before a method error','fresh',['--no-designs',...NO_METHODS,'--rotate-mcp'],/^Fresh setup always installs Designs, Plans, PRD, and Work\./],
 ['--adopt in a new folder with no project ID','fresh',['--adopt'],/^This checkout cannot be adopted yet\. /],
 ['--adopt with a config file that has no project ID','no-project-id',['--adopt'],/^This checkout cannot be adopted yet\. /],
 ['--adopt with no project ID, before a recovery error','fresh',['--adopt','--recover','resume'],/^This checkout cannot be adopted yet\. /],
 ['--recover resume in a new folder','fresh',['--recover','resume'],/^No unfinished project operation is available for setup recovery\.$/],
 ['--recover restore in a new folder','fresh',['--recover','restore'],/^No unfinished project operation is available for setup recovery\.$/],
 ['--recover resume in an installed project with no unfinished work','installed',['--recover','resume'],/^No unfinished project operation is available for setup recovery\.$/],
 ['--recover restore in an installed project with no unfinished work','installed',['--recover','restore'],/^No unfinished project operation is available for setup recovery\.$/],
 ['--recover, before a document-type error','fresh',['--recover','resume','--no-designs'],/^No unfinished project operation is available for setup recovery\.$/],
 ['--recover with --adopt of an unregistered clone','adopt',['--adopt','--recover','resume'],/^No unfinished project operation is available for setup recovery\.$/],
 // The known gap: the check gave a method error, but the real run first says that the checkout needs no adoption.
 ['--adopt in an installed project','installed',['--adopt'],/^This checkout does not need adoption\. This Store already has it at this path\. No project files changed\./],
] as const;
it.each(ISSUE_87_CASES)('#87: setup --yes on schema 9 (%s: %s, %j) stops on the input error before any Store change',async(_name,kind,flags,message)=>{
 const target=issue87Target(kind,true),before=storeFacts(),files=()=>existsSync(path.join(target,'.make-docs'))?readdirSync(path.join(target,'.make-docs')).sort().map(name=>[name,readFileSync(path.join(target,'.make-docs',name),'utf8')]):null,folder=files();
 const run=await quietSetup(['setup','--target',target,...QUIET,...flags]);expect(run.error?.message).toMatch(message);
 expectStoreUnchanged(before);
 expect(files()).toEqual(folder);expect(readdirSync(target).filter(name=>name!=='.make-docs')).toEqual([]);
});
it.each(ISSUE_87_CASES)('#87: the error before the conversion is the first error of the real run on a schema 11 Store (%s: %s, %j)',async(_name,kind,flags,message)=>{
 const onSchema10=await quietSetup(['setup','--target',issue87Target(kind,false),...QUIET,...flags]);
 expect(onSchema10.error?.message).toMatch(message);
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-current',schemaVersion:11});
});
it.each([
 ['a document-type flag on an installed project','installed',['--no-designs',...NO_METHODS],/Fresh setup always installs/],
 ['--adopt of a clone with a project ID','adopt',['--adopt',...NO_METHODS],/This checkout cannot be adopted yet|does not need adoption/],
 ['--recover resume with unfinished work','installed-unfinished',['--recover','resume',...NO_METHODS],/No unfinished project operation is available/],
 ['--recover restore with unfinished work','installed-unfinished',['--recover','restore',...NO_METHODS],/No unfinished project operation is available/],
] as const)('#87: a valid run (%s) still converts once with one backup',async(_name,kind,flags,inputError)=>{
 const target=issue87Target(kind,true);
 // Only the conversion is under test. A later setup step may still stop this fixture.
 const run=await quietSetup(['setup','--target',target,...QUIET,...flags]);
 expect(`${run.error?.message??''}\n${run.text}`).not.toMatch(inputError);expectConvertedOnce();
});
it('#87: unfinished work is a state stop, so the check gives no method error and the conversion comes first',async()=>{
 // No method flag. Before issue #87 the check stopped this run with a method error, but the real run gives the recovery stop first.
 const onSchema10=await quietSetup(['setup','--target',issue87Target('installed-unfinished',false),...QUIET]);
 expect(onSchema10.error).toBeNull();expect(onSchema10.text).toContain('Unfinished project work requires a recovery choice.');
 legacyStore(9,LEDGER_TABLES);
 const onSchema9=await quietSetup(['setup','--target',root,...QUIET]);
 expect(onSchema9.error).toBeNull();expect(onSchema9.text).toContain('Unfinished project work requires a recovery choice.');
 expect(onSchema9.text).not.toMatch(/has no explicit method/);expectConvertedOnce();
});
it('#87: --adopt with unfinished work is not decided: the real run gives its state stop after the conversion',async()=>{
 const onSchema10=await quietSetup(['setup','--target',issue87Target('installed-unfinished',false),...QUIET,'--adopt']);
 expect(onSchema10.error?.message).toMatch(/^This checkout cannot be adopted yet\. Go to the project folder and run `make-docs project state status` there before recovery\. Project folder: /);
 legacyStore(9,LEDGER_TABLES);
 const onSchema9=await quietSetup(['setup','--target',root,...QUIET,'--adopt']);
 expect(onSchema9.error?.message).toBe(onSchema10.error?.message);expectConvertedOnce();
});
it('#87: the foreign claim stop still comes after the schema 9 conversion for the new cases (MD10-K16 order)',async()=>{
 seedLedger({codex:true,'claude-code':true});foreign('occupant');legacyStore(9,LEDGER_TABLES);
 const run=await quietSetup(['setup','--target',root,...QUIET,'--adopt','--recover','resume','--no-designs']);
 expectConvertedOnce();
 expect(`${run.error?.message??''}\n${run.text}`).not.toMatch(/Fresh setup always installs|No unfinished project operation|cannot be adopted yet|does not need adoption/);
 expect(run.error).toMatchObject({pathClaim:{holder:{projectId:holder}}});
});
// Issue #87 review: each state runs on a schema 11 Store first, then the same state runs on a schema 9 Store. The
// rule: the error on schema 9 is the first error of the real run on schema 11.
const QUIET_NO_RESOURCES=[...QUIET_BASE,...NO_METHODS];
/** A folder state for the review findings of issue #87. Call it after the Store has its final schema. */
function issue87ReviewTarget(kind:string){
 // The checkout row of `root`: a project ID, no ledger, and no pending or failed operation.
 if(kind==='registered')return root;
 // The same row after a completed removal: its last completed operation is `setup.remove`.
 if(kind==='registered-removed'){withInstallationDatabase(root,db=>db.prepare("UPDATE installation_operations SET operation='setup.remove' WHERE checkout_id=?").run(checkoutId),{storeRoot:store});return root;}
 // A portable clone with a link in the path of its local resource copies.
 if(kind==='unsafe-resources'){const clone=portableClone(),elsewhere=path.join(temp,'elsewhere');mkdirSync(elsewhere,{recursive:true});symlinkSync(elsewhere,path.join(clone,'.make-docs/system'),'dir');return clone;}
 // A new folder with the same link and no project ID.
 if(kind==='fresh-unsafe-resources'){const fresh=path.join(temp,'fresh-link'),elsewhere=path.join(temp,'elsewhere');mkdirSync(path.join(fresh,'.make-docs'),{recursive:true});mkdirSync(elsewhere,{recursive:true});symlinkSync(elsewhere,path.join(fresh,'.make-docs/system'),'dir');return fresh;}
 // An installed project with no saved resource selection and the same link.
 if(kind==='installed-unsafe-resources'){seedLedger({codex:true,'claude-code':true});const elsewhere=path.join(temp,'elsewhere'),link=path.join(root,'.make-docs/system');mkdirSync(elsewhere,{recursive:true});if(!existsSync(link))symlinkSync(elsewhere,link,'dir');return root;}
 // An installed project whose ledger has the form of an installation before version 2.
 if(kind==='installed-pre-v2'){seedLedger({codex:true,'claude-code':true});withInstallationDatabase(root,db=>db.prepare("UPDATE installation_ledgers SET manifest_json=json_set(manifest_json,'$.schemaVersion',1) WHERE checkout_id=?").run(checkoutId),{storeRoot:store});return root;}
 // A config file behind a link.
 if(kind==='linked-config'){const folder=path.join(temp,'linked'),elsewhere=path.join(temp,'linked-elsewhere');mkdirSync(folder,{recursive:true});mkdirSync(elsewhere,{recursive:true});writeFileSync(path.join(elsewhere,'config.yaml'),`projectId: ${randomUUID()}\n`);symlinkSync(elsewhere,path.join(folder,'.make-docs'),'dir');return folder;}
 // A portable clone that holds one system reference only, so its local resource copies are incomplete.
 if(kind==='partial-resources'){const clone=portableClone();mkdirSync(path.join(clone,'.make-docs/system/references'),{recursive:true});writeFileSync(path.join(clone,'.make-docs/system/references/lifecycle.md'),readFileSync(path.join(__dirname,'../template/.make-docs/system/references/lifecycle.md')));return clone;}
 // An unregistered portable clone with a legacy manifest file that cannot be read.
 if(kind==='clone-bad-manifest'){const clone=portableClone();writeFileSync(path.join(clone,'.make-docs/manifest.json'),'{ not a manifest');return clone;}
 if(kind==='clone')return portableClone();
 if(kind==='fresh'){const fresh=path.join(temp,'fresh');mkdirSync(fresh,{recursive:true});return fresh;}
 // A project ID that is present and not valid.
 if(kind==='invalid-project-id'){const folder=path.join(temp,'bad-id');mkdirSync(path.join(folder,'.make-docs'),{recursive:true});writeFileSync(path.join(folder,'.make-docs/config.yaml'),'projectId: []\n');return folder;}
 // A config file that is not valid YAML.
 if(kind==='malformed-config'){const folder=path.join(temp,'bad-yaml');mkdirSync(path.join(folder,'.make-docs'),{recursive:true});writeFileSync(path.join(folder,'.make-docs/config.yaml'),'projectId: [\n');return folder;}
 throw new Error(kind);
}
/** Runs one setup on a schema 11 Store and on a schema 9 Store, each in a new folder state of the same kind. */
async function onBothSchemas(kind:string,flags:readonly string[],base:readonly string[]=QUIET,command:readonly string[]=['setup']){
 const report=(run:Awaited<ReturnType<typeof quietSetup>>,target:string)=>({message:run.error?.message??null,code:run.error?.code??null,text:run.text.split(target).join('<target>')});
 const first=issue87ReviewTarget(kind),onSchema10=report(await quietSetup([...command,'--target',first,...base,...flags]),first);
 expect(classifyStoreCheckpoint9State(store)).toMatchObject({state:'supported-current',schemaVersion:11});
 // A new Store and a new folder for the schema 9 run: the schema 11 run must leave nothing behind.
 if(first!==root)rmSync(first,{recursive:true,force:true});
 rmSync(store,{recursive:true,force:true});withInstallationOperation(root,'test.seed',()=>{},{storeRoot:store});checkoutId=withInstallationDatabase(root,db=>(db.prepare('SELECT checkout_id FROM installation_checkouts').get() as {checkout_id:string}).checkout_id,{storeRoot:store,readOnly:true});
 // A fixture that changes Store rows does it on the schema 11 Store, before the copy to schema 9.
 const storeFixture=kind==='registered-removed'||kind.startsWith('installed-')?issue87ReviewTarget(kind):null;legacyStore(9,LEDGER_TABLES);
 const target=storeFixture??issue87ReviewTarget(kind),before=storeFacts(),onSchema9=report(await quietSetup([...command,'--target',target,...base,...flags]),target);
 return {onSchema10,onSchema9,before};
}
it.each([
 ['finding 1: incomplete local resource copies come before a method error','partial-resources',['--adopt'],QUIET_BASE,/^Local resource copies are incomplete\. Supply `--project-resources <csv\|all\|none>` or review setup interactively\.$/],
 ['finding 1: incomplete local resource copies, with usable methods','partial-resources',['--adopt'],QUIET_NO_RESOURCES,/^Local resource copies are incomplete\./],
 ['finding 2: --adopt --recover restore in a registered checkout with no ledger','registered',['--adopt','--recover','restore'],QUIET,/^No unfinished project operation is available for setup recovery\.$/],
 ['finding 2: --adopt --recover resume in a registered checkout with no ledger','registered',['--adopt','--recover','resume'],QUIET,/^No unfinished project operation is available for setup recovery\.$/],
 ['finding 2: --adopt --no-plans in a registered checkout with no ledger','registered',['--adopt','--no-plans'],QUIET,/^Fresh setup always installs Designs, Plans, PRD, and Work\./],
 ['finding 2: --adopt with no method in a registered checkout with no ledger','registered',['--adopt'],QUIET,/^Codex is included but has no explicit method/],
 ['finding 2: --adopt in a registered checkout after a completed removal','registered-removed',['--adopt'],QUIET,/^This checkout does not need adoption\. This Store already has it at this path\. No project files changed\./],
 ['finding 2: --adopt --recover after a completed removal','registered-removed',['--adopt','--recover','resume'],QUIET,/^This checkout does not need adoption\./],
 ['finding 3: --recover resume in a clone with a legacy manifest that cannot be read','clone-bad-manifest',['--recover','resume'],QUIET,/^No unfinished project operation is available for setup recovery\.$/],
 ['finding 3: --recover restore in a clone with a legacy manifest that cannot be read','clone-bad-manifest',['--recover','restore'],QUIET,/^No unfinished project operation is available for setup recovery\.$/],
 ['finding 4: a project ID that is not valid','invalid-project-id',[],QUIET,/^Project config has an invalid projectId\.$/],
 ['finding 4: a project ID that is not valid, with --adopt','invalid-project-id',['--adopt'],QUIET,/^Project config has an invalid projectId\.$/],
 ['finding 4: a project ID that is not valid, with --recover and a document-type flag','invalid-project-id',['--recover','resume','--no-designs'],QUIET,/^Project config has an invalid projectId\.$/],
 ['finding 4: a config file that is not valid YAML','malformed-config',['--adopt'],QUIET,/^Project config is malformed; preserve it and correct it before setup\.$/],
 ['finding 4: a config file behind a link','linked-config',[],QUIET,/^Symbolic-link parent: /],
] as const)('#87 review: %s gives the first error of the schema 11 run on schema 9, before any Store change',async(_name,kind,flags,base,message)=>{
 const {onSchema10,onSchema9,before}=await onBothSchemas(kind,flags,base);
 expect(onSchema10.message).toMatch(message);
 expect(onSchema9).toEqual(onSchema10);
 expectStoreUnchanged(before);
});
it('#87 review: finding 4: setup reconfigure --yes with a project ID that is not valid stops before any Store change',async()=>{
 legacyStore(9);const target=issue87ReviewTarget('invalid-project-id'),before=storeFacts();
 const run=await quietSetup(['setup','reconfigure','--target',target,...QUIET]);
 expect(run.error).toMatchObject({code:'ownership-unverified',message:'Project config has an invalid projectId.'});expectStoreUnchanged(before);
});
it.each([
 // The real run prints a stop that is not an error. The check gives errors only, so it decides nothing.
 ['finding 2 deferral: plain setup --recover in a registered checkout with no ledger','registered',['--recover','restore'],/^This checkout is registered but Make Docs is not installed in it yet\. Run `.*make-docs setup --adopt --yes` to complete the install/],
 ['finding 2 deferral: plain setup in a registered checkout with no ledger','registered',[],/^This checkout is registered but Make Docs is not installed in it yet\./],
 ['finding 3 deferral: --recover in a clone with no manifest file','clone',['--recover','resume'],/^Run `.*make-docs setup --adopt --yes` to register this checkout/],
] as const)('#87 review: %s is not decided: the same stop comes after the conversion',async(_name,kind,flags,nextAction)=>{
 const {onSchema10,onSchema9}=await onBothSchemas(kind,flags),stop=(text:string)=>{const result=JSON.parse(text);return {status:result.status,failedCondition:result.failedCondition,nextAction:result.nextAction,projectChanged:result.project.changed};};
 expect(onSchema10.message).toBeNull();expect(stop(onSchema10.text)).toMatchObject({status:'blocked',failedCondition:'This checkout has a project ID but no installed record in this Store. No project files changed. Choose adoption or normal setup.',nextAction:expect.stringMatching(nextAction),projectChanged:false});
 expect(onSchema9.message).toBeNull();expect(stop(onSchema9.text)).toEqual(stop(onSchema10.text));expectConvertedOnce();
});
it('#87 second review: the JSON result of the adoption choice stop after a conversion is true and has the Store facts of a completed run',async()=>{
 const facts=(text:string)=>{const result=JSON.parse(text.trim().split('\n').at(-1)!);return {result,store:{...result.store},migration:result.storeMigration};};
 const stopped=await onBothSchemas('clone',[]);expectConvertedOnce();
 const stop=facts(stopped.onSchema9.text);
 expect(stop.result).toMatchObject({status:'blocked',project:{changed:false,mutationState:'none'}});expect(stop.result.failedCondition).not.toMatch(/before any write|Nothing changed/);
 // `storeMigration` names the conversion and its backup. With no conversion it is null.
 expect(stop.migration).toMatchObject({summary:expect.any(String),backupPath:expect.stringContaining('.backup'),backupDigest:expect.stringMatching(/^sha256:/)});expect(facts(stopped.onSchema10.text).migration).toBeNull();
 const completed=await onBothSchemas('fresh',[],[...QUIET_BASE,'--project-resources','none','--no-codex','--no-claude-code','--no-github-copilot']),done=facts(completed.onSchema9.text);
 expect(done.result.status).toBe('complete');expect(done.migration).toMatchObject({backupPath:expect.stringContaining('.backup')});
 // `store` is the state after the conversion: schema 11, and no further Store change. Every setup result says the same.
 expect(stop.store).toEqual(done.store);expect(stop.store).toMatchObject({state:'supported-current',sourceSchemaVersion:11,mutationState:'none',changes:[]});
});
it.each([[['--no-designs'],false],[[],true]] as const)('#87: a pending tool operation of the Store does not change the result on schema 9 (%j)',async(flags,completes)=>{
 withInstallationDatabase(root,db=>{db.prepare("INSERT INTO tool_operations (operation_id,operation,status,pid,hostname,metadata_json,started_at) VALUES ('other-work','tool.update','pending',1,'host','{}','2026-12-01T00:00:00.000Z')").run();},{storeRoot:store,skipPreparation:true});
 legacyStore(9,['tool_operations']);const fresh=path.join(temp,'fresh-tool');mkdirSync(fresh);const before=storeFacts();
 const run=await quietSetup(['setup','--target',fresh,...QUIET,...NO_METHODS,...flags]);
 if(completes){expect(run.error).toBeNull();expectConvertedOnce();}
 else{expect(run.error?.message).toMatch(/^Fresh setup always installs Designs/);expectStoreUnchanged(before);}
});
it('#87 review: the adoption stop after a conversion says only that no project files changed',async()=>{
 legacyStore(9);const clone=path.join(temp,'clone-text');mkdirSync(path.join(clone,'.make-docs'),{recursive:true});writeFileSync(path.join(clone,'.make-docs/config.yaml'),`projectId: ${randomUUID()}\n`);
 // Setup prints text only when standard output is a terminal.
 const before=Object.getOwnPropertyDescriptor(process.stdout,'isTTY');Object.defineProperty(process.stdout,'isTTY',{configurable:true,value:true});
 let run:Awaited<ReturnType<typeof quietSetup>>;
 try{run=await quietSetup(['setup','--target',clone,...QUIET.filter(flag=>flag!=='--json')]);}
 finally{if(before)Object.defineProperty(process.stdout,'isTTY',before);else delete (process.stdout as {isTTY?:boolean}).isTTY;}
 expect(run.error).toBeNull();expectConvertedOnce();
 expect(run.text).toContain('Setup stopped. No project files changed. Run `');expect(run.text).not.toContain('before any write');
});
it('#87 review: finding 3 deferral: a legacy manifest that cannot be read is a state stop when the run has no --recover',async()=>{
 const {onSchema10,onSchema9}=await onBothSchemas('clone-bad-manifest',[]);
 expect(onSchema10.message).toMatch(/^Legacy installation state requires review before setup: Legacy manifest: /);
 expect(onSchema9.message).toBe(onSchema10.message);expectConvertedOnce();
});
// Second review, item a: the real run reads the local resource copies before the machine inputs when it has no
// `--project-resources` flag. A link in that path makes the read fail, and that failure is not an input error. So
// the check decides nothing about the machine inputs, in every branch, and the conversion comes first.
it.each([
 ['a new folder','fresh-unsafe-resources',['setup'],[]],
 ['a new folder, with usable methods','fresh-unsafe-resources',['setup'],NO_METHODS],
 ['a new folder, with a key rotation and no MCP method','fresh-unsafe-resources',['setup'],[...NO_METHODS,'--rotate-mcp']],
 ['an installed project','installed-unsafe-resources',['setup'],[]],
 ['an adoption','unsafe-resources',['setup'],['--adopt']],
 ['setup reconfigure of an installed project','installed-unsafe-resources',['setup','reconfigure'],['--no-github-copilot']],
] as const)('#87 second review: local resource copies that cannot be read safely are not decided (%s)',async(_name,kind,command,flags)=>{
 const {onSchema10,onSchema9}=await onBothSchemas(kind,flags,QUIET_BASE.filter(flag=>command.length===1||flag!=='--no-skills'),command);
 expect(onSchema10.message).toMatch(/^Unsafe resource inference path |symbolic link/i);expect(onSchema10.message).not.toMatch(/has no explicit method|Local resource copies are incomplete/);
 expect(onSchema9).toEqual(onSchema10);expectConvertedOnce();
});
it.each([
 ['a document-type flag on a new folder','fresh-unsafe-resources',['setup'],['--no-designs'],QUIET_BASE,/^Fresh setup always installs Designs, Plans, PRD, and Work\./],
 ['reconfigure of a folder with no install','fresh-unsafe-resources',['setup','reconfigure'],['--no-github-copilot'],QUIET_BASE,/^No make-docs manifest was found in the target directory/],
 ['reconfigure with no selection flag','installed-unsafe-resources',['setup','reconfigure'],[],RECONFIGURE_YES,/requires at least one selection flag/],
 ['a method error when the run has --project-resources','fresh-unsafe-resources',['setup'],[],QUIET,/^Codex is included but has no explicit method/],
] as const)('#87 second review: %s comes before the read of the local resource copies, so it still stops before any Store change',async(_name,kind,command,flags,base,message)=>{
 const {onSchema10,onSchema9,before}=await onBothSchemas(kind,flags,base,command);
 expect(onSchema10.message).toMatch(message);expect(onSchema9).toEqual(onSchema10);expectStoreUnchanged(before);
});
it('#87 second review: an installed project from before version 2 gives its state stop, not a method error',async()=>{
 const {onSchema10,onSchema9}=await onBothSchemas('installed-pre-v2',[]);
 expect(onSchema10.message).toBeNull();expect(onSchema10.text).toContain('Setup cancelled. The existing pre-v2 install was left untouched.');
 expect(onSchema9.message).toBeNull();expect(onSchema9.text).toContain('Setup cancelled. The existing pre-v2 install was left untouched.');expectConvertedOnce();
});
it.each([
 ['--adopt of a registered checkout with no ledger','registered',['--adopt',...NO_METHODS],QUIET],
 ['--adopt of a clone with incomplete local resource copies and --project-resources','partial-resources',['--adopt',...NO_METHODS],QUIET],
] as const)('#87 review: a valid run (%s) still converts once with one backup',async(_name,kind,flags,base)=>{
 legacyStore(9);const target=issue87ReviewTarget(kind);
 // Only the conversion is under test. A later setup step may still stop this fixture.
 const run=await quietSetup(['setup','--target',target,...base,...flags]);
 expect(`${run.error?.message??''}\n${run.text}`).not.toMatch(/No unfinished project operation|Fresh setup always installs|Local resource copies are incomplete|has no explicit method|invalid projectId/);expectConvertedOnce();
});
// Issue #88 item 3: `setup --adopt` in a folder with no project ID has its own text. It does not talk about a checkout move.
it.each([true,false])('#88: setup --adopt with no project ID gives the adoption text and a next step (schema 9 Store: %s)',async schema9=>{
 const target=issue87Target('fresh',schema9);
 const run=await quietSetup(['setup','--target',target,...QUIET,'--adopt']);
 expect(run.error?.message).toMatch(/^This checkout cannot be adopted yet\. `\.make-docs\/config\.yaml` in this folder has no valid `projectId`, and `setup --adopt` keeps the project ID of a checkout\. No project files changed\. To set up a new project in this folder, run `.*make-docs setup` without `--adopt`\. To adopt an existing project, first restore its `\.make-docs\/config\.yaml` with the `projectId`, then run `.*make-docs setup --adopt` again\.$/);
 expect(run.error?.message).not.toMatch(/checkout move/);
 expect(run.error?.nextAction).toMatch(/^To set up a new project in this folder, run `.*make-docs setup` without `--adopt`\./);expect(run.error?.message.endsWith(run.error.nextAction)).toBe(true);
 // The checkout move preview keeps its own text and its JSON fields.
 expect(previewInstallationCheckoutMove(target,undefined,store)).toMatchObject({status:'none',projectId:null,nextAction:'A valid projectId in .make-docs/config.yaml is required before checkout move.'});
});
function cli(args:string[], selectedStore=store, home=temp){return spawnSync(process.execPath,[binary,...args],{cwd:temp,env:{...process.env,HOME:home,MAKE_DOCS_HOME:selectedStore,CODEX_HOME:path.join(home,'codex'),CLAUDE_CONFIG_DIR:path.join(home,'claude'),XDG_CONFIG_HOME:path.join(home,'copilot'),npm_config_prefix:path.join(home,'npm')},encoding:'utf8',timeout:60000});}
it.each([false,true])('MD10-K1/K3/K4/K24: real CLI adopts B after release; held name=%s',sameName=>{
 const portable=path.join(temp,'occupant'),otherStore=path.join(temp,'other-store'),home=path.join(temp,'other-home');mkdirSync(portable);mkdirSync(home);const setup=cli(['setup','--target',portable,'--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json'],otherStore,home);expect(setup.status,setup.stderr||setup.stdout).toBe(0);
 const occupantConfig=parseDocument(readFileSync(path.join(portable,'.make-docs/config.yaml'),'utf8')).toJS(),occupant=occupantConfig.projectId;if(sameName)withInstallationDatabase(root,db=>db.prepare('UPDATE project_register SET project_name=? WHERE project_id=?').run(occupantConfig.projectName,holder),{storeRoot:store});
 const moved=path.join(temp,'moved-holder');renameSync(root,moved);cpSync(portable,root,{recursive:true});const before=readFileSync(path.join(moved,'.make-docs/config.yaml')),mtime=statSync(path.join(moved,'.make-docs/config.yaml')).mtimeMs;
 const preview=cli(['project','release','preview','--target-root',root,'--json']);expect(preview.status,preview.stderr).toBe(0);const p=JSON.parse(preview.stdout);expect(p.status).toBe('ready');
 const applied=cli(['project','release','apply','--checkout',checkoutId,'--review',p.reviewDigest,'--target-root',root,'--json']);expect(applied.status,applied.stderr).toBe(0);expect(JSON.parse(applied.stdout)).toMatchObject({release:{status:'completed'},nextAction:expect.stringContaining('setup --adopt')});if(sameName){const refused=cli(['setup','--target',root,'--adopt','--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json']);expect(JSON.parse(refused.stdout).status,refused.stdout+refused.stderr).not.toBe('complete');expect(refused.stdout+refused.stderr).toContain(occupantConfig.projectName);writeFileSync(path.join(root,'.make-docs/config.yaml'),JSON.stringify({...occupantConfig,projectName:'distinct-occupant'}));}
 const adopted=cli(['setup','--target',root,'--adopt','--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json']);expect(adopted.status,adopted.stderr||adopted.stdout).toBe(0);expect(getInstallationCheckoutId(root,store)).not.toBe(checkoutId);expect(readFileSync(path.join(moved,'.make-docs/config.yaml'))).toEqual(before);expect(statSync(path.join(moved,'.make-docs/config.yaml')).mtimeMs).toBe(mtime);if(occupant)expect(readInstallationStatus(root,store)).toMatchObject({projectId:occupant});
});
it('MD10-K5: simultaneous real CLI applies produce one release and one receipt',async()=>{
 foreign();const p=previewInstallationCheckoutRelease(root,store);const args=['project','release','apply','--checkout',checkoutId,'--review',p.reviewDigest!,'--target-root',root,'--json'];
 const launch=(name:string)=>new Promise<any>((resolve,reject)=>{const home=path.join(temp,name);mkdirSync(home);const child=spawn(process.execPath,[binary,...args],{cwd:temp,env:{...process.env,HOME:home,MAKE_DOCS_HOME:store,CODEX_HOME:path.join(home,'codex'),CLAUDE_CONFIG_DIR:path.join(home,'claude'),XDG_CONFIG_HOME:path.join(home,'copilot'),npm_config_prefix:path.join(home,'npm')}});let out='',err='';child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);child.on('error',reject);child.on('close',code=>code===0?resolve(JSON.parse(out)):reject(Error(err||out)));});
 const results=await Promise.all([launch('home-a'),launch('home-b')]);expect(results.map(x=>x.release.status).sort()).toEqual(['already-recorded','completed']);expect(snapshot().installation_checkout_releases).toHaveLength(1);expect(snapshot().store_request_receipts).toHaveLength(1);
});

it('MD10-K7: config, generation, key and Store selection invalidate a review without mutation',()=>{
 foreign();const p=previewInstallationCheckoutRelease(root,store);const original=readFileSync(path.join(root,'.make-docs/config.yaml'));writeFileSync(path.join(root,'.make-docs/config.yaml'),original.toString()+' ');let before=snapshot();expect(()=>applyReview(p)).toThrow(/stale/);expect(snapshot()).toEqual(before);writeFileSync(path.join(root,'.make-docs/config.yaml'),original);
 for(const column of ['claim_generation','root_path_key']){withInstallationDatabase(root,db=>db.prepare(`UPDATE installation_checkouts SET ${column}=? WHERE checkout_id=?`).run(column==='claim_generation'?2:'changed-key',checkoutId),{storeRoot:store});before=snapshot();expect(()=>applyReview(p)).toThrow(/stale/);expect(snapshot()).toEqual(before);}
 const other=path.join(temp,'copy-store');cpSync(store,other,{recursive:true});expect(()=>applyInstallationCheckoutRelease(root,checkoutId,p.reviewDigest!,other,{route:'direct-cli'})).toThrow(/stale/);
});
it('MD10-K12: active work claims and open units are informational and retained',()=>{
 withInstallationDatabase(root,db=>{const cols='project_id,store_id,kind,coordinate,parent_store_id,title,status,unresolved_dependencies_json,gates_json,blockers_json,source_path,copy_state,revision';db.prepare(`INSERT INTO work_units (${cols}) VALUES (?,'wu-wave00001','wave','W36',NULL,'Wave','open','[]','[]','[]','docs/work/example/00-index.md','kept',1)`).run(holder);db.prepare(`INSERT INTO work_units (${cols}) VALUES (?,'wu-phase0001','phase','W36 R0 P16','wu-wave00001','Phase','open','[]','[]','[]','docs/work/example/16-phase.md','kept',1)`).run(holder);db.prepare("INSERT INTO work_claims(claim_id,project_id,unit_store_id,claimant,claimed_at,renewed_at,expires_at) VALUES ('wc-claim0001',?,'wu-phase0001','fixture','2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z','2099-01-01T00:00:00.000Z')").run(holder);},{storeRoot:store});foreign();const before=snapshot(),p=previewInstallationCheckoutRelease(root,store);expect(p).toMatchObject({status:'ready',holderOpenWorkClaims:1});applyReview(p);expect(snapshot().work_claims).toEqual(before.work_claims);expect(snapshot().work_units).toEqual(before.work_units);
});
it.each(['unreadable','zero-facts','claimed-target'])('MD10-K19: reclaim %s refuses without inheriting state',mode=>{
 seedProof();foreign();applyReview();const target=reclaimTarget();if(mode==='unreadable')withInstallationDatabase(root,db=>db.prepare('UPDATE installation_checkouts SET verification_json=? WHERE checkout_id=?').run('{bad',checkoutId),{storeRoot:store});if(mode==='zero-facts')writeFileSync(path.join(target,'owned.md'),'different');if(mode==='claimed-target'){const source=root;root=target;foreign();withInstallationOperation(root,'test.target-claimed',()=>{},{storeRoot:store});root=source;}
 const before=snapshot(),p=previewInstallationCheckoutMove(target,checkoutId,store);expect(p.candidates.every(c=>!c.reviewDigest)).toBe(true);expect(()=>applyInstallationCheckoutMove(target,checkoutId,{kind:'released',releaseId:'unreviewed'},'a'.repeat(64),store)).toThrow();expect(snapshot()).toEqual(before);
});
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
it('MD10-K14/K25: authenticated stdio transport previews and refuses apply in the same session',async()=>{
 foreign();grant();const before=snapshot();const client=new Client({name:'p16-release-proof',version:'1.0.0'},{capabilities:{}});await client.connect(new StdioClientTransport({command:process.execPath,args:[binary,'mcp','--profile','setup'],cwd:root,env:Object.fromEntries(Object.entries(process.env).filter((entry):entry is [string,string]=>typeof entry[1]==='string')),stderr:'pipe'}));
 try{const tools=await client.listTools();expect(tools.tools.filter(t=>t.name.startsWith('project_release_')).map(t=>t.name).sort()).toEqual(['project_release_apply','project_release_preview']);const response=await client.callTool({name:'project_release_preview',arguments:{targetRoot:root}});expect(response.isError).not.toBe(true);const text=(response.content as any[]).find(c=>c.type==='text').text,p=JSON.parse(text).result;expect(p).toMatchObject({status:'ready',callerAdmitted:false});const denied=await client.callTool({name:'project_release_apply',arguments:{targetRoot:root,checkoutId,reviewDigest:p.reviewDigest,allowWrite:true}});expect(denied.isError).toBe(true);expect(JSON.stringify(denied)).toContain('terminal');expect(snapshot()).toEqual(before);}finally{await client.close();}
});
it.skipIf(!process.env.W36_PUBLISHED_CLI)('MD10-K17: published 2.1.1 refuses released schema 11 entry points without mutation',()=>{
 foreign();applyReview();const before=snapshot(),config=readFileSync(path.join(root,'.make-docs/config.yaml'));
 for(const args of [['project','state','status','--target-root',root,'--json'],['project','list','--json'],['setup','store','check','--json'],['setup','store','clean','--yes','--json'],['project','checkpoint','--target-root',root,'--json'],['setup','--target',root,'--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--json']]){const result=spawnSync(process.execPath,[process.env.W36_PUBLISHED_CLI!,...args],{cwd:root,env:process.env,encoding:'utf8',timeout:60000});expect(result.stdout+result.stderr).toMatch(/schema|newer|unsafe|null|not supported/i);expect(snapshot()).toEqual(before);expect(readFileSync(path.join(root,'.make-docs/config.yaml'))).toEqual(config);}
});
it('decision #22: foreign-claim next actions lead to preview and a question, never apply',async()=>{
 foreign();const status=readInstallationStatus(root,store) as any;for(const claim of [status.pathClaim,previewInstallationCheckoutMove(root,undefined,store).pathClaim]){expect(claim?.nextAction).toContain('project release preview');expect(claim?.nextAction).toContain('Ask the person:');expect(claim?.nextAction).not.toContain('project release apply');}
 for(const args of [['setup','--target',root,'--yes','--json'],['work','next','--target-root',root,'--json']]){const result=cli(args);expect(result.stdout+result.stderr).toContain('project release preview');expect(result.stdout+result.stderr).toContain('Ask the person:');expect(result.stdout+result.stderr).not.toContain('project release apply');}
});
it('K5 row 12: postcommit inspection failure reports the committed release and unsafe finding',()=>{
 foreign();const result=applyReview(undefined,{route:'direct-cli',testHooks:{afterCommit:()=>{throw Error('injected postcommit inspection failure');}}});expect(result).toMatchObject({release:{status:'completed'},unsafeFinding:{code:'store-unsafe'},followUp:{status:'failed'}});expect(snapshot().installation_checkout_releases).toHaveLength(1);expect(snapshot().store_request_receipts).toHaveLength(1);
});

it('decision #22: upstream and installed lifecycle require a current instruction naming and releasing this claim',()=>{
 const relative='.make-docs/system/references/lifecycle.md',repo=path.resolve(import.meta.dirname,'../../..');const upstream=readFileSync(path.join(repo,'packages/docs/template',relative),'utf8'),installed=readFileSync(path.join(repo,relative),'utf8');expect(installed).toBe(upstream);expect(upstream).toContain("Apply a release only when the person's current instruction names this claim (the checkout or folder) and asks to release it.");expect(upstream).toContain('A general setup or repair request is not enough:');
});
