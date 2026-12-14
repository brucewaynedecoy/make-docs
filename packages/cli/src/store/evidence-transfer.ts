import { z } from 'zod';
import { openSync, readSync, closeSync } from 'node:fs';
import type { StoreDatabase } from './database';
import { OperationError, type JsonValue } from '../operations/types';
import { canonicalEvidenceJson, evidenceDigest, payloadDigest, checkpointDigest, evidenceChildId, correctionEventId } from './evidence-identity';
import { RESERVED_EVIDENCE_KINDS, typedEvidenceSchemas, typedEvidenceCommand, insertEvidenceEvent, projectEvidenceEvent } from './evidence-events';
import { legacyEvidenceEventId } from './schema-ten-conversion';
const text=z.string().min(1), nullable=z.string().nullable();
const eventSchema=z.object({project_id:text,seq:z.number().int().positive(),event_id:text,unit_key:text,wave_slug:z.string(),phase_path:z.string(),target_coordinate:nullable,evidence_kind:text,schema:z.enum(['typed','free-form','legacy-untyped']),payload:z.json(),payload_digest:text,origin:z.enum(['recorded','checkpoint','compat','import','legacy-baseline']),checkpoint_id:nullable,checkout_id:nullable,legacy_repo_root:z.null(),recorded_at:text,source_seq:z.number().int().positive().nullable(),merge:z.enum(['applied','history-only'])}).strict();
const aliasSchema=z.object({project_id:text,alias_key:text,canonical_key:text,reason:z.enum(['promoted','moved']),recorded_at:text}).strict();
const receiptSchema=z.object({project_id:text,operation:text,request_id:text,request_digest:text,subject_key:text,result:z.array(text),recorded_at:text}).strict();
const fileSchema=z.object({format:z.literal('make-docs.work-evidence-export'),formatVersion:z.literal(1),producer:z.object({name:text,version:text}).strict(),projectId:text,events:z.array(eventSchema),aliases:z.array(aliasSchema),receipts:z.array(receiptSchema),fileDigest:text}).strict();
export type EvidenceFile=z.infer<typeof fileSchema>;
type Event=EvidenceFile['events'][number];
export class EvidenceImportError extends OperationError {
 constructor(readonly code:string,readonly reason:string,record:string){super(`${code}: ${reason}: ${record}. Nothing was imported. Export the file again from the source, or record the wanted value with make-docs work evidence checkpoint.`);}
}
function invalid(reason:string,record:string):never {throw new EvidenceImportError('evidence-import-invalid',reason,record);}
function conflict(code:string,record:string):never {throw new EvidenceImportError(code,'conflicting-record',record);}
export const EVIDENCE_IMPORT_BOUND=64*1024*1024;
/** Bound the actual read, including files that grow after open. */
export function readEvidenceFile(file:string):EvidenceFile {
 const fd=openSync(file,'r');const chunks:Buffer[]=[];let size=0;
 try{while(true){const chunk=Buffer.alloc(Math.min(65536,EVIDENCE_IMPORT_BOUND+1-size));const n=readSync(fd,chunk);if(!n)break;size+=n;if(size>EVIDENCE_IMPORT_BOUND)invalid('format-unsupported','The read bound is 64 MiB (67108864 bytes)');chunks.push(chunk.subarray(0,n));}}finally{closeSync(fd);}
 let data:unknown;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{invalid('format-unsupported','Expected UTF-8 JSON, formatVersion 1; use the source Make Docs version for a newer format');}
 return admitEvidenceFile(data);
}
export function admitEvidenceFile(data:unknown):EvidenceFile {
 const raw=data as Partial<EvidenceFile>|null;
 if(!raw||raw.format!=='make-docs.work-evidence-export'||raw.formatVersion!==1)invalid('format-unsupported','Expected make-docs.work-evidence-export formatVersion 1; use the source Make Docs version for a newer format');
 // Give sequence errors their stable reason before strict shape parsing.
 if(Array.isArray(raw.events)){const seq=new Set<number>();for(const e of raw.events){if(!e||typeof e!=='object'||Array.isArray(e))invalid('shape-invalid','events entry must be an object');if(!Number.isSafeInteger(e.seq)||e.seq<=0||seq.has(e.seq))invalid('sequence-invalid',String(e.event_id));seq.add(e.seq);}}
 const parsed=fileSchema.safeParse(data);if(!parsed.success)invalid('shape-invalid',parsed.error.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));
 const f=parsed.data;const {fileDigest,...content}=f;if(evidenceDigest(content)!==fileDigest)invalid('file-digest-mismatch','fileDigest');
 for(const [records,key] of [[f.events,'event_id'],[f.aliases,'alias_key'],[f.receipts,'request_id']] as const){const seen=new Set();for(const r of records){if(r.project_id!==f.projectId)invalid('project-mismatch',r.project_id);const id=(r as Record<string,unknown>)[key];if(seen.has(id))invalid('duplicate-record',String(id));seen.add(id);}}
 const events=new Map(f.events.map(e=>[e.event_id,e]));const receipts=new Map(f.receipts.map(r=>[r.request_id,r]));
 for(const e of f.events){
  if(!/^[A-Za-z0-9._:-]{1,160}$/.test(e.event_id)||e.evidence_kind.length>64||Buffer.byteLength(canonicalEvidenceJson(e.payload))>65536||!validKey(e.unit_key)||!relative(e.phase_path)||!relative(e.wave_slug))invalid('event-invalid',e.event_id);
  // Only the direct Store writers can omit phase identity.
  const unitOnly = e.unit_key.startsWith('wu-') && !e.wave_slug && e.checkpoint_id === null;
  const correction = unitOnly && e.origin === 'legacy-baseline' && e.evidence_kind === 'factory-correction-subject'
    && /^cs-legacy-[a-f0-9]{24}:1$/.test(e.event_id);
  const overrule = unitOnly && e.origin === 'recorded' && e.evidence_kind === 'review'
    && /^de-[a-f0-9]{24}:[a-f0-9]{12}$/.test(e.event_id) && e.target_coordinate === null;
  const quick = e.unit_key.startsWith('wu-') && !e.wave_slug && !e.phase_path && e.origin==='checkpoint'
    && e.schema==='typed' && !!e.checkpoint_id && /^\d+$/.test(e.target_coordinate??'');
  const direct = correction || overrule || quick || recordedCorrection(e);
  if ((!e.wave_slug || !e.phase_path) && !direct) invalid('shape-invalid',e.event_id);
  if(e.origin!=='legacy-baseline'&&!direct&&e.phase_path.split('/').at(-2)!==e.wave_slug)invalid('event-invalid',`${e.event_id} phase_path and wave_slug disagree`);
  const nonPhase = quick || (correction && e.target_coordinate !== null && /^(?:[0-9]+|W[0-9]+(?: R[0-9]+)?)$/.test(e.target_coordinate));
  if(e.target_coordinate!==null && !nonPhase){if(!/^W\d+ R\d+ P\d+(?: [TS][A-Za-z0-9._:-]+)?$/.test(e.target_coordinate)||(e.unit_key.includes('#')&&e.unit_key!==`${e.wave_slug}#${e.target_coordinate}`))invalid('event-invalid',`${e.event_id} target_coordinate`);}
  if(e.target_coordinate && !nonPhase){const c=e.target_coordinate.match(/^W(\d+) R(\d+) P(\d+)/)!;const w=e.wave_slug.match(/(?:^|-)w(\d+)-r(\d+)(?:-|$)/);const p=e.phase_path.split('/').at(-1)?.match(/^(\d+)-/);if((w&&(Number(w[1])!==Number(c[1])||Number(w[2])!==Number(c[2])))||(p&&Number(p[1])!==Number(c[3])))invalid('event-invalid',`${e.event_id} coordinate disagrees with wave or phase`);}
  if(e.unit_key.includes('#')&&!e.unit_key.startsWith(e.wave_slug+'#'))invalid('event-invalid',`${e.event_id} wave_slug`);
  if(payloadDigest(e.evidence_kind,e.payload)!==e.payload_digest)invalid('event-digest-mismatch',e.event_id);
  const reserved=RESERVED_EVIDENCE_KINDS.includes(e.evidence_kind);
  if(e.schema==='typed' ? !reserved||!typedEvidenceSchemas[e.evidence_kind as keyof typeof typedEvidenceSchemas]?.safeParse(e.payload).success : e.schema==='free-form' ? reserved : !reserved||e.origin!=='legacy-baseline'||e.event_id!==legacyEvidenceEventId(e.project_id,e.wave_slug,e.phase_path,e.evidence_kind))invalid('schema-mismatch',e.event_id);
  if(e.checkpoint_id&&!receipts.get(e.checkpoint_id)?.result.includes(e.event_id))invalid('receipt-closure',e.event_id);
 }
 for(const a of f.aliases)if(!validKey(a.alias_key)||!validKey(a.canonical_key))invalid('event-invalid',a.alias_key);
 for(const r of f.receipts){
  if(r.operation!=='work.evidence.checkpoint')invalid('operation-unsupported',r.operation);
  if(!/^[A-Za-z0-9._:-]{1,160}$/.test(r.request_id)||new Set(r.result).size!==r.result.length)invalid('receipt-closure',r.request_id);
  const digestComponents=r.result.map(id=>{const e=events.get(id);if(!e)invalid('receipt-closure',id);return {kind:e.evidence_kind,payload:e.payload};});
  if(checkpointDigest(digestComponents)!==r.request_digest)invalid('receipt-digest-mismatch',r.request_id);
  let note=0;const components=r.result.map(id=>{const e=events.get(id);if(!e||e.checkpoint_id!==r.request_id)invalid('receipt-closure',id);const p=e.payload as Record<string,JsonValue>;const suffix=e.evidence_kind==='notes'?`note:${++note}`:e.evidence_kind==='finding-resolution'?`resolve:${p.findingId}`:e.evidence_kind;if(evidenceChildId(r.request_id,suffix)!==id)invalid('receipt-closure',id);return {kind:e.evidence_kind,payload:e.payload};});
  if(checkpointDigest(components)!==r.request_digest)invalid('receipt-digest-mismatch',r.request_id);
 }
 return f;
}
function recordedCorrection(e:Event):boolean {
 if(e.evidence_kind!=='factory-correction-subject'||e.origin!=='recorded'||e.schema!=='free-form'
    ||!e.unit_key.startsWith('wu-')||e.wave_slug||e.phase_path||e.target_coordinate!==null||e.checkpoint_id!==null)return false;
 const p=e.payload as Record<string,JsonValue>|null;
 if(!p||p.project_id!==e.project_id||p.canonical_key!==e.unit_key||typeof p.subject_id!=='string'
    ||!/^cs-(?:legacy-)?[a-f0-9]{24}$/.test(p.subject_id)||typeof p.entry_version!=='number'
    ||!Number.isSafeInteger(p.entry_version)||p.entry_version<1)return false;
 return e.event_id===correctionEventId(p.subject_id,p.entry_version,p)||e.event_id===`${p.subject_id}:${p.entry_version}`;
}
function relative(v:string){return !v.startsWith('/')&&!v.includes('\\')&&!/^[A-Za-z]:/.test(v)&&!v.split('/').includes('..');}
function validKey(v:string){return relative(v)&&!/[\r\n]/.test(v)&&(/^(?:wu-[A-Za-z0-9._:-]+|legacy-target:[a-f0-9]{64})$/.test(v)||/^[^#]+#W\d+ R\d+ P\d+(?: [TS][A-Za-z0-9._:-]+)?$/.test(v));}
export function exportEvidence(db:StoreDatabase,projectId:string,producer:{name:string;version:string}):EvidenceFile {
 db.exec('BEGIN');try {
 const events=db.prepare('SELECT * FROM work_evidence_events WHERE project_id=? ORDER BY seq').all(projectId).map(r=>({...r,payload:JSON.parse(String(r.payload)),legacy_repo_root:null}));
 const aliases=db.prepare('SELECT * FROM work_evidence_unit_aliases WHERE project_id=? ORDER BY alias_key').all(projectId).map(r=>({...r}));
 const receipts=db.prepare("SELECT * FROM store_request_receipts WHERE project_id=? AND operation='work.evidence.checkpoint' ORDER BY request_id").all(projectId).map(r=>({...r,result:JSON.parse(String(r.result))}));
 const content={format:'make-docs.work-evidence-export',formatVersion:1,producer,projectId,events,aliases,receipts};const result={...content,fileDigest:evidenceDigest(content)} as EvidenceFile;db.exec('COMMIT');return result;
 }catch(error){db.exec('ROLLBACK');throw error;}
}
const immutable=['event_id','unit_key','wave_slug','phase_path','target_coordinate','evidence_kind','schema','payload','payload_digest','origin','checkpoint_id','recorded_at'] as const;
/** Stage 1 is repeated here so no caller can bypass admission. No receipt for import. */
export function importEvidence(db:StoreDatabase,projectId:string,data:unknown,fault?:(index:number)=>void){
 const f=admitEvidenceFile(data);db.exec('BEGIN IMMEDIATE');
 try{
  if(f.projectId!==projectId)invalid('project-mismatch',f.projectId);
  const aliases=new Map((db.prepare('SELECT alias_key,canonical_key FROM work_evidence_unit_aliases WHERE project_id=?').all(projectId) as {alias_key:string;canonical_key:string}[]).map(a=>[a.alias_key,a.canonical_key]));
  const priorAliases=new Map(aliases);
  for(const a of f.aliases){if(aliases.has(a.alias_key)&&aliases.get(a.alias_key)!==a.canonical_key)conflict('unit-alias-conflict',a.alias_key);aliases.set(a.alias_key,a.canonical_key);}
  const resolve=(key:string)=>{const seen=new Set<string>();while(aliases.has(key)){if(seen.has(key))conflict('unit-alias-conflict',key);seen.add(key);key=aliases.get(key)!;}return key;};
  for(const a of f.aliases){const target=resolve(a.alias_key);const coordinate=a.alias_key.split('#')[1];if(coordinate){const held=db.prepare('SELECT store_id FROM work_units WHERE project_id=? AND coordinate=?').get(projectId,coordinate) as {store_id:string}|undefined;if(held&&held.store_id!==target)conflict('unit-alias-conflict',a.alias_key);}}
  const stored=db.prepare('SELECT * FROM work_evidence_events WHERE project_id=? ORDER BY seq').all(projectId).map(r=>({...r,payload:JSON.parse(String(r.payload))})) as Event[];
  const byId=new Map(stored.map(e=>[e.event_id,e]));const fileEvents=new Map(f.events.map(e=>[e.event_id,e]));
  for(const e of f.events){const old=byId.get(e.event_id);if(old)for(const field of immutable)if(canonicalEvidenceJson(old[field])!==canonicalEvidenceJson(e[field]))conflict('evidence-id-conflict',`${e.event_id} ${field}`);}
  for(const r of f.receipts){for(const id of r.result)if(resolve(fileEvents.get(id)!.unit_key)!==resolve(r.subject_key))invalid('receipt-closure',`${r.request_id} unit`);
   if(stored.some(e=>e.checkpoint_id===r.request_id&&!r.result.includes(e.event_id)))conflict('checkpoint-id-conflict',`${r.request_id} events`);
   const prior=db.prepare('SELECT * FROM store_request_receipts WHERE project_id=? AND operation=? AND request_id=?').get(projectId,r.operation,r.request_id) as typeof r|undefined;
   if(prior){if(prior.request_digest!==r.request_digest)conflict('checkpoint-id-conflict',`${r.request_id} components`);if(resolve(prior.subject_key)!==resolve(r.subject_key))conflict('checkpoint-id-conflict',`${r.request_id} unit`);if(String(prior.result)!==canonicalEvidenceJson(r.result))conflict('checkpoint-id-conflict',`${r.request_id} events`);}
  }
  for(const e of f.events){const p=e.payload as Record<string,JsonValue>;
   if(e.schema==='typed'&&e.evidence_kind==='finding-resolution'&&!f.events.some(o=>o.schema==='typed'&&o.evidence_kind==='review'&&resolve(o.unit_key)===resolve(e.unit_key)&&Array.isArray((o.payload as any).findings)&&(o.payload as any).findings.some((v:any)=>v.findingId===p.findingId)))invalid('finding-closure',e.event_id);
   if(e.schema==='typed'&&e.evidence_kind==='review')for(const finding of (p.findings??[]) as any[]){const prior=db.prepare('SELECT opened_event_id FROM work_evidence_findings WHERE project_id=? AND canonical_key=? AND finding_id=?').get(projectId,resolve(e.unit_key),finding.findingId) as {opened_event_id:string}|undefined;if(prior&&prior.opened_event_id!==e.event_id)conflict('evidence-id-conflict',`${e.event_id} finding ${finding.findingId}`);}
  }
  // Validate the merged finding timeline before inserting aliases or events.
  const findingState=new Map<string,string>();
  const timeline=[...stored,...f.events.filter(e=>!byId.has(e.event_id)).sort((a,b)=>a.seq-b.seq)];
  for(const e of timeline){if(e.schema!=='typed')continue;const p=e.payload as Record<string,any>;const key=(id:string)=>canonicalEvidenceJson([resolve(e.unit_key),id]);
   if(e.evidence_kind==='review')for(const finding of p.findings??[]){if(findingState.has(key(finding.findingId)))conflict('evidence-id-conflict',`${e.event_id} finding ${finding.findingId}`);findingState.set(key(finding.findingId),'open');}
   if(e.evidence_kind==='finding-resolution'){if(findingState.get(key(p.findingId))!=='open'||(p.outcome==='superseded'&&findingState.get(key(p.supersededBy))!=='open'))invalid('finding-closure',e.event_id);findingState.set(key(p.findingId),p.outcome);}
  }
  const group=(e:Event)=>canonicalEvidenceJson([resolve(e.unit_key),e.evidence_kind]);
  const decisions=new Map<string,{mode:string;anchor:number;reason:string;kept:JsonValue|null;imported:JsonValue;command:string}>();
  for(const e of f.events){const key=group(e);if(decisions.has(key))continue;const local=stored.filter(o=>group(o)===key&&o.merge==='applied');const incoming=f.events.filter(o=>group(o)===key).sort((a,b)=>a.seq-b.seq);const applied=incoming.filter(o=>o.merge==='applied');const current=local.at(-1);let mode='adopt',reason='restored into an empty Store',anchor=0;
   if(current){let last=0;const agrees=local.every(o=>{const copy=fileEvents.get(o.event_id);if(!copy||copy.merge!=='applied'||copy.seq<=last)return false;last=copy.seq;return true;});if(agrees){mode='continue';anchor=fileEvents.get(current.event_id)!.seq;reason='the file states that it continues this Store’s current record; this Store checked its copies and its order';}else{mode='history-only';reason='The anchor or earlier applied events are missing, history-only, or in another order';}}
   const newest=applied.at(-1)??incoming.at(-1)!;decisions.set(key,{mode,anchor,reason,kept:current?.payload??null,imported:newest.payload,command:reRecordCommand(e,newest.payload as JsonValue,resolve(e.unit_key))});
  }
  // All admission checks precede writes. Rollback also covers projection errors and faults.
  for(const a of f.aliases)db.prepare('INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING').run(a.project_id,a.alias_key,a.canonical_key,a.reason,a.recorded_at);
  let n=0;fault?.(n++);
  for(const e of [...f.events].sort((a,b)=>a.seq-b.seq)){if(byId.has(e.event_id))continue;const d=decisions.get(group(e))!;insertEvidenceEvent(db,{projectId,eventId:e.event_id,unitKey:e.unit_key,waveSlug:e.wave_slug,phasePath:e.phase_path,targetCoordinate:e.target_coordinate,kind:e.evidence_kind,payload:e.payload as JsonValue,schema:e.schema,origin:e.origin,checkpointId:e.checkpoint_id,checkoutId:e.checkout_id,recordedAt:e.recorded_at,sourceSeq:e.seq,merge:d.mode==='history-only'||(d.mode==='continue'&&e.seq<d.anchor)?'history-only':e.merge},false);fault?.(n++);}
  for(const r of f.receipts)db.prepare('INSERT INTO store_request_receipts VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').run(r.project_id,r.operation,r.request_id,r.request_digest,r.subject_key,canonicalEvidenceJson(r.result),r.recorded_at);
  const touched=new Set(f.events.filter(e=>!byId.has(e.event_id)).map(e=>resolve(e.unit_key)));
  for(const a of f.aliases)if(!priorAliases.has(a.alias_key))touched.add(resolve(a.alias_key));
  if(touched.size){
   const oldResolve=(key:string)=>{while(priorAliases.has(key))key=priorAliases.get(key)!;return key;};
   const projectionKeys=new Set(touched);
   for(const key of [...priorAliases.keys(),...stored.map(e=>e.unit_key)])if(touched.has(resolve(key)))projectionKeys.add(oldResolve(key));
   for(const key of projectionKeys){db.prepare('DELETE FROM work_evidence_current WHERE project_id=? AND canonical_key=?').run(projectId,key);db.prepare('DELETE FROM work_evidence_findings WHERE project_id=? AND canonical_key=?').run(projectId,key);}
   const all=db.prepare('SELECT * FROM work_evidence_events WHERE project_id=? ORDER BY seq').all(projectId) as Array<Record<string,any>>;
   for(const e of all)if(touched.has(resolve(e.unit_key)))projectEvidenceEvent(db,{projectId,eventId:e.event_id,unitKey:e.unit_key,waveSlug:e.wave_slug,phasePath:e.phase_path,targetCoordinate:e.target_coordinate,kind:e.evidence_kind,payload:JSON.parse(e.payload),schema:e.schema,origin:e.origin,checkpointId:e.checkpoint_id,recordedAt:e.recorded_at,sourceSeq:e.source_seq,merge:e.merge},!byId.has(e.event_id));
  }
  const units=[...decisions].map(([key,d])=>{const [unit,kind]=JSON.parse(key) as [string,string];const fresh=f.events.filter(e=>group(e)===key&&!byId.has(e.event_id));return {unit,kind,...d,currentChanged:fresh.some(e=>kind==='notes'||kind==='finding-resolution'||(kind==='review'&&Array.isArray((e.payload as any).findings)&&(e.payload as any).findings.length>0)||(d.mode!=='history-only'&&e.merge==='applied'&&e.seq>d.anchor)),viewReason:kind==='notes'?'New note events append in source order regardless of lineage.':d.reason};});
  db.exec('COMMIT');return {status:'imported',addedEvents:f.events.filter(e=>!byId.has(e.event_id)).length,units,changedUnits:units.filter(u=>u.currentChanged),historyOnlyUnits:units.filter(u=>u.mode==='history-only'&&u.kind!=='notes'),summary:'Continuation describes what the file states, never proven history. Imported records bring no permission.'};
 }catch(e){db.exec('ROLLBACK');if(e instanceof EvidenceImportError)throw e;throw new EvidenceImportError('evidence-import-invalid','import-failed',e instanceof Error?e.message:String(e));}
}

function reRecordCommand(e:Event,payload:JsonValue,key:string):string {
 const target=e.target_coordinate??e.unit_key.split('#')[1]??key;
 if(RESERVED_EVIDENCE_KINDS.includes(e.evidence_kind))return typedEvidenceCommand(e.evidence_kind,payload,target);
 const quote=(v:string)=>"'"+v.replaceAll("'", "'\\''")+"'";
 return `make-docs work evidence record ${quote(target)} --kind ${quote(e.evidence_kind)} --payload-json ${quote(canonicalEvidenceJson(payload))}`;
}
