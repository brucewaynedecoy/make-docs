import { legacyPhaseKey, legacyEvidenceEventId } from './schema-ten-conversion';
import { assertNoOpenFindings } from './evidence-checkpoint';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { StoreDatabase } from './database';
import type { JsonValue } from '../operations/types';
import { OperationError } from '../operations/types';
import { canonicalEvidenceJson, payloadDigest } from './evidence-identity';
import { StoreRequestConflictError, resolveEvidenceSubject, runCompositeWrite } from './composite-write';
export const RESERVED_EVIDENCE_KINDS=['review','validation','closeout','commit','push','commit-policy','notes','finding-resolution'];
export interface EvidenceEventInput {
  projectId:string; eventId:string; unitKey:string; waveSlug:string; phasePath:string; targetCoordinate?:string|null;
  kind:string; payload:JsonValue; schema:'typed'|'free-form'|'legacy-untyped'; origin:'recorded'|'checkpoint'|'compat'|'import'|'legacy-baseline';
  checkpointId?:string|null; checkoutId?:string|null; legacyRepoRoot?:string|null; recordedAt:string; sourceSeq?:number|null; merge?:'applied'|'history-only';
}
export class EvidenceEventError extends OperationError {
  constructor(readonly code:string,message:string) { super(`${code}: ${message} Nothing was saved.`); }
}
const status=z.enum(['passed','failed','defects-found','waived','pending','not-run','skipped','blocked','committed','pushed','not-required']);
const findingId=z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/);
const line=z.string().min(1).refine(v=>!/[\r\n]/.test(v),'Use one line.');
export const findingSchema=z.object({findingId,severity:line,summary:line}).strict();
const nonempty=<T extends z.ZodRawShape>(fields:T)=>z.object(fields).strict().refine(v=>Object.keys(v).length>0,'Supply at least one field.');
export const typedEvidenceSchemas={
 review:nonempty({status:status.optional(),required:z.boolean().optional(),findings:z.array(findingSchema).refine(v=>new Set(v.map(f=>f.findingId)).size===v.length,'Duplicate finding IDs.').optional()}),
 validation:nonempty({status:status.optional(),commands:z.array(z.string()).optional()}),
 closeout:z.object({status}).strict(),commit:nonempty({status:status.optional(),sha:z.string().optional()}),push:z.object({status}).strict(),
 'commit-policy':z.object({policy:z.string().min(1)}).strict(),notes:z.object({text:z.string()}).strict(),
 'finding-resolution':z.object({findingId,outcome:z.enum(['resolved','superseded']),supersededBy:findingId.optional(),reason:line}).strict().refine(v=>v.outcome!=='superseded'||(!!v.supersededBy && v.supersededBy!==v.findingId),'Name a different replacement finding.'),
};
export function checkTypedEvidence(kind:string,payload:JsonValue,unit='<unit>'):void {
 const schema=typedEvidenceSchemas[kind as keyof typeof typedEvidenceSchemas];
 if(schema&&!schema.safeParse(payload).success)throw new EvidenceEventError('reserved-evidence-kind',`Invalid ${kind} payload. Use ${typedEvidenceCommand(kind,payload,unit)}.`);
}
/** Build a runnable hint with the request values that have a typed equivalent. */
export function typedEvidenceCommand(kind:string,payload:JsonValue,unit:string):string {
 const p=payload&&typeof payload==='object'&&!Array.isArray(payload)?payload as Record<string,JsonValue>:{};
 const quote=(v:unknown)=>"'"+String(v).replaceAll("'", "'\\''")+"'";
 const flags:string[]=[];
 const add=(flag:string,value:unknown)=>{if(value!==undefined)flags.push(`--${flag} ${quote(value)}`);};
 if(kind==='commit-policy')add('commit-policy',p.policy??'<policy>');
 else if(kind==='notes')add('note',p.text??'<text>');
 else if(kind==='finding-resolution'){
   add(p.outcome==='superseded'?'supersede':'resolve',p.outcome==='superseded'?`${p.findingId??'<finding-id>'}=${p.supersededBy??'<new-finding-id>'}`:p.findingId??'<finding-id>');add('reason',p.reason??'<reason>');
 } else {
   add(`${kind}-status`,p.status??'<status>');
   if(kind==='review'){if(typeof p.required==='boolean')flags.push(p.required?'--review-required':'--no-review-required');if(p.findings!==undefined)add('findings-json',JSON.stringify(p.findings));}
   if(kind==='validation'&&Array.isArray(p.commands))for(const c of p.commands)add('validation-command',c);
   if(kind==='commit')add('commit-sha',p.sha);
 }
 return `make-docs work evidence checkpoint ${quote(unit)} ${flags.join(' ')}`;
}
/** Caller owns the transaction; also used by conversion and composite writers. */
export function insertEvidenceEvent(db:StoreDatabase,input:EvidenceEventInput, project=true): string {
  if(!/^[A-Za-z0-9._:-]{1,160}$/.test(input.eventId) || !input.unitKey || input.kind.length<1 || input.kind.length>64 || Buffer.byteLength(canonicalEvidenceJson(input.payload),'utf8')>65536) throw new EvidenceEventError('event-invalid','Invalid identity, kind or payload (64 KiB limit).');
  if(input.schema==='typed') checkTypedEvidence(input.kind,input.payload);
  const digest=payloadDigest(input.kind,input.payload);
  const existing=db.prepare('SELECT unit_key,evidence_kind,payload_digest FROM work_evidence_events WHERE project_id=? AND event_id=?').get(input.projectId,input.eventId) as {unit_key:string;evidence_kind:string;payload_digest:string}|undefined;
  if (existing) {
    if(existing.evidence_kind!==input.kind) throw new EvidenceEventError('evidence-id-conflict','The kind differs.');
    if(existing.payload_digest!==digest) throw new EvidenceEventError('evidence-id-conflict','The payload differs.');
    if(resolveEvidenceSubject(db,input.projectId,existing.unit_key)!==resolveEvidenceSubject(db,input.projectId,input.unitKey)) throw new EvidenceEventError('evidence-id-conflict','The unit differs.');
    return input.eventId;
  }
  db.prepare(`INSERT INTO work_evidence_events (project_id,seq,event_id,unit_key,wave_slug,phase_path,target_coordinate,evidence_kind,schema,payload,payload_digest,origin,checkpoint_id,checkout_id,legacy_repo_root,recorded_at,source_seq,merge) VALUES (?,(SELECT coalesce(max(seq),0)+1 FROM work_evidence_events),?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(input.projectId,input.eventId,input.unitKey,input.waveSlug,input.phasePath,input.targetCoordinate??null,input.kind,input.schema,canonicalEvidenceJson(input.payload),digest,input.origin,input.checkpointId??null,input.checkoutId??null,input.legacyRepoRoot??null,input.recordedAt,input.sourceSeq??null,input.merge??'applied');
  if(project) projectEvidenceEvent(db,input);
  if(project && input.schema==='typed' && input.kind==='closeout' && input.origin!=='checkpoint' && (input.payload as Record<string,JsonValue>).status==='passed')assertNoOpenFindings(db,input.projectId,resolveEvidenceSubject(db,input.projectId,input.unitKey));
  return input.eventId;
}
export function projectEvidenceEvent(db:StoreDatabase,input:EvidenceEventInput,factoryEffects=true):void {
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
    if (Array.isArray(findings)) for(const f of findings as {findingId:string;severity:string;summary:string}[]) { if(db.prepare('SELECT 1 FROM work_evidence_findings WHERE project_id=? AND canonical_key=? AND finding_id=?').get(input.projectId,key,f.findingId))throw new EvidenceEventError('evidence-id-conflict',`The finding ${f.findingId} is already used.`);db.prepare("INSERT INTO work_evidence_findings VALUES (?,?,?,?,?,'open',?,NULL,NULL)").run(input.projectId,key,f.findingId,f.severity,f.summary,input.eventId);}
  }
  if (input.schema==='typed' && input.kind==='finding-resolution') {
    const p=input.payload as Record<string,JsonValue>;
    if(p.outcome==='superseded' && !db.prepare("SELECT 1 FROM work_evidence_findings WHERE project_id=? AND canonical_key=? AND finding_id=? AND state='open'").get(input.projectId,key,String(p.supersededBy)))throw new EvidenceEventError('finding-closure','The replacement finding is not open on this unit.');
    const changed=db.prepare("UPDATE work_evidence_findings SET state=?,closed_event_id=?,superseded_by=? WHERE project_id=? AND canonical_key=? AND finding_id=? AND state='open'").run(String(p.outcome),input.eventId,p.supersededBy?String(p.supersededBy):null,input.projectId,key,String(p.findingId));
    if (!Number(changed.changes)) throw new EvidenceEventError('finding-closure','The finding is not open on this unit.');
    const links=factoryEffects?db.prepare('SELECT subject_id,unit_key_at_link FROM factory_correction_subject_findings WHERE project_id=? AND finding_id=?').all(input.projectId,String(p.findingId)) as {subject_id:string;unit_key_at_link:string}[]:[];
    for(const link of links){
      if(resolveEvidenceSubject(db,input.projectId,link.unit_key_at_link)!==key)continue;
      if(p.outcome==='superseded')db.prepare('INSERT INTO factory_correction_subject_findings VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING').run(input.projectId,link.subject_id,String(p.supersededBy),key,input.recordedAt);
      const linked=db.prepare('SELECT finding_id,unit_key_at_link FROM factory_correction_subject_findings WHERE project_id=? AND subject_id=?').all(input.projectId,link.subject_id) as {finding_id:string;unit_key_at_link:string}[];
      const hasOpen=linked.some(f=>db.prepare("SELECT 1 FROM work_evidence_findings WHERE project_id=? AND canonical_key=? AND finding_id=? AND state='open'").get(input.projectId,resolveEvidenceSubject(db,input.projectId,f.unit_key_at_link),f.finding_id));
      if(!hasOpen)db.prepare("UPDATE factory_correction_subjects SET status='resolved',updated_at=?,entry_version=entry_version+1 WHERE project_id=? AND subject_id=? AND status IN ('open','limit-reached')").run(input.recordedAt,input.projectId,link.subject_id);
    }

  }
  if (input.merge==='history-only' && input.kind!=='notes') { refreshReviewFindings(db,input.projectId,key); return; }
  db.prepare('INSERT INTO work_evidence_current VALUES (?,?,?,?,?) ON CONFLICT(project_id,canonical_key,evidence_kind) DO UPDATE SET projection=excluded.projection,last_event_id=excluded.last_event_id').run(input.projectId,key,input.kind,canonicalEvidenceJson(projection),input.eventId);
  refreshReviewFindings(db,input.projectId,key);
}
export function recordCompatEvidence(db:StoreDatabase,input:{projectId:string;waveSlug:string;phasePath:string;evidenceKind:string;payload:JsonValue;now?:string;repoRoot?:string|null;targetCoordinate?:string;unitKey?:string;eventId?:string}, beforeWrite?:()=>void) {
  return recordEvidence(db,input,beforeWrite,false);
}
export function recordLegacyEvidence(db: StoreDatabase, input: Parameters<typeof recordCompatEvidence>[1], beforeWrite?: () => void) {
  return recordEvidence(db,input,beforeWrite,true);
}
function recordEvidence(db:StoreDatabase,input:{projectId:string;waveSlug:string;phasePath:string;evidenceKind:string;payload:JsonValue;now?:string;repoRoot?:string|null;targetCoordinate?:string;unitKey?:string;eventId?:string}, beforeWrite:(()=>void)|undefined, legacy:boolean) {
  if (!legacy) checkTypedEvidence(input.evidenceKind,input.payload,input.targetCoordinate??input.phasePath);
  const eventId=legacy ? legacyEvidenceEventId(input.projectId,input.waveSlug,input.phasePath,input.evidenceKind) : input.eventId??`ev-${randomUUID()}`;
  let unitKey:string;
  let checkout:{checkout_id:string}|undefined;
  const chooseSubject=(transaction:StoreDatabase):string=>{
    try {
      unitKey=input.unitKey??legacyPhaseKey(transaction,input.projectId,input.waveSlug,input.phasePath,input.repoRoot);
      checkout=transaction.prepare("SELECT checkout_id FROM installation_checkouts WHERE project_id=? AND root_path=? AND claim_state='bound'").get(input.projectId,input.repoRoot??null) as {checkout_id:string}|undefined;
      const existing=transaction.prepare('SELECT evidence_kind,payload_digest FROM work_evidence_events WHERE project_id=? AND event_id=?').get(input.projectId,eventId) as {evidence_kind:string;payload_digest:string}|undefined;
      if(existing && existing.evidence_kind!==input.evidenceKind) throw new EvidenceEventError('evidence-id-conflict','The kind differs.');
      if(existing && existing.payload_digest!==payloadDigest(input.evidenceKind,input.payload)) throw new EvidenceEventError('evidence-id-conflict','The payload differs.');
      return unitKey;
    } catch(error) { if(error instanceof EvidenceEventError)throw error;throw new EvidenceTargetError(error); }
  };
  try { return runCompositeWrite(db,{projectId:input.projectId,operation:'work.evidence.record',requestId:eventId,requestDigest:payloadDigest(input.evidenceKind,input.payload),subjectKey:chooseSubject,checkShape:()=>{if(Buffer.byteLength(canonicalEvidenceJson(input.payload),'utf8')>65536) throw new EvidenceEventError('event-invalid','The payload exceeds 65536 bytes (64 KiB).');},write:()=>{beforeWrite?.();return [insertEvidenceEvent(db,{projectId:input.projectId,eventId,unitKey,targetCoordinate:input.targetCoordinate??(unitKey.includes('#')?unitKey.split('#')[1]:null),waveSlug:input.waveSlug,phasePath:input.phasePath,kind:input.evidenceKind,payload:input.payload,schema:RESERVED_EVIDENCE_KINDS.includes(input.evidenceKind)?(legacy?'legacy-untyped':'typed'):'free-form',origin:legacy?'legacy-baseline':'compat',legacyRepoRoot:legacy?(input.repoRoot??null):null,checkoutId:checkout?.checkout_id,recordedAt:input.now??new Date().toISOString()})];}}); } catch(e){ if(e instanceof StoreRequestConflictError){
    const prior=db.prepare('SELECT evidence_kind,payload_digest FROM work_evidence_events WHERE project_id=? AND event_id=?').get(input.projectId,eventId) as {evidence_kind:string;payload_digest:string}|undefined;
    const part=prior?.evidence_kind!==input.evidenceKind?'kind':prior?.payload_digest!==payloadDigest(input.evidenceKind,input.payload)?'payload':'unit';
    throw new EvidenceEventError('evidence-id-conflict',`The ${part} differs.`);
  }throw e;}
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
