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
import {loadSqliteDriver,registerStoreWriteGuard,STORE_MIGRATIONS,migrateStoreDatabaseAtCheckpoint9,type StoreDatabase} from '../src/store/database';
import {writeEvidenceCheckpoint,writeEvidenceAlias,assertNoOpenFindings} from '../src/store/evidence-checkpoint';
import {insertEvidenceEvent,recordCompatEvidence} from '../src/store/evidence-events';
import {evidenceIdentityFixture as f} from './fixtures/w36-evidence-identity';
let root:string,db:StoreDatabase;
beforeEach(()=>{root=mkdtempSync(path.join(os.tmpdir(),'p7-'));const driver=loadSqliteDriver();if(!driver.available)throw Error(driver.reason);db=new driver.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);for(const m of STORE_MIGRATIONS.filter(m=>m.version<=9)){for(const sql of m.statements)db.exec(sql);db.exec(`PRAGMA user_version=${m.version}`);}db.close();migrateStoreDatabaseAtCheckpoint9(root,{receiptId:`sha256:${'a'.repeat(64)}`,checkpoint:9,projectRootDigest:'0'.repeat(64),snapshotId:`sha256:${'b'.repeat(64)}`,committedAt:'2026-12-09T00:00:00Z',receiptJson:'{}'});db=new driver.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);});
afterEach(()=>{vi.unstubAllEnvs();db.close();rmSync(root,{recursive:true,force:true});});
const base={projectId:'p',unitKey:'wave#W1 R0 P1',waveSlug:'wave',phasePath:'docs/work/wave/01.md'};
const cp=(id:string,components:any[],unitKey=base.unitKey,fault?:(i:number)=>void)=>writeEvidenceCheckpoint(db,{...base,unitKey,checkpointId:id,components},fault);
const note=(text:string)=>({kind:'notes',payload:{text}});
it('cannot close a finding by superseding it with itself', () => {
 cp('open', [{kind:'review',payload:{findings:[{findingId:'F1',severity:'high',summary:'Fix'}]}}]);
 expect(() => cp('self', [{kind:'finding-resolution',payload:{findingId:'F1',outcome:'superseded',supersededBy:'F1',reason:'same'}}])).toThrow();
 expect(() => assertNoOpenFindings(db,'p',base.unitKey)).toThrow(/open-findings.*F1/);
 expect(db.prepare('SELECT count(*) n FROM work_evidence_events').get()).toEqual({n:1});
});
it('MD4-T1/T5/T11/T19: append, ordered children and retry across resume',()=>{expect(cp('cp1',[note('a'),note('b')]).result).toEqual(['cp1:note:1','cp1:note:2']);expect(cp('cp1',[note('a'),note('b')]).status).toBe('already-recorded');expect(()=>cp('cp1',[note('b'),note('a')])).toThrow(/checkpoint-id-conflict.*components.*original unit and values.*--checkpoint-id.*Nothing was saved/);cp('cp2',[note('c')]);expect(db.prepare('SELECT count(*) n FROM work_evidence_events').get()).toEqual({n:3});});
it('MD4-T4/T20: shape failure and late fault leave no events or receipt',()=>{expect(()=>cp('large',[note('ok'),note('x'.repeat(65537))])).toThrow(/notes.*65536/);expect(()=>cp('fault',[note('a'),note('b'),note('c')],base.unitKey,i=>{if(i===1)throw Error('fault');})).toThrow('fault');expect(db.prepare('SELECT count(*) n FROM work_evidence_events').get()).toEqual({n:0});expect(db.prepare("SELECT count(*) n FROM store_request_receipts WHERE operation='work.evidence.checkpoint'").get()).toEqual({n:0});});
it('MD4-T3/T14/T21/T35: history-only findings block until one resolution',()=>{db.exec('BEGIN IMMEDIATE');insertEvidenceEvent(db,{...base,eventId:'f',kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'Fix'}]},schema:'typed',origin:'import',merge:'history-only',recordedAt:'future'});db.exec('COMMIT');cp('pass',[{kind:'review',payload:{status:'passed'}}]);expect(()=>assertNoOpenFindings(db,'p',base.unitKey)).toThrow(/open-findings.*F1/);expect(JSON.parse(String((db.prepare("SELECT projection FROM work_evidence_current WHERE evidence_kind='review'").get() as any).projection)).effectiveStatus).toBe('passed-with-open-findings');cp('resolve',[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}]);expect(()=>assertNoOpenFindings(db,'p',base.unitKey)).not.toThrow();expect(()=>cp('resolve2',[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}])).toThrow(/not open/);});
it('MD4-T6/T17/T18/T33: promotion preserves receipts, mismatched unit conflicts, cycles refuse',()=>{cp('cp1',[note('a')]);db.exec('BEGIN IMMEDIATE');writeEvidenceAlias(db,'p',base.unitKey,'wu-1','promoted','now');db.exec('COMMIT');expect(cp('cp1',[note('a')],'wu-1').status).toBe('already-recorded');expect(()=>cp('cp1',[note('a')],'wu-2')).toThrow(/checkpoint-id-conflict.*unit/);expect(()=>writeEvidenceAlias(db,'p','wu-1',base.unitKey,'moved','now')).toThrow(/cycle/);});
it('P6 fixed child vectors used by writer',()=>{cp('open',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);expect(cp(f.checkpointId,JSON.parse(JSON.stringify(f.components))).result).toEqual(f.childIds);});
it('MD4-T2/T15: task and stage subjects stay separate',()=>{cp('t1',[note('one')],'wave#W1 R0 P1 T1');cp('t2',[note('two')],'wave#W1 R0 P1 T2');expect(db.prepare('SELECT count(DISTINCT unit_key) n FROM work_evidence_events').get()).toEqual({n:2});});
it('MD4-T13: a reserved kind rejects a raw status',()=>{expect(()=>cp('raw',[{kind:'review',payload:{status:'raw'}}])).toThrow(/reserved-evidence-kind.*work evidence checkpoint/s);expect(cp('valid',[{kind:'review',payload:{status:'passed'}}]).status).toBe('recorded');});
it('MD4-T27: a busy transaction never claims success',()=>{const driver=loadSqliteDriver();if(!driver.available)throw Error(driver.reason);const other=new driver.sqlite.DatabaseSync(path.join(root,'store.db'));other.exec('BEGIN IMMEDIATE');try{expect(()=>cp('busy',[note('a')])).toThrow(/locked|busy/);}finally{other.exec('ROLLBACK');other.close();}expect(db.prepare('SELECT count(*) n FROM work_evidence_events').get()).toEqual({n:0});});

