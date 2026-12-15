import type { StoreDatabase } from './database';
import { OperationError } from '../operations/types';
import { canonicalEvidenceJson } from './evidence-identity';
export class StoreRequestConflictError extends OperationError {
  readonly code = 'request-id-conflict';
  /** `message` replaces the default text when the conflict is not a different digest or subject of one operation. */
  constructor(part: string, message = `The request ID was already recorded with a different ${part}. Nothing was saved.`) { super(message); }
}
export function resolveEvidenceSubject(db: StoreDatabase, projectId: string, key: string): string {
  const seen = new Set<string>();
  while (true) {
    if (seen.has(key)) throw new Error('unit-alias-conflict: alias cycle');
    seen.add(key);
    const next = db.prepare('SELECT canonical_key FROM work_evidence_unit_aliases WHERE project_id=? AND alias_key=?').get(projectId,key) as {canonical_key:string}|undefined;
    if (!next) return key;
    key=next.canonical_key;
  }
}
/** Synchronous callbacks only: no external observations or nested transaction. */
export function runCompositeWrite<T>(db: StoreDatabase, input: {
  projectId:string; operation:string; requestId:string; requestDigest:string; subjectKey?:string|null|((transaction:StoreDatabase)=>string|null);
  fallback?: {requestId:string; requestDigest:string; when:(error:unknown)=>boolean; write:(transaction:StoreDatabase,error:unknown)=>T};
  checkShape?:()=>void; write:(transaction:StoreDatabase)=>T; now?:string;
}): {status:'recorded'|'already-recorded'; result:T} {
  input.checkShape?.();
  if (!input.projectId || !input.operation || !/^[A-Za-z0-9._:-]{1,160}$/.test(input.requestId) || !/^sha256:[a-f0-9]{64}$/.test(input.requestDigest)) throw new Error('Invalid composite request shape. Nothing was saved.');
  if (input.fallback && (input.fallback.requestId===input.requestId || !/^[A-Za-z0-9._:-]{1,160}$/.test(input.fallback.requestId) || !/^sha256:[a-f0-9]{64}$/.test(input.fallback.requestDigest))) throw new Error('Invalid fallback request shape. Nothing was saved.');
  db.exec('BEGIN IMMEDIATE');
  try {
    const row=db.prepare('SELECT request_digest,subject_key,result FROM store_request_receipts WHERE project_id=? AND operation=? AND request_id=?').get(input.projectId,input.operation,input.requestId) as {request_digest:string;subject_key:string|null;result:string}|undefined;
    if (row && row.request_digest!==input.requestDigest) throw new StoreRequestConflictError('digest');
    const subject=typeof input.subjectKey==='function' ? input.subjectKey(db) : input.subjectKey??null;
    if (row) {
      if ((row.subject_key===null)!==(subject===null) || (subject!==null && resolveEvidenceSubject(db,input.projectId,row.subject_key!)!==resolveEvidenceSubject(db,input.projectId,subject))) throw new StoreRequestConflictError('subject');
      db.exec('COMMIT');
      return {status:'already-recorded',result:JSON.parse(row.result) as T};
    }
    const fallback=input.fallback;
    if (fallback) {
      const prior=db.prepare('SELECT request_digest,subject_key,result FROM store_request_receipts WHERE project_id=? AND operation=? AND request_id=?').get(input.projectId,input.operation,fallback.requestId) as {request_digest:string;subject_key:string|null;result:string}|undefined;
      if (prior) {
        if(prior.request_digest!==fallback.requestDigest) throw new StoreRequestConflictError('digest');
        if(prior.subject_key!==subject) throw new StoreRequestConflictError('subject');
        db.exec('COMMIT');
        return {status:'already-recorded',result:JSON.parse(prior.result) as T};
      }
      db.exec('SAVEPOINT primary_write');
    }
    let result:T;
    let requestId=input.requestId, requestDigest=input.requestDigest;
    try {
      result=input.write(db);
      if(fallback) db.exec('RELEASE primary_write');
    } catch(error) {
      if(!fallback || !fallback.when(error)) throw error;
      db.exec('ROLLBACK TO primary_write');
      db.exec('RELEASE primary_write');
      result=fallback.write(db,error);
      requestId=fallback.requestId;
      requestDigest=fallback.requestDigest;
    }
    if (result && typeof (result as {then?:unknown}).then==='function') throw new Error('Composite callbacks must be synchronous.');
    db.prepare('INSERT INTO store_request_receipts VALUES (?,?,?,?,?,?,?)').run(input.projectId,input.operation,requestId,requestDigest,subject,canonicalEvidenceJson(result),input.now??new Date().toISOString());
    db.exec('COMMIT');
    return {status:'recorded',result};
  } catch(error) { try { db.exec('ROLLBACK'); } catch { /* Preserve the callback refusal if SQLite already rolled back. */ } throw error; }
}
