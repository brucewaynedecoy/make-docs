import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import type { StoreDatabase } from './database';
import { OperationError } from '../operations/types';
import { resolveEvidenceSubject, runCompositeWrite, StoreRequestConflictError } from './composite-write';
import { canonicalEvidenceJson, evidenceDigest } from './evidence-identity';
import { insertEvidenceEvent } from './evidence-events';
export class DecisionError extends OperationError {
    constructor(readonly code: string, message: string, readonly details: unknown = null) { super(`${code}: ${message} Nothing was saved.`); }
}
const refuse = (code: string, message: string, details: unknown = null): never => { throw new DecisionError(code, message, details); };
export interface DecisionWork {
    coordinate?: string;
    runId?: string;
    stage?: string;
    paths?: string[];
}
export interface DecisionTarget extends DecisionWork {
    kind: 'coordinate' | 'run' | 'named-work';
}
export interface DecisionEnd {
    kind: 'target-closed' | 'run-ended' | 'named-event' | 'expires-at';
    value?: string;
}
export interface DecisionScope {
    scopeId: string;
    projectId: string;
    name: string;
    target: DecisionTarget;
    targetKey: string;
    delegation: string[];
    alsoStop: string[];
    mode: 'check-in' | 'decision-log';
    end: DecisionEnd[];
    source: {
        reference: string;
        summary: string;
        time: string;
    };
    ownerLabel: string;
    status: 'active' | 'ended' | 'revoked';
    statusReason: string | null;
    version: number;
    nextNumber: number;
}
export interface DecisionStopSet {
    mandatory: string[];
    levelOne: string[];
}
export interface DecisionEntryRequest {
    projectId: string;
    scopeId: string;
    requestId: string;
    expectedVersion: number;
    basis: 'owner' | 'existing-authority' | 'scope-delegation';
    basisSource?: string;
    kind: 'owner-answer' | 'agent-decision' | 'overrule' | 'scope-start' | 'scope-change' | 'scope-end';
    subject: string;
    background?: string;
    pick?: string;
    optionNotPicked?: string;
    reason?: string;
    category?: string;
    work: DecisionWork;
    affectedRefs?: string[];
    convenience?: boolean;
    redoCost?: string;
    supersedes?: string;
    overruleEffect?: 'no-work-change' | 'future-only' | 'already-applied' | 'rework-needed';
    affects?: string[];
    documents?: string[];
    actor: {
        kind: 'owner' | 'agent';
        label: string;
        session?: string;
    };
    stopSet: DecisionStopSet;
    exactAuthorization?: string;
    now?: string;
}
const json = canonicalEvidenceJson;
export function decisionTargetKey(target: DecisionTarget): string { return target.kind === 'run' ? 'run:' + target.runId : target.kind === 'coordinate' ? 'coordinate:' + target.coordinate : 'named-work:' + target.stage + ':' + json(target.paths); }
function scopeTarget(tx:StoreDatabase,s:DecisionScope):DecisionTarget {return normalizeDecisionTarget(tx,s.projectId,s.target.kind==='coordinate'?{kind:'coordinate',coordinate:s.targetKey.slice('coordinate:'.length)}:s.target);}
function decode(row: any): DecisionScope { return { scopeId: row.scope_id, projectId: row.project_id, name: row.name, target: JSON.parse(row.target_json), targetKey: row.target_key, delegation: JSON.parse(row.delegation_json), alsoStop: JSON.parse(row.also_stop_json), mode: row.mode, end: JSON.parse(row.end_json), source: JSON.parse(row.source_json), ownerLabel: row.owner_label, status: row.status, statusReason: row.status_reason, version: row.version, nextNumber: row.next_number }; }
export function readDecisionScope(tx: StoreDatabase, id: string): DecisionScope { const row = tx.prepare('SELECT * FROM decision_scopes WHERE scope_id=?').get(id); if (!row)
    refuse('scope-target-mismatch', 'The scope does not exist.'); return decode(row); }
