import { workSync, workClaim, workReport, workClose } from '../src/operations/work/work-queue/queue';
import { getInstallationCheckoutId } from '../src/store/installation-state';
import { readWorkStore, listWorkUnits } from '../src/store/work-store';
import {legacyPhaseKey} from '../src/store/schema-ten-conversion';
import { runCli } from '../src/cli';
import {invokeOperation} from '../src/operations/registry';
import {createExecutionContext} from '../src/operations/context';
import {buildWorkEvidenceRead} from '../src/operations/work';
import { beforeEach,afterEach,it,expect,vi } from 'vitest';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,symlinkSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';
import {CURRENT_STORE_SCHEMA_VERSION,loadSqliteDriver,registerStoreWriteGuard,STORE_MIGRATIONS,migrateStoreDatabaseAtCheckpoint9,type StoreDatabase} from '../src/store/database';
import {writeEvidenceCheckpoint,writeEvidenceAlias,assertNoOpenFindings} from '../src/store/evidence-checkpoint';
import {insertEvidenceEvent,recordCompatEvidence} from '../src/store/evidence-events';
import {evidenceIdentityFixture as f} from './fixtures/w36-evidence-identity';
let root:string,db:StoreDatabase;
beforeEach(()=>{root=mkdtempSync(path.join(os.tmpdir(),'p8-'));vi.stubEnv('HOME',root);vi.stubEnv('MAKE_DOCS_HOME',root);const driver=loadSqliteDriver();if(!driver.available)throw Error(driver.reason);db=new driver.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);for(const m of STORE_MIGRATIONS.filter(m=>m.version<=9)){for(const sql of m.statements)db.exec(sql);db.exec(`PRAGMA user_version=${m.version}`);}db.close();migrateStoreDatabaseAtCheckpoint9(root,{receiptId:`sha256:${'a'.repeat(64)}`,checkpoint:9,projectRootDigest:'0'.repeat(64),snapshotId:`sha256:${'b'.repeat(64)}`,committedAt:'2026-12-09T00:00:00Z',receiptJson:'{}'});db=new driver.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);});
afterEach(async()=>{try{for(const c of surfaceCases){const project=path.join(root,'parity-project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');const file=path.join(root,'parity.json');writeFileSync(file,c.json);
 for(const surface of ['cli','mcp']){const store=path.join(root,`parity-${path.basename(c.database)}-${surface}`);mkdirSync(store,{recursive:true});copyFileSync(c.database,path.join(store,'store.db'));const d=loadSqliteDriver();if(!d.available)throw Error(d.reason);const clone=new d.sqlite.DatabaseSync(path.join(store,'store.db'));clone.exec(`PRAGMA user_version=${CURRENT_STORE_SCHEMA_VERSION}`);const before=snapshot(clone);clone.close();vi.stubEnv('MAKE_DOCS_HOME',store);
 const logs:string[]=[];const spy=vi.spyOn(console,'log').mockImplementation((...v)=>logs.push(v.join(' ')));let error:unknown;let result:unknown;
 try{result=surface==='cli'?await runCli(['work','evidence','import',file,'--repo-root',project,'--store-root',store,'--json']):await invokeOperation('work.evidence.import',{file,repoRoot:project,storeRoot:store},createExecutionContext({surface:'test',writesAllowed:true}));}catch(e){error=e;}finally{spy.mockRestore();}
 if(c.error){expect(String(error),surface).toContain(c.error);const probe=new d.sqlite.DatabaseSync(path.join(store,'store.db'));try{expect(snapshot(probe),surface).toBe(before);}finally{probe.close();}}else{expect(error,surface).toBeUndefined();if(surface==='mcp')expect(JSON.stringify(result)).toContain('imported');}
 }
 }}finally{surfaceCases=[];vi.unstubAllEnvs();db.close();rmSync(root,{recursive:true,force:true});}});
const base={projectId:'p',unitKey:'wave#W1 R0 P1',waveSlug:'wave',phasePath:'docs/work/wave/01.md'};
const cp=(id:string,components:any[],unitKey=base.unitKey,fault?:(i:number)=>void)=>writeEvidenceCheckpoint(db,{...base,unitKey,checkpointId:id,components},fault);
const note=(text:string)=>({kind:'notes',payload:{text}});

