import { legacyPhaseKey, legacyEvidenceEventId } from './schema-ten-conversion';
import { randomUUID } from 'node:crypto';
import type { StoreDatabase } from './database';
import type { JsonValue } from '../operations/types';
import { OperationError } from '../operations/types';
import { canonicalEvidenceJson, payloadDigest } from './evidence-identity';
import { resolveEvidenceSubject, runCompositeWrite } from './composite-write';
export const RESERVED_EVIDENCE_KINDS=['review','validation','closeout','commit','push','commit-policy','notes','finding-resolution'];
export interface EvidenceEventInput {
  projectId:string; eventId:string; unitKey:string; waveSlug:string; phasePath:string; targetCoordinate?:string|null;
  kind:string; payload:JsonValue; schema:'typed'|'free-form'|'legacy-untyped'; origin:'recorded'|'checkpoint'|'compat'|'import'|'legacy-baseline';
  checkpointId?:string|null; checkoutId?:string|null; legacyRepoRoot?:string|null; recordedAt:string; sourceSeq?:number|null; merge?:'applied'|'history-only';
}
export class EvidenceEventError extends OperationError {
  constructor(readonly code:string,message:string) { super(`${code}: ${message} Nothing was saved.`); }
}
export function checkTypedEvidence(kind:string,payload:JsonValue): void {
  if (!RESERVED_EVIDENCE_KINDS.includes(kind)) return;
  if (!payload || typeof payload!=='object' || Array.isArray(payload)) throw new EvidenceEventError('reserved-evidence-kind',`Use make-docs work evidence checkpoint for ${kind}.`);
  const value=payload as Record<string,JsonValue>;
  const allowed:Record<string,string[]>={review:['status','required','findings'],validation:['status','commands'],closeout:['status'],commit:['status','sha'],push:['status'],'commit-policy':['policy'],notes:['text'],'finding-resolution':['findingId','outcome','supersededBy','reason']};
  if (!Object.keys(value).length || Object.keys(value).some(k=>!allowed[kind]!.includes(k))) throw new EvidenceEventError('reserved-evidence-kind',`Use make-docs work evidence checkpoint for ${kind}.`);
  for (const [key,v] of Object.entries(value)) {
    if (['status','sha','policy','text','findingId','outcome','supersededBy','reason'].includes(key) && typeof v!=='string') throw new EvidenceEventError('reserved-evidence-kind',`${kind}.${key} must be text. Use make-docs work evidence checkpoint.`);
    if (key==='required' && typeof v!=='boolean') throw new EvidenceEventError('reserved-evidence-kind','review.required must be boolean.');
    if (key==='commands' && (!Array.isArray(v)||v.some(x=>typeof x!=='string'))) throw new EvidenceEventError('reserved-evidence-kind','validation.commands must be a list of strings.');
    if (key==='findings' && (!Array.isArray(v)||v.some(x=>!x || typeof x!=='object'||Array.isArray(x)||typeof x.findingId!=='string'||typeof x.severity!=='string'||typeof x.summary!=='string'||Object.keys(x).some(k=>!['findingId','severity','summary'].includes(k))))) throw new EvidenceEventError('reserved-evidence-kind','Invalid review findings.');
  }
  if (kind==='notes' && typeof value.text!=='string') throw new EvidenceEventError('reserved-evidence-kind','A note needs text.');
  if (kind==='finding-resolution' && (typeof value.findingId!=='string'||!['resolved','superseded'].includes(String(value.outcome))||typeof value.reason!=='string'||(value.outcome==='superseded'&&typeof value.supersededBy!=='string'))) throw new EvidenceEventError('reserved-evidence-kind','Invalid finding resolution.');
}
/** Caller owns the transaction; also used by conversion and composite writers. */
export function insertEvidenceEvent(db:StoreDatabase,input:EvidenceEventInput): string {
  if(!/^[A-Za-z0-9._:-]{1,160}$/.test(input.eventId) || !input.unitKey || input.kind.length<1 || input.kind.length>64 || Buffer.byteLength(canonicalEvidenceJson(input.payload),'utf8')>65536) throw new EvidenceEventError('event-invalid','Invalid identity, kind or payload (64 KiB limit).');
  if(input.schema==='typed') checkTypedEvidence(input.kind,input.payload);
  const digest=payloadDigest(input.kind,input.payload);
  const existing=db.prepare('SELECT unit_key,evidence_kind,payload_digest FROM work_evidence_events WHERE project_id=? AND event_id=?').get(input.projectId,input.eventId) as {unit_key:string;evidence_kind:string;payload_digest:string}|undefined;
  if (existing) {
    if(existing.evidence_kind!==input.kind || existing.payload_digest!==digest || resolveEvidenceSubject(db,input.projectId,existing.unit_key)!==resolveEvidenceSubject(db,input.projectId,input.unitKey)) throw new EvidenceEventError('evidence-id-conflict','Event payload, kind or unit differs.');
    return input.eventId;
  }
  db.prepare(`INSERT INTO work_evidence_events (project_id,seq,event_id,unit_key,wave_slug,phase_path,target_coordinate,evidence_kind,schema,payload,payload_digest,origin,checkpoint_id,checkout_id,legacy_repo_root,recorded_at,source_seq,merge) VALUES (?,(SELECT coalesce(max(seq),0)+1 FROM work_evidence_events),?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(input.projectId,input.eventId,input.unitKey,input.waveSlug,input.phasePath,input.targetCoordinate??null,input.kind,input.schema,canonicalEvidenceJson(input.payload),digest,input.origin,input.checkpointId??null,input.checkoutId??null,input.legacyRepoRoot??null,input.recordedAt,input.sourceSeq??null,input.merge??'applied');
  projectEvidenceEvent(db,input);
  return input.eventId;
}
function projectEvidenceEvent(db:StoreDatabase,input:EvidenceEventInput):void {
  if(input.kind==='factory-correction-subject') return;
  const key=resolveEvidenceSubject(db,input.projectId,input.unitKey);
  const prior=db.prepare('SELECT projection FROM work_evidence_current WHERE project_id=? AND canonical_key=? AND evidence_kind=?').get(input.projectId,key,input.kind) as {projection:string}|undefined;
  let projection=input.payload;
  if (input.kind==='notes' && input.schema==='typed') {
    const notes=prior?JSON.parse(prior.projection):[];
    projection=[...(Array.isArray(notes)?notes:[]),{at:input.recordedAt,text:(input.payload as Record<string,JsonValue>).text??''}];
  }
  if (input.schema==='typed' && input.kind==='review') {
    const findings=(input.payload as Record<string,JsonValue>).findings;
    if (Array.isArray(findings)) for(const f of findings as {findingId:string;severity:string;summary:string}[]) db.prepare("INSERT INTO work_evidence_findings VALUES (?,?,?,?,?,'open',?,NULL,NULL)").run(input.projectId,key,f.findingId,f.severity,f.summary,input.eventId);
  }
  if (input.schema==='typed' && input.kind==='finding-resolution') {
    const p=input.payload as Record<string,JsonValue>;
    const changed=db.prepare("UPDATE work_evidence_findings SET state=?,closed_event_id=?,superseded_by=? WHERE project_id=? AND canonical_key=? AND finding_id=? AND state='open'").run(String(p.outcome),input.eventId,p.supersededBy?String(p.supersededBy):null,input.projectId,key,String(p.findingId));
    if (!Number(changed.changes)) throw new EvidenceEventError('finding-closure','The finding is not open on this unit.');
  }
  if (input.merge==='history-only' && input.kind!=='notes') { refreshReviewFindings(db,input.projectId,key); return; }
  db.prepare('INSERT INTO work_evidence_current VALUES (?,?,?,?,?) ON CONFLICT(project_id,canonical_key,evidence_kind) DO UPDATE SET projection=excluded.projection,last_event_id=excluded.last_event_id').run(input.projectId,key,input.kind,canonicalEvidenceJson(projection),input.eventId);
  refreshReviewFindings(db,input.projectId,key);
}
export function recordCompatEvidence(db:StoreDatabase,input:{projectId:string;waveSlug:string;phasePath:string;evidenceKind:string;payload:JsonValue;now?:string;repoRoot?:string|null}, beforeWrite?:()=>void): void {
  recordEvidence(db,input,beforeWrite,false);
}
export function recordLegacyEvidence(db: StoreDatabase, input: Parameters<typeof recordCompatEvidence>[1], beforeWrite?: () => void): void {
  recordEvidence(db,input,beforeWrite,true);
}
function recordEvidence(db:StoreDatabase,input:{projectId:string;waveSlug:string;phasePath:string;evidenceKind:string;payload:JsonValue;now?:string;repoRoot?:string|null}, beforeWrite:(()=>void)|undefined, legacy:boolean): void {
  if (!legacy) checkTypedEvidence(input.evidenceKind,input.payload);
  const eventId=legacy ? legacyEvidenceEventId(input.projectId,input.waveSlug,input.phasePath,input.evidenceKind) : `ev-${randomUUID()}`;
  let unitKey:string;
  let checkout:{checkout_id:string}|undefined;
  const chooseSubject=(transaction:StoreDatabase):string=>{
    try {
      unitKey=legacyPhaseKey(transaction,input.projectId,input.waveSlug,input.phasePath,input.repoRoot);
      checkout=transaction.prepare("SELECT checkout_id FROM installation_checkouts WHERE project_id=? AND root_path=? AND claim_state='bound'").get(input.projectId,input.repoRoot??null) as {checkout_id:string}|undefined;
      return unitKey;
    } catch(error) { throw new EvidenceTargetError(error); }
  };
  runCompositeWrite(db,{projectId:input.projectId,operation:'work.evidence.record',requestId:eventId,requestDigest:payloadDigest(input.evidenceKind,input.payload),subjectKey:chooseSubject,checkShape:()=>{if(Buffer.byteLength(canonicalEvidenceJson(input.payload),'utf8')>65536) throw new EvidenceEventError('event-invalid','The payload exceeds 65536 bytes (64 KiB).');},write:()=>{beforeWrite?.();return [insertEvidenceEvent(db,{projectId:input.projectId,eventId,unitKey,targetCoordinate:unitKey.includes('#') ? unitKey.split('#')[1] : null,waveSlug:input.waveSlug,phasePath:input.phasePath,kind:input.evidenceKind,payload:input.payload,schema:RESERVED_EVIDENCE_KINDS.includes(input.evidenceKind)?(legacy?'legacy-untyped':'typed'):'free-form',origin:legacy?'legacy-baseline':'compat',legacyRepoRoot:legacy?(input.repoRoot??null):null,checkoutId:checkout?.checkout_id,recordedAt:input.now??new Date().toISOString()})];}});
}

function refreshReviewFindings(db:StoreDatabase,projectId:string,key:string):void {
  const current=db.prepare("SELECT c.projection,e.schema FROM work_evidence_current c JOIN work_evidence_events e ON e.project_id=c.project_id AND e.event_id=c.last_event_id WHERE c.project_id=? AND c.canonical_key=? AND c.evidence_kind='review'").get(projectId,key) as {projection:string;schema:string}|undefined;
  if(!current || current.schema!=='typed') return;
  const projection=JSON.parse(current.projection) as Record<string,JsonValue>;
  const findings=db.prepare("SELECT finding_id AS findingId,severity,summary FROM work_evidence_findings WHERE project_id=? AND canonical_key=? AND state='open' ORDER BY finding_id").all(projectId,key).map(row=>({...row as Record<string,JsonValue>})) as JsonValue[];
  delete projection.effectiveStatus; delete projection.openFindings;
  if(projection.status==='passed' && findings.length) {projection.effectiveStatus='passed-with-open-findings';projection.openFindings=findings;}
  db.prepare("UPDATE work_evidence_current SET projection=? WHERE project_id=? AND canonical_key=? AND evidence_kind='review'").run(canonicalEvidenceJson(projection),projectId,key);
}

export class EvidenceTargetError extends OperationError {
  readonly code='evidence-target-unavailable';
  readonly nextAction='Run make-docs setup store check, resolve the reported Store issue, then retry work evidence record.';
  constructor(error:unknown) { super(`Could not resolve the evidence target. Nothing was saved. ${error instanceof Error?error.message:String(error)} Run make-docs setup store check, resolve the reported Store issue, then retry work evidence record.`); }
}