export function listDecisionScopes(tx: StoreDatabase, projectId: string): DecisionScope[] { return tx.prepare('SELECT * FROM decision_scopes WHERE project_id=? ORDER BY created_at,scope_id').all(projectId).map(decode); }
function coordinate(tx: StoreDatabase, projectId: string, key: string): string { key = resolveEvidenceSubject(tx, projectId, key.trim().replace(/\s+/g, ' ')); const row = tx.prepare('SELECT coordinate FROM work_units WHERE project_id=? AND (store_id=? OR coordinate=? OR source_path=?)').get(projectId, key, key, path.posix.normalize(key.replaceAll('\\', '/'))) as {
    coordinate: string;
} | undefined; return row?.coordinate ?? key; }
function paths(values: string[] = []): string[] { return [...new Set(values.map(p => { const n = path.posix.normalize(p.replaceAll('\\', '/')).replace(/\/$/, ''); if (path.posix.isAbsolute(n) || n === '..' || n.startsWith('../') || !n || n === '.')
        refuse('scope-target-mismatch', 'Use repository-relative paths.'); return n; }))].sort(); }
export function normalizeDecisionTarget(tx: StoreDatabase, projectId: string, t: DecisionTarget): DecisionTarget { if (t.kind === 'coordinate' && t.coordinate)
    return { kind: t.kind, coordinate: coordinate(tx, projectId, t.coordinate) }; if (t.kind === 'run' && t.runId)
    return { kind: t.kind, runId: t.runId }; if (t.kind === 'named-work' && t.stage && t.paths?.length)
    return { kind: t.kind, stage: t.stage, paths: paths(t.paths) }; return refuse('scope-target-mismatch', 'Name a target.'); }
function covers(parent: DecisionTarget, work: DecisionWork, runs: string[] = []): boolean { if (parent.kind === 'run')
    return parent.runId === work.runId || runs.includes(parent.runId!); if (parent.kind === 'coordinate')
    return !!work.coordinate && (work.coordinate === parent.coordinate || work.coordinate.startsWith(parent.coordinate + ' ')); return parent.stage === work.stage && !!work.paths?.length && work.paths.every(p => parent.paths!.some(base => p === base || p.startsWith(base + '/'))); }