import {exportEvidence,importEvidence as importEvidenceCore,admitEvidenceFile,readEvidenceFile} from '../src/store/evidence-transfer';
import {evidenceDigest,canonicalEvidenceJson} from '../src/store/evidence-identity';
const producer={name:'fixture',version:'1'};
const out=()=>exportEvidence(db,'p',producer);
const fix=(f:any)=>{const {fileDigest,...body}=f;return {...body,fileDigest:evidenceDigest(body)};};
const snapshot=(database=db)=>canonicalEvidenceJson(['work_evidence_events','work_evidence_unit_aliases','store_request_receipts','work_evidence_current','work_evidence_findings','factory_correction_subjects','factory_correction_subject_findings'].map(t=>database.prepare('SELECT * FROM '+t).all().map(r=>({...r}))));
const clear=()=>{db.close();rmSync(path.join(root,'store.db'));const d=loadSqliteDriver();if(!d.available)throw Error(d.reason);db=new d.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);for(const m of STORE_MIGRATIONS)for(const sql of m.statements)db.exec(sql);};

it('MD4-T9/T22/T29/T30/T32: complete canonical roundtrip, source order, local sequence and retry',()=>{
 cp('one',[note('a'),note('b')]);const f=out();for(const e of f.events)e.recorded_at='2042-01-01T00:00:00Z';clear();cp('other',[note('other')],'wave#W1 R0 P2');f.events.reverse();const file=fix(f);expect(importEvidence(db,'p',file).addedEvents).toBe(2);const first=snapshot();expect(importEvidence(db,'p',file).addedEvents).toBe(0);expect(snapshot()).toBe(first);expect(out().events.filter(e=>e.checkpoint_id==='one').map(e=>e.source_seq)).toEqual([1,2]);
});
it('MD4-T23/T28/T31/T44: history-only without anchor, fast forward with complete applied lineage',()=>{
 cp('anchor',[{kind:'review',payload:{status:'passed'}}]);const original=out();clear();cp('foreign',[{kind:'review',payload:{status:'failed'}}]);const foreign=out();for(const e of foreign.events)e.recorded_at='2099-01-01T00:00:00Z';foreign.fileDigest=fix(foreign).fileDigest;clear();importEvidence(db,'p',original);const result=importEvidence(db,'p',foreign);expect(result.units[0]?.mode).toBe('history-only');expect(result.units[0]?.command).toContain('checkpoint');cp('later',[{kind:'review',payload:{status:'pending'}}]);const continuation=out();clear();importEvidence(db,'p',original);expect(importEvidence(db,'p',continuation).units[0]?.mode).toBe('continue');expect(String(db.prepare("SELECT projection FROM work_evidence_current WHERE evidence_kind='review'").get()?.projection)).toContain('pending');
});
it.each(['file-digest-mismatch','event-digest-mismatch','sequence-invalid','duplicate-record','receipt-closure','receipt-digest-mismatch','project-mismatch','operation-unsupported','shape-invalid','schema-mismatch'])('MD4-T36/T38-T43/T45: %s refuses whole file',reason=>{
 cp('one',[note('a'),note('b')]);const f:any=out();const before=snapshot();
 if(reason==='file-digest-mismatch')f.fileDigest='bad';
 if(reason==='event-digest-mismatch')f.events[0].payload={text:'changed'};
 if(reason==='sequence-invalid')f.events[0].seq=0;
 if(reason==='duplicate-record')f.events.push({...f.events[0],seq:99});
 if(reason==='receipt-closure')f.receipts=[];
 if(reason==='receipt-digest-mismatch')f.receipts[0].request_digest='bad';
 if(reason==='project-mismatch')f.events[0].project_id='other';
 if(reason==='operation-unsupported')f.receipts[0].operation='factory.launch';
 if(reason==='shape-invalid')f.permission=true;
 if(reason==='schema-mismatch')f.events[0].schema='free-form';
 expect(()=>importEvidence(db,'p',reason==='file-digest-mismatch'?f:fix(f))).toThrow(reason);expect(snapshot()).toBe(before);
});
it('MD4-T37/T42: recomputed payload and receipt conflicts never overwrite',()=>{cp('one',[note('a')]);const f=out();const before=snapshot();f.events[0]!.recorded_at='different';expect(()=>importEvidence(db,'p',fix(f))).toThrow('evidence-id-conflict');expect(snapshot()).toBe(before);const unrelated=out();for(const e of unrelated.events){e.unit_key='wave#W1 R0 P2';e.phase_path='docs/work/wave/02.md';e.target_coordinate='W1 R0 P2';}unrelated.receipts[0]!.subject_key='wave#W1 R0 P2';expect(()=>importEvidence(db,'p',fix(unrelated))).toThrow(/evidence-id-conflict|checkpoint-id-conflict/);expect(snapshot()).toBe(before);});
it('MD4-T46: fault after aliases and event insertion rolls everything back',()=>{cp('one',[note('a'),note('b')]);const f=out();f.aliases.push({project_id:'p',alias_key:base.unitKey,canonical_key:'wu-imported',reason:'promoted',recorded_at:'now'});clear();const before=snapshot();expect(()=>importEvidence(db,'p',fix(f),i=>{if(i===1)throw Error('injected');})).toThrow('Nothing was imported');expect(snapshot()).toBe(before);});
it('MD4-T47: a destination-only finding cannot be resolved by file',()=>{cp('open',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);cp('resolve',[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}]);const f=out();f.events=f.events.filter(e=>e.checkpoint_id!=='open');f.receipts=f.receipts.filter(r=>r.request_id!=='open');const before=snapshot();expect(()=>importEvidence(db,'p',fix(f))).toThrow('finding-closure');expect(snapshot()).toBe(before);});
it('MD4-T48: combined alias cycle refuses without writes',()=>{const f=out();f.aliases=[{project_id:'p',alias_key:'wu-a',canonical_key:'wu-b',reason:'moved',recorded_at:'now'},{project_id:'p',alias_key:'wu-b',canonical_key:'wu-a',reason:'moved',recorded_at:'now'}];const before=snapshot();expect(()=>importEvidence(db,'p',fix(f))).toThrow('unit-alias-conflict');expect(snapshot()).toBe(before);});
it('MD4-T34/T49: imported checkpoint replays through alias after move',()=>{cp('one',[note('a')]);writeEvidenceAlias(db,'p',base.unitKey,'wu-first','promoted','now');const f=out();clear();importEvidence(db,'p',f);writeEvidenceAlias(db,'p','wu-first','wu-a','moved','now');expect(cp('one',[note('a')],'wu-a').status).toBe('already-recorded');});

