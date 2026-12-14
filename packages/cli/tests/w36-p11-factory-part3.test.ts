import { beforeEach, afterEach, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { insertEvidenceEvent } from '../src/store/evidence-events';
import { createFactoryFixture } from "./w36-p11-factory-fixture";

for(const surface of ['cli','mcp'] as const)describe(surface,()=>{
 const {
  fixture, cleanup, call, source, write, rows,
  subjects, snapshot, start, save, grant, running,
  correction, atLimit, replan, parallelCall, finalSelection, now,
  state,
 } = createFactoryFixture();
 beforeEach(()=>fixture(surface));
 afterEach(cleanup);
 it('MD3-C10/L7: two separate processes reserve one final allowance',async()=>{
  const { unit, claimId } = state();
  await atLimit();await grant();const common={workflow:'ship',unit,role:'builder',runId:'run-1',claimId,attempt:'final-escalation',findings:['F1'],snapshot:snapshot(true)};const results=await Promise.all([parallelCall('factory.assignment.start',{...common,requestId:'race-1',partLabel:'one'}),parallelCall('factory.assignment.start',{...common,requestId:'race-2',partLabel:'two'})]);expect(results.filter(r=>r.result==='started')).toHaveLength(1);expect(results.filter(r=>r.result==='refused')).toHaveLength(1);expect(rows('factory_grant_uses')).toHaveLength(1);expect(subjects()[0].final_allowance).toBe('used');
 });
 it('MD3-L8: slow external observation and launch hold no Store writer lock',async()=>{
  let release!:()=>void;let finished=false;const gate=new Promise<void>(resolve=>{release=resolve;});const observing=(async()=>{await gate;finished=true;return snapshot();})();expect((await grant('merge')).result).toBe('saved');expect(finished).toBe(false);release();const observed=await observing;
  let a=(await start({snapshot:observed})).assignment;a=(await save(a,{launchState:'launching'})).assignment;let launchRelease!:()=>void;finished=false;const launchGate=new Promise<void>(resolve=>{launchRelease=resolve;});const launching=(async()=>{await launchGate;finished=true;return 'slow-tool-handle';})();expect((await grant('merge')).result).toBe('saved');expect(finished).toBe(false);launchRelease();expect((await save(a,{status:'running',reason:'tool-started',taskHandle:await launching})).result).toBe('updated');
 });
 it('W36-I7 EB1 / MD3-C6: prior exact owner instruction is saved once; patterns carry no local grant',async()=>{
  const { root } = state();
  const input={requestId:'prior-owner-instruction',grants:{add:[{action:'final-escalation',scope:'run',runId:'run-1',grantedBy:'Owner',permittedSelection:finalSelection}]}};expect((await grant('final-escalation',input)).result).toBe('saved');expect((await grant('final-escalation',input)).result).toBe('already-recorded');expect(rows('factory_grants')).toHaveLength(1);
  const saved=await source('factory.pattern.save',{name:'Fixture pattern',fromWorkflow:'ship'});expect(saved.result).toBe('ok');const file=path.join(root,'pattern.json');expect((await source('factory.pattern.export',{selector:saved.value.patternId,revision:saved.value.revision,out:file})).result).toBe('ok');const exported=readFileSync(file,'utf8');expect(exported).not.toContain('permittedSelection');expect(exported).not.toContain('grantedBy');expect((await source('factory.pattern.import',{file})).result).toBe('ok');expect(rows('factory_grants')).toHaveLength(1);
 });

 it('MD3-C10: two assignments on separate writers spend only one last ordinary round',async()=>{
  const { claimId } = state();
  let a=await running();for(let n=0;n<2;n++){if(n)a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await correction(a)).assignment;}a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await save(a,{status:'returned',reason:'result-returned'})).assignment;
  let b=await running({role:'fixer',partLabel:'parallel-race'});b=(await save(b,{status:'returned',reason:'result-returned'})).assignment;
  const common={claimId,status:'needs-correction',reason:'defects-found',findings:['F1']};const result=await Promise.all([parallelCall('factory.assignment.save',{...common,assignmentId:a.assignmentId,expectedVersion:a.version,requestId:'round-race-1'}),parallelCall('factory.assignment.save',{...common,assignmentId:b.assignmentId,expectedVersion:b.version,requestId:'round-race-2'})]);expect(result.filter(r=>r.result==='updated')).toHaveLength(1);expect(result.filter(r=>r.result==='refused')).toHaveLength(1);expect(result.find(r=>r.result==='refused').refusal).toBe('round-limit-reached');expect(subjects()[0].rounds_used).toBe(3);
 });
 it('MD3-C3: final off at limit blocks only this issue; a changed plan retains its count',async()=>{
  await replan(1,false);let a=await running();a=(await correction(a)).assignment;await save(a,{status:'cancelled',reason:'round-limit-reached'});a=await running({role:'fixer',partLabel:'next-role'});let r=await correction(a);expect(r.code).toBe('round-limit-reached');expect(r.summary).toContain('First issue');expect(subjects()[0].rounds_used).toBe(1);r=await save((await call('factory.assignment.list',{all:true})).assignments.find((v:any)=>v.assignmentId===a.assignmentId),{status:'needs-correction',reason:'defects-found',findings:['F2']});expect(r.result).toBe('updated');
  await save(r.assignment,{status:'cancelled',reason:'stopped-by-foreman'});await replan(2,false);a=await running({partLabel:'higher-limit'});expect((await correction(a)).result).toBe('updated');expect(subjects().find(s=>s.root_finding_id==='F1').rounds_used).toBe(2);
 });

 it('MD3-C4/C14: superseded finding and successive aliases retain the minted subject through the limit',async()=>{
  const { unitId, projectId } = state();
  let a=await running();a=(await correction(a)).assignment;const id=subjects()[0].subject_id;await save(a,{status:'cancelled',reason:'stopped-by-foreman'});
  write(db=>{insertEvidenceEvent(db,{projectId,eventId:'replacement-review',unitKey:unitId,waveSlug:'',phasePath:'',kind:'review',schema:'typed',payload:{findings:[{findingId:'F3',severity:'high',summary:'Same first issue'}]},origin:'recorded',recordedAt:now()});insertEvidenceEvent(db,{projectId,eventId:'supersede',unitKey:unitId,waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F1',outcome:'superseded',supersededBy:'F3',reason:'Same issue'},origin:'recorded',recordedAt:now()});db.prepare('INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,?,?)').run(projectId,unitId,'after-alias','promoted',now());});
  a=await running({role:'fixer',partLabel:'after-promotion'});a=(await correction(a,['F3'])).assignment;expect(subjects()[0]).toMatchObject({subject_id:id,rounds_used:2});a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await correction(a,['F3'])).assignment;expect(subjects()[0]).toMatchObject({subject_id:id,rounds_used:3});write(db=>db.prepare('INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,?,?)').run(projectId,'after-alias','after-move','moved',now()));a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;expect((await correction(a,['F3'])).code).toBe('round-limit-reached');expect(subjects()).toHaveLength(1);
 });

 it('MD3-C4/L4: releasing a joined pending attempt preserves another consumed final allowance',async()=>{
  const { unitId, projectId } = state();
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
  const { unitId, projectId } = state();
  let a=await running();a=(await correction(a,['F1'])).assignment;a=(await save(a,{status:'running',reason:'correction-sent'})).assignment;a=(await correction(a,['F1'])).assignment;await save(a,{status:'cancelled',reason:'stopped-by-foreman'});
  let b=await running({role:'fixer'});b=(await correction(b,['F2'])).assignment;await save(b,{status:'cancelled',reason:'stopped-by-foreman'});
  write(db=>insertEvidenceEvent(db,{projectId,eventId:'merge-at-limit',unitKey:unitId,waveSlug:'',phasePath:'',kind:'finding-resolution',schema:'typed',payload:{findingId:'F2',outcome:'superseded',supersededBy:'F1',reason:'One issue'},origin:'recorded',recordedAt:now()}));const merged=subjects().find(s=>s.status!=='merged');expect(merged).toMatchObject({rounds_used:3,status:'limit-reached'});await grant('reset-correction-rounds');const r=await start({resetRounds:true});expect(r.code).toBe('reset-subject-required');expect(r.reason).toContain(merged.subject_id);
 });
});