function normalizeWork(tx: StoreDatabase, projectId: string, w: DecisionWork) { return { ...w, ...(w.coordinate ? { coordinate: coordinate(tx, projectId, w.coordinate) } : {}), ...(w.paths ? { paths: paths(w.paths) } : {}) }; }
export function effectiveDecisionScopeStatus(tx: StoreDatabase, s: DecisionScope, now = new Date().toISOString()): {
    status: DecisionScope['status'];
    reason: string | null;
    condition?: string;
} { if (s.status !== 'active')
    return { status: s.status, reason: s.statusReason }; const fact = tx.prepare('SELECT condition FROM decision_scope_end_conditions WHERE scope_id=?').get(s.scopeId) as {
    condition: string;
} | undefined; let condition = fact?.condition; if (!condition && s.end.some(e => e.kind === 'expires-at' && Date.parse(e.value!) <= Date.parse(now)))
    condition = 'expires-at'; if (!condition && s.target.kind === 'run') {
    const row = tx.prepare('SELECT status FROM runs WHERE project_id=? AND run_id=?').get(s.projectId, s.target.runId!) as {
        status: string;
    } | undefined;
    if (row && ['completed', 'failed', 'abandoned'].includes(row.status))
        condition = 'run-ended';
} if (!condition && s.target.kind === 'coordinate') {
    const key = resolveEvidenceSubject(tx,s.projectId,s.targetKey.slice('coordinate:'.length));
    const lookup = key.startsWith('wu-') ? 'store_id' : 'coordinate';
    const unit = tx.prepare(`SELECT status FROM work_units WHERE project_id=? AND ${lookup}=?`).get(s.projectId,key) as {status:string}|undefined;
    if (unit?.status === 'closed') condition = 'target-closed';
} return condition ? { status: 'ended', reason: 'end-condition', condition } : { status: 'active', reason: null }; }
export function decisionApplicability(tx: StoreDatabase, projectId: string, work: DecisionWork, now?: string) { const w = normalizeWork(tx, projectId, work); const runs = w.coordinate ? (tx.prepare("SELECT a.run_id FROM factory_assignments a JOIN work_units u ON u.store_id=a.unit_store_id WHERE a.project_id=? AND u.coordinate=? AND a.status NOT IN ('accepted','failed','cancelled')").all(projectId, w.coordinate) as {
    run_id: string;
}[]).map(r => r.run_id) : []; const applicable = listDecisionScopes(tx, projectId).filter(s => effectiveDecisionScopeStatus(tx, s, now).status === 'active' && covers(scopeTarget(tx,s), w, runs)); const governing = applicable.filter(s => !applicable.some(other => s !== other && s.target.kind === other.target.kind && covers(scopeTarget(tx,s), scopeTarget(tx,other)) && !covers(scopeTarget(tx,other), scopeTarget(tx,s)))); return { applicable, governing, mode: governing.length&&governing.every(s=>s.mode===governing[0]!.mode)?governing[0]!.mode:'check-in', stops: [...new Set(applicable.flatMap(s => s.alsoStop))] }; }
/** Validate authority assertions before using them; lifecycle entries have private writers. */
export function checkDecisionEntryShape(r: {kind?:unknown;basis?:unknown;stopSet?:unknown;exactAuthorization?:unknown;basisSource?:unknown}):void {
    if (!((r.kind==='agent-decision' && (r.basis==='scope-delegation'||r.basis==='existing-authority')) || ((r.kind==='owner-answer'||r.kind==='overrule') && r.basis==='owner')))
        refuse('not-delegated','The entry kind does not accept this authority basis.');
    const stops=r.stopSet as DecisionStopSet|undefined;
    if (!stops || !Array.isArray(stops.mandatory) || !Array.isArray(stops.levelOne) || [...stops.mandatory,...stops.levelOne].some(s=>typeof s!=='string'||!s.trim()))
        refuse('not-delegated','Supply an explicit stopSet with mandatory and levelOne arrays, including empty arrays when no stops apply.');
    if (r.exactAuthorization!==undefined && (typeof r.exactAuthorization!=='string'||!r.exactAuthorization.trim()||typeof r.basisSource!=='string'||!r.basisSource.trim()))
        refuse('not-delegated','An exact authorization must name its authority source.');
}
/** Caller owns the open transaction. This check never mutates state. */
export function checkDecisionEntry(tx: StoreDatabase, r: DecisionEntryRequest): DecisionScope { checkDecisionEntryShape(r); const s = readDecisionScope(tx, r.scopeId); const state = effectiveDecisionScopeStatus(tx, s, r.now); if (s.projectId !== r.projectId)
    refuse('scope-project-mismatch', 'The scope belongs to another project.'); if (r.basis !== 'owner' && state.status !== 'active')
    refuse(state.status === 'revoked' ? 'scope-revoked' : 'scope-ended', 'This delegation has ended.', state); if (r.basis === 'scope-delegation' && s.version !== r.expectedVersion)
    refuse('scope-changed', `Scope ${s.name} is now at version ${s.version}. Run make-docs decision scope show and check the current authority before retrying.`, { version: s.version }); const w = normalizeWork(tx, r.projectId, r.work); const sets = decisionApplicability(tx, r.projectId, w, r.now); if (!covers(scopeTarget(tx,s), w) && !sets.applicable.some(a => a.scopeId === s.scopeId))
    refuse('scope-target-mismatch', 'The target does not contain this work.'); if (r.basis === 'owner' && r.actor.kind === 'agent' && !r.basisSource?.trim())
    refuse('not-delegated', "Name the source of the owner's words."); if (r.basis === 'existing-authority' && !r.basisSource?.trim())
    refuse('not-delegated', 'Name the existing authority.'); if (r.basis === 'scope-delegation') {
    if (!sets.governing.some(a => a.scopeId === s.scopeId))
        refuse('scope-not-governing', 'Use a governing scope.', sets.governing.map(a => a.scopeId));
    const stops = [...sets.stops, ...r.stopSet.mandatory];
    if (r.stopSet.levelOne.length) refuse('not-delegated','Scope delegation cannot satisfy a level-1 stop; record independently authorized work with its own authority source.',{stops:r.stopSet.levelOne});
    if (!r.category || sets.governing.some(a => !a.delegation.includes(r.category!)) || stops.some(stop => stop === r.category && r.exactAuthorization !== stop))
        refuse('not-delegated', `The category is not delegated by every governing scope (${sets.governing.map(s=>s.name).join(', ')}), or an applicable stop blocks it (${stops.join(', ')}).`, { stops, scopes:sets.governing.map(s=>({scopeId:s.scopeId,name:s.name})) });
} return s; }
/** Caller checks first and owns the transaction, including rollback on any failure. */
export function appendDecisionEntry(tx: StoreDatabase, r: Omit<DecisionEntryRequest,'stopSet'> & {stopSet?:DecisionStopSet}) { const s = readDecisionScope(tx, r.scopeId); effectiveDecisionScopeStatus(tx, s, r.now); const entryId = 'de-' + createHash('sha256').update(json([s.scopeId, r.requestId])).digest('hex').slice(0, 24);
    // Issue #86: `(scope_id, request_id)` is unique across every decision write, but the receipt lookup is for one operation.
    // A request ID that another decision write of this scope used reaches this point. Refuse it in plain words before the insert.
    if (tx.prepare('SELECT 1 FROM decision_log_entries WHERE scope_id=? AND request_id=?').get(s.scopeId, r.requestId))
        throw new StoreRequestConflictError('operation', `Request ID \`${r.requestId}\` was already used for another decision write in this scope. Use a new request ID and send the request again. Nothing was saved.`);
    tx.prepare('INSERT INTO decision_log_entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(entryId, s.scopeId, r.projectId, s.nextNumber, r.requestId, r.kind, r.subject, r.background ?? null, r.pick ?? null, r.optionNotPicked ?? null, r.reason ?? null, r.basis, r.exactAuthorization!==undefined?json({source:r.basisSource,exactAuthorization:r.exactAuthorization}):r.basisSource ?? null, json(r.work), json(r.affectedRefs ?? []), r.convenience === undefined ? null : Number(r.convenience), r.redoCost ?? null, r.supersedes ?? null, r.overruleEffect ?? null, json(r.actor), s.version, r.now ?? new Date().toISOString()); tx.prepare('UPDATE decision_scopes SET next_number=next_number+1 WHERE scope_id=?').run(s.scopeId); return { entryId, number: s.nextNumber, scopeId: s.scopeId }; }
export function decisionRequestDigest(r: unknown) { const clean = (v: any): any => Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, v]) => v !== undefined && !['requestId', 'now', 'session'].includes(k)).map(([k, v]) => [k, clean(v)])) : v; return evidenceDigest(clean(r)); }
export function addDecisionEntry(tx: StoreDatabase, r: DecisionEntryRequest, afterFinding?: (index: number) => void, configuredStops?: () => string[]) {
    r = {...r, now: r.now ?? new Date().toISOString()}; const result = runCompositeWrite(tx, { projectId: r.projectId, operation: r.kind === 'overrule' ? 'decision.overrule' : 'decision.log.add', requestId: r.requestId, requestDigest: decisionRequestDigest(r), checkShape: () => { if (!r.subject || /[\r\n]/.test(r.subject) || (r.background?.length ?? 0) > 600 || (r.convenience && !r.redoCost))
        refuse('not-delegated', 'Invalid entry shape.'); }, write: db => { checkDecisionEntryShape(r); if(r.kind==='overrule'&&!r.work)r.work=scopeTarget(db,readDecisionScope(db,r.scopeId)); checkDecisionEntry(db, configuredStops ? {...r, stopSet: {...r.stopSet, mandatory: [...r.stopSet.mandatory, ...configuredStops()]}} : r); if (r.kind === 'overrule') {
        if(/^DL-[1-9][0-9]*$/.test(r.supersedes??'')){const old=db.prepare('SELECT entry_id FROM decision_log_entries WHERE scope_id=? AND number=?').get(r.scopeId,Number(r.supersedes!.slice(3))) as {entry_id:string}|undefined;if(!old)refuse('scope-target-mismatch','The original entry is not in this scope.');r.supersedes=old!.entry_id;}
        if (r.basis !== 'owner' || !r.overruleEffect || !r.supersedes)
            refuse('not-delegated', 'An overrule needs owner authority, effect and an entry.');
        const old = db.prepare('SELECT * FROM decision_log_entries WHERE scope_id=? AND entry_id=?').get(r.scopeId, r.supersedes!);
        if (!old)
            refuse('scope-target-mismatch', 'The original entry is not in this scope.');
        const winner = db.prepare("SELECT * FROM decision_log_entries WHERE kind='overrule' AND supersedes=?").get(r.supersedes!);
        if (winner)
            refuse('already-overruled', 'Show the winning overrule.', winner);
    } const entry = appendDecisionEntry(db, r); let findingIndex=0; if (r.overruleEffect === 'rework-needed')
        for (const unit of r.affects ?? []) {
            const key = coordinate(db, r.projectId, unit);
            const row = db.prepare('SELECT source_path,store_id FROM work_units WHERE project_id=? AND coordinate=?').get(r.projectId, key) as {
                source_path: string;store_id:string;
            } | undefined;
            if (!row)
                refuse('scope-target-mismatch', 'Affected unit does not exist.');
            insertEvidenceEvent(db, { projectId: r.projectId, eventId: entry.entryId + ':' + createHash('sha256').update(key).digest('hex').slice(0, 12), unitKey: row!.store_id, waveSlug: '', phasePath: row!.source_path, kind: 'review', payload: { findings: [{ findingId: 'overrule-' + entry.entryId, severity: 'rework-needed', summary: r.subject }] }, schema: 'typed', origin: 'recorded', recordedAt: r.now ?? new Date().toISOString() });
                    afterFinding?.(findingIndex++);
        }
        const effect = r.overruleEffect;
        const targets = [...(r.affects ?? []), ...(r.documents ?? [])];
        const line = effect === 'rework-needed'
            ? `DL-${entry.number} saved. Rework needed for ${targets.join(', ') || r.subject}. Apply the new choice and verify the repair. Nothing was rolled back.`
            : `DL-${entry.number} saved. ${r.pick ?? r.subject} (${effect}).`;
        return { ...entry, documents: r.documents ?? [], ...(r.kind === 'overrule' ? { line, affects: r.affects ?? [] } : {}) }; } }); if (result.status === 'already-recorded') {
    const s = readDecisionScope(tx, r.scopeId);
    const state = effectiveDecisionScopeStatus(tx, s, r.now);
    return { ...result, historical: true, line: `Historical receipt; current scope is ${state.status}, version ${s.version}. This receipt authorizes no new choice or action.` };
} return result; }
export function recordScopeEndConditions(tx: StoreDatabase, closingUnit: {
    projectId: string;
    coordinate: string;
    storeId?: string;
}, now = new Date().toISOString()) { const target = coordinate(tx, closingUnit.projectId, closingUnit.coordinate); for (const s of listDecisionScopes(tx, closingUnit.projectId)) {
    if (s.status === 'active' && s.target.kind === 'coordinate' && target === scopeTarget(tx,s).coordinate)
        tx.prepare("INSERT INTO decision_scope_end_conditions VALUES (?,?,'target-closed',?,'putWorkUnit',?) ON CONFLICT DO NOTHING").run(s.projectId, s.scopeId, resolveEvidenceSubject(tx,s.projectId,closingUnit.storeId??target), now);
} }
function decisionReplay<T extends {scopeId:string}>(tx:StoreDatabase,receipt:{status:'recorded'|'already-recorded';result:T}) {if(receipt.status==='recorded')return receipt;const scope=readDecisionScope(tx,receipt.result.scopeId);return {...receipt,historical:true,line:`Historical receipt; current scope is ${effectiveDecisionScopeStatus(tx,scope).status}, version ${scope.version}. This receipt authorizes no new choice or action.`};}
export interface StartDecisionScopeRequest {
    projectId: string;
    requestId: string;
    name: string;
    target: DecisionTarget;
    delegation: string[];
    alsoStop: string[];
    mode: DecisionScope['mode'];
    end: DecisionEnd[];
    source: DecisionScope['source'];
    ownerLabel: string;
    now?: string;
}
function checkEnd(target: DecisionTarget, end: DecisionEnd[]) { if (!end.length || !end.some(e => e.kind === 'expires-at' && !!e.value && Number.isFinite(Date.parse(e.value))) && target.kind === 'named-work')
    refuse('scope-end-missing', 'Name an end the Store can check.'); }
