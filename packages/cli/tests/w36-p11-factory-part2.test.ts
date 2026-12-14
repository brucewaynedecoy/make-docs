import { beforeEach, afterEach, describe, it, expect } from 'vitest';
import { createFactoryFixture } from "./w36-p11-factory-fixture";

for(const surface of ['cli','mcp'] as const)describe(surface,()=>{
 const {
  fixture, cleanup, write, rows, subjects, snapshot,
  start, save, grant, running, correction, atLimit,
  replan, revoke, finalSelection, catalog,
 } = createFactoryFixture();
 beforeEach(()=>fixture(surface));
 afterEach(cleanup);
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
});
