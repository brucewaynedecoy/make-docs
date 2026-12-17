/** PERF-008: explicit opt-in only, after P7/P8 correctness. */
import {it,expect} from 'vitest';
import {mkdirSync,writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import os from 'node:os';import path from 'node:path';
import {performance} from 'node:perf_hooks';
import {CURRENT_STORE_SCHEMA_VERSION,loadSqliteDriver,STORE_MIGRATIONS,registerStoreWriteGuard} from '../src/store/database';
import {insertEvidenceEvent} from '../src/store/evidence-events';
import {buildWorkEvidenceRead} from '../src/operations/work';
const enabled=process.env.W36_PERF_008==='1';
it.skipIf(!enabled)('PERF-008 two bounded characterization passes',()=>{
 if(!process.env.MAKE_DOCS_HOME||!process.env.HOME)throw Error('Isolated nonempty homes required');
 const root=path.join(os.tmpdir(),'w36-perf-008-characterization');mkdirSync(root);const project=path.join(root,'project');
 const wave='2042-06-01-w1-r0-wave',phase=`docs/work/${wave}/01-build.md`;
 mkdirSync(path.join(project,'.make-docs'),{recursive:true});mkdirSync(path.join(project,'docs/work',wave),{recursive:true});writeFileSync(path.join(project,'.make-docs/config.yaml'),'projectId: p\n');writeFileSync(path.join(project,'docs/work',wave,'00-index.md'),'# Wave');writeFileSync(path.join(project,phase),'---\ncoordinate: "W1 R0 P1"\n---\n# Build');
 const output=path.resolve('../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a54');mkdirSync(output,{recursive:true});
 const profile=readFileSync(path.resolve('../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-evidence-export-and-import.md'),'utf8').split('### PERF-008 Work Evidence Event Growth and History Reads')[1]!.split('## Source PRD Docs')[0]!;
 const sourceFingerprint=createHash('sha256').update(execFileSync('git',['diff','--','src','tests'],{encoding:'utf8'})).update(readFileSync('src/store/evidence-transfer.ts')).update(readFileSync('src/operations/work/ops/evidence-transfer.ts')).digest('hex');
 const packet={sourceFingerprint,profile:'PERF-008',version:1,profileDigest:createHash('sha256').update(profile).digest('hex'),commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),lockDigest:createHash('sha256').update(readFileSync('../../package-lock.json')).digest('hex'),machine:os.arch(),os:`${os.platform()} ${os.release()}`,node:process.version,runner:'vitest 5.0.5 / performance.now',seed:836008,steps:[100,1000,10000],passes:2,repetitions:30,warmup:1,pageSize:50,scope:'one synthetic project, shared read operation path, no MCP transport or import/export timing',sourceState:'P8 uncommitted implementation; source fingerprint recorded separately',fixedStore:'<fixture>/store.db'};
 writeFileSync(path.join(output,'packet.json'),JSON.stringify(packet,null,2));
 const d=loadSqliteDriver();if(!d.available)throw Error(d.reason);const db=new d.sqlite.DatabaseSync(path.join(root,'store.db'));registerStoreWriteGuard(db);for(const m of STORE_MIGRATIONS)for(const sql of m.statements)db.exec(sql);db.exec(`PRAGMA user_version=${CURRENT_STORE_SCHEMA_VERSION}`);
 const raw:any[]=[];let count=0;let seed=packet.seed;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed;};
 try{for(const size of packet.steps){db.exec('BEGIN IMMEDIATE');for(;count<size;count++){const i=count;const unit=i%3===0?'W1 R0 P1':i%3===1?'W1 R0 P1 T1':'W1 R0 P1 S1';const kind=i%5===0?'review':i%5===1?'notes':'custom';const payload:import('../src/operations/types').JsonValue=kind==='review'?{status:'defects-found',findings:[{findingId:`F${i}`,severity:'low',summary:'Synthetic finding'}]}:kind==='notes'?{text:`Seeded ${random()}`}:{value:random()};insertEvidenceEvent(db,{projectId:'p',eventId:`ev-${i}`,unitKey:`${wave}#${unit}`,targetCoordinate:unit,waveSlug:wave,phasePath:phase,kind,payload,schema:kind==='custom'?'free-form':'typed',origin:'recorded',recordedAt:'2042-01-01T00:00:00Z'});}db.exec('COMMIT');
 for(let pass=1;pass<=2;pass++)for(const target of ['W1 R0 P1 T1','W1 R0 P1'])for(const mode of ['current','first','middle']){
 const input={target,repoRoot:project,storeRoot:root,history:mode!=='current'};const first=buildWorkEvidenceRead(input);const history=db.prepare('SELECT event_id,unit_key FROM work_evidence_events ORDER BY seq DESC').all().filter(e=>target==='W1 R0 P1'||String(e.unit_key).endsWith('#'+target));const before=mode==='middle'?String(history[Math.floor(history.length/2)]?.event_id):undefined;
 const run=()=>buildWorkEvidenceRead({...input,...(before?{before}: {})});const expected=JSON.stringify(run());run();const timings=[];for(let repeat=0;repeat<30;repeat++){const start=performance.now();const result=run();timings.push(performance.now()-start);expect(JSON.stringify(result)).toBe(expected);}const sorted=[...timings].sort((a,b)=>a-b);const q=(p:number)=>sorted[Math.min(29,Math.ceil(p*30)-1)]!;raw.push({size,pass,target,mode,timings,median:q(.5),p95:q(.95),iqr:q(.75)-q(.25),spread:[sorted[0],sorted[29]]});
 }
 }writeFileSync(path.join(output,'timings.json'),JSON.stringify(raw,null,2));}finally{db.close();rmSync(root,{recursive:true,force:true});}
},600000);
