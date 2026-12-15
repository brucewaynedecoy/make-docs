import type { StoreDatabase } from './database';
import { EvidenceEventError } from './evidence-events';
import { correctionSubjects, readCorrectionSubject, saveCorrectionSubject } from './correction-subjects';
import { FactoryStoreRefusalError, readFactoryMachineTool, reservedFinalGrantRefusal, useFactoryGrant, type FactoryAssignmentRecord, type FactoryPlanRevisionRecord } from './factory-store';
import { factoryCanonicalDigest } from '../operations/factory/plan';
import { canonicalEvidenceJson } from './evidence-identity';
function fail(code: string, message: string): never { throw new EvidenceEventError(code, message); }
export interface LaunchSnapshot {
  planRevision: number; planDigest: string; bindingDigest: string;
  selection: Record<string, string>; available: boolean; catalogEntry: Record<string, unknown>;
}
export const normalizeSelection = (s: Record<string, string> = {}): Record<string, string> => Object.fromEntries(['provider', 'model', 'effort'].map(k => [k, s[k] ?? 'tool-default']));
/** The listing is observed by the foreman outside the lock; this checks its exact selection and saved plan under the lock. */
export function checkLaunchSnapshot(db: StoreDatabase, plan: FactoryPlanRevisionRecord, toolId: string, role: string, attempt: string, snapshot: LaunchSnapshot): void {
  const saved = JSON.parse(plan.planJson);
  if (plan.revision !== snapshot.planRevision || plan.planDigest !== snapshot.planDigest || factoryCanonicalDigest(saved.binding) !== snapshot.bindingDigest) fail('plan-digest-mismatch', 'The observed plan or your setup changed. Observe the current plan again before reserving.');
  const expected = normalizeSelection(attempt === 'final-escalation' ? saved.definition.finalEscalation?.selection : saved.definition.roles[role]?.selection);
  const selection = normalizeSelection(snapshot.selection);
  if (canonicalEvidenceJson(expected) !== canonicalEvidenceJson(selection)) fail('grant-out-of-scope', 'The observed selection is not the exact selection of this attempt. Never substitute.');
  if (!snapshot.available) fail('selection-unavailable', 'The exact selection is unavailable. No assignment was reserved. Escalate floor event 4; never substitute.');
  const tool = readFactoryMachineTool(db, toolId);
  if (!tool || tool.state !== 'available') fail('selection-unavailable', 'The bound tool is unavailable. Escalate floor event 4; never substitute.');
  const named = (k: string) => selection[k] !== 'tool-default';
  if (!Object.keys(selection).some(named)) return;
  const entry = snapshot.catalogEntry;
  const savedEntries = tool.selectionCatalog.filter(e => (!named('provider') || e.provider === selection.provider) && (!named('model') || e.model === selection.model));
  if (!savedEntries.length || !savedEntries.some(e => !named('effort') || e.efforts.includes(selection.effort))) fail('model-not-in-catalog', 'The selection is no longer in the saved tool catalog. Save the listing and observe again. Floor event 4.');
  if (!savedEntries.some(e=>e.provider===entry.provider&&e.model===entry.model&&(!named('effort')||e.efforts.includes(selection.effort))) || typeof entry.provider !== 'string' || typeof entry.model !== 'string' || !Array.isArray(entry.efforts) || !entry.efforts.every(e => typeof e === 'string') || typeof entry.source !== 'string' || !entry.source.trim() || typeof entry.observedAt !== 'string' || !Number.isFinite(Date.parse(entry.observedAt)) || entry.toolVersion !== tool.reportedVersion || (named('provider') && entry.provider !== selection.provider) || (named('model') && entry.model !== selection.model) || (named('effort') && !entry.efforts.includes(selection.effort))) fail('selection-unavailable', 'The current listing does not attest this exact selection and tool version. Escalate floor event 4; never substitute.');
}
export function reserveFinal(db: StoreDatabase, row: FactoryAssignmentRecord, plan: FactoryPlanRevisionRecord, findings: string[], selection: Record<string, string>, now: Date): string {
  const config = JSON.parse(plan.planJson).definition;
  if (!config?.finalEscalation?.enabled) fail('grant-out-of-scope', 'The plan does not enable a final attempt.');
  if (canonicalEvidenceJson(normalizeSelection(config.finalEscalation.selection)) !== canonicalEvidenceJson(normalizeSelection(selection))) fail('grant-out-of-scope', 'The final selection differs from the plan.');
  const subjects = correctionSubjects(db, row.projectId, row.unitStoreId, findings, undefined, now.toISOString());
  for (const s of subjects) {
    if (['terminal', 'resolved'].includes(s.status) || s.final_allowance === 'used') fail('subject-terminal', `Finding ${s.root_finding_id} already used its final attempt or is closed.`);
    if (s.rounds_used < config.roundLimit) fail('round-limit-reached', 'The subject has not reached its correction limit.');
    if (s.final_allowance !== 'available') fail('round-limit-reached', 'This subject reached its limit without a final allowance. Escalate floor event 3.');
  }
  let grant;
  try {
    grant = useFactoryGrant(db, { projectId: row.projectId, workflowName: row.workflowName, action: 'final-escalation', runId: row.runId, unitStoreId: row.unitStoreId, permittedSelection: normalizeSelection(selection) }, { now });
  } catch (error) {
    if (!(error instanceof FactoryStoreRefusalError) || !error.refusal.startsWith('grant-')) throw error;
    const issues = subjects.map(s => `${s.root_finding_id ?? s.subject_id} (${s.rounds_used} rounds)`).join(', ');
    const choice = normalizeSelection(selection);
    throw new FactoryStoreRefusalError(error.refusal, error.reason,
      `Check for existing authorization first. If none applies, ask the owner once about a final attempt for ${issues} with ${choice.provider} / ${choice.model} / ${choice.effort}. Save permission with make-docs factory workflow save before retrying.`, error.details);
  }
  db.prepare('UPDATE factory_grant_uses SET subject_ids_json=? WHERE use_id=?').run(JSON.stringify(subjects.map(s => s.subject_id)), grant.use.useId);
  for (const s of subjects) { s.final_allowance = 'used'; saveCorrectionSubject(db, s, now.toISOString()); }
  return grant.use.useId;
}
interface LaunchRow { assignment_id: string; project_id: string; run_id: string; request_id: string | null; launch_state: string | null; task_handle: string | null; attempt_kind: string | null; }
function finalUse(db: StoreDatabase, row: LaunchRow) {
  const receipt = row.request_id ? db.prepare("SELECT result FROM store_request_receipts WHERE project_id=? AND operation='factory.assignment.start' AND request_id=?").get(row.project_id, row.request_id) as { result: string } | undefined : undefined;
  const useId = receipt ? JSON.parse(receipt.result).finalUseId : null;
  return useId ? db.prepare('SELECT * FROM factory_grant_uses WHERE use_id=?').get(useId) as { use_id: string; grant_id: string; subject_ids_json: string; released_at: string | null } | undefined : undefined;
}
/** Caller checks claim and assignment version in the same transaction. No external call occurs here. */
export function markLaunch(db: StoreDatabase, projectId: string, id: string, state: 'launching' | 'not-started', proof: string | undefined, now: Date): 'launching' | 'not-started' {
  const row = db.prepare('SELECT * FROM factory_assignments WHERE project_id=? AND assignment_id=?').get(projectId, id) as unknown as LaunchRow | undefined;
  if (!row) fail('record-not-found', 'The assignment does not exist.');
  if (row.task_handle || (row.launch_state !== 'reserved' && !(state === 'not-started' && row.launch_state === 'launching'))) fail('launch-state-conflict', 'Launch only from a current reserved assignment without a handle. After an unclear handoff, check by correlation.');
  const use = finalUse(db, row);
  if(row.attempt_kind==='final-escalation' && !use)fail('launch-state-conflict','The final reservation receipt is unavailable; do not launch or release it.');
  const grantRefusal = use && row.launch_state==='reserved' ? reservedFinalGrantRefusal(db,projectId,use.grant_id,row.run_id,now) : null;
  if (state === 'launching' && grantRefusal) { state = 'not-started'; proof = grantRefusal; }
  if (state === 'not-started') {
    // Losing permission after the mark proves nothing about the tool's outcome.
    if (!proof || (proof !== grantRefusal && !['selection-unavailable', 'tool-unavailable', 'proven-absent'].includes(proof))) fail('launch-proof-required', 'A missing correlation or later revocation cannot prove absence. Record unknown unless the tool proves no work started.');
    if (use && !use.released_at) {
      db.prepare('UPDATE factory_grant_uses SET released_at=?,release_reason=? WHERE use_id=?').run(now.toISOString(), proof, use.use_id);
      // Revoked grants stay absent; expiry independently prevents reuse. Reset uses are never released.
      db.prepare("UPDATE factory_grants SET spent_at=NULL,entry_version=entry_version+1 WHERE grant_id=? AND scope='once'").run(use.grant_id);
      for (const subjectId of JSON.parse(use.subject_ids_json)) {
        const s = readCorrectionSubject(db, projectId, subjectId);
        const remaining = db.prepare("SELECT subject_ids_json FROM factory_grant_uses WHERE project_id=? AND action='final-escalation' AND released_at IS NULL").all(projectId) as {subject_ids_json:string|null}[];
        const stillConsumed=remaining.some(other=>JSON.parse(other.subject_ids_json??'[]').some((otherId:string)=>readCorrectionSubject(db,projectId,otherId).subject_id===s.subject_id));
        s.final_allowance = stillConsumed ? 'used' : 'available'; saveCorrectionSubject(db, s, now.toISOString());
      }
    }
  }
  db.prepare('UPDATE factory_assignments SET launch_state=?,launch_correlation=? WHERE assignment_id=?').run(state, id, id);
  return state;
}
export function finishFinalSubjects(db: StoreDatabase, projectId: string, id: string, status: string, now: Date): void {
  if (!['failed', 'cancelled', 'needs-correction'].includes(status)) return;
  const row = db.prepare('SELECT * FROM factory_assignments WHERE project_id=? AND assignment_id=?').get(projectId, id) as unknown as LaunchRow;
  if (row.attempt_kind !== 'final-escalation') return;
  // A reservation that never reached the launch mark proves no external work began (decision 34).
  if (row.launch_state === 'reserved' && ['failed', 'cancelled'].includes(status)) {
    markLaunch(db, projectId, id, 'not-started', 'proven-absent', now);
    return;
  }
  const use = finalUse(db, row);
  if (!use || use.released_at) return;
  for (const subjectId of JSON.parse(use.subject_ids_json)) {
    const s = readCorrectionSubject(db, projectId, subjectId);
    if (s.status !== 'terminal') { s.status = 'terminal'; saveCorrectionSubject(db, s, now.toISOString()); }
  }
}