export function startDecisionScope(tx: StoreDatabase, r: StartDecisionScopeRequest) {
    r = {...r, now: r.now ?? new Date().toISOString()}; return decisionReplay(tx,runCompositeWrite(tx, { projectId: r.projectId, operation: 'decision.scope.start', requestId: r.requestId, requestDigest: decisionRequestDigest(r), checkShape: () => { checkEnd(r.target, r.end); if (r.source.summary.length > 240)
        refuse('not-delegated', 'Use a source summary of at most 240 characters.'); }, write: db => { const target = normalizeDecisionTarget(db, r.projectId, r.target); for (const s of listDecisionScopes(db, r.projectId))
        if (json(scopeTarget(db,s)) === json(target) && effectiveDecisionScopeStatus(db, s, r.now).status === 'active')
            refuse('scope-exists', 'Change the existing scope instead.', { scopeId: s.scopeId }); const overlap = listDecisionScopes(db, r.projectId).some(s => s.target.kind !== target.kind && effectiveDecisionScopeStatus(db, s, r.now).status === 'active'); const held=target.kind==='coordinate'?db.prepare('SELECT store_id FROM work_units WHERE project_id=? AND coordinate=?').get(r.projectId,target.coordinate!) as {store_id:string}|undefined:undefined; const canonicalKey=held?'coordinate:'+held.store_id:decisionTargetKey(target); const scopeId = 'ds-' + randomUUID(); db.prepare("INSERT INTO decision_scopes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'active',NULL,NULL,NULL,1,1,?)").run(scopeId, r.projectId, r.name, target.kind, json(target), canonicalKey, json(r.delegation), json(r.alsoStop), r.mode, json(r.end), json(r.source), r.ownerLabel, r.now ?? new Date().toISOString()); const s = readDecisionScope(db, scopeId); const state = effectiveDecisionScopeStatus(db, s, r.now); if (state.condition === 'target-closed')
        db.prepare("INSERT INTO decision_scope_end_conditions VALUES (?,?,'target-closed',?,'decision.scope.start',?)").run(r.projectId, scopeId, target.coordinate!, r.now ?? new Date().toISOString()); appendDecisionEntry(db, { projectId: r.projectId, scopeId, requestId: r.requestId, expectedVersion: 1, basis: 'owner', kind: 'scope-start', subject: r.name, work: target, actor: { kind: 'owner', label: r.ownerLabel }, now: r.now }); return { scopeId, version: 1, state, line: `${r.mode} for ${r.name} until ${r.end.map(e => e.kind === 'target-closed' ? 'the target closes' : e.kind === 'run-ended' ? 'the run ends' : e.value).join(' or ')}. ${r.delegation.length ? `I settle ${r.delegation.join(', ')}.` : 'No choices are delegated.'} I still stop for ${[...r.alsoStop, 'mandatory stops'].join(', ')}.${state.status === 'ended' ? ' This scope delegates nothing.' : ''}${overlap ? ' Where this overlaps another scope, I settle only choices that every governing scope delegates.' : ''}` }; } })); }
