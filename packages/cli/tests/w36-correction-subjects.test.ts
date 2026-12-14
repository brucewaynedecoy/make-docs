import { beforeEach,afterEach,it,expect,vi } from 'vitest';
import { mkdtempSync,mkdirSync,rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadSqliteDriver,registerStoreWriteGuard,STORE_MIGRATIONS,migrateStoreDatabaseAtCheckpoint9,type StoreDatabase} from '../src/store/database';
import {spendCorrectionRounds,resetCorrectionSubjects,readCorrectionSubject} from '../src/store/correction-subjects';
import {runCompositeWrite} from '../src/store/composite-write';
import {insertEvidenceEvent} from '../src/store/evidence-events';
import {evidenceDigest} from '../src/store/evidence-identity';
import {writeEvidenceCheckpoint} from '../src/store/evidence-checkpoint';
import {admitEvidenceFile,exportEvidence,importEvidence} from '../src/store/evidence-transfer';
let root:string,db:StoreDatabase;
beforeEach(()=>{root=mkdtempSync(path.join(os.tmpdir(),'p11-'));for(const key of ['HOME','MAKE_DOCS_HOME','CODEX_HOME','CLAUDE_CONFIG_DIR','XDG_CONFIG_HOME','NPM_CONFIG_PREFIX']){const value=path.join(root,key);mkdirSync(value);vi.stubEnv(key,value);}const d=loadSqliteDriver();if(!d.available)throw Error(d.reason);db=new d.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);for(const m of STORE_MIGRATIONS.filter(m=>m.version<=9))for(const sql of m.statements)db.exec(sql);db.exec('PRAGMA user_version=9');db.close();migrateStoreDatabaseAtCheckpoint9(root,{receiptId:`sha256:${'a'.repeat(64)}`,checkpoint:9,projectRootDigest:'0'.repeat(64),snapshotId:`sha256:${'b'.repeat(64)}`,committedAt:'2026-12-09T00:00:00Z',receiptJson:'{}'});db=new d.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);for(const id of ['F1','F2'])db.prepare("INSERT INTO work_evidence_findings VALUES ('p','K',?,'high',?,'open','review',NULL,NULL)").run(id,id);});
afterEach(()=>{db.close();vi.unstubAllEnvs();rmSync(root,{recursive:true,force:true});});
const spend=(requestId:string,findings=['F1'],extra={})=>runCompositeWrite(db,{projectId:'p',operation:'correction',requestId,requestDigest:evidenceDigest({findings,...extra}),write:tx=>spendCorrectionRounds(tx,{projectId:'p',key:'K',findings,limit:3,finalEnabled:true,now:'2026-12-09T00:00:00Z',...extra})});
it('MD3-C1/C2/C3: counts persist per issue and independent findings keep working',()=>{expect(spend('1').result[0].rounds_used).toBe(1);expect(spend('2').result[0].rounds_used).toBe(2);expect(spend('3').result[0].rounds_used).toBe(3);expect(()=>spend('4')).toThrow(/round-limit-reached/);expect(spend('other',['F2']).result[0].rounds_used).toBe(1);});
it('MD3-C5: repeated failure rolls back',()=>{spend('1',['F1'],{failureCode:'same'});expect(()=>spend('2',['F1'],{failureCode:'same'})).toThrow(/repeated-failure/);expect(db.prepare('SELECT rounds_used FROM factory_correction_subjects').get()).toEqual({rounds_used:1});});
it('MD3-C11: receipt replay is historical and digest conflict refuses',()=>{const one=spend('1');expect(spend('1')).toEqual({status:'already-recorded',result:one.result});expect(()=>spend('1',['F2'])).toThrow(/different digest/);});
it('MD3-C12: event failure rolls back subject and receipt',()=>{db.exec("CREATE TRIGGER fault BEFORE INSERT ON work_evidence_events BEGIN SELECT RAISE(ABORT,'fault'); END");expect(()=>spend('1')).toThrow(/fault/);expect(db.prepare('SELECT count(*) n FROM factory_correction_subjects').get()).toEqual({n:0});expect(db.prepare('SELECT count(*) n FROM store_request_receipts').get()).toEqual({n:0});});
it('MD3-C13: findings are required',()=>{expect(()=>spend('1',[])).toThrow(/correction-subject-required/);});
it('MD3-C14: alias keeps minted ID and count',()=>{const id=spend('1').result[0].subject_id;db.prepare("INSERT INTO work_evidence_unit_aliases VALUES ('p','K','wu-X','promoted','now')").run();expect(spend('2').result[0]).toMatchObject({subject_id:id,rounds_used:2});expect(spend('3').result[0]).toMatchObject({subject_id:id,rounds_used:3});db.prepare("INSERT INTO work_evidence_unit_aliases VALUES ('p','wu-X','wu-Y','moved','now')").run();expect(()=>spend('4')).toThrow(/round-limit-reached/);});
it('MD3-C8 subset: reset preserves a used final allowance',()=>{const id=spend('1').result[0].subject_id;db.prepare("UPDATE factory_correction_subjects SET final_allowance='used' WHERE subject_id=?").run(id);resetCorrectionSubjects(db,'p',[id],'now');expect(db.prepare('SELECT rounds_used,final_allowance FROM factory_correction_subjects').get()).toEqual({rounds_used:0,final_allowance:'used'});expect(()=>resetCorrectionSubjects(db,'p',[],'now')).toThrow(/reset-subject-required/);});