it('MD4-T12/T1: CLI and shared MCP operation path replay one checkpoint and history pages',async()=>{
 vi.stubEnv('MAKE_DOCS_HOME',root);
 const project=path.join(root,'project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');
 const wave=path.join(project,'docs/work/2042-06-01-w1-r0-wave');mkdirSync(wave,{recursive:true});writeFileSync(path.join(wave,'00-index.md'),'# Wave');const phase=path.join(wave,'01-build.md');writeFileSync(phase,'---\ncoordinate: "W1 R0 P1"\n---\n# Build');
 const output:string[]=[];const spy=vi.spyOn(console,'log').mockImplementation((...v)=>output.push(v.join(' ')));
 try {await runCli(['work','evidence','checkpoint',phase,'--store-root',root,'--checkpoint-id','surface','--note','saved','--json']);}finally{spy.mockRestore();}
 expect(db.prepare("SELECT count(*) n FROM work_evidence_events WHERE event_id='surface:note:1'").get()).toEqual({n:1});
 const replay=await invokeOperation('work.evidence.checkpoint',{target:phase,storeRoot:root,checkpointId:'surface',notes:['saved']},createExecutionContext({surface:'test',writesAllowed:true}));
 expect(JSON.stringify(replay)).toContain('already-recorded');
 for(let i=0;i<51;i++)await invokeOperation('work.evidence.checkpoint',{target:phase,storeRoot:root,checkpointId:`page-${i}`,notes:[String(i)]},createExecutionContext({surface:'test',writesAllowed:true}));
 const context=()=>createExecutionContext({surface:'test',writesAllowed:true});
 const event={target:phase,storeRoot:root,eventId:'event-one',evidenceKind:'custom',payload:{proof:true}};
 await runCli(['work','evidence','record',phase,'--store-root',root,'--event-id','event-one','--kind','custom','--payload-json','{"proof":true}','--json']);
 expect(JSON.stringify(await invokeOperation('work.evidence.record',event,context()))).toContain('already-recorded');
 expect(JSON.stringify(await invokeOperation('work.evidence.record',event,context()))).toContain('already-recorded');
 await expect(invokeOperation('work.evidence.record',{...event,payload:{proof:false}},context())).rejects.toThrow(/payload/);
 await expect(invokeOperation('work.evidence.record',{...event,evidenceKind:'other'},context())).rejects.toThrow(/kind/);
 const alias=path.join(root,'alias');symlinkSync(project,alias,'dir');
 expect(JSON.stringify(await invokeOperation('work.evidence.checkpoint',{target:path.join(alias,path.relative(project,phase)),storeRoot:root,checkpointId:'surface',notes:['saved']},context()))).toContain('already-recorded');
 await invokeOperation('work.evidence.checkpoint',{target:'W1 R0 P1 T1',repoRoot:project,storeRoot:root,checkpointId:'task',notes:['task']},context());
 await runCli(['work','evidence','read',phase,'--store-root',root,'--history','--json']);
 const first=buildWorkEvidenceRead({target:phase,storeRoot:root,history:true});expect(first.total).toBe(54);expect((first.events as any[]).length).toBe(50);
 const second=buildWorkEvidenceRead({target:phase,storeRoot:root,history:true,before:String(first.before)});expect((second.events as any[]).length).toBe(4);
 const taskEvent=db.prepare("SELECT * FROM work_evidence_events WHERE event_id='task:note:1'").get() as any;
 writeEvidenceAlias(db,'p',taskEvent.unit_key,'wu-historyalias','moved','now');
 insertEvidenceEvent(db,{projectId:'p',eventId:'alias-note',unitKey:'wu-historyalias',waveSlug:taskEvent.wave_slug,phasePath:taskEvent.phase_path,targetCoordinate:taskEvent.target_coordinate,kind:'notes',payload:{text:'after alias'},schema:'typed',origin:'recorded',recordedAt:'now'});
 const taskHistory=buildWorkEvidenceRead({target:'W1 R0 P1 T1',repoRoot:project,storeRoot:root,history:true});expect(taskHistory.total).toBe(2);expect((taskHistory.events as any[]).map(e=>e.event_id)).toEqual(['alias-note','task:note:1']);
 expect(()=>buildWorkEvidenceRead({target:'W1 R0 P1 T1',repoRoot:project,storeRoot:root,history:true,before:'surface:note:1'})).toThrow('before event is not in this history');
 expect(buildWorkEvidenceRead({target:phase,storeRoot:root,history:true}).total).toBe(55);

});
async function parallelCheckpoints(requests:Array<{id:string;components:any[]}>):Promise<number[]> {
 const {spawn}=await import('node:child_process');
 const database=path.resolve('src/store/database.ts'),writer=path.resolve('src/store/evidence-checkpoint.ts');
 return Promise.all(requests.map(request=>new Promise<number>((resolve,reject)=>{
 const source=`import {loadSqliteDriver,registerStoreWriteGuard} from ${JSON.stringify(database)};import {writeEvidenceCheckpoint} from ${JSON.stringify(writer)};const d=loadSqliteDriver();const db=new d.sqlite.DatabaseSync(${JSON.stringify(path.join(root,'store.db'))});registerStoreWriteGuard(db);db.exec('PRAGMA busy_timeout=5000');try{writeEvidenceCheckpoint(db,${JSON.stringify({...base,checkpointId:request.id,components:request.components})});db.close();}catch(e){db.close();process.exitCode=2;}`;
 const child=spawn(process.execPath,['--import','tsx','--input-type=module','-e',source],{env:process.env,stdio:'pipe'});let error='';child.stderr.on('data',v=>error+=String(v));child.on('error',reject);child.on('exit',code=>{if(code!==0&&code!==2)reject(Error(error));else resolve(code!);});
 })));
}
it('MD4-T5/T21: concurrent processes retain both notes; exactly one closes a finding',async()=>{
 expect(await parallelCheckpoints([{id:'a',components:[note('a')]},{id:'b',components:[note('b')]}])).toEqual([0,0]);
 expect(db.prepare("SELECT count(*) n FROM work_evidence_events WHERE evidence_kind='notes'").get()).toEqual({n:2});
 cp('finding',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);
 const resolution={kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}};
 expect((await parallelCheckpoints([{id:'x',components:[resolution]},{id:'y',components:[resolution]}])).sort()).toEqual([0,2]);
 expect(db.prepare("SELECT count(*) n FROM work_evidence_events WHERE evidence_kind='finding-resolution'").get()).toEqual({n:1});
});