it('MD4-T9 EB2: CLI and shared MCP path export and import identical immutable content',async()=>{
 const project=path.join(root,'project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');
 const file=path.join(root,'export.json');cp('surface',[note('saved')]);
 await runCli(['work','evidence','export','--out',file,'--repo-root',project,'--store-root',root,'--json']);
 const f=readEvidenceFile(file);clear();db.exec(`PRAGMA user_version=${CURRENT_STORE_SCHEMA_VERSION}`);
 const context=()=>createExecutionContext({surface:'test',writesAllowed:true});
 const result=await invokeOperation('work.evidence.import',{file,repoRoot:project,storeRoot:root},context());expect(JSON.stringify(result)).toContain('imported');
 await runCli(['work','evidence','import',file,'--repo-root',project,'--store-root',root,'--json']);
 const second=path.join(root,'second.json');await invokeOperation('work.evidence.export',{file:second,repoRoot:project,storeRoot:root},context());
 const restored=readEvidenceFile(second);const logical=(e:any)=>{const {seq,source_seq,merge,...rest}=e;return rest;};expect(restored.events.map(logical)).toEqual(f.events.map(logical));expect(restored.receipts).toEqual(f.receipts);
});
it('PD-13: actual bounded read refuses over 64 MiB through CLI and shared MCP',async()=>{const file=path.join(root,'oversized');const fd=openSync(file,'w');try{ftruncateSync(fd,64*1024*1024+1);}finally{closeSync(fd);}expect(()=>readEvidenceFile(file)).toThrow(/format-unsupported.*64 MiB/);const project=path.join(root,'bound-project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');const before=snapshot();await expect(invokeOperation('work.evidence.import',{file,repoRoot:project,storeRoot:root},createExecutionContext({surface:'test',writesAllowed:true}))).rejects.toThrow(/format-unsupported.*64 MiB/);await expect(runCli(['work','evidence','import',file,'--repo-root',project,'--store-root',root])).rejects.toThrow(/format-unsupported.*64 MiB/);expect(snapshot()).toBe(before);});
import {copyFileSync,openSync,ftruncateSync,closeSync} from 'node:fs';
it('MD4-T24: internally consistent checkpoint conflicts on stored components',()=>{cp('same',[note('a')]);const first=out();clear();cp('same',[note('b')]);const second=out();clear();importEvidence(db,'p',first);const before=snapshot();expect(()=>importEvidence(db,'p',second)).toThrow(/evidence-id-conflict|checkpoint-id-conflict/);expect(snapshot()).toBe(before);});
it('MD4-T44: missing earlier applied event forces history only even with anchor',()=>{cp('early',[{kind:'review',payload:{status:'failed'}}]);cp('anchor',[{kind:'review',payload:{status:'passed'}}]);const original=out();cp('late',[{kind:'review',payload:{status:'pending'}}]);const incoming=out();incoming.events=incoming.events.filter(e=>e.checkpoint_id!=='early');incoming.receipts=incoming.receipts.filter(e=>e.request_id!=='early');clear();importEvidence(db,'p',original);expect(importEvidence(db,'p',fix(incoming)).units[0]?.mode).toBe('history-only');});
it('MD4-T47: opening and resolution together close finding after restore',()=>{cp('open',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);cp('resolve',[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}]);const f=out();clear();importEvidence(db,'p',f);expect(db.prepare('SELECT state FROM work_evidence_findings').get()).toEqual({state:'resolved'});});