it('MD3-C4: supersede joins subjects, sums rounds and used allowance, and records both histories',()=>{
 const a=spend('1').result[0];const b=spend('2',['F2']).result[0];
 db.prepare("UPDATE factory_correction_subjects SET final_allowance='used' WHERE subject_id=?").run(b.subject_id);
 db.exec('BEGIN IMMEDIATE');insertEvidenceEvent(db,{projectId:'p',eventId:'supersede',unitKey:'K',waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F1',outcome:'superseded',supersededBy:'F2',reason:'Same issue'},origin:'recorded',recordedAt:'now'});db.exec('COMMIT');
 const survivor=readCorrectionSubject(db,'p',a.subject_id);expect(survivor).toMatchObject({rounds_used:2,final_allowance:'used'});expect(readCorrectionSubject(db,'p',b.subject_id).subject_id).toBe(a.subject_id);
 const events=db.prepare("SELECT payload FROM work_evidence_events WHERE evidence_kind='factory-correction-subject'").all() as {payload:string}[];expect(events.some(e=>JSON.parse(e.payload).status==='merged')).toBe(true);
 db.exec('BEGIN IMMEDIATE');insertEvidenceEvent(db,{projectId:'p',eventId:'resolve',unitKey:'K',waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F2',outcome:'resolved',reason:'Owner resolved'},origin:'recorded',recordedAt:'later'});db.exec('COMMIT');expect(readCorrectionSubject(db,'p',a.subject_id).status).toBe('resolved');
});
it('MD3-C1 continuation: another unit reuses the subject and links its own finding',()=>{
 const a=spend('1').result[0];db.prepare("INSERT INTO work_evidence_findings VALUES ('p','OTHER','F3','high','Continued issue','open','review-2',NULL,NULL)").run();
 const result=runCompositeWrite(db,{projectId:'p',operation:'correction',requestId:'other',requestDigest:evidenceDigest('other'),write:tx=>spendCorrectionRounds(tx,{projectId:'p',key:'OTHER',findings:['F3'],continues:a.subject_id,limit:3,finalEnabled:false,now:'now'})});expect(result.result[0]).toMatchObject({subject_id:a.subject_id,rounds_used:2});
});
it('keeps a continuation when both units use the same finding ID and reports the right issue',()=>{
 const first=spend('first').result[0];
 db.exec("INSERT INTO work_evidence_findings VALUES ('p','A','F1','high','Other issue','open','review-2',NULL,NULL)");
 expect(spend('continue',['F1'],{key:'A',continues:first.subject_id}).result[0].rounds_used).toBe(2);
 expect(spend('resume',['F1'],{key:'A'}).result[0]).toMatchObject({subject_id:first.subject_id,rounds_used:3});
 expect(()=>spend('limit')).toThrow(/F1 reached 3 rounds/);
});
it('transfers quick checkpoints and correction history without importing or blocking local subjects',()=>{
 const target={projectId:'p',unitKey:'wu-quick',waveSlug:'',phasePath:'',targetCoordinate:'12'};
 const producer={name:'make-docs',version:'test'};
 writeEvidenceCheckpoint(db,{...target,checkpointId:'open',components:[{kind:'review',payload:{findings:[{findingId:'F1',severity:'high',summary:'Fix it'}]}}]});
 admitEvidenceFile(exportEvidence(db,'p',producer));
 const subject=spend('source',['F1'],{key:target.unitKey}).result[0];
 const open=exportEvidence(db,'p',producer);
 const driver=loadSqliteDriver();if(!driver.available)throw Error(driver.reason);
 const destination=new driver.sqlite.DatabaseSync(':memory:');
 try {
  registerStoreWriteGuard(destination);
  for(const m of STORE_MIGRATIONS)for(const sql of m.statements)destination.exec(sql);
  expect(importEvidence(destination,'p',open).addedEvents).toBe(3);
  expect(destination.prepare('SELECT * FROM factory_correction_subjects').all()).toEqual([]);
  const local=spendCorrectionRounds(destination,{projectId:'p',key:target.unitKey,findings:['F1'],limit:3,finalEnabled:false,now:'2026-12-11T00:00:00Z'});
  expect(local[0]).toMatchObject({subject_id:subject.subject_id,rounds_used:1,final_allowance:'off'});
  writeEvidenceCheckpoint(db,{...target,checkpointId:'close',components:[{kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'Verified'}}]});
  const closed=exportEvidence(db,'p',producer);
  expect(importEvidence(destination,'p',closed).addedEvents).toBe(2);
  expect(readCorrectionSubject(destination,'p',subject.subject_id)).toMatchObject({status:'resolved',final_allowance:'off'});
  expect(importEvidence(destination,'p',closed).addedEvents).toBe(0);
  admitEvidenceFile(exportEvidence(destination,'p',producer));
 } finally {destination.close();}
});