it('MD4-T6/T17/T18: single-event retries compare kind, payload and aliased unit',()=>{
 const input={...base,evidenceKind:'custom',eventId:'single',payload:{a:1}};
 expect(recordCompatEvidence(db,input).status).toBe('recorded');
 db.exec('BEGIN IMMEDIATE');writeEvidenceAlias(db,'p',base.unitKey,'wu-1','promoted','now');db.exec('COMMIT');
 expect(recordCompatEvidence(db,{...input,unitKey:'wu-1'}).status).toBe('already-recorded');
 expect(()=>recordCompatEvidence(db,{...input,payload:{a:2}})).toThrow(/payload/);
 expect(()=>recordCompatEvidence(db,{...input,unitKey:'wu-2'})).toThrow(/unit/);
});
it('MD4-T14: closeout and resolution commit together and retry ignores later blockers',()=>{
 cp('open',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'fix'}]}}]);
 expect(()=>cp('close',[{kind:'closeout',payload:{status:'passed'}}])).toThrow(/open-findings/);
 const parts=[{kind:'closeout',payload:{status:'passed'}},{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}];
 expect(cp('resolved-close',parts).status).toBe('recorded');
 cp('new-finding',[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F2',severity:'high',summary:'fix another'}]}}]);
 expect(cp('resolved-close',parts).status).toBe('already-recorded');
});