// Transfer the original receipt's rework targets into the human report. The
// entry itself stores the effect and the pick, but not the document list.
export function reworkTargets(tx:StoreDatabase, entry: Record<string, unknown>): string[] {
    if (entry.overrule_effect !== 'rework-needed') return [];
    const row = tx.prepare("SELECT result FROM store_request_receipts WHERE operation='decision.overrule' AND project_id=? AND request_id=?").get(entry.project_id as string, entry.request_id as string) as {result:string}|undefined;
    if (!row) return [];
    const receipt = JSON.parse(row.result);
    return [...(receipt.affects ?? []), ...(receipt.documents ?? [])];
}
function endReport(tx:StoreDatabase, scope:DecisionScope, entries: Record<string, unknown>[], revoked:boolean) {
    const replacements = new Map(entries.filter(e => e.supersedes).map(e => [e.supersedes, e.number]));
    const log: string[] = [], convenience: string[] = [];
    for (const e of entries) {
        if (!['agent-decision','owner-answer','overrule'].includes(String(e.kind))) continue;
        const detail = [`DL-${e.number} — ${e.subject}`, e.pick && `Pick: ${e.pick}`, e.background && `Background: ${e.background}`, e.option_not_picked && `Option not picked: ${e.option_not_picked}`, e.reason && `Reason: ${e.reason}`].filter(Boolean);
        if (e.overrule_effect === 'rework-needed') detail.push(`Rework needed: ${reworkTargets(tx,e).join(', ') || e.subject}`);
        else if (e.overrule_effect) detail.push(`Effect: ${e.overrule_effect}`);
        detail.push(replacements.has(e.entry_id) ? `Superseded by DL-${replacements.get(e.entry_id)}.` : `Reverse with an overrule of DL-${e.number}.`);
        log.push(detail.join(' · '));
        if (e.convenience) convenience.push(`DL-${e.number} — redo cost: ${e.redo_cost}`);
    }
    return [revoked ? 'Delegation revoked.' : 'Scope ended.', scope.name, 'Needs your decision', 'Check for pending stops outside this log.', 'Done, reversible', ...log, ...(log.length ? [] : ['No choices logged.']), ...(convenience.length ? ['Convenience picks', ...convenience] : [])];
}
export function changeDecisionScope(tx: StoreDatabase, r: {
    projectId: string;
    scopeId: string;
    requestId: string;
    expectedVersion: number;
    action: 'change' | 'end' | 'revoke';
    reason: string;
    delegation?: string[];
    alsoStop?: string[];
    mode?: DecisionScope['mode'];
    end?: DecisionEnd[];
    actor: string;
    now?: string;
}) { return decisionReplay(tx,runCompositeWrite(tx, { projectId: r.projectId, operation: 'decision.scope.' + r.action, requestId: r.requestId, requestDigest: decisionRequestDigest(r), write: db => { const s = readDecisionScope(db, r.scopeId); const state = effectiveDecisionScopeStatus(db, s, r.now); if (s.projectId !== r.projectId)
        refuse('scope-project-mismatch', 'The scope belongs to another project.'); if (s.version !== r.expectedVersion)
        refuse('scope-changed', `Scope ${s.name} is now at version ${s.version}. Run make-docs decision scope show and check the current authority before retrying.`, { version: s.version }); if (s.status === 'revoked')
        refuse('scope-revoked', 'This scope is revoked.'); if ((r.action === 'change' && state.status !== 'active') || (r.action === 'end' && s.status === 'ended'))
        refuse('scope-ended', 'This scope is ended.'); checkEnd(s.target, r.end ?? s.end); db.prepare('UPDATE decision_scopes SET delegation_json=?,also_stop_json=?,mode=?,end_json=?,status=?,status_reason=?,status_actor=?,status_at=?,version=version+1 WHERE scope_id=?').run(json(r.delegation ?? s.delegation), json(r.alsoStop ?? s.alsoStop), r.mode ?? s.mode, json(r.end ?? s.end), r.action === 'change' ? 'active' : r.action === 'revoke' ? 'revoked' : 'ended', r.action === 'end' && state.reason === 'end-condition' ? 'end-condition' : r.reason, r.actor, r.now ?? new Date().toISOString(), s.scopeId); appendDecisionEntry(db, { projectId: r.projectId, scopeId: s.scopeId, requestId: r.requestId, expectedVersion: s.version + 1, basis: 'owner', kind: r.action === 'change' ? 'scope-change' : 'scope-end', subject: r.reason, background: r.reason.slice(0,600), pick: json({delegation:r.delegation??s.delegation,alsoStop:r.alsoStop??s.alsoStop,mode:r.mode??s.mode,end:r.end??s.end,condition:state.condition??null}), optionNotPicked:json({delegation:s.delegation,alsoStop:s.alsoStop,mode:s.mode,end:s.end}), reason:r.action==='end'&&state.reason==='end-condition'?'end-condition: '+state.condition:r.reason, work: s.target, actor: { kind: 'owner', label: r.actor }, now: r.now }); const entries = db.prepare("SELECT * FROM decision_log_entries WHERE scope_id=? ORDER BY number").all(s.scopeId).map(row=>({...row}));
        return { scopeId: s.scopeId, version: s.version + 1, entries, ...(r.action === 'change' ? {} : { report: endReport(db, s, entries, r.action === 'revoke') }) }; } })); }
export function listDecisionEntries(tx: StoreDatabase, scopeId: string, before = Number.MAX_SAFE_INTEGER) { effectiveDecisionScopeStatus(tx, readDecisionScope(tx, scopeId)); return tx.prepare('SELECT * FROM decision_log_entries WHERE scope_id=? AND number<? ORDER BY number DESC LIMIT 50').all(scopeId, before).reverse().map(row => ({ ...row })); }

/** Target containment for resume display only; effective status is checked separately. */
export function decisionScopeCovers(tx: StoreDatabase, scope: DecisionScope, work: DecisionWork): boolean { return covers(scopeTarget(tx, scope), normalizeWork(tx,scope.projectId,work)); }