it.each(['missing-seq','text-seq','duplicate-seq','duplicate-event','missing-event','reordered-receipt','anchor-history','earlier-reversed','other-project'])('whole-file admission variant: %s',variant=>{
 cp('early',[{kind:'review',payload:{status:'failed'}},note('a'),note('b')]);cp('anchor',[{kind:'review',payload:{status:'passed'}}]);const f:any=out();const before=snapshot();
 if(variant==='missing-seq')delete f.events[0].seq;
 if(variant==='text-seq')f.events[0].seq='1';
 if(variant==='duplicate-seq')f.events[1].seq=f.events[0].seq;
 if(variant==='duplicate-event')f.events.push({...f.events[0],seq:99,payload:{changed:true}});
 if(variant==='missing-event')f.events.shift();
 if(variant==='reordered-receipt')f.receipts.find((r:any)=>r.request_id==='early').result.reverse();
 if(variant==='other-project')f.projectId='another';
 if(variant==='anchor-history')f.events.find((e:any)=>e.checkpoint_id==='anchor').merge='history-only';
 if(variant==='earlier-reversed'){const a=f.events[0].seq;f.events[0].seq=f.events[3].seq;f.events[3].seq=a;}
 if(variant==='anchor-history'||variant==='earlier-reversed'){expect(importEvidence(db,'p',fix(f)).units.some(d=>d.mode==='history-only')).toBe(true);}else expect(()=>importEvidence(db,'p',fix(f))).toThrow(/evidence-import-invalid/);
 expect(snapshot()).toBe(before);
});
it.each(['payload','receipt','duplicate','project','permission'])('CLI and MCP shared refusal parity: %s',async variant=>{
 cp('one',[note('a')]);const f:any=out();const project=path.join(root,'project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');
 if(variant==='payload')f.events[0].payload={text:'forged'};
 if(variant==='receipt')f.receipts=[];
 if(variant==='duplicate')f.events.push({...f.events[0],seq:9});
 if(variant==='project')f.projectId='other';
 if(variant==='permission')f.grant={scope:'all'};
 const file=path.join(root,'invalid.json');writeFileSync(file,canonicalEvidenceJson(fix(f)));const before=snapshot();
 await expect(invokeOperation('work.evidence.import',{file,repoRoot:project,storeRoot:root},createExecutionContext({surface:'test',writesAllowed:true}))).rejects.toThrow('Nothing was imported');
 await expect(runCli(['work','evidence','import',file,'--repo-root',project,'--store-root',root])).rejects.toThrow('Nothing was imported');expect(snapshot()).toBe(before);
});

