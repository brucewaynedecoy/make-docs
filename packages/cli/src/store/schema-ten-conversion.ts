import path from 'node:path';
import { coordinateForPath } from '../operations/work';
import { resolveEvidenceSubject } from './composite-write';
import { createHash } from 'node:crypto';
import type { StoreDatabase } from './database';
import { canonicalEvidenceJson } from './evidence-identity';
import { insertEvidenceEvent, RESERVED_EVIDENCE_KINDS } from './evidence-events';
import type { JsonValue } from '../operations/types';
export const SCHEMA_TEN_MINIMUM_VERSION='2.2.0';
const hash=(parts:unknown)=>createHash('sha256').update(canonicalEvidenceJson(parts)).digest('hex');
export const legacyEvidenceEventId = (projectId:string,wave:string,phase:string,kind:string):string => `legacy:${hash([projectId,wave,phase,kind]).slice(0,32)}`;
const targetIdentity=(projectId:string,wave:string,phase:string)=>canonicalEvidenceJson([projectId,wave,phase]);
const fallbackTargetKey=(phase:string)=>`legacy-target:${createHash('sha256').update(path.posix.normalize(phase.replaceAll('\\','/')),'utf8').digest('hex')}`;
function coordinateKey(wave:string,phase:string,repoRoot?:string|null):string|null {
  // A relative identity is never interpreted in the process's working directory.
  if(!repoRoot) return null;
  try {
    const c=coordinateForPath(path.resolve(repoRoot,phase));
    return c.w!==null && c.r!==null && c.p!==null ? `${wave}#W${c.w} R${c.r} P${c.p}` : null;
  } catch { return null; }
}
function heldTargetKey(db:StoreDatabase,projectId:string,wave:string,phase:string):string|null {
  const unit=db.prepare("SELECT coordinate,store_id FROM work_units WHERE project_id=? AND source_path=? AND kind='phase'").get(projectId,phase) as {coordinate:string|null;store_id:string}|undefined;
  return unit ? unit.coordinate ? `${wave}#${unit.coordinate}` : unit.store_id : null;
}
function existingTargetKey(db:StoreDatabase,projectId:string,wave:string,phase:string):string|null {
  const event=db.prepare(`SELECT unit_key FROM work_evidence_events WHERE project_id=? AND wave_slug=? AND phase_path=? AND (target_coordinate IS NULL OR (target_coordinate NOT LIKE '% T%' AND target_coordinate NOT LIKE '% S%')) ORDER BY seq LIMIT 1`).get(projectId,wave,phase) as {unit_key:string}|undefined;
  return event?.unit_key??null;
}
/** Decision log #10: an existing event key always wins over later work-unit identity. */
export function legacyPhaseKey(db:StoreDatabase,projectId:string,wave:string,phase:string,repoRoot?:string|null):string {
  const assigned=existingTargetKey(db,projectId,wave,phase)??heldTargetKey(db,projectId,wave,phase);
  if(assigned) return assigned;
  const candidate=coordinateKey(wave,phase,repoRoot);
  if(candidate) {
    const targets=db.prepare(`SELECT phase_path FROM work_evidence WHERE project_id=? AND wave_slug=? UNION SELECT phase_path FROM work_evidence_events WHERE project_id=? AND wave_slug=? UNION SELECT source_path AS phase_path FROM work_units WHERE project_id=? AND kind='phase' AND source_path IS NOT NULL`).all(projectId,wave,projectId,wave,projectId) as {phase_path:string}[];
    if(!targets.some(r=>r.phase_path!==phase && (existingTargetKey(db,projectId,wave,r.phase_path)??heldTargetKey(db,projectId,wave,r.phase_path)??coordinateKey(wave,r.phase_path,repoRoot))===candidate)) return candidate;
  }
  return fallbackTargetKey(phase);
}
type LegacyEvidenceRow={project_id:string;wave_slug:string;phase_path:string;evidence_kind:string;payload:string;repo_root:string|null;recorded_at:string};
/** Freeze all coordinate observations and collision decisions before inserting any baseline. */
function migrationTargetKeys(db:StoreDatabase,rows:LegacyEvidenceRow[]):Map<string,string> {
  const targets=new Map<string,{project:string;wave:string;phase:string;roots:string[];held:string|null;candidate:string|null}>();
  for(const r of rows) {
    const id=targetIdentity(r.project_id,r.wave_slug,r.phase_path);
    const target=targets.get(id)??{project:r.project_id,wave:r.wave_slug,phase:r.phase_path,roots:[],held:null,candidate:null};
    if(r.repo_root) target.roots.push(r.repo_root);
    targets.set(id,target);
  }
  for(const target of targets.values()) {
    target.held=heldTargetKey(db,target.project,target.wave,target.phase);
    target.candidate=target.held??coordinateKey(target.wave,target.phase,target.roots.sort()[0]);
  }
  const held=db.prepare("SELECT project_id,source_path,coordinate,store_id FROM work_units WHERE kind='phase'").all() as {project_id:string;source_path:string|null;coordinate:string|null;store_id:string}[];
  const result=new Map<string,string>();
  for(const [id,target] of targets) {
    const collision=target.candidate && ([...targets.values()].some(other=>other!==target && other.project===target.project && other.wave===target.wave && other.candidate===target.candidate) || held.some(other=>other.project_id===target.project && other.source_path!==target.phase && (other.coordinate?`${target.wave}#${other.coordinate}`:other.store_id)===target.candidate));
    result.set(id,target.held??(target.candidate && !collision ? target.candidate : fallbackTargetKey(target.phase)));
  }
  return result;
}
export interface SchemaTenSummary { rowsConverted:number; legacySubjects:number; atLimit:Array<{unit:string;subjectId:string;rounds:number}>; message:string }
export function convertSchemaTenRows(db:StoreDatabase):SchemaTenSummary {
  const rows=db.prepare('SELECT * FROM work_evidence ORDER BY rowid').all() as LegacyEvidenceRow[];
  const targetKeys=migrationTargetKeys(db,rows);
  for (const r of rows) {
    const key=targetKeys.get(targetIdentity(r.project_id,r.wave_slug,r.phase_path))!;
    const unit=db.prepare("SELECT store_id FROM work_units WHERE project_id=? AND source_path=? AND kind='phase'").get(r.project_id,r.phase_path) as {store_id:string}|undefined;
    if(unit && key!==unit.store_id) db.prepare("INSERT INTO work_evidence_unit_aliases VALUES (?,?,?,'promoted',?) ON CONFLICT DO NOTHING").run(r.project_id,key,unit.store_id,new Date().toISOString());
    insertEvidenceEvent(db,{projectId:r.project_id,eventId:legacyEvidenceEventId(r.project_id,r.wave_slug,r.phase_path,r.evidence_kind),unitKey:key,waveSlug:r.wave_slug,phasePath:r.phase_path,targetCoordinate:key.split('#')[1],kind:r.evidence_kind,payload:JSON.parse(r.payload) as JsonValue,schema:RESERVED_EVIDENCE_KINDS.includes(r.evidence_kind)?'legacy-untyped':'free-form',origin:'legacy-baseline',legacyRepoRoot:r.repo_root,recordedAt:r.recorded_at});
  }
  const subjects=db.prepare(`SELECT a.*,p.plan_json FROM factory_assignments a JOIN factory_workflow_plans p ON p.project_id=a.project_id AND p.workflow_name=a.workflow_name AND p.revision=a.plan_revision WHERE a.status NOT IN ('accepted','failed','cancelled') AND a.round_count>0 ORDER BY a.rowid`).all() as Array<Record<string,unknown>>;
  const atLimit:SchemaTenSummary['atLimit']=[];
  for (const a of subjects) {
    const subjectId=`cs-legacy-${hash([a.project_id,a.unit_store_id,a.role,a.part_label]).slice(0,24)}`;
    const plan=JSON.parse(String(a.plan_json)) as {definition?:{roundLimit?:number}};
    const rounds=Number(a.round_count),limit=plan.definition?.roundLimit??3;
    const now=String(a.checked_at),status=rounds>=limit?'limit-reached':'open';
    db.prepare('INSERT INTO factory_correction_subjects VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(subjectId,String(a.project_id),String(a.unit_store_id),null,rounds,'off',null,status,null,now,now,1);
    const unit=db.prepare('SELECT coordinate,source_path FROM work_units WHERE project_id=? AND store_id=?').get(String(a.project_id),String(a.unit_store_id)) as {coordinate:string;source_path:string|null}|undefined;
    insertEvidenceEvent(db,{projectId:String(a.project_id),eventId:`${subjectId}:1`,unitKey:String(a.unit_store_id),waveSlug:'',phasePath:unit?.source_path??'',targetCoordinate:unit?.coordinate??null,kind:'factory-correction-subject',payload:{subjectId,roundsUsed:rounds,status},schema:'free-form',origin:'legacy-baseline',recordedAt:now});
    if(rounds>=limit) atLimit.push({unit:String(a.unit_store_id),subjectId,rounds});
  }
  // Legacy baseline values must equal the old default read, not just its digest.
  for(const r of rows) {
    const current=db.prepare('SELECT projection FROM work_evidence_current WHERE project_id=? AND canonical_key=? AND evidence_kind=?').get(r.project_id,resolveEvidenceSubject(db,r.project_id,targetKeys.get(targetIdentity(r.project_id,r.wave_slug,r.phase_path))!),r.evidence_kind) as {projection:string}|undefined;
    if(!current || canonicalEvidenceJson(JSON.parse(current.projection))!==canonicalEvidenceJson(JSON.parse(r.payload))) throw new Error('Schema 10 default-read equality failed.');
  }
  const count=db.prepare("SELECT count(*) AS n FROM work_evidence_events WHERE origin='legacy-baseline' AND event_id LIKE 'legacy:%'").get() as {n:number};
  if(Number(count.n)!==rows.length) throw new Error('Schema 10 baseline row count differs.');
  return {rowsConverted:rows.length,legacySubjects:subjects.length,atLimit,message:`${rows.length} evidence rows converted; ${subjects.length} legacy correction subjects.${atLimit.length ? ` At or past the limit: ${atLimit.map(s=>`${s.unit} (${s.subjectId}, ${s.rounds} rounds)`).join('; ')}.` : ''} Records that were overwritten before this upgrade cannot be recovered.`};
}