it('MD4-T2: a task recorded first cannot become the phase subject',()=>{
 db.exec('BEGIN IMMEDIATE');insertEvidenceEvent(db,{...base,unitKey:'wave#W1 R0 P1 T1',targetCoordinate:'W1 R0 P1 T1',eventId:'task-first',kind:'notes',payload:{text:'task'},schema:'typed',origin:'checkpoint',recordedAt:'now'});db.exec('COMMIT');
 expect(legacyPhaseKey(db,'p',base.waveSlug,base.phasePath,root)).not.toBe('wave#W1 R0 P1 T1');
});
it('correction 1: ordinary report notes stay scalar; checkpoint notes repeat locally',async()=>{
 const {adaptRunCliArgv}=await import('../src/run/cli');
 const report=adaptRunCliArgv(['work','report','W1 R0 P1','--note','keep this','--expected-version','1']);
 expect(report.options.values.note).toBe('keep this');
 const checkpoint=adaptRunCliArgv(['work','evidence','checkpoint','W1 R0 P1','--note','one','--note','two']);
 expect(checkpoint.options.arrays.note).toEqual(['one','two']);
});
it('correction 1: compatibility refusal maps policy, request values and quoting',async()=>{
 const {typedEvidenceCommand}=await import('../src/store/evidence-events');
 expect(typedEvidenceCommand('commit-policy',{policy:'commit-required'},'W1 R0 P1')).toContain("make-docs work evidence checkpoint VALUE_1 --commit-policy commit-required");
 expect(typedEvidenceCommand('review',{status:'raw',required:true,findings:[]},'W1 R0 P1')).toContain("--review-status raw --review-required --findings-json findings.json");
 expect(typedEvidenceCommand('notes',{text:"it's saved"},'W1 R0 P1')).toContain("using your shell's quoting rules:\nit's saved");
});