// Every transfer-core fixture is replayed through both public adapters from its
// captured destination-before state. Fault injection stays at its private seam.
let surfaceCases:Array<{database:string;json:string;error:string|null}>=[];
function importEvidence(database:StoreDatabase,projectId:string,data:unknown,fault?:(index:number)=>void){
 if(fault)return importEvidenceCore(database,projectId,data,fault);
 const saved=path.join(root,`before-${surfaceCases.length}.db`);database.prepare('VACUUM INTO ?').run(saved);
 const capture={database:saved,json:canonicalEvidenceJson(data),error:null as string|null};surfaceCases.push(capture);
 try{return importEvidenceCore(database,projectId,data);}catch(error){capture.error=error instanceof Error&&'code' in error?String(error.code):String(error);throw error;}
}

it('MD4-T48: a file alias cannot contradict a held work coordinate or close a stored cycle',()=>{
 const columns='project_id,store_id,kind,coordinate,parent_store_id,title,status,unresolved_dependencies_json,gates_json,blockers_json,source_path,copy_state,revision';
 db.prepare(`INSERT INTO work_units (${columns}) VALUES ('p','wu-wave00001','wave','W1',NULL,'Wave','open','[]','[]','[]','docs/work/wave/00-index.md','kept',1)`).run();
 db.prepare(`INSERT INTO work_units (${columns}) VALUES ('p','wu-held00001','phase','W1 R0 P1','wu-wave00001','Held','open','[]','[]','[]','docs/work/wave/01.md','kept',1)`).run();
 const f=out();f.aliases=[{project_id:'p',alias_key:base.unitKey,canonical_key:'wu-other',reason:'promoted',recorded_at:'now'}];const before=snapshot();expect(()=>importEvidence(db,'p',fix(f))).toThrow('unit-alias-conflict');expect(snapshot()).toBe(before);
 writeEvidenceAlias(db,'p','wu-a','wu-b','moved','now');const cycle=out();cycle.aliases.push({project_id:'p',alias_key:'wu-b',canonical_key:'wu-a',reason:'moved',recorded_at:'now'});const existing=snapshot();expect(()=>importEvidence(db,'p',fix(cycle))).toThrow('unit-alias-conflict');expect(snapshot()).toBe(existing);
});

it('MD4-T47: destination opening stays open without its exact file copy, then copied opening permits resolution',()=>{
 cp('open',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);const opening=out();cp('resolve',[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}]);const complete=out();const onlyResolution=JSON.parse(JSON.stringify(complete));onlyResolution.events=onlyResolution.events.filter((e:any)=>e.checkpoint_id==='resolve');onlyResolution.receipts=onlyResolution.receipts.filter((r:any)=>r.request_id==='resolve');clear();importEvidence(db,'p',opening);const before=snapshot();expect(()=>importEvidence(db,'p',fix(onlyResolution))).toThrow('finding-closure');expect(snapshot()).toBe(before);expect(db.prepare('SELECT state FROM work_evidence_findings').get()).toEqual({state:'open'});importEvidence(db,'p',complete);expect(db.prepare('SELECT state FROM work_evidence_findings').get()).toEqual({state:'resolved'});
});

it.each([null,42,'not-an-event',true,[]])('review correction: non-object event %j refuses with shape-invalid',entry=>{
 const file:any=out();file.events=[entry];const before=snapshot();expect(()=>importEvidence(db,'p',fix(file))).toThrow(/evidence-import-invalid.*shape-invalid.*Nothing was imported/);expect(snapshot()).toBe(before);
});
it.each([base.unitKey,'wave#W1 R0 P2'])('review correction: rebuild %s without replaying stored factory effects',unit=>{
 cp('incoming',[note('new')],unit);const incoming=out();clear();
 cp('opened',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);cp('resolved',[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'done'}}]);
 const subject='cs-'+'a'.repeat(24);db.prepare('INSERT INTO factory_correction_subjects VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(subject,'p',base.unitKey,'F1',1,'off',null,'open',null,'then','then',7);
 db.prepare('INSERT INTO factory_correction_subject_findings VALUES (?,?,?,?,?)').run('p',subject,'F1',base.unitKey,'then');
 const factory=()=>JSON.stringify(['factory_correction_subjects','factory_correction_subject_findings'].map(t=>db.prepare('SELECT * FROM '+t).all()));const before=factory();
 const current=db.prepare('SELECT * FROM work_evidence_current ORDER BY evidence_kind').all();const findings=db.prepare('SELECT * FROM work_evidence_findings').all();
 importEvidence(db,'p',incoming);expect(factory()).toBe(before);
 if(unit!==base.unitKey){expect(db.prepare('SELECT * FROM work_evidence_current WHERE canonical_key=? ORDER BY evidence_kind').all(base.unitKey)).toEqual(current);expect(db.prepare('SELECT * FROM work_evidence_findings WHERE canonical_key=?').all(base.unitKey)).toEqual(findings);}
});
it('review correction: shared handler resolves relative input and output against context cwd',async()=>{
 const project=path.join(root,'relative-project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');cp('relative',[note('saved')]);
 const context=()=>createExecutionContext({cwd:project,surface:'test',writesAllowed:true});await invokeOperation('work.evidence.export',{file:'relative.json',repoRoot:project,storeRoot:root},context());expect(readEvidenceFile(path.join(project,'relative.json')).events).toHaveLength(1);
 expect(JSON.stringify(await invokeOperation('work.evidence.import',{file:'relative.json',repoRoot:project,storeRoot:root},context()))).toContain('imported');
});


