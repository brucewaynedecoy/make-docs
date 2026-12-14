import { expect, vi } from 'vitest';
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

export function createFactoryFixture() {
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
  async function cleanup(){if(client){await client.close();client=undefined;}vi.restoreAllMocks();vi.unstubAllEnvs();if(root)rmSync(root,{recursive:true,force:true});}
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
  const state = () => ({ mode, project, unit, unitId, root, projectId, claimId });

  return { fixture, cleanup, raw, call, source, read, write, rows, subjects, snapshot, start, save, grant, running, correction, atLimit, scope, ownerAnswer, replan, revoke, parallelCall, selection, finalSelection, catalog, now, state };
}
