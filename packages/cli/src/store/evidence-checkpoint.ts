import { randomUUID } from 'node:crypto';
import type { StoreDatabase } from './database';
import type { JsonValue } from '../operations/types';
import { typedEvidenceCommand, checkTypedEvidence, insertEvidenceEvent, EvidenceEventError } from './evidence-events';
import { checkpointDigest, evidenceChildId, canonicalEvidenceJson } from './evidence-identity';
import { runCompositeWrite, StoreRequestConflictError, resolveEvidenceSubject } from './composite-write';
export interface EvidenceComponent {kind:string;payload:JsonValue}
export function writeEvidenceCheckpoint(db:StoreDatabase,input:{projectId:string;unitKey:string;waveSlug:string;phasePath:string;targetCoordinate?:string;checkpointId?:string;components:EvidenceComponent[];beforeWrite?:()=>void}, fault?:(index:number)=>void) {
 const id=input.checkpointId??`cp-${randomUUID()}`;
 try {
 let note=0;
 const ids=input.components.map(c=>evidenceChildId(id,c.kind==='notes'?`note:${++note}`:c.kind==='finding-resolution'?`resolve:${(c.payload as Record<string,JsonValue>).findingId}`:c.kind));
 const result=runCompositeWrite(db,{projectId:input.projectId,operation:'work.evidence.checkpoint',requestId:id,requestDigest:checkpointDigest(input.components),subjectKey:input.unitKey,
 checkShape:()=>{if(new Set(ids).size!==ids.length) throw new EvidenceEventError('checkpoint-invalid','Duplicate components.'); for(const c of input.components){checkTypedEvidence(c.kind,c.payload);if(Buffer.byteLength(canonicalEvidenceJson(c.payload))>65536)throw new EvidenceEventError('event-invalid',`${c.kind} exceeds 65536 bytes (64 KiB).`);}},
 write:()=>{input.beforeWrite?.();const key=resolveEvidenceSubject(db,input.projectId,input.unitKey);
 const closing=input.components.some(c=>c.kind==='closeout'&&(c.payload as Record<string,JsonValue>).status==='passed');
 for(let i=0;i<input.components.length;i++){const c=input.components[i]!;insertEvidenceEvent(db,{...input,eventId:ids[i]!,kind:c.kind,payload:c.payload,schema:'typed',origin:'checkpoint',checkpointId:id,recordedAt:new Date().toISOString()});fault?.(i);}
 if(closing) assertNoOpenFindings(db,input.projectId,key);
 return ids;}});
 return {...result,checkpointId:id,retrySafe:!!input.checkpointId};
 } catch(e){if(e instanceof StoreRequestConflictError)throw new EvidenceEventError('checkpoint-id-conflict',`This checkpoint ID already records ${e.message.includes('digest')?'different components':'a different unit'}. Retry with the original unit and values, or use a new --checkpoint-id for a new record.`);if(e instanceof EvidenceEventError || (e instanceof Error && /locked|busy/i.test(e.message)))throw e;throw new EvidenceEventError('checkpoint-failed',e instanceof Error?e.message:String(e));}
}
export function assertNoOpenFindings(db:StoreDatabase,projectId:string,key:string):void {
 const rows=db.prepare("SELECT canonical_key,finding_id,summary FROM work_evidence_findings WHERE project_id=? AND state='open'").all(projectId) as {canonical_key:string;finding_id:string;summary:string}[];
 const descendants=db.prepare('WITH RECURSIVE children(store_id) AS (SELECT store_id FROM work_units WHERE project_id=? AND store_id=? UNION ALL SELECT u.store_id FROM work_units u JOIN children c ON u.parent_store_id=c.store_id WHERE u.project_id=?) SELECT store_id FROM children').all(projectId,key,projectId) as {store_id:string}[];
 const keys=new Set([key,...descendants.map(r=>r.store_id)]);
 const open=rows.filter(r=>{const resolved=resolveEvidenceSubject(db,projectId,r.canonical_key);return keys.has(resolved)||resolved.startsWith(`${key} `);});
 if(open.length)throw new EvidenceEventError('open-findings',open.map(r=>{
   const target=r.canonical_key.split('#')[1]??r.canonical_key;
   const command=typedEvidenceCommand('finding-resolution',{findingId:r.finding_id},target);
   return `${r.finding_id}: ${r.summary}. Run the following command with a reason:\n${command}\n`;
 }).join('\n'));
}

/** Caller owns the work-store transaction. Events and receipts retain original subjects. */
export function writeEvidenceAlias(db:StoreDatabase,projectId:string,alias:string,canonical:string,reason:'promoted'|'moved',now:string):void{
 if(alias===canonical)return;
 const target=resolveEvidenceSubject(db,projectId,canonical);
 if(target===alias)throw new EvidenceEventError('unit-alias-conflict','Alias cycle.');
 const prior=db.prepare('SELECT canonical_key FROM work_evidence_unit_aliases WHERE project_id=? AND alias_key=?').get(projectId,alias) as {canonical_key:string}|undefined;
 if(prior){if(resolveEvidenceSubject(db,projectId,alias)!==target)throw new EvidenceEventError('unit-alias-conflict','Alias already names another unit.');return;}
 db.prepare('INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,?,?)').run(projectId,alias,target,reason,now);
 for(const table of ['work_evidence_current','work_evidence_findings'])db.prepare(`UPDATE ${table} SET canonical_key=? WHERE project_id=? AND canonical_key=?`).run(target,projectId,alias);
}