it('keeps evidence transfers through a linked directory from escaping the checkout', async () => {
 const project = path.join(root,'links');
 mkdirSync(path.join(project,'.make-docs'),{recursive:true});
 writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');
 const external = path.join(root,'external');
 mkdirSync(external);
 writeFileSync(path.join(external,'in.json'),canonicalEvidenceJson(out()));
 symlinkSync(external,path.join(project,'linked'),'junction');
 const context = createExecutionContext({cwd:project,surface:'test',writesAllowed:true});
 await expect(invokeOperation('work.evidence.import',{file:'linked/in.json'},context)).rejects.toThrow(/symbolic link/);
 await expect(invokeOperation('work.evidence.export',{file:'linked/out.json'},context)).rejects.toThrow(/symbolic link/);
 expect(() => readEvidenceFile(path.join(external,'out.json'))).toThrow(/ENOENT/);
});

it('MCP resolves a relative evidence file from repoRoot without context cwd',async()=>{
 const {callMakeDocsMcpTool}=await import('../src/mcp/tools');const project=path.join(root,'mcp-relative-project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');cp('mcp-relative',[note('saved')]);
 const {prepareGenericMcpSetup,applyGenericMcpSetup}=await import('../src/generic-mcp-setup');const {verifyMakeDocsExecutable}=await import('../src/harness-access');
 const plan=prepareGenericMcpSetup({clientLabel:'p8-relative',storeRoot:root,executable:verifyMakeDocsExecutable({executablePath:path.resolve('dist/index.js')})});const connection=(plan.configuration as any).mcpServers['make-docs'].env;applyGenericMcpSetup(plan);
 await runCli(['setup','--target',project,'--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks','--generic-mcp-client','p8-relative','--adopt','--json']);
 vi.stubEnv('MAKE_DOCS_MCP_CONNECTION_ID',connection.MAKE_DOCS_MCP_CONNECTION_ID);vi.stubEnv('MAKE_DOCS_MCP_CONNECTION_KEY',connection.MAKE_DOCS_MCP_CONNECTION_KEY);

 await callMakeDocsMcpTool('work_evidence_export',{file:'mcp-relative.json',repoRoot:project,storeRoot:root,allowWrite:true});expect(readEvidenceFile(path.join(project,'mcp-relative.json')).events).toHaveLength(1);
 const other = path.join(root, 'ungranted-store');
 mkdirSync(other);
 copyFileSync(path.join(root,'store.db'), path.join(other,'store.db'));
 await expect(callMakeDocsMcpTool('work_evidence_export',{file:'other.json',repoRoot:project,storeRoot:other,allowWrite:true}))
   .rejects.toMatchObject({code:'store-denied'});
 await expect(callMakeDocsMcpTool('decision_scope_show',{targetRoot:project,storeRoot:other}))
   .rejects.toMatchObject({code:'store-denied'});
 expect(JSON.stringify(await callMakeDocsMcpTool('work_evidence_import',{file:'mcp-relative.json',repoRoot:project,storeRoot:root,allowWrite:true}))).toContain('imported');
});
