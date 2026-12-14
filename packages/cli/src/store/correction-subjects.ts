import { factoryPlanRoundLimit } from "../operations/factory/plan";
import { factoryFreeTextProblem } from "../operations/factory/records";
import { createHash } from 'node:crypto';
import type { StoreDatabase } from './database';
import { resolveEvidenceSubject } from './composite-write';
import { insertEvidenceEvent, EvidenceEventError } from './evidence-events';
import { correctionEventId } from './evidence-identity';

export interface CorrectionSubject {
  subject_id: string; project_id: string; canonical_key: string; root_finding_id: string | null;
  rounds_used: number; final_allowance: 'off' | 'available' | 'used'; last_failure_code: string | null;
  status: 'open' | 'limit-reached' | 'terminal' | 'resolved' | 'merged'; merged_into: string | null;
  created_at: string; updated_at: string; entry_version: number;
}
function fail(code: string, message: string): never { throw new EvidenceEventError(code, message); }
export function readCorrectionSubject(db: StoreDatabase, projectId: string, id: string): CorrectionSubject {
  const seen = new Set<string>();
  while (true) {
    if (seen.has(id)) fail('subject-terminal', 'The subject merge chain is invalid.');
    seen.add(id);
    const row = db.prepare('SELECT * FROM factory_correction_subjects WHERE project_id=? AND subject_id=?').get(projectId, id) as unknown as CorrectionSubject | undefined;
    if (!row) fail('subject-terminal', 'The subject does not exist in this project.');
    if (!row.merged_into) return { ...row };
    id = row.merged_into;
  }
}
export function subjectEvent(db: StoreDatabase, s: CorrectionSubject, now: string): void {
  insertEvidenceEvent(db, { projectId: s.project_id, eventId: correctionEventId(s.subject_id,s.entry_version,s), unitKey: s.canonical_key, waveSlug: '', phasePath: '', kind: 'factory-correction-subject', schema: 'free-form', payload: { ...s }, origin: 'recorded', recordedAt: now });
}
export function saveCorrectionSubject(db: StoreDatabase, s: CorrectionSubject, now: string): void {
  s.updated_at = now; s.entry_version++;
  db.prepare('UPDATE factory_correction_subjects SET rounds_used=?,final_allowance=?,last_failure_code=?,status=?,merged_into=?,updated_at=?,entry_version=? WHERE project_id=? AND subject_id=?').run(s.rounds_used, s.final_allowance, s.last_failure_code, s.status, s.merged_into, now, s.entry_version, s.project_id, s.subject_id);
  subjectEvent(db, s, now);
}
export function subjectBelongsToUnit(db: StoreDatabase, s: CorrectionSubject, key: string): boolean {
  key = resolveEvidenceSubject(db, s.project_id, key);
  if (resolveEvidenceSubject(db, s.project_id, s.canonical_key) === key) return true;
  const links = db.prepare('SELECT subject_id,unit_key_at_link FROM factory_correction_subject_findings WHERE project_id=?').all(s.project_id) as { subject_id: string; unit_key_at_link: string }[];
  return links.some(link => resolveEvidenceSubject(db, s.project_id, link.unit_key_at_link) === key && readCorrectionSubject(db, s.project_id, link.subject_id).subject_id === s.subject_id);
}
/** Caller owns the assignment transaction. Immutable finding links survive unit aliases. */
export function correctionSubjects(db: StoreDatabase, projectId: string, key: string, findings: string[], continues?: string, now = new Date().toISOString(), legacySubject?: string): CorrectionSubject[] {
  key = resolveEvidenceSubject(db, projectId, key);
  if (!findings.length && !legacySubject) fail('correction-subject-required', 'Name open findings: make-docs factory assignment save <assignment-id> --status needs-correction --reason defects-found --findings <finding-id> --expected-version <version> --claim-id <claim-id> --request-id <request-id> --project <name>.');
  const subjects = new Map<string, CorrectionSubject>();
  if (legacySubject) {
    const s = readCorrectionSubject(db, projectId, legacySubject);
    if (!legacySubject.startsWith('cs-legacy-') || !subjectBelongsToUnit(db, s, key)) fail('subject-terminal', 'Name a legacy subject of this unit.');
    subjects.set(s.subject_id, s);
  }
  for (const finding of new Set(findings)) {
    const rows = db.prepare("SELECT * FROM work_evidence_findings WHERE project_id=? AND finding_id=? AND state='open'").all(projectId, finding) as { canonical_key: string }[];
    if (!rows.some(r => resolveEvidenceSubject(db, projectId, r.canonical_key) === key)) fail('finding-closure', `Finding ${finding} is not open on this unit.`);
    const links = db.prepare('SELECT subject_id,unit_key_at_link FROM factory_correction_subject_findings WHERE project_id=? AND finding_id=?').all(projectId, finding) as { subject_id: string; unit_key_at_link: string }[];
    const link = links.find(r => resolveEvidenceSubject(db, projectId, r.unit_key_at_link) === key);
    let id = link?.subject_id ?? continues;
    if (link && continues && readCorrectionSubject(db, projectId, link.subject_id).subject_id !== readCorrectionSubject(db, projectId, continues).subject_id) fail('subject-terminal', 'This finding already has another subject. Supersede findings to join subjects.');
    if (!id) {
      id = 'cs-' + createHash('sha256').update(JSON.stringify([projectId, key, finding])).digest('hex').slice(0, 24);
      db.prepare("INSERT INTO factory_correction_subjects VALUES (?,?,?,?,0,'off',NULL,'open',NULL,?,?,1)").run(id, projectId, key, finding, now, now);
      subjectEvent(db, readCorrectionSubject(db, projectId, id), now);
    }
    const subject = readCorrectionSubject(db, projectId, id);
    if (!link) db.prepare('INSERT INTO factory_correction_subject_findings VALUES (?,?,?,?,?)').run(projectId, subject.subject_id, finding, key, now);
    subjects.set(subject.subject_id, subject);
  }
  return [...subjects.values()];
}
export function spendCorrectionRounds(db: StoreDatabase, input: { projectId: string; key: string; findings: string[]; continues?: string; subject?: string; failureCode?: string; limit: number; finalEnabled: boolean; now: string }): CorrectionSubject[] {
  if(input.failureCode && factoryFreeTextProblem(input.failureCode,80))fail('never-log-field','The failureCode must be a short code without sensitive content.');
  const subjects = correctionSubjects(db, input.projectId, input.key, input.findings, input.continues, input.now, input.subject);
  for (const s of subjects) {
    const root = resolveEvidenceSubject(db, input.projectId, s.canonical_key);
    const finding = (db.prepare('SELECT canonical_key,summary FROM work_evidence_findings WHERE project_id=? AND finding_id=?').all(input.projectId, s.root_finding_id) as { canonical_key:string; summary:string }[])
      .find(f => resolveEvidenceSubject(db, input.projectId, f.canonical_key) === root);
    const label = finding?.summary ?? s.root_finding_id ?? s.subject_id;
    if (['terminal', 'resolved'].includes(s.status)) fail('subject-terminal', `${label} has no further correction attempt. Ask the person to resolve it, stop, or grant a named reset. Floor event 3.`);
    if (input.failureCode && s.last_failure_code === input.failureCode) fail('repeated-failure', `${label} repeated failure ${input.failureCode}. Escalate floor event 3.`);
    if (s.rounds_used >= input.limit) throw new EvidenceEventError('round-limit-reached', `${label} reached ${input.limit} rounds. Escalate floor event 3.`, { roundLimit: input.limit, roundCount: s.rounds_used, subjectId: s.subject_id });
    s.rounds_used++; s.last_failure_code = input.failureCode ?? null;
    s.status = s.rounds_used >= input.limit ? 'limit-reached' : 'open';
    if (input.finalEnabled && s.final_allowance === 'off') s.final_allowance = 'available';
    saveCorrectionSubject(db, s, input.now);
  }
  return subjects;
}
export function resetCorrectionSubjects(db: StoreDatabase, projectId: string, ids: string[], now: string, key?: string): string[] {
  if (!ids.length) fail('reset-subject-required', `Name subjects with --reset-subject. Subjects at their limit: ${(db.prepare("SELECT subject_id FROM factory_correction_subjects WHERE project_id=? AND status IN ('limit-reached','terminal')").all(projectId) as {subject_id:string}[]).map(s=>s.subject_id).join(', ') || 'none'}.`);
  const subjects = [...new Map(ids.map(id => {const s=readCorrectionSubject(db,projectId,id);return [s.subject_id,s] as const;})).values()];
  for (const s of subjects) {
    if (key && !subjectBelongsToUnit(db, s, key)) fail('reset-subject-required', 'A reset must name a subject of the assignment unit.');
    s.rounds_used = 0; s.status = 'open'; // The final allowance deliberately survives a reset.
    saveCorrectionSubject(db, s, now);
  }
  return [...new Set(subjects.map(s => s.subject_id))];
}
/** Runs inside the finding-resolution event transaction, including its subject events. */
export function resolveCorrectionFinding(db: StoreDatabase, projectId: string, key: string, findingId: string, replacement: string | undefined, now: string): void {
  key = resolveEvidenceSubject(db, projectId, key);
  const linksFor = (finding: string) => (db.prepare('SELECT subject_id,unit_key_at_link FROM factory_correction_subject_findings WHERE project_id=? AND finding_id=?').all(projectId, finding) as { subject_id: string; unit_key_at_link: string }[]).filter(l => resolveEvidenceSubject(db, projectId, l.unit_key_at_link) === key);
  const touched = new Set<string>();
  for (const link of linksFor(findingId)) {
    const survivor = readCorrectionSubject(db, projectId, link.subject_id);
    if (touched.has(survivor.subject_id)) continue;
    if (replacement) {
      const assignments=db.prepare('SELECT unit_store_id,workflow_name,plan_revision FROM factory_assignments WHERE project_id=? ORDER BY rowid DESC').all(projectId) as {unit_store_id:string;workflow_name:string;plan_revision:number}[];
      const assignment=assignments.find(a=>resolveEvidenceSubject(db,projectId,a.unit_store_id)===key);
      const plan=assignment ? db.prepare('SELECT plan_json FROM factory_workflow_plans WHERE project_id=? AND workflow_name=? AND revision=?').get(projectId,assignment.workflow_name,assignment.plan_revision) as {plan_json:string}|undefined : undefined;
      const limit=plan ? factoryPlanRoundLimit(plan.plan_json) : null;
      const replacementLinks = linksFor(replacement);
      for (const other of replacementLinks) {
        const source = readCorrectionSubject(db, projectId, other.subject_id);
        if (source.subject_id === survivor.subject_id) continue;
        survivor.rounds_used += source.rounds_used;
        survivor.final_allowance = [survivor.final_allowance, source.final_allowance].includes('used') ? 'used' : [survivor.final_allowance, source.final_allowance].includes('available') ? 'available' : 'off';
        if (source.status === 'terminal') survivor.status = 'terminal';
        else if (survivor.status !== 'terminal' && ((limit!==null && survivor.rounds_used>=limit) || source.status==='limit-reached')) survivor.status = 'limit-reached';
        source.status = 'merged'; source.merged_into = survivor.subject_id;
        saveCorrectionSubject(db, source, now);
      }
      if (!replacementLinks.length) db.prepare('INSERT INTO factory_correction_subject_findings VALUES (?,?,?,?,?)').run(projectId, survivor.subject_id, replacement, key, now);
    }
    const links = db.prepare('SELECT subject_id,finding_id,unit_key_at_link FROM factory_correction_subject_findings WHERE project_id=?').all(projectId) as { subject_id: string; finding_id: string; unit_key_at_link: string }[];
    const open = links.some(l => readCorrectionSubject(db, projectId, l.subject_id).subject_id === survivor.subject_id && (db.prepare("SELECT canonical_key FROM work_evidence_findings WHERE project_id=? AND finding_id=? AND state='open'").all(projectId, l.finding_id) as { canonical_key: string }[]).some(f => resolveEvidenceSubject(db, projectId, f.canonical_key) === resolveEvidenceSubject(db, projectId, l.unit_key_at_link)));
    if (!open) survivor.status = 'resolved';
    saveCorrectionSubject(db, survivor, now);
    touched.add(survivor.subject_id);
  }
}