it('closeout findings respect claim/version checks and only block done; reports remain allowed',()=>{
 vi.stubEnv('MAKE_DOCS_HOME',root);
 const project=path.join(root,'queue-project');mkdirSync(path.join(project,'.make-docs'),{recursive:true});
 writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\nprojectName: queue-fixture\n');
 const waveSlug='2042-06-01-w1-r0-queue',wave=path.join(project,'docs/work',waveSlug);mkdirSync(wave,{recursive:true});
 writeFileSync(path.join(wave,'00-index.md'),'---\ntitle: "Queue"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0"\n---\n\n# Queue\n');
 const phasePath=`docs/work/${waveSlug}/01-build.md`;
 writeFileSync(path.join(project,phasePath),'---\ntitle: "Phase 1: Build"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0 P1"\n---\n\n# Build\n\n## Stage 1 - Build\n\n### Tasks\n\n- [ ] T1: Finish.\n- [ ] T2: Cancel.\n- [ ] T3: Supersede.\n');
 const env={storeRoot:root,now:new Date('2042-06-15T12:00:00Z')};
 getInstallationCheckoutId(project,root);workSync(project,env,null);
 const unit=(coordinate:string)=>readWorkStore(project,db=>listWorkUnits(db,'p').find(u=>u.coordinate===coordinate)!,{storeRoot:root});
 const t1='W1 R0 P1 T1',t2='W1 R0 P1 T2',t3='W1 R0 P1 T3';
 const claim=workClaim(project,env,{unit:t1,claimant:'builder',taskHandle:'task',ttlSeconds:null,expectedVersion:unit(t1).revision,takeover:null});
 expect(claim.claimId).toBeTruthy();
 for(const coordinate of [t1,t2,t3])writeEvidenceCheckpoint(db,{projectId:'p',unitKey:unit(coordinate).storeId,waveSlug,phasePath,checkpointId:`finding-${coordinate.slice(-2)}`,components:[{kind:'review',payload:{status:'defects-found',findings:[{findingId:'F1',severity:'high',summary:'private finding detail'}]}}]});
 const close=(coordinate:string,outcome:'done'|'cancelled'|'superseded',claimId:string|null=null,expectedVersion=unit(coordinate).revision)=>workClose(project,env,{unit:coordinate,outcome,claimId,expectedVersion});
 const unauthorized=close(t1,'done');
 expect(unauthorized).toMatchObject({accepted:false,refusal:'not-claim-holder'});
 expect(unauthorized.summary).not.toContain('private finding detail');
 const stale=close(t1,'done',claim.claimId!,unit(t1).revision-1);
 expect(stale).toMatchObject({accepted:false,refusal:'version-conflict'});
 expect(stale.summary).not.toContain('private finding detail');
 const report=workReport(project,env,{unit:t1,claimId:claim.claimId!,status:'in-progress',note:'working on the finding',evidencePath:null,clearBlockers:false,metGates:[],expectedVersion:unit(t1).revision});
 expect(report.accepted).toBe(true);
 expect(close(t1,'done',claim.claimId!)).toMatchObject({accepted:false,refusal:'open-findings'});
 expect(close(t2,'cancelled')).toMatchObject({accepted:true,refusal:null});
 expect(close(t2,'done')).toMatchObject({accepted:false,refusal:'unit-closed'});
 expect(close(t3,'superseded')).toMatchObject({accepted:true,refusal:null});
 writeEvidenceCheckpoint(db,{projectId:'p',unitKey:unit(t1).storeId,waveSlug,phasePath,checkpointId:'resolve-done',components:[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}]});
 expect(close(t1,'done',claim.claimId!)).toMatchObject({accepted:true,refusal:null});
});
