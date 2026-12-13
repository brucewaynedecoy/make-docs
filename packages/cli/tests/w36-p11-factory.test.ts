import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { parse, stringify } from 'yaml';
import { createExecutionContext } from '../src/operations/context';
import { invokeOperation } from '../src/operations/registry';
import { prepareGenericMcpSetup, applyGenericMcpSetup } from '../src/generic-mcp-setup';
import { verifyMakeDocsExecutable } from '../src/harness-access';
import { migrateStoreDatabaseAtCheckpoint9, type StoreDatabase } from '../src/store/database';
import { withStoreWriteDatabase, withStoreReadOnlyDatabase } from '../src/store/installation-state';
import { writeWorkStore, createQuickItem, claimWorkUnit } from '../src/store/work-store';
import { createLifecycleRun } from '../src/store/lifecycle-runs';
import { insertEvidenceEvent } from '../src/store/evidence-events';
import { startDecisionScope } from '../src/store/decisions';
import { factoryCanonicalDigest } from '../src/operations/factory/plan';
const CLI = path.resolve(import.meta.dirname,'../dist/index.js');
const selection={provider:'fixture-provider',model:'fixture-model',effort:'standard'};
const finalSelection={...selection,effort:'extended'};
const catalog={provider:selection.provider,model:selection.model,efforts:['standard','extended'],source:'fixture-listing',observedAt:new Date().toISOString(),toolVersion:'1'};
let root:string, store:string, project:string, projectId:string, unit:string, unitId:string, claimId:string, client:Client|undefined, serial:number, mode:'cli'|'mcp';
const now=()=>new Date().toISOString();
function raw(args:string[]) {const child=spawnSync(process.execPath,[CLI,...args,'--json'],{cwd:project,env:{...process.env},encoding:'utf8',timeout:60000});if(child.error)throw child.error;try{return JSON.parse(child.stdout);}catch{throw Error(`No CLI JSON: ${child.stderr.slice(0,600)} ${child.stdout.slice(0,300)}`);}}
function argv(id:string,input:Record<string,any>) {const args=id.split('.');const position=id==='factory.workflow.save'?'workflow':id==='factory.assignment.start'?'unit':id==='factory.assignment.save'?'assignmentId':null;if(position){args.push(input[position]);}const names:Record<string,string>={grants:'grants-json',ownerAnswer:'owner-answer-json',snapshot:'snapshot-json',observed:'observed-json',partLabel:'part',toolId:'tool'};for(const [key,value] of Object.entries(input)){if(key===position||value===undefined)continue;const flag=names[key]??key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());if(typeof value==='boolean'){if(value)args.push('--'+flag);}else if(key==='resetSubjects'){for(const v of value)args.push('--reset-subject',v);}else args.push('--'+flag,typeof value==='object'?Array.isArray(value)?value.join(','):JSON.stringify(value):String(value));}return args;}
async function call(id:string,input:Record<string,any>) {input={...(id.startsWith('factory.')?{targetRoot:project}:{}),...input};if(mode==='cli')return raw(argv(id,input));const response=await client!.callTool({name:id.replaceAll('.','_'),arguments:{...input,...(!/\.(list|show|status)$/.test(id)?{allowWrite:true}:{})}});const structured=response.structuredContent as any;if(structured)return structured.result??structured;const text=(response.content as any[]).find(c=>c.type==='text')?.text;const parsed=JSON.parse(text);return parsed.result&&typeof parsed.result==='object'?parsed.result:parsed;}
async function source(id:string,input:Record<string,unknown>){return (await invokeOperation(id,{...(id==='factory.tools.save'?{}:{targetRoot:project}),...input},createExecutionContext({surface:'test',writesAllowed:true,storeRoot:store,cwd:project}))).value as any;}
const read=<T=any>(fn:(db:StoreDatabase)=>T)=>withStoreReadOnlyDatabase(store,fn);
const write=<T=any>(fn:(db:StoreDatabase)=>T)=>withStoreWriteDatabase(store,fn);
const rows=(table:string)=>read(db=>db.prepare(`SELECT * FROM ${table}`).all()) as any[];
const subjects=()=>rows('factory_correction_subjects');
const snapshot=(final=false)=>read(db=>{const plan=db.prepare("SELECT * FROM factory_workflow_plans ORDER BY revision DESC LIMIT 1").get() as any;return {planRevision:plan.revision,planDigest:plan.plan_digest,bindingDigest:factoryCanonicalDigest(JSON.parse(plan.plan_json).binding),selection:final?finalSelection:selection,available:true,catalogEntry:catalog};});
async function start(extra:Record<string,unknown>={}){return call('factory.assignment.start',{workflow:'ship',unit,role:'builder',runId:'run-1',claimId,requestId:'start-'+(++serial),snapshot:snapshot(extra.attempt==='final-escalation'),...extra});}
async function save(a:any,extra:Record<string,unknown>={}){return call('factory.assignment.save',{assignmentId:a.assignmentId,expectedVersion:a.version,claimId,requestId:'save-'+(++serial),...extra});}
async function grant(action='final-escalation',extra:Record<string,unknown>={}){return call('factory.workflow.save',{workflow:'ship',requestId:'grant-'+(++serial),grants:{add:[{action,scope:'once',grantedBy:'Owner',...(action==='final-escalation'?{permittedSelection:finalSelection}:{})}]},...extra});}
async function running(extra={}){let r=await start(extra);expect(r.result,JSON.stringify(r)).toBe('started');r=await save(r.assignment,{launchState:'launching'});expect(r.result,JSON.stringify(r)).toBe('updated');r=await save(r.assignment,{status:'running',reason:'tool-started',taskHandle:'handle-'+serial});expect(r.result,JSON.stringify(r)).toBe('updated');return r.assignment;}
async function correction(a:any,findings=['F1'],extra={}){let r=await save(a,{status:'returned',reason:'result-returned'});expect(r.result,JSON.stringify(r)).toBe('updated');return save(r.assignment,{status:'needs-correction',reason:'defects-found',findings,...extra});}
async function atLimit(findings=['F1'],role='builder'){let a=await running({role});for(let n=0;n<3;n++){if(n){const r=await save(a,{status:'running',reason:'tool-started'});a=r.assignment;}const r=await correction(a,findings);expect(r.result,JSON.stringify(r)).toBe('updated');a=r.assignment;}const r=await save(a,{status:'cancelled',reason:'round-limit-reached'});expect(r.result).toBe('updated');return subjects().find(s=>s.root_finding_id===findings[0]);}
function scope(){return withStoreWriteDatabase(store,db=>startDecisionScope(db,{projectId,requestId:'scope',name:'Run choices',target:{kind:'run',runId:'run-1'},delegation:[],alsoStop:[],mode:'decision-log',end:[{kind:'run-ended'}],source:{reference:'owner-message',summary:'Save answers',time:now()},ownerLabel:'Owner'}).result.scopeId,{transaction:false});}
function ownerAnswer(scopeId:string){return {scopeId,expectedVersion:1,subject:'One final attempt',basisSource:'owner-message',pick:'Run the configured final attempt',optionNotPicked:'Stop now',reason:'Owner authorized one attempt',work:{runId:'run-1'},actor:{kind:'owner',label:'Owner'},stopSet:{mandatory:[],levelOne:[]}};}
async function fixture(surface:'cli'|'mcp'){
 mode=surface;serial=0;root=mkdtempSync(path.join(os.tmpdir(),'p11-factory-'));store=path.join(root,'store');project=path.join(root,'project');mkdirSync(project);
 for(const key of ['HOME','CODEX_HOME','CLAUDE_CONFIG_DIR','COPILOT_HOME','XDG_CONFIG_HOME','NPM_CONFIG_PREFIX']){const v=path.join(root,key);mkdirSync(v);vi.stubEnv(key,v);}vi.stubEnv('MAKE_DOCS_HOME',store);
 const plan=prepareGenericMcpSetup({clientLabel:'p11-fixture',storeRoot:store,executable:verifyMakeDocsExecutable({executablePath:CLI})});applyGenericMcpSetup(plan);const connection=(plan.configuration as any).mcpServers['make-docs'].env;for(const [k,v] of Object.entries(connection))vi.stubEnv(k,String(v));
 const setup=raw(['setup','--target',project,'--yes','--no-codex','--no-claude-code','--no-skills','--generic-mcp-client','p11-fixture']);expect(setup.result??setup.status).not.toBe('refused');
 const file=path.join(project,'.make-docs/config.yaml');const config=parse(readFileSync(file,'utf8'));projectId=config.projectId;config.projectName='p11-fixture';config.factory={workflows:{ship:{type:'p11-flow',typeVersion:1,roles:Object.fromEntries(['builder','fixer'].map(role=>[role,{job:'Fix one issue',capabilities:['read-write-files'],returns:'Result and evidence',context:[],selection}])),finalEscalation:{enabled:true,selection:finalSelection},humanChannel:'wait-in-session'}}};writeFileSync(file,stringify(config));
 const types=path.join(project,'docs/assets/project/factory/workflows');mkdirSync(types,{recursive:true});writeFileSync(path.join(types,'p11-flow.md'),'# Fixture workflow\n\nType version: 1\n\n## Roles\n\n| Role | Job |\n| --- | --- |\n| builder | Build |\n');
 withStoreWriteDatabase(store,db=>createLifecycleRun(db,{projectId,runId:'run-1',lifecycleStage:'implementation',committedAt:now()}),{transaction:false});
 writeWorkStore(project,(db,p)=>{projectId=p.projectId;const u=createQuickItem(db,projectId,{title:'Fix issues',body:null,links:[]});unit=u.coordinate;unitId=u.storeId;const c=claimWorkUnit(db,{unitStoreId:unitId,claimant:'foreman',taskHandle:'run-1',ttlSeconds:3600,expectedVersion:u.revision,takeover:null});if(c.result!=='claimed')throw Error('Claim refused');claimId=c.claim.claimId;},{storeRoot:store});
 migrateStoreDatabaseAtCheckpoint9(store,{receiptId:`sha256:${'a'.repeat(64)}`,checkpoint:9,projectRootDigest:'0'.repeat(64),snapshotId:`sha256:${'b'.repeat(64)}`,committedAt:now(),receiptJson:'{}'});
 expect((await source('factory.tools.save',{tools:[{toolId:'tool-a',expectedVersion:null,kind:'agent-harness',label:'Fixture tool',state:'available',reportedVersion:'1',selectionCatalog:[catalog],capabilities:['read-write-files'],proofs:[{capabilityId:'read-write-files',method:'Fixture write/read',toolVersion:'1',provedAt:now(),result:'proved',notCovered:[]}]}]})).result).toBe('saved');
 const saved=await source('factory.workflow.save',{workflow:'ship',binding:{roles:{builder:'tool-a',fixer:'tool-a'},worktreeMethod:'none',channelRef:null,wakeMethod:'person',wakeRef:null,knownLosses:[]}});expect(saved.result,JSON.stringify(saved)).toBe('saved');expect((await source('factory.proof.save',{workflow:'ship',outcome:'passed',testTask:'Write/read fixture',planDigest:saved.revision.planDigest,path:['worker','review'],manualSteps:[]})).result).toBe('saved');
 write(db=>insertEvidenceEvent(db,{projectId,eventId:'review',unitKey:unitId,waveSlug:'',phasePath:'',kind:'review',schema:'typed',payload:{findings:[{findingId:'F1',severity:'high',summary:'First issue'},{findingId:'F2',severity:'high',summary:'Second issue'}]},origin:'recorded',recordedAt:now()}));
 if(surface==='mcp'){client=new Client({name:'p11-proof',version:'1'},{capabilities:{}});await client.connect(new StdioClientTransport({command:process.execPath,args:[CLI,'mcp','--profile','all'],cwd:project,env:{...process.env} as Record<string,string>,stderr:'pipe'}));}
}
afterEach(async()=>{if(client){await client.close();client=undefined;}vi.restoreAllMocks();vi.unstubAllEnvs();if(root)rmSync(root,{recursive:true,force:true});});
async function replan(roundLimit=3,enabled=true){
 const file=path.join(project,'.make-docs/config.yaml');const c=parse(readFileSync(file,'utf8'));c.factory.workflows.ship.roundLimit=roundLimit;c.factory.workflows.ship.finalEscalation.enabled=enabled;writeFileSync(file,stringify(c));
 const v=rows('factory_workflow_bindings')[0].entry_version;const saved=await source('factory.workflow.save',{workflow:'ship',expectedVersion:v,binding:{roles:{builder:'tool-a',fixer:'tool-a'},worktreeMethod:'none',channelRef:null,wakeMethod:'person',wakeRef:null,knownLosses:[]}});expect(saved.result,JSON.stringify(saved)).toBe('saved');expect((await source('factory.proof.save',{workflow:'ship',expectedVersion:rows('factory_proof_results').find(r=>r.outcome==='passed').entry_version,outcome:'passed',testTask:'Write/read fixture',planDigest:saved.revision.planDigest,path:['worker','review'],manualSteps:[]})).result).toBe('saved');
}
async function revoke(g:any){return call('factory.workflow.save',{workflow:'ship',requestId:'revoke-'+(++serial),grants:{revoke:[{grantId:g.grants.added[0].grantId,expectedVersion:rows('factory_grants').find(r=>r.grant_id===g.grants.added[0].grantId).entry_version}]}});}
function asyncCli(id:string,input:Record<string,unknown>):Promise<any>{return new Promise((resolve,reject)=>{const child=spawn(process.execPath,[CLI,...argv(id,{targetRoot:project,...input}),'--json'],{cwd:project,env:{...process.env}});let out='';let err='';child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);child.on('error',reject);child.on('close',()=>{try{resolve(JSON.parse(out));}catch{reject(Error(err.slice(0,300)));}});});}
async function parallelCall(id:string,input:Record<string,unknown>){
 if(mode==='cli')return asyncCli(id,input);
 const peer=new Client({name:'p11-race',version:'1'},{capabilities:{}});await peer.connect(new StdioClientTransport({command:process.execPath,args:[CLI,'mcp','--profile','all'],cwd:project,env:{...process.env} as Record<string,string>,stderr:'pipe'}));
 try{const response=await peer.callTool({name:id.replaceAll('.','_'),arguments:{targetRoot:project,...input,allowWrite:true}});return (response.structuredContent as any).result;}finally{await peer.close();}
}
for(const surface of ['cli','mcp'] as const)describe(surface,()=>{
 beforeEach(()=>fixture(surface));
 it('P11 correction: quick-item findings resolve by store ID and coordinate over CLI/MCP',async()=>{
  await correction(await running(),['F1']);
  const invoke=async(target:string,extra:Record<string,unknown>)=>mode==='cli'?raw(['work','evidence','checkpoint',target,'--checkpoint-id',String(extra.checkpointId),'--resolve',String(extra.resolve),'--reason','Verified repair']):call('work.evidence.checkpoint',{target,repoRoot:project,checkpointId:extra.checkpointId,resolve:[extra.resolve],reason:'Verified repair'});
  expect((await invoke(unitId,{checkpointId:'quick-resolve-1',resolve:'F1'})).status).toBe('recorded');
  expect((await invoke(unit,{checkpointId:'quick-resolve-2',resolve:'F2'})).status).toBe('recorded');
  expect(rows('work_evidence_findings').every(f=>f.state==='resolved')).toBe(true);
  expect(subjects().every(s=>s.status==='resolved')).toBe(true);
 });
 it('MD3-C1/C2/C3/C13: per-issue count, independent parts and mandatory findings',async()=>{let a=await running();let r=await save(a,{status:'returned',reason:'result-returned'});a=r.assignment;r=await save(a,{status:'needs-correction',reason:'defects-found'});expect(r.code).toBe('correction-subject-required');r=await save(a,{status:'needs-correction',reason:'defects-found',findings:['F1']});expect(r.result).toBe('updated');expect(subjects()[0].rounds_used).toBe(1);a=await running({role:'fixer',partLabel:'parallel'});r=await correction(a,['F2']);expect(r.result).toBe('updated');expect(subjects().map(s=>s.rounds_used)).toEqual([1,1]);});
 it('MD3-C6/C7 without scope/L5: configured final grant, receipt replay and conflict',async()=>{await atLimit();const g=await grant();expect(g.result,JSON.stringify(g)).toBe('saved');const input={attempt:'final-escalation',findings:['F1'],requestId:'final'};const r=await start(input);expect(r.result,JSON.stringify(r)).toBe('started');const replay=await start(input);expect(replay.result).toBe('already-recorded');expect(replay.assignment).toEqual(r.assignment);expect(rows('factory_grant_uses')).toHaveLength(1);expect(r.assignment.requestedSelection).toEqual(finalSelection);expect(subjects()[0].final_allowance).toBe('used');expect((await start({...input,partLabel:'different'})).code).toBe('request-id-conflict');});
 it('MD3-C7 with scope/W36-I5: grant and owner answer commit together, replay, conflict and rollback',async()=>{const id=scope();const answer=ownerAnswer(id);const input={requestId:'answer',ownerAnswer:answer};const r=await grant('final-escalation',input);expect(r.result,JSON.stringify(r)).toBe('saved');expect(r.entryId).toMatch(/^de-/);expect(r.grantIds).toHaveLength(1);expect((await grant('final-escalation',input))).toMatchObject({result:'already-recorded',entryId:r.entryId,grantIds:r.grantIds});expect((await grant('final-escalation',{...input,ownerAnswer:{...answer,pick:'Changed'}})).code).toBe('request-id-conflict');write(db=>db.exec("CREATE TRIGGER fault_entry BEFORE INSERT ON decision_log_entries BEGIN SELECT RAISE(ABORT,'fault-after-grant'); END"));await grant('final-escalation',{...input,requestId:'fault'}).catch(()=>null);expect(rows('factory_grants')).toHaveLength(1);expect(rows('decision_log_entries').filter(r=>r.kind==='owner-answer')).toHaveLength(1);});
 it('W36-I6 EB1: refused combined ID stays receipt-free and fallback mints a replayable fresh ID',async()=>{
  const id=scope();const input={requestId:'bad-answer',ownerAnswer:{...ownerAnswer(id),work:{runId:'another-run'}}};
  const r=await grant('final-escalation',input);
  expect(r).toMatchObject({result:'saved',captureUnavailable:true,captureRefusalCode:'scope-target-mismatch',refusedRequestId:'bad-answer',entryId:null});
  expect(r.effectiveRequestId).not.toBe('bad-answer');
  expect(rows('store_request_receipts').filter(x=>x.request_id==='bad-answer')).toHaveLength(0);
  expect(rows('store_request_receipts').find(x=>x.request_id===r.effectiveRequestId)).toBeTruthy();
  expect(rows('factory_grants')).toHaveLength(1);expect(rows('decision_log_entries').filter(x=>x.kind==='owner-answer')).toHaveLength(0);
  expect(await grant('final-escalation',{requestId:'bad-answer'})).toMatchObject({result:'refused',refusal:'request-id-conflict',nextAction:expect.stringContaining('fresh request ID')});
  expect(await grant('final-escalation',input)).toMatchObject({result:'already-recorded',effectiveRequestId:r.effectiveRequestId,grantIds:r.grantIds});
  expect((await grant('final-escalation',{...input,ownerAnswer:{...input.ownerAnswer,pick:'Changed'}})).code).toBe('request-id-conflict');
  const {stopSet,...missing}=ownerAnswer(id);await grant('final-escalation',{requestId:'missing-stop-set',ownerAnswer:missing}).catch(()=>null);
  expect(rows('factory_grants')).toHaveLength(1);expect(rows('store_request_receipts').filter(x=>x.request_id==='bad-answer')).toHaveLength(0);
 });
 it('MD3-R3/MD3-L1/L2: unavailable selection and stale snapshot never reserve or substitute',async()=>{let s=snapshot();expect((await start({snapshot:{...s,available:false}})).code).toBe('selection-unavailable');expect((await start({snapshot:{...s,planDigest:'0'.repeat(64)}})).code).toBe('plan-digest-mismatch');expect((await start({snapshot:{...s,selection:{...selection,model:'other'}}})).code).toBe('grant-out-of-scope');expect(rows('factory_assignments')).toHaveLength(0);expect(rows('factory_grant_uses')).toHaveLength(0);});
 it('MD3-L4/L6: proven no-start releases; missing correlation keeps unknown consumed',async()=>{await atLimit();await grant();let r=await start({attempt:'final-escalation',findings:['F1']});r=await save(r.assignment,{launchState:'launching'});let a=r.assignment;r=await save(a,{status:'unknown',reason:'handle-not-found'});expect(r.result,JSON.stringify(r)).toBe('updated');a=r.assignment;expect((await save(a,{launchState:'launching'})).code).toBe('launch-state-conflict');expect((await save(a,{launchState:'not-started'})).code).toBe('launch-proof-required');expect(subjects()[0].final_allowance).toBe('used');r=await save(a,{launchState:'not-started',notStartedProof:'proven-absent'});expect(r.result,JSON.stringify(r)).toBe('updated');expect(r.assignment.status).toBe('failed');expect(subjects()[0].final_allowance).toBe('available');expect(rows('factory_grant_uses')[0].released_at).toBeTruthy();expect(rows('factory_grants')[0].spent_at).toBeNull();});
 it('MD3-C1/C5/C11/C12: cross-role count, repeated failure, replay and assignment/event rollback',async()=>{
  let a=await running();let r=await correction(a,['F1'],{failureCode:'same'});a=r.assignment;expect(subjects()[0].rounds_used).toBe(1);
  r=await save(a,{status:'cancelled',reason:'stopped-by-foreman'});a=await running({role:'fixer',partLabel:'resumed'});r=await save(a,{status:'returned',reason:'result-returned'});a=r.assignment;
  const input={status:'needs-correction',reason:'defects-found',findings:['F1'],failureCode:'different',requestId:'correction-replay'};r=await save(a,input);expect(r.result).toBe('updated');expect(subjects()[0].rounds_used).toBe(2);expect((await save(a,input)).result).toBe('already-recorded');
  a=(await save(r.assignment,{status:'running',reason:'correction-sent'})).assignment;a=(await save(a,{status:'returned',reason:'result-returned'})).assignment;expect((await save(a,{status:'needs-correction',reason:'defects-found',findings:['F1'],failureCode:'different'})).code).toBe('repeated-failure');
  const before=JSON.stringify([rows('factory_assignments'),subjects(),rows('work_evidence_events'),rows('store_request_receipts')]);write(db=>db.exec("CREATE TRIGGER fault_subject BEFORE INSERT ON work_evidence_events WHEN NEW.evidence_kind='factory-correction-subject' BEGIN SELECT RAISE(ABORT,'fault-subject-event'); END"));await save(a,{status:'needs-correction',reason:'defects-found',findings:['F1'],failureCode:'next'}).catch(()=>null);expect(JSON.stringify([rows('factory_assignments'),subjects(),rows('work_evidence_events'),rows('store_request_receipts')])).toBe(before);
 });
 it('MD3-C3/C6/C8: terminal final, named reset and no restored final allowance',async()=>{
  const s=await atLimit();await grant();let a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;a=(await save(a,{launchState:'launching'})).assignment;a=(await save(a,{status:'running',reason:'tool-started',taskHandle:'final-handle'})).assignment;a=(await save(a,{status:'returned',reason:'result-returned'})).assignment;const failed=await save(a,{status:'needs-correction',reason:'defects-found',findings:['F1']});expect(failed.result).toBe('updated');expect(failed.assignment).toMatchObject({status:'failed',roundCount:3});expect(subjects()[0].status).toBe('terminal');expect(rows('work_evidence_events').some(e=>e.evidence_kind==='factory-correction-subject'&&JSON.parse(e.payload).status==='terminal')).toBe(true);expect((await start({attempt:'final-escalation',findings:['F1']})).code).toBe('subject-terminal');
  await grant('reset-correction-rounds');expect((await start({resetRounds:true})).code).toBe('reset-subject-required');let r=await start({resetRounds:true,resetSubjects:[s.subject_id]});expect(r.result,JSON.stringify(r)).toBe('started');expect(subjects()[0]).toMatchObject({rounds_used:0,final_allowance:'used',status:'open'});r=await save(r.assignment,{launchState:'not-started',notStartedProof:'tool-unavailable'});expect(r.result).toBe('updated');const reset=rows('factory_grant_uses').find(u=>u.action==='reset-correction-rounds');expect(reset.subject_ids_json).toContain(s.subject_id);expect(reset.released_at).toBeNull();
 });
 it('MD3-L3: revocation before reservation and before mark wins without reviving permission',async()=>{
  await atLimit();let g=await grant();await revoke(g);expect((await start({attempt:'final-escalation',findings:['F1']})).refusal).toBe('grant-missing');expect(rows('factory_grant_uses')).toHaveLength(0);
  g=await grant();let a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;await revoke(g);const r=await save(a,{launchState:'launching'});expect(r.result,JSON.stringify(r)).toBe('updated');expect(r.assignment).toMatchObject({status:'failed',launch:{launch_state:'not-started'}});expect(rows('factory_grants')).toHaveLength(0);expect(subjects()[0].final_allowance).toBe('available');
 });
 it('MD3-L3 after mark/L6 found: started work stays consumed; lost reply resumes by handle',async()=>{
  await atLimit();const g=await grant();let a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;a=(await save(a,{launchState:'launching'})).assignment;await revoke(g);a=(await save(a,{status:'unknown',reason:'handle-not-found'})).assignment;const r=await save(a,{status:'running',reason:'handle-checked',taskHandle:'found-by-correlation'});expect(r.result).toBe('updated');expect(subjects()[0].final_allowance).toBe('used');expect(rows('factory_grant_uses')[0].released_at).toBeNull();
 });
 it.each(['grant-expired','grant-out-of-scope'])('rechecks %s between final reservation and launch',async(reason)=>{
  await atLimit();
  const run=reason==='grant-out-of-scope';
  await grant('final-escalation',{grants:{add:[{action:'final-escalation',scope:run?'run':'once',runId:run?'run-1':null,grantedBy:'Owner',permittedSelection:finalSelection}]}});
  const a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;
  write(db=>db.exec(run?"UPDATE runs SET status='completed' WHERE run_id='run-1'":"UPDATE factory_grants SET expires_at=spent_at"));
  const r=await save(a,{launchState:'launching'});
  expect(r.assignment).toMatchObject({status:'failed',launch:{launch_state:'not-started'}});
  expect(rows('factory_grant_uses')[0].release_reason).toBe(reason);
  expect(subjects()[0].final_allowance).toBe('available');
  if(!run)expect((await start({attempt:'final-escalation',findings:['F1']})).refusal).toBe('grant-expired');
 });
 it('never releases a marked final attempt on contradictory evidence or later revocation',async()=>{
  await atLimit();const g=await grant();
  let a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;
  a=(await save(a,{launchState:'launching'})).assignment;
  expect((await save(a,{launchState:'not-started',notStartedProof:'proven-absent',taskHandle:'actually-started'})).code).toBe('launch-state-conflict');
  await revoke(g);
  expect((await save(a,{launchState:'not-started',notStartedProof:'grant-revoked'})).code).toBe('launch-proof-required');
  expect(rows('factory_grant_uses')[0].released_at).toBeNull();
  expect(subjects()[0].final_allowance).toBe('used');
 });
 it('keeps a migrated running task checkable without granting a new launch',async()=>{
  const a=await running();
  // Schema 9 tasks retain their handle, with all launch columns initially null.
  write(db=>db.prepare('UPDATE factory_assignments SET launch_state=NULL,launch_correlation=NULL,attempt_kind=NULL,request_id=NULL,requested_selection_json=NULL WHERE assignment_id=?').run(a.assignmentId));
  const checked=await save(a,{reason:'handle-checked'});
  expect(checked.assignment).toMatchObject({status:'running',taskHandle:a.taskHandle});
  expect((await save(checked.assignment,{launchState:'launching'})).code).toBe('launch-state-conflict');
  expect((await save(checked.assignment,{taskHandle:'replacement'})).code).toBe('launch-state-conflict');
 });
 it('blocks result and review moves while a marked launch still has no handle',async()=>{
  let a=(await start()).assignment;
  a=(await save(a,{launchState:'launching'})).assignment;
  a=(await save(a,{status:'unknown',reason:'handle-not-found'})).assignment;
  for(const status of ['returned','in-review','needs-correction']){
   expect((await save(a,{status,reason:'handle-checked',findings:['F1']})).code).toBe('launch-state-conflict');
  }
  expect(subjects()).toHaveLength(0);
  expect((await save(a,{status:'running',reason:'handle-checked',taskHandle:'found'})).result).toBe('updated');
 });
 it('does not grant an off allowance retroactively after a plan change',async()=>{
  await replan(1,false);const a=(await correction(await running())).assignment;
  await save(a,{status:'cancelled',reason:'round-limit-reached'});
  await replan(1,true);await grant();
  expect((await start({attempt:'final-escalation',findings:['F1']})).code).toBe('round-limit-reached');
  expect(rows('factory_grant_uses')).toHaveLength(0);
  expect(subjects()[0].final_allowance).toBe('off');
 });
 it('MD3-R3/MD3-L4: refusal at launch releases atomically and reports floor event 4',async()=>{
  await atLimit();await grant();let a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;a=(await save(a,{launchState:'launching'})).assignment;const r=await save(a,{launchState:'not-started',notStartedProof:'selection-unavailable'});expect(r.result,JSON.stringify(r)).toBe('updated');expect(subjects()[0].final_allowance).toBe('available');expect(rows('factory_grants')[0].spent_at).toBeNull();expect(rows('factory_grant_uses')[0].release_reason).toBe('selection-unavailable');
 });
 it('MD3-L2 / final catalog admission / receipt enforcement',async()=>{
  const old=snapshot();await replan(2);expect((await start({snapshot:old})).code).toBe('plan-digest-mismatch');expect((await start({requestId:undefined})).refusal).toBe('invalid-record');expect((await start({snapshot:undefined})).refusal).toBe('invalid-record');expect((await start({snapshot:{...snapshot(),catalogEntry:{...catalog,efforts:[]}}})).code).toBe('selection-unavailable');
  const a=(await start()).assignment;expect((await save(a,{requestId:undefined})).refusal).toBe('invalid-record');expect((await grant('final-escalation',{requestId:undefined})).refusal).toBe('invalid-record');expect((await grant('final-escalation',{grants:{add:[{action:'final-escalation',scope:'once',grantedBy:'Owner'}]}})).refusal).toBe('invalid-record');
 });
 it('MD3-C10/L7: two separate processes reserve one final allowance',async()=>{
  await atLimit();await grant();const common={workflow:'ship',unit,role:'builder',runId:'run-1',claimId,attempt:'final-escalation',findings:['F1'],snapshot:snapshot(true)};const results=await Promise.all([parallelCall('factory.assignment.start',{...common,requestId:'race-1',partLabel:'one'}),parallelCall('factory.assignment.start',{...common,requestId:'race-2',partLabel:'two'})]);expect(results.filter(r=>r.result==='started')).toHaveLength(1);expect(results.filter(r=>r.result==='refused')).toHaveLength(1);expect(rows('factory_grant_uses')).toHaveLength(1);expect(subjects()[0].final_allowance).toBe('used');
 });
 it('MD3-L8: slow external observation and launch hold no Store writer lock',async()=>{
  let release!:()=>void;let finished=false;const gate=new Promise<void>(resolve=>{release=resolve;});const observing=(async()=>{await gate;finished=true;return snapshot();})();expect((await grant('merge')).result).toBe('saved');expect(finished).toBe(false);release();const observed=await observing;
  let a=(await start({snapshot:observed})).assignment;a=(await save(a,{launchState:'launching'})).assignment;let launchRelease!:()=>void;finished=false;const launchGate=new Promise<void>(resolve=>{launchRelease=resolve;});const launching=(async()=>{await launchGate;finished=true;return 'slow-tool-handle';})();expect((await grant('merge')).result).toBe('saved');expect(finished).toBe(false);launchRelease();expect((await save(a,{status:'running',reason:'tool-started',taskHandle:await launching})).result).toBe('updated');
 });
 it('W36-I7 EB1 / MD3-C6: prior exact owner instruction is saved once; patterns carry no local grant',async()=>{
  const input={requestId:'prior-owner-instruction',grants:{add:[{action:'final-escalation',scope:'run',runId:'run-1',grantedBy:'Owner',permittedSelection:finalSelection}]}};expect((await grant('final-escalation',input)).result).toBe('saved');expect((await grant('final-escalation',input)).result).toBe('already-recorded');expect(rows('factory_grants')).toHaveLength(1);
  const saved=await source('factory.pattern.save',{name:'Fixture pattern',fromWorkflow:'ship'});expect(saved.result).toBe('ok');const file=path.join(root,'pattern.json');expect((await source('factory.pattern.export',{selector:saved.value.patternId,revision:saved.value.revision,out:file})).result).toBe('ok');const exported=readFileSync(file,'utf8');expect(exported).not.toContain('permittedSelection');expect(exported).not.toContain('grantedBy');expect((await source('factory.pattern.import',{file})).result).toBe('ok');expect(rows('factory_grants')).toHaveLength(1);
 });

 it('MD3-C10: two assignments on separate writers spend only one last ordinary round',async()=>{
  let a=await running();for(let n=0;n<2;n++){if(n)a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await correction(a)).assignment;}a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await save(a,{status:'returned',reason:'result-returned'})).assignment;
  let b=await running({role:'fixer',partLabel:'parallel-race'});b=(await save(b,{status:'returned',reason:'result-returned'})).assignment;
  const common={claimId,status:'needs-correction',reason:'defects-found',findings:['F1']};const result=await Promise.all([parallelCall('factory.assignment.save',{...common,assignmentId:a.assignmentId,expectedVersion:a.version,requestId:'round-race-1'}),parallelCall('factory.assignment.save',{...common,assignmentId:b.assignmentId,expectedVersion:b.version,requestId:'round-race-2'})]);expect(result.filter(r=>r.result==='updated')).toHaveLength(1);expect(result.filter(r=>r.result==='refused')).toHaveLength(1);expect(result.find(r=>r.result==='refused').refusal).toBe('round-limit-reached');expect(subjects()[0].rounds_used).toBe(3);
 });
 it('MD3-C3: final off at limit blocks only this issue; a changed plan retains its count',async()=>{
  await replan(1,false);let a=await running();a=(await correction(a)).assignment;await save(a,{status:'cancelled',reason:'round-limit-reached'});a=await running({role:'fixer',partLabel:'next-role'});let r=await correction(a);expect(r.code).toBe('round-limit-reached');expect(r.summary).toContain('First issue');expect(subjects()[0].rounds_used).toBe(1);r=await save((await call('factory.assignment.list',{all:true})).assignments.find((v:any)=>v.assignmentId===a.assignmentId),{status:'needs-correction',reason:'defects-found',findings:['F2']});expect(r.result).toBe('updated');
  await save(r.assignment,{status:'cancelled',reason:'stopped-by-foreman'});await replan(2,false);a=await running({partLabel:'higher-limit'});expect((await correction(a)).result).toBe('updated');expect(subjects().find(s=>s.root_finding_id==='F1').rounds_used).toBe(2);
 });

 it('MD3-C4/C14: superseded finding and successive aliases retain the minted subject through the limit',async()=>{
  let a=await running();a=(await correction(a)).assignment;const id=subjects()[0].subject_id;await save(a,{status:'cancelled',reason:'stopped-by-foreman'});
  write(db=>{insertEvidenceEvent(db,{projectId,eventId:'replacement-review',unitKey:unitId,waveSlug:'',phasePath:'',kind:'review',schema:'typed',payload:{findings:[{findingId:'F3',severity:'high',summary:'Same first issue'}]},origin:'recorded',recordedAt:now()});insertEvidenceEvent(db,{projectId,eventId:'supersede',unitKey:unitId,waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F1',outcome:'superseded',supersededBy:'F3',reason:'Same issue'},origin:'recorded',recordedAt:now()});db.prepare('INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,?,?)').run(projectId,unitId,'after-alias','promoted',now());});
  a=await running({role:'fixer',partLabel:'after-promotion'});a=(await correction(a,['F3'])).assignment;expect(subjects()[0]).toMatchObject({subject_id:id,rounds_used:2});a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await correction(a,['F3'])).assignment;expect(subjects()[0]).toMatchObject({subject_id:id,rounds_used:3});write(db=>db.prepare('INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,?,?)').run(projectId,'after-alias','after-move','moved',now()));a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;expect((await correction(a,['F3'])).code).toBe('round-limit-reached');expect(subjects()).toHaveLength(1);
 });

 it('MD3-C4/L4: releasing a joined pending attempt preserves another consumed final allowance',async()=>{
  await atLimit();await atLimit(['F2'],'fixer');await grant('final-escalation',{grants:{add:[{action:'final-escalation',scope:'standing',grantedBy:'Owner',permittedSelection:finalSelection}]}});
  let first=(await start({attempt:'final-escalation',findings:['F1']})).assignment;first=(await save(first,{launchState:'launching'})).assignment;await save(first,{status:'running',reason:'tool-started',taskHandle:'started-final'});
  let second=(await start({attempt:'final-escalation',findings:['F2'],role:'fixer'})).assignment;second=(await save(second,{launchState:'launching'})).assignment;
  write(db=>insertEvidenceEvent(db,{projectId,eventId:'joined-finals',unitKey:unitId,waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F2',outcome:'superseded',supersededBy:'F1',reason:'One issue'},origin:'recorded',recordedAt:now()}));
  expect((await save(second,{launchState:'not-started',notStartedProof:'selection-unavailable'})).result).toBe('updated');expect(subjects().find(s=>s.status!=='merged')).toMatchObject({rounds_used:6,final_allowance:'used'});expect((await start({attempt:'final-escalation',findings:['F1'],partLabel:'after-join'})).code).toBe('subject-terminal');
 });

 it.each(['cancelled','failed'])('decision 34: reserved final %s releases without a launch mark',async(status)=>{
  await atLimit();await grant();const a=(await start({attempt:'final-escalation',findings:['F1']})).assignment;const r=await save(a,{status,reason:'stopped-by-foreman'});expect(r.result,JSON.stringify(r)).toBe('updated');expect(r.assignment).toMatchObject({status,launch:{launch_state:'not-started'}});expect(subjects()[0].final_allowance).toBe('available');expect(subjects()[0].status).not.toBe('terminal');expect(rows('factory_grants')[0].spent_at).toBeNull();expect(rows('factory_grant_uses')[0].released_at).toBeTruthy();
 });
 it('merged total at plan limit appears in the reset-subject-required list',async()=>{
  let a=await running();a=(await correction(a,['F1'])).assignment;a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await correction(a,['F1'])).assignment;await save(a,{status:'cancelled',reason:'stopped-by-foreman'});
  let b=await running({role:'fixer'});b=(await correction(b,['F2'])).assignment;await save(b,{status:'cancelled',reason:'stopped-by-foreman'});
  write(db=>insertEvidenceEvent(db,{projectId,eventId:'merge-at-limit',unitKey:unitId,waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F2',outcome:'superseded',supersededBy:'F1',reason:'One issue'},origin:'recorded',recordedAt:now()}));const merged=subjects().find(s=>s.status!=='merged');expect(merged).toMatchObject({rounds_used:3,status:'limit-reached'});await grant('reset-correction-rounds');const r=await start({resetRounds:true});expect(r.code).toBe('reset-subject-required');expect(r.reason).toContain(merged.subject_id);
 });

});
