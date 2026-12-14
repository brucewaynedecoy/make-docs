import { fileURLToPath } from "node:url";
import { runCli } from '../src/cli';
import { legacyPhaseKey } from '../src/store/schema-ten-conversion';
import { takePreparedStoreMigration, withInstallationDatabase, withReviewedStoreCompatibilityBridge } from '../src/store/installation-state';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadSqliteDriver, registerStoreWriteGuard, STORE_MIGRATIONS, migrateStoreDatabaseAtCheckpoint9, openStoreDatabase, readUserVersion, inspectStoreWriteGuard, classifyStoreCheckpoint9State, StoreSchemaNewerError } from '../src/store/database';
import type { StoreDatabase } from '../src/store/database';
import { listWorkEvidence,upsertWorkEvidence,deleteProjectRows } from '../src/store/state-rows';
import { runCompositeWrite } from '../src/store/composite-write';
import { payloadDigest } from '../src/store/evidence-identity';
import { SCHEMA_TEN_TABLE_NAMES, SCHEMA_TEN_FACTORY_COLUMNS, SCHEMA_TEN_INDEXES } from '../src/store/schema-ten';
import { exportEvidence, importEvidence } from '../src/store/evidence-transfer';
import { insertEvidenceEvent } from '../src/store/evidence-events';
import { parseStoreRMinRows, STORE_TABLE_CATALOG } from '../src/store/table-catalog';
import { executeStoreCheckpoint9Migration } from '../src/migration';
let root:string,db:StoreDatabase;
const journal={receiptId:`sha256:${'a'.repeat(64)}`,checkpoint:9 as const,projectRootDigest:'0'.repeat(64),snapshotId:`sha256:${'b'.repeat(64)}`,committedAt:'2026-12-09T00:00:00.000Z',receiptJson:'{}'};
function connect(file:string):StoreDatabase { const driver=loadSqliteDriver(); if(!driver.available) throw Error(driver.reason); const result=new driver.sqlite.DatabaseSync(file);registerStoreWriteGuard(result);return result; }
beforeEach(()=>{
 root=mkdtempSync(path.join(os.tmpdir(),'w36-schema-ten-'));
 db=connect(path.join(root,'store.db'));
 // Published-package base is preferred; a local schema fixture is only supplemental proof.
 if(process.env.W36_PUBLISHED_STORE) {
   db.close();cpSync(process.env.W36_PUBLISHED_STORE,path.join(root,'store.db'));db=connect(path.join(root,'store.db'));
 } else for(const m of STORE_MIGRATIONS.filter(m=>m.version<=9)) {for(const statement of m.statements) db.exec(statement);db.exec(`PRAGMA user_version=${m.version}`);}
});
afterEach(()=>{try{db.close();}catch{}rmSync(root,{recursive:true,force:true});});
const migrate=()=>{db.close();const result=migrateStoreDatabaseAtCheckpoint9(root,journal);db=connect(path.join(root,'store.db'));return result;};
function seedHeldPhase(phase:string):void {
  const columns='project_id,store_id,kind,coordinate,parent_store_id,title,status,unresolved_dependencies_json,gates_json,blockers_json,source_path,copy_state,revision';
  db.prepare(`INSERT INTO work_units (${columns}) VALUES ('p','wu-wave00001','wave','W36',NULL,'Wave','open','[]','[]','[]','docs/work/odd/00-index.md','kept',1)`).run();
  db.prepare(`INSERT INTO work_units (${columns}) VALUES ('p','wu-held00001','phase','W36 R0 P6','wu-wave00001','Held phase','open','[]','[]','[]',?,'kept',1)`).run(phase);
}
describe('W36 P6 schema 10',()=>{
 it('accepts a broken reference present before migration 10',()=>{
   db.exec('PRAGMA foreign_keys=OFF');
   db.prepare('INSERT INTO installation_steps VALUES (?,?,?,?,?,?)').run('missing-operation',1,'orphan.md','{"kind":"missing"}','{"kind":"file"}',0);
   expect(migrate().schemaVersion).toBe(10);
   expect(db.prepare('PRAGMA foreign_key_check').all()).toHaveLength(1);
   expect(db.prepare("SELECT operation_id FROM installation_steps WHERE operation_id='missing-operation'").get()).toEqual({operation_id:'missing-operation'});
 });
 it('refuses a broken reference introduced during migration 10 and rolls back',()=>{
   const migration=STORE_MIGRATIONS.find(entry=>entry.version===10)!;
   migration.statements.push(`INSERT INTO installation_steps VALUES ('injected-missing-operation',1,'orphan.md','{"kind":"missing"}','{"kind":"file"}',0)`);
   try { db.close(); expect(()=>migrateStoreDatabaseAtCheckpoint9(root,journal)).toThrow(/Schema 10 foreign key check failed/); }
   finally { migration.statements.pop(); db=connect(path.join(root,'store.db')); }
   expect(readUserVersion(db)).toBe(9);
   expect(db.prepare("SELECT * FROM installation_steps WHERE operation_id='injected-missing-operation'").all()).toEqual([]);
   expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
 });

 it('maps every current schema-10 factory column to the PRD 38 R-MIN row',()=>{
   migrate();
   const prd = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/prd/38-global-store-and-project-state.md'), 'utf8');
   const rows = parseStoreRMinRows(prd).filter(row => row.label.startsWith('Schema version 10 columns on existing factory tables:'));
   expect(rows).toHaveLength(1);
   const fieldPhrases: Record<string, Record<string,string>> = {
     factory_assignments: { launch_state:'launch state', launch_correlation:'launch correlation', requested_selection_json:'requested selection', observed_selection_json:'observed selection', attempt_kind:'attempt kind', request_id:'request ID' },
     factory_grant_uses: { released_at:'release time', release_reason:'release reason', subject_ids_json:'subject IDs' },
     factory_grants: { permitted_selection_json:'permitted selection' },
     factory_machine_tools: { selection_catalog_json:'selection catalog' },
   };
   expect(Object.keys(fieldPhrases).sort()).toEqual(Object.keys(SCHEMA_TEN_FACTORY_COLUMNS).sort());
   for (const [table, definitions] of Object.entries(SCHEMA_TEN_FACTORY_COLUMNS)) {
     const mapped = fieldPhrases[table]!;
     expect(Object.keys(mapped).sort()).toEqual(definitions.map(column => column.split(' ')[0]).sort());
     const physical = db.prepare(`PRAGMA table_info(${table})`).all().map(row => String(row.name));
     const section = rows[0]!.label.split(`\`${table}\``)[1]!.split(';')[0]!;
     for (const [column, phrase] of Object.entries(mapped)) {
       expect(physical, `${table}.${column}`).toContain(column);
       expect(STORE_TABLE_CATALOG.find(entry => entry.table === table)!.columns).toContain(column);
       expect(section, `${table}.${column} R-MIN field`).toContain(phrase);
     }
   }
 });

 it('MD4-T7/T25: preserves every legacy value and checkout, creates catalogued guarded tables',()=>{
   db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','2026-12-08-w36-r0-test','docs/work/test/06-test.md','notes',JSON.stringify([{at:'old',text:'keep'}]),'/old','old');
   db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','2026-12-08-w36-r0-test','docs/work/test/06-test.md','review',JSON.stringify({status:'old-shape',extra:true}),null,'old');
   db.prepare("INSERT INTO installation_checkouts(checkout_id,project_id,root_path,created_at,root_path_key,verification_json) VALUES ('foreign','foreign-project','/foreign','old',NULL,'{\"exact\": true}')").run();
   seedHeldPhase('docs/work/test/06-test.md');
   for(const phase of ['docs/work/unusual/alpha.md','docs/work/unusual/06-one.md','docs/work/unusual/06-two.md']) db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','unusual',phase,'custom',JSON.stringify({phase}),'/old','old');
   const before=listWorkEvidence(db,{projectId:'p'}),checkouts=db.prepare('SELECT * FROM installation_checkouts ORDER BY checkout_id').all() as Record<string,unknown>[];
   expect(()=>openStoreDatabase(root)).toThrow(/explicit checkpoint-9 migration/);
   const result=migrate();
   expect(listWorkEvidence(db,{projectId:'p'})).toEqual(before);
   expect(result.conversion?.rowsConverted).toBe(5);
   expect(result.conversion?.message).toContain('Records that were overwritten before this upgrade cannot be recovered.');
   expect(result.backupPath).toBeTruthy();expect(result.backupDigest).toMatch(/^sha256:/);
   const after=db.prepare('SELECT * FROM installation_checkouts ORDER BY checkout_id').all();
   expect(after).toEqual(checkouts.map(r=>({...r,root_path_key:r.root_path_key??r.root_path,claim_state:'bound',claim_generation:0})));
   expect(inspectStoreWriteGuard(db)).toEqual([]);
   expect(db.prepare("SELECT canonical_key FROM work_evidence_unit_aliases WHERE project_id='p'").get()).toEqual({canonical_key:'wu-held00001'});
   upsertWorkEvidence(db,{projectId:'p',waveSlug:'2026-12-08-w36-r0-test',phasePath:'docs/work/test/06-test.md',evidenceKind:'review',payload:{status:'passed'},repoRoot:'/old'});
   expect(listWorkEvidence(db,{projectId:'p',phasePath:'docs/work/test/06-test.md'})).toHaveLength(2);
   for(const sql of SCHEMA_TEN_INDEXES) {const name=sql.match(/INDEX ([a-z_]+)/)![1]!;expect(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='index' AND name=?").get(name),name).toBeTruthy();}
   for(const name of SCHEMA_TEN_TABLE_NAMES) {expect(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name)).toBeTruthy();expect(STORE_TABLE_CATALOG.find(r=>r.table===name)).toBeTruthy();}
   for(const [table,columns] of Object.entries(SCHEMA_TEN_FACTORY_COLUMNS)) {const actual=(db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map(r=>r.name);for(const c of columns)expect(actual).toContain(c.split(' ')[0]);}
   expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
 });
 it('MD3-C9: keeps independent legacy job counts without a cap and writes subject events',()=>{
   const now='2026-12-09T00:00:00.000Z', hex='a'.repeat(64);
   db.prepare("INSERT INTO factory_workflow_bindings VALUES ('p','flow','{}','git',NULL,'person',NULL,'[]',NULL,'draft',1)").run();
   db.prepare("INSERT INTO factory_workflow_plans VALUES ('p','flow',1,?,?,?,?,?)").run(hex,JSON.stringify({definition:{roundLimit:3}}),hex,hex,now);
   for(const [i,rounds] of [2,3,27].entries()) db.prepare("INSERT INTO factory_assignments VALUES (?, 'p','flow','checkout','wu-test00001','builder',?,'tool',NULL,'run','needs-correction',?, ?,1,?,'[{}]',1)").run(`fa-test0000${i}`,`part-${i}`,now,rounds,hex);
   db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','odd','alpha.md','custom','{}','/old','old');
   const before=listWorkEvidence(db,{projectId:'p'});
   const result=migrate();
   expect(listWorkEvidence(db,{projectId:'p'})).toEqual(before);
   const file = exportEvidence(db, 'p', {name:'fixture', version:'1'});
   expect(importEvidence(db, 'p', file)).toMatchObject({addedEvents:0});
   upsertWorkEvidence(db,{projectId:'p',waveSlug:'odd',phasePath:'alpha.md',evidenceKind:'custom',payload:{updated:true},repoRoot:'/old'});
   expect(listWorkEvidence(db,{projectId:'p'})).toEqual([{...before[0]!,payload:{updated:true},recordedAt:expect.any(String)}]);
   expect(db.prepare("SELECT * FROM work_evidence_current WHERE evidence_kind='factory-correction-subject'").all()).toHaveLength(0);
   expect(db.prepare('SELECT rounds_used FROM factory_correction_subjects ORDER BY rounds_used').all()).toEqual([{rounds_used:2},{rounds_used:3},{rounds_used:27}]);
   expect(result.conversion?.atLimit.map(r=>r.rounds).sort((a,b)=>a-b)).toEqual([3,27]);
   expect(db.prepare("SELECT count(*) AS n FROM work_evidence_events WHERE evidence_kind='factory-correction-subject'").get()).toEqual({n:3});
   expect(db.prepare('SELECT * FROM work_evidence_findings').all()).toHaveLength(0);
 });
 it.skipIf(!process.env.W36_PUBLISHED_CLI)('MD4-T8: published older CLI refuses the migrated Store with its own newer-schema message',()=>{
   if(!process.env.W36_PUBLISHED_CLI) throw new Error('Published 2.1.1 CLI is required for this case.');
   migrate();db.close();
   const result=spawnSync(process.execPath,[process.env.W36_PUBLISHED_CLI,'setup','store','check','--json'],{env:{...process.env,MAKE_DOCS_HOME:root},encoding:'utf8'});
   if(process.env.W36_CAPTURE_DIR) {
     mkdirSync(process.env.W36_CAPTURE_DIR,{recursive:true});
     const capture={command:'node <fixture>/package/dist/index.js setup store check --json',env:{HOME:'<run>/home',MAKE_DOCS_HOME:'<case-store>',CODEX_HOME:'<run>/codex',CLAUDE_CONFIG_DIR:'<run>/claude',XDG_CONFIG_HOME:'<run>/copilot',npm_config_prefix:'<run>/npm'},exitCode:result.status,stdout:result.stdout.split(root).join('<case-store>'),stderr:result.stderr.split(root).join('<case-store>')};
     writeFileSync(path.join(process.env.W36_CAPTURE_DIR,'md4-t8.json'),JSON.stringify(capture,null,2)+'\n');
   }
   expect(result.status).not.toBe(0);expect(result.stdout+result.stderr).toMatch(/schema version 10|schema 10/i);expect(result.stdout+result.stderr).not.toContain('upgrade-required');
   db=connect(path.join(root,'store.db'));
 });
 it('decision #7: path resolver accepts unusual slugs, separates same-number phases, and prefers a held phase',()=>{
   const wave='docs/work/w36-r0-unusual';mkdirSync(path.join(root,wave),{recursive:true});
   for(const name of ['06-one.md','06-two.md','alpha.md'])writeFileSync(path.join(root,wave,name),'# Phase\n');
   const phases=[`${wave}/06-one.md`,`${wave}/06-two.md`,'docs/work/no-coordinate/alpha.md'];
   for(const phase of phases) db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','odd-slug',phase,'custom',JSON.stringify({phase}),root,'old');
   seedHeldPhase('docs/work/held/unlabelled.md');
   db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','odd-slug','docs/work/held/unlabelled.md','custom','{}',root,'old');
   const before=listWorkEvidence(db,{projectId:'p'});migrate();expect(listWorkEvidence(db,{projectId:'p'})).toEqual(before);
   expect(legacyPhaseKey(db,'p','odd-slug',phases[0]!,root)).not.toBe(legacyPhaseKey(db,'p','odd-slug',phases[1]!,root));
   expect(legacyPhaseKey(db,'p','odd-slug','docs/work/held/unlabelled.md',root)).toBe('odd-slug#W36 R0 P6');
   for(const phase of [...phases,'docs/work/held/unlabelled.md'])upsertWorkEvidence(db,{projectId:'p',waveSlug:'odd-slug',phasePath:phase,evidenceKind:'notes',payload:{text:'continued'},repoRoot:root});
   expect(listWorkEvidence(db,{projectId:'p'})).toHaveLength(8);
 });
 it('keeps the first target key after another same-coordinate target is written',()=>{
   migrate();const wave='w1',a='docs/work/w1-r0/02-alpha.md',b='docs/work/w1-r0/02-beta.md';
   mkdirSync(path.dirname(path.join(root,a)),{recursive:true});writeFileSync(path.join(root,a),'# A\n');
   const record=(phase:string,value:number)=>upsertWorkEvidence(db,{projectId:'p',waveSlug:wave,phasePath:phase,evidenceKind:'custom',payload:{value},repoRoot:root});
   record(a,1);
   const first=legacyPhaseKey(db,'p',wave,a,root);expect(first).toBe('w1#W1 R0 P2');
   writeFileSync(path.join(root,b),'# B\n');record(b,2);record(a,3);
   expect(legacyPhaseKey(db,'p',wave,a,root)).toBe(first);
   expect(legacyPhaseKey(db,'p',wave,b,root)).not.toBe(first);
   expect(listWorkEvidence(db,{projectId:'p',phasePath:a})).toEqual([expect.objectContaining({payload:{value:3}})]);
   expect(listWorkEvidence(db,{projectId:'p',phasePath:b})).toEqual([expect.objectContaining({payload:{value:2}})]);
   expect(db.prepare('SELECT DISTINCT unit_key FROM work_evidence_events WHERE project_id=? AND phase_path=?').all('p',a)).toEqual([{unit_key:first}]);
 });
 it('keeps the migration fallback key when a previously missing phase file appears',()=>{
   const phase='docs/work/w1-r0/02-later.md';
   db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','w1',phase,'custom','{"value":1}',root,'old');
   migrate();const first=legacyPhaseKey(db,'p','w1',phase,root);expect(first).toMatch(/^legacy-target:/);
   mkdirSync(path.dirname(path.join(root,phase)),{recursive:true});writeFileSync(path.join(root,phase),'# Appeared\n');
   upsertWorkEvidence(db,{projectId:'p',waveSlug:'w1',phasePath:phase,evidenceKind:'custom',payload:{value:2},repoRoot:root});
   expect(legacyPhaseKey(db,'p','w1',phase,root)).toBe(first);
   expect(listWorkEvidence(db,{projectId:'p',phasePath:phase})).toEqual([expect.objectContaining({payload:{value:2}})]);
   expect(db.prepare('SELECT DISTINCT unit_key FROM work_evidence_events WHERE project_id=? AND phase_path=?').all('p',phase)).toEqual([{unit_key:first}]);
 });
 it('freezes migration collision keys independently of legacy row order and ignores cwd without an identity root',()=>{
   const a='docs/work/w1-r0/02-alpha.md',b='docs/work/w1-r0/02-beta.md';
   mkdirSync(path.dirname(path.join(root,a)),{recursive:true});for(const phase of [a,b])writeFileSync(path.join(root,phase),'# Phase\n');
   const reverse=path.join(root,'reverse');mkdirSync(reverse);cpSync(path.join(root,'store.db'),path.join(reverse,'store.db'));
   for(const phase of [a,b])db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','w1',phase,'custom','{}',root,'old');
   const other=connect(path.join(reverse,'store.db'));
   try{for(const phase of [b,a])other.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','w1',phase,'custom','{}',root,'old');}finally{other.close();}
   migrate();migrateStoreDatabaseAtCheckpoint9(reverse,journal);
   const expected=db.prepare("SELECT phase_path,unit_key FROM work_evidence_events WHERE project_id='p' ORDER BY phase_path").all();
   const migratedReverse=connect(path.join(reverse,'store.db'));
   try{expect(migratedReverse.prepare("SELECT phase_path,unit_key FROM work_evidence_events WHERE project_id='p' ORDER BY phase_path").all()).toEqual(expected);}finally{migratedReverse.close();}
   expect(listWorkEvidence(db,{projectId:'p'})).toHaveLength(2);
   // An existing file reachable relative to cwd still cannot provide identity without a root.
   const relative=path.relative(process.cwd(),path.join(root,a));
   expect(legacyPhaseKey(db,'other','w1',relative,null)).toMatch(/^legacy-target:/);
 });
 it.each([true,false])('keeps the first key when a work unit appears later (file exists: %s)',fileExists=>{
   migrate();const phase='docs/work/w1-r0/02-late-unit.md';
   if(fileExists){mkdirSync(path.dirname(path.join(root,phase)),{recursive:true});writeFileSync(path.join(root,phase),'# Phase\n');}
   const record=(value:number)=>upsertWorkEvidence(db,{projectId:'p',waveSlug:'w1',phasePath:phase,evidenceKind:'custom',payload:{value},repoRoot:root});
   record(1);const first=legacyPhaseKey(db,'p','w1',phase,root);
   expect(first).toMatch(fileExists?/^w1#W1 R0 P2$/:/^legacy-target:/);
   seedHeldPhase(phase); // Its W36 R0 P6 coordinate differs from the file coordinate.
   record(2);
   expect(legacyPhaseKey(db,'p','w1',phase,root)).toBe(first);
   expect(db.prepare('SELECT DISTINCT unit_key FROM work_evidence_events WHERE project_id=? AND phase_path=?').all('p',phase)).toEqual([{unit_key:first}]);
   expect(listWorkEvidence(db,{projectId:'p',phasePath:phase})).toEqual([expect.objectContaining({evidenceKind:'custom',payload:{value:2}})]);
 });
 it('keeps a migration-held coordinate that differs from the file coordinate',()=>{
   const phase='docs/work/w1-r0/02-held.md';mkdirSync(path.dirname(path.join(root,phase)),{recursive:true});writeFileSync(path.join(root,phase),'# Phase\n');
   seedHeldPhase(phase);db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','w1',phase,'custom','{"value":1}',root,'old');
   migrate();const first=legacyPhaseKey(db,'p','w1',phase,root);expect(first).toBe('w1#W36 R0 P6');
   upsertWorkEvidence(db,{projectId:'p',waveSlug:'w1',phasePath:phase,evidenceKind:'custom',payload:{value:2},repoRoot:root});
   expect(db.prepare('SELECT DISTINCT unit_key FROM work_evidence_events WHERE project_id=? AND phase_path=?').all('p',phase)).toEqual([{unit_key:first}]);
   expect(listWorkEvidence(db,{projectId:'p',phasePath:phase})).toEqual([expect.objectContaining({evidenceKind:'custom',payload:{value:2}})]);
 });
 it('selects new-target keys after BEGIN IMMEDIATE, seeing a competing writer that commits first',()=>{
   migrate();const a='docs/work/w1-r0/02-first.md',b='docs/work/w1-r0/02-second.md';
   mkdirSync(path.dirname(path.join(root,a)),{recursive:true});for(const phase of [a,b])writeFileSync(path.join(root,phase),'# Phase\n');
   const other=connect(path.join(root,'store.db')),exec=db.exec.bind(db);let competed=false;
   // Deterministically commit writer B just before writer A acquires the lock.
   db.exec=(sql:string)=>{if(sql==='BEGIN IMMEDIATE'&&!competed){competed=true;upsertWorkEvidence(other,{projectId:'p',waveSlug:'w1',phasePath:b,evidenceKind:'custom',payload:{writer:'B'},repoRoot:root});}return exec(sql);};
   try{
     upsertWorkEvidence(db,{projectId:'p',waveSlug:'w1',phasePath:a,evidenceKind:'custom',payload:{writer:'A'},repoRoot:root});
     expect(competed).toBe(true);
     expect(legacyPhaseKey(db,'p','w1',a,root)).not.toBe(legacyPhaseKey(db,'p','w1',b,root));
     expect(listWorkEvidence(db,{projectId:'p',phasePath:a})).toEqual([expect.objectContaining({payload:{writer:'A'}})]);
     expect(listWorkEvidence(db,{projectId:'p',phasePath:b})).toEqual([expect.objectContaining({payload:{writer:'B'}})]);
     expect(db.prepare('SELECT e.unit_key,r.subject_key FROM work_evidence_events e JOIN store_request_receipts r ON r.project_id=e.project_id AND r.request_id=e.event_id WHERE e.project_id=?').all('p')).toEqual(expect.arrayContaining([{unit_key:legacyPhaseKey(db,'p','w1',a,root),subject_key:legacyPhaseKey(db,'p','w1',a,root)},{unit_key:legacyPhaseKey(db,'p','w1',b,root),subject_key:legacyPhaseKey(db,'p','w1',b,root)}]));
   }finally{db.exec=exec;other.close();}
 });
 it('compat target failures carry a typed refusal and next action',()=>{
   migrate();db.exec('DROP TABLE work_units');
   try{upsertWorkEvidence(db,{projectId:'p',waveSlug:'odd',phasePath:'alpha.md',evidenceKind:'notes',payload:{text:'retry'}});throw new Error('Expected refusal');}
   catch(error){expect(error).toMatchObject({code:'evidence-target-unavailable',nextAction:expect.stringContaining('setup store check')});}
 });
 it('newer schema reads the newest journal minimum and omits it when unreadable',()=>{
   migrate();db.prepare("INSERT INTO store_schema_journal VALUES (11,'future schema; minimum package 3.4.5','now')").run();
   expect(new StoreSchemaNewerError(11,10,path.join(root,'store.db')).message).toContain('Schema 11 requires make-docs 3.4.5');
   db.exec('DROP TABLE store_schema_journal');expect(new StoreSchemaNewerError(11,10,path.join(root,'store.db')).message).not.toContain('Schema 10 requires');
 });
 it('prepareStore retains its conversion report',()=>{
   const project=path.join(root,'project');mkdirSync(project);db.close();
   withReviewedStoreCompatibilityBridge(()=>withInstallationDatabase(project,()=>undefined,{storeRoot:root}));
   const report=takePreparedStoreMigration(root);expect(report).toMatchObject({summary:expect.stringContaining('cannot be recovered'),backupPath:expect.any(String),backupDigest:expect.stringMatching(/^sha256:/),subjectsAtLimit:[]});
   db=connect(path.join(root,'store.db'));
 });
 it('setup JSON includes the Store migration summary and backup',async()=>{
   const project=path.join(root,'project');mkdirSync(project);db.close();
   const previous=process.env.MAKE_DOCS_HOME;process.env.MAKE_DOCS_HOME=root;
   let output='';const spy=vi.spyOn(process.stdout,'write').mockImplementation(((chunk:unknown)=>{output+=String(chunk);return true;}) as typeof process.stdout.write);
   try {
     await runCli(['setup','--target',project,'--yes','--json','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks']);
     const result=output.trim().split('\n').map(line=>JSON.parse(line)).find(r=>r.operation==='setup');
     expect(result.storeMigration).toMatchObject({summary:expect.stringContaining('cannot be recovered'),backupPath:expect.any(String),backupDigest:expect.stringMatching(/^sha256:/),subjectsAtLimit:[]});
   } finally {spy.mockRestore();process.env.MAKE_DOCS_HOME=previous;db=connect(path.join(root,'store.db'));}
 });
 it('declining setup prints a clear no-change line',async()=>{
   const project=path.join(root,'project');mkdirSync(project);db.close();
   const previous=process.env.MAKE_DOCS_HOME;process.env.MAKE_DOCS_HOME=root;
   let output='';const spy=vi.spyOn(process.stdout,'write').mockImplementation(((chunk:unknown)=>{output+=String(chunk);return true;}) as typeof process.stdout.write);
   const tty=Object.getOwnPropertyDescriptor(process.stdout,'isTTY'), stdinTty=Object.getOwnPropertyDescriptor(process.stdin,'isTTY');
   Object.defineProperty(process.stdout,'isTTY',{value:true,configurable:true});Object.defineProperty(process.stdin,'isTTY',{value:false,configurable:true});
   try {await runCli(['setup','--target',project]);expect(output).toContain('Store migration was declined. No Store or project files changed.');}
   finally {if(tty)Object.defineProperty(process.stdout,'isTTY',tty);else Reflect.deleteProperty(process.stdout,'isTTY');if(stdinTty)Object.defineProperty(process.stdin,'isTTY',stdinTty);else Reflect.deleteProperty(process.stdin,'isTTY');spy.mockRestore();process.env.MAKE_DOCS_HOME=previous;db=connect(path.join(root,'store.db'));}
   expect(readUserVersion(db)).toBe(9);
 });
 it('T7: preserves router ledger, harness receipt and mcpConnection bytes',()=>{
   const config='{ "mcpConnection": {"client":"fixture", "fingerprint":"do-not-normalize"} }\n';
   writeFileSync(path.join(root,'config.json'),config);
   const harness='{ "receipts": [ {"fingerprint":"exact-bytes", "version": 1} ] }';
   db.prepare("INSERT INTO tool_operations VALUES ('harness-fixture','setup.system','completed',0,'fixture',?,'old','old')").run(harness);
   const ledgers=db.prepare('SELECT * FROM installation_ledgers').all();
   const receipts=db.prepare('SELECT * FROM tool_operations').all();
   migrate();
   expect(readFileSync(path.join(root,'config.json'),'utf8')).toBe(config);
   expect(db.prepare('SELECT * FROM installation_ledgers').all()).toEqual(ledgers);
   expect(db.prepare('SELECT * FROM tool_operations').all()).toEqual(receipts);
 });
 it('event core projects findings and resolutions without closing them on a generic pass',()=>{
   migrate();
   const base={projectId:'p',unitKey:'unit',waveSlug:'wave',phasePath:'phase',schema:'typed' as const,origin:'checkpoint' as const,recordedAt:'now'};
   runCompositeWrite(db,{projectId:'p',operation:'test',requestId:'findings',requestDigest:payloadDigest('review',{}),write:tx=>[
     insertEvidenceEvent(tx,{...base,eventId:'review1',kind:'review',payload:{status:'failed',findings:[{findingId:'F1',severity:'high',summary:'repair'}]}}),
     insertEvidenceEvent(tx,{...base,eventId:'review2',kind:'review',payload:{status:'passed'}}),
   ]});
   expect(db.prepare('SELECT state FROM work_evidence_findings').get()).toEqual({state:'open'});
   runCompositeWrite(db,{projectId:'p',operation:'test',requestId:'resolve',requestDigest:payloadDigest('finding-resolution',{}),write:tx=>[
     insertEvidenceEvent(tx,{...base,eventId:'resolution',kind:'finding-resolution',payload:{findingId:'F1',outcome:'resolved',reason:'fixed'}}),
   ]});
   expect(db.prepare('SELECT state FROM work_evidence_findings').get()).toEqual({state:'resolved'});
 });
 it('MD4-T26: conversion fault rolls back all objects, receipt and version, and permits retry',()=>{
   db.prepare('INSERT INTO work_evidence VALUES (?,?,?,?,?,?,?)').run('p','2026-12-08-w36-r0-test','docs/work/test/06-test.md','custom','INVALID',null,'old');
   db.close();expect(()=>migrateStoreDatabaseAtCheckpoint9(root,journal)).toThrow();db=connect(path.join(root,'store.db'));
   expect(readUserVersion(db)).toBe(9);
   expect(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='work_evidence_events'").get()).toBeUndefined();
   expect(db.prepare('SELECT * FROM store_migration_receipts WHERE target_schema_version=10').all()).toHaveLength(0);
   expect(db.prepare('SELECT * FROM store_schema_journal WHERE schema_version=10').all()).toHaveLength(0);
   db.prepare("UPDATE work_evidence SET payload='{}'").run();expect(migrate().schemaVersion).toBe(10);
 });
 it('MD4-T26 late receipt fault rolls back schema, journal, conversions and checkout rebuild',()=>{
   const checkouts=db.prepare('SELECT * FROM installation_checkouts').all();
   db.exec("CREATE TRIGGER reject_migration_receipt BEFORE INSERT ON store_migration_receipts WHEN NEW.target_schema_version=10 BEGIN SELECT RAISE(ABORT,'injected receipt fault'); END");
   db.close();expect(()=>migrateStoreDatabaseAtCheckpoint9(root,journal)).toThrow(/injected receipt fault/);db=connect(path.join(root,'store.db'));
   expect(readUserVersion(db)).toBe(9);expect(db.prepare('SELECT * FROM installation_checkouts').all()).toEqual(checkouts);
   const backups=readdirSync(root).filter(n=>n.endsWith('.backup'));expect(backups.length).toBeGreaterThan(0);
   const backup=connect(path.join(root,backups[0]!));try{expect(readUserVersion(backup)).toBe(9);expect(backup.prepare('PRAGMA quick_check').get()).toEqual({quick_check:'ok'});}finally{backup.close();}
   expect(db.prepare('SELECT * FROM store_schema_journal WHERE schema_version=10').all()).toHaveLength(0);
   db.exec('DROP TRIGGER reject_migration_receipt');expect(migrate().schemaVersion).toBe(10);
 });
 it('checkout release permits only one end and no changes to captured evidence',()=>{
   migrate();db.prepare("INSERT INTO installation_checkouts(checkout_id,project_id,created_at,root_path,root_path_key) VALUES ('release-fixture','p','now','/release','/release')").run();
   db.prepare("INSERT INTO installation_checkout_releases VALUES ('release','release-fixture',0,'p','/release','/release','occupant','config','review','ledger','evidence','now',NULL,NULL,NULL)").run();
   expect(()=>db.prepare("UPDATE installation_checkout_releases SET review_digest='changed'").run()).toThrow(/end once/);
   db.prepare("UPDATE installation_checkout_releases SET ended_at='later',ended_by='reclaim',end_receipt_id='receipt'").run();
   expect(()=>db.prepare("UPDATE installation_checkout_releases SET ended_at='again'").run()).toThrow(/end once/);
 });
 it('MD4-T10: compat writer appends events, preserves obsolete rows and projects notes',()=>{
   migrate();upsertWorkEvidence(db,{projectId:'p',waveSlug:'2026-12-08-w36-r0-test',phasePath:'06-test.md',evidenceKind:'notes',payload:{text:'one'}});
   upsertWorkEvidence(db,{projectId:'p',waveSlug:'2026-12-08-w36-r0-test',phasePath:'06-test.md',evidenceKind:'notes',payload:{text:'two'}});
   expect(db.prepare("SELECT count(*) AS n FROM work_evidence WHERE project_id='p'").get()).toEqual({n:0});
   expect(listWorkEvidence(db,{projectId:'p'})[0]?.payload).toEqual([{at:expect.any(String),text:'one'},{at:expect.any(String),text:'two'}]);
   expect(()=>db.prepare("UPDATE work_evidence_events SET payload='{}'").run()).toThrow(/immutable/);
   deleteProjectRows(db,'p');expect(db.prepare("SELECT * FROM work_evidence_events WHERE project_id='p'").all()).toHaveLength(0);
 });
 it('runner: receipt-first replay, digest/subject conflict, callback refusal and fault rollback',()=>{
   migrate();const input={projectId:'p',operation:'test',requestId:'r1',requestDigest:payloadDigest('custom',{}),subjectKey:'u',write:()=>['id-1','id-2']};
   expect(runCompositeWrite(db,input)).toEqual({status:'recorded',result:['id-1','id-2']});
   expect(runCompositeWrite(db,{...input,write:()=>{throw Error('mutable state changed');}})).toEqual({status:'already-recorded',result:['id-1','id-2']});
   expect(()=>runCompositeWrite(db,{...input,requestDigest:payloadDigest('custom',{changed:true})})).toThrow(/different digest/);
   expect(()=>runCompositeWrite(db,{...input,subjectKey:'other'})).toThrow(/different subject/);
   db.prepare("INSERT INTO work_evidence_unit_aliases VALUES ('p','u','new','promoted','now')").run();expect(runCompositeWrite(db,{...input,subjectKey:'new'}).status).toBe('already-recorded');
   for(const code of ['refusal','fault']) expect(()=>runCompositeWrite(db,{...input,requestId:code,write:tx=>{tx.prepare("INSERT INTO work_evidence_unit_aliases VALUES ('p',?,'z','moved','now')").run(code);throw Error(code);}})).toThrow(code);
   expect(db.prepare("SELECT * FROM work_evidence_unit_aliases WHERE alias_key IN ('refusal','fault')").all()).toHaveLength(0);
   expect(db.prepare("SELECT * FROM store_request_receipts WHERE request_id IN ('refusal','fault')").all()).toHaveLength(0);
 });
 it('W36-I12(f): decision tables empty and end conditions/entries immutable triggers exist',()=>{
   migrate();for(const t of ['decision_scopes','decision_log_entries','decision_scope_end_conditions'])expect(db.prepare(`SELECT * FROM ${t}`).all()).toHaveLength(0);
   for(const t of ['decision_log_entries','decision_scope_end_conditions'])expect(db.prepare("SELECT name FROM sqlite_schema WHERE type='trigger' AND tbl_name=?").all(t)).toHaveLength(5);
 });
 it('MD10-K15: forged released checkout is refused and release keys exist',()=>{
   migrate();db.prepare("INSERT INTO installation_checkouts(checkout_id,project_id,created_at,claim_state) VALUES ('forged','p','now','released')").run();
   db.close();try{openStoreDatabase(root);throw new Error('Expected refusal');}catch(error){expect(error).toMatchObject({code:'store-unsafe'});}db=connect(path.join(root,'store.db'));
 });
 it('decision 18: null release evidence is accepted and release still ends only once',()=>{
   migrate();
   db.prepare("INSERT INTO installation_checkouts(checkout_id,project_id,created_at,claim_state,claim_generation) VALUES ('nullable','p','now','released',1)").run();
   db.prepare("INSERT INTO installation_checkout_releases(release_id,checkout_id,generation,project_id,released_root_path,released_root_key,occupant_project_id,occupant_config_digest,review_digest,evidence_digest,released_at) VALUES ('nullable','nullable',1,'p','former','former','other','config','review',NULL,'now')").run();
   expect(db.prepare("SELECT evidence_digest FROM installation_checkout_releases WHERE release_id='nullable'").get()).toMatchObject({evidence_digest:null});
   expect(()=>db.prepare("UPDATE installation_checkout_releases SET evidence_digest='invented',ended_at='end',ended_by='reclaim',end_receipt_id='receipt' WHERE release_id='nullable'").run()).toThrow(/end once/);
   db.prepare("UPDATE installation_checkout_releases SET ended_at='end',ended_by='reclaim',end_receipt_id='receipt' WHERE release_id='nullable'").run();
   expect(()=>db.prepare("UPDATE installation_checkout_releases SET ended_at='again',ended_by='reclaim',end_receipt_id='other' WHERE release_id='nullable'").run()).toThrow(/end once/);
 });
 it('Store-only migration preserves a foreign checkout and writes no project barrier/register/receipt',()=>{
   db.prepare("INSERT INTO installation_checkouts(checkout_id,project_id,root_path,created_at,root_path_key) VALUES ('foreign','foreign','/foreign','old','/foreign')").run();
   const before=db.prepare('SELECT * FROM project_register').all(),records=db.prepare('SELECT * FROM installation_migration_records').all();db.close();
   const result=executeStoreCheckpoint9Migration({projectRoot:'/foreign',storeRoot:root});expect(result.status).toBe('store-completed');
   db=connect(path.join(root,'store.db'));expect(db.prepare('SELECT * FROM project_register').all()).toEqual(before);expect(db.prepare('SELECT * FROM installation_migration_records').all()).toEqual(records);
 });
});

it('P6 correction decision #25: imported origin is preserved with positive source_seq',()=>{
 migrate();
 for(const origin of ['checkpoint','legacy-baseline'] as const)insertEvidenceEvent(db,{projectId:'p',unitKey:'wave#W1 R0 P1',waveSlug:'wave',phasePath:'docs/work/wave/01.md',eventId:`origin-${origin}`,kind:'custom',payload:{ok:true},schema:'free-form',origin,recordedAt:'now',sourceSeq:5});
 expect(db.prepare('SELECT origin,source_seq FROM work_evidence_events ORDER BY seq').all()).toEqual([{origin:'checkpoint',source_seq:5},{origin:'legacy-baseline',source_seq:5}]);
 expect(()=>insertEvidenceEvent(db,{projectId:'p',unitKey:'wave#W1 R0 P1',waveSlug:'wave',phasePath:'docs/work/wave/01.md',eventId:'zero',kind:'custom',payload:{},schema:'free-form',origin:'checkpoint',recordedAt:'now',sourceSeq:0})).toThrow(/CHECK/);
});
