import { beforeEach, afterEach, describe, it, expect } from 'vitest';
import { createFactoryFixture } from "./w36-p11-factory-fixture";

for(const surface of ['cli','mcp'] as const)describe(surface,()=>{
 const {
  fixture, cleanup, raw, call, write, rows,
  subjects, snapshot, start, save, grant, running,
  correction, atLimit, scope, ownerAnswer, selection, finalSelection,
  state,
 } = createFactoryFixture();
 beforeEach(()=>fixture(surface));
 afterEach(cleanup);
 it('P11 correction: quick-item findings resolve by store ID and coordinate over CLI/MCP',async()=>{
  const { mode, project, unit, unitId } = state();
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
});
