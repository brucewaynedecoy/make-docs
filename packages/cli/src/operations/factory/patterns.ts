import { readPackageMeta } from '../../utils';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { runCompositeWrite } from '../../store/composite-write';
import type { StoreDatabase } from '../../store/database';
import { factoryCanonicalJson, factoryDigest } from './plan';
import { FactoryWorkflowDefinitionSchema } from './config-block';
import { looksLikeCredential, looksLikeEnvironmentSetting } from './records';

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const dependency = z.object({kind:z.string(),name:z.string(),version:z.string(),digest}).strict();
const definition = FactoryWorkflowDefinitionSchema.refine(v=>v.pattern===undefined,'The shared settings in a saved workflow cannot carry a pin.');
export const PatternManifest = z.object({
  format:z.literal('make-docs.factory-pattern'),formatVersion:z.literal(1),
  patternId:z.string().regex(/^fp-[a-f0-9-]{36}$/),revision:z.number().int().positive(),
  displayName:z.string().min(1).max(120).regex(/^[^\r\n]*$/),description:z.string().max(120).regex(/^[^\r\n]*$/),
  type:z.object({name:z.string(),version:z.number().int().positive(),origin:z.enum(['shipped','custom']),digest}).strict(),
  definition, dependencies:z.array(dependency).max(1024),
  requires:z.object({formatVersion:z.number().int().positive(),moveTableVersion:z.number().int().positive()}).strict(),
}).strict();
export type Manifest = z.infer<typeof PatternManifest>;
const blob = dependency.extend({body:z.string()}).strict();
const envelope = z.object({format:z.literal('make-docs.factory-pattern-export'),formatVersion:z.literal(1),producer:z.object({name:z.string(),version:z.string()}).strict(),manifest:PatternManifest,manifestDigest:digest,blobs:z.array(blob).max(1024),exportDigest:digest}).strict();
export class PatternError extends Error {
  constructor(public code:string, public field:string, public nextStep='Check the source of the saved workflow and export it again.') { super(`${code} at ${field}. ${nextStep}`); }
}
function fail(code:string,field:string,next?:string):never { throw new PatternError(code,field,next); }
export function checkPatternText(value:unknown,field='manifest'):void {
  if(typeof value==='string') { if(/(?:^|\.)(?:digest|manifestDigest|exportDigest)$/.test(field) && /^[a-f0-9]{64}$/.test(value))return; if(looksLikeCredential(value)||looksLikeEnvironmentSetting(value)) fail('never-log-field',field); }
  else if(Array.isArray(value)) value.forEach((v,i)=>checkPatternText(v,`${field}.${i}`));
  else if(value && typeof value==='object') for(const [k,v] of Object.entries(value)) { checkPatternText(k,`${field}.key`); checkPatternText(v,`${field}.${k}`); }
}
function strict<T>(schema:z.ZodType<T>,value:unknown):T {
 const r=schema.safeParse(value); if(!r.success) fail('pattern-format-invalid',[...r.error.issues[0]!.path,...((r.error.issues[0] as any).keys??[])].join('.')||'file'); return r.data;
}
export function validatePatternFile(text:string) {
 if(Buffer.byteLength(text)>4194304) fail('pattern-format-invalid','file.size');
 let raw:any; try{raw=JSON.parse(text);}catch{fail('pattern-format-invalid','file');}
 if(raw===null || typeof raw!=='object' || Array.isArray(raw))fail('pattern-format-invalid','file');
 if(raw.formatVersion>1) fail('pattern-format-newer','formatVersion','Use a Make Docs version that reads this export format.');
 const file=strict(envelope,raw);
 const {exportDigest,...rest}=file;
 if(factoryDigest(factoryCanonicalJson(rest as any))!==exportDigest || factoryDigest(factoryCanonicalJson(file.manifest as any))!==file.manifestDigest) fail('pattern-digest-mismatch','manifest');
 for(const b of file.blobs) if(Buffer.byteLength(b.body)>262144 || factoryDigest(b.body)!==b.digest) fail('pattern-digest-mismatch','blobs');
 const used=new Set<string>();
 const visit=(deps:Manifest['dependencies'],seen:Set<string>)=>{for(const d of deps){
  used.add(factoryCanonicalJson(d));
  if(!['type','reference','pattern'].includes(d.kind)) fail('pattern-dependency-unsupported','dependencies.kind');
  const b=file.blobs.find(b=>b.digest===d.digest&&b.kind===d.kind&&b.name===d.name&&b.version===d.version); if(!b) fail('pattern-dependency-missing','dependencies');
  if(d.kind==='pattern'){if(seen.has(d.digest)) fail('pattern-dependency-cycle','dependencies'); let nested:Manifest;try{nested=strict(PatternManifest,JSON.parse(b.body));}catch(e){if(e instanceof PatternError)throw e;fail('pattern-format-invalid','blobs.pattern');} if(seen.has(nested.patternId))fail('pattern-dependency-cycle','dependencies');visit([{kind:'type',name:nested.type.name,version:String(nested.type.version),digest:nested.type.digest},...nested.dependencies],new Set([...seen,d.digest,nested.patternId]));}
 }};
 visit([{kind:'type',name:file.manifest.type.name,version:String(file.manifest.type.version),digest:file.manifest.type.digest},...file.manifest.dependencies],new Set([file.manifest.patternId]));
 for(const [index,{body,...identity}] of file.blobs.entries())if(!used.has(factoryCanonicalJson(identity)))fail('pattern-format-invalid',`blobs.${index}`);
 checkPatternText(file.manifest);checkPatternText(file.producer,'producer');for(const b of file.blobs){checkPatternText({kind:b.kind,name:b.name,version:b.version},'blob');if(b.kind==='pattern')checkPatternText(JSON.parse(b.body),'blob.pattern');else checkPatternText(b.body,'blob.body');}
 return file;
}
export function readPattern(db:StoreDatabase,selector:string,revision?:number):{manifest:Manifest;digest:string} {
 if(revision!==undefined && (!Number.isSafeInteger(revision)||revision<1))fail('pattern-format-invalid','revision','Name an explicit positive revision of the saved workflow.');
 const row=db.prepare(`SELECT r.manifest,r.manifest_digest FROM factory_pattern_revisions r JOIN factory_patterns p USING(pattern_id) WHERE (p.pattern_id=? OR p.display_name_key=?) ${revision?'AND r.revision=?':''} ORDER BY r.revision DESC LIMIT 1`).get(...(revision?[selector,selector.normalize('NFC').toLowerCase(),revision]:[selector,selector.normalize('NFC').toLowerCase()])) as any;
 if(!row) fail('pattern-missing','pattern','Import it with make-docs factory pattern import <file>.');
 return {manifest:JSON.parse(row.manifest),digest:row.manifest_digest};
}
export function importPattern(db:StoreDatabase,text:string,name?:string) {
 const file=validatePatternFile(text); if(name!==undefined){strict(z.string().min(1).max(120).regex(/^[^\r\n]*$/),name);checkPatternText(name,'name');}
 const m=file.manifest;
 const nameNotice=()=>{const known=db.prepare('SELECT display_name FROM factory_patterns WHERE pattern_id=?').get(m.patternId) as {display_name:string}|undefined;return known&&known.display_name!==m.displayName?{exportedName:m.displayName,displayName:known.display_name}:{};};
 const displayName=name??m.displayName; const key=displayName.normalize('NFC').toLowerCase();
 // An exact repeated import writes no receipt or pattern row. Recheck its
 // immutable revision under the writer transaction before returning a no-op.
 const same=db.prepare('SELECT manifest_digest FROM factory_pattern_revisions WHERE pattern_id=? AND revision=?').get(m.patternId,m.revision) as {manifest_digest:string}|undefined;
 if(same?.manifest_digest===file.manifestDigest){
   db.exec('BEGIN IMMEDIATE');try{const current=db.prepare('SELECT manifest_digest FROM factory_pattern_revisions WHERE pattern_id=? AND revision=?').get(m.patternId,m.revision) as {manifest_digest:string}|undefined;
   db.exec('COMMIT');if(current?.manifest_digest===file.manifestDigest)return {result:'already-present',patternId:m.patternId,revision:m.revision,...nameNotice()};
   }catch(error){db.exec('ROLLBACK');throw error;}
 }
 const outcome=runCompositeWrite(db,{projectId:'factory-patterns',operation:'factory.pattern.import',requestId:randomUUID(),requestDigest:'sha256:'+factoryDigest(text+(name??'')),write:()=>{
 const existing=db.prepare('SELECT manifest_digest FROM factory_pattern_revisions WHERE pattern_id=? AND revision=?').get(m.patternId,m.revision) as any;
 if(existing){if(existing.manifest_digest!==file.manifestDigest)fail('pattern-revision-conflict','manifestDigest',`Stored digest ${existing.manifest_digest}; incoming digest ${file.manifestDigest}. Export a new revision instead.`);return {result:'already-present',patternId:m.patternId,revision:m.revision,...nameNotice()};}
 const clash=db.prepare('SELECT pattern_id FROM factory_patterns WHERE display_name_key=?').get(key) as any;
 if(clash && clash.pattern_id!==m.patternId)fail('pattern-name-clash','displayName','Retry make-docs factory pattern import <file> --name <new-name>.');
 db.prepare('INSERT OR IGNORE INTO factory_patterns VALUES (?,?,?,?,?)').run(m.patternId,displayName,key,new Date().toISOString(),1);
 for(const b of file.blobs) db.prepare('INSERT OR IGNORE INTO factory_pattern_blobs VALUES (?,?,?,?,?,?)').run(b.digest,b.kind,b.name,b.version,Buffer.byteLength(b.body),b.body);
 db.prepare('INSERT INTO factory_pattern_revisions VALUES (?,?,?,?,?,?,?)').run(m.patternId,m.revision,file.manifestDigest,factoryCanonicalJson(m as any),m.displayName,m.description,new Date().toISOString());
 retainPatternRevisions(db,m.patternId);
 return {result:'imported',patternId:m.patternId,revision:m.revision,...nameNotice()};
 }});return outcome.status==='already-recorded'?{...outcome.result,result:'already-present'}:outcome.result;
}
export function patternFile(db:StoreDatabase,selector:string,revision?:number) {
 const saved=readPattern(db,selector,revision);const needed=new Map<string,{kind:string;name:string;version:string;digest:string}>();
 const collect=(m:Manifest)=>{for(const d of [{digest:m.type.digest,kind:'type',name:m.type.name,version:String(m.type.version)},...m.dependencies]){const key=factoryCanonicalJson(d);if(needed.has(key))continue;needed.set(key,d);const row=db.prepare('SELECT body FROM factory_pattern_blobs WHERE digest=?').get(d.digest) as {body:string}|undefined;if(!row)fail('pattern-dependency-missing','blobs');if(d.kind==='pattern')collect(JSON.parse(row.body));}};collect(saved.manifest);
 const blobs=[...needed.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,d])=>{const row=db.prepare('SELECT body FROM factory_pattern_blobs WHERE digest=?').get(d.digest) as {body:string};return {...d,body:row.body};});

 const rest={format:'make-docs.factory-pattern-export',formatVersion:1,producer:readPackageMeta(),manifest:saved.manifest,manifestDigest:saved.digest,blobs};
 const text=factoryCanonicalJson({...rest,exportDigest:factoryDigest(factoryCanonicalJson(rest as any))} as any);validatePatternFile(text);return text;
}
export function savePattern(db:StoreDatabase,input:{name:string;description?:string;definition:unknown;type:{name:string;version:number;origin:'shipped'|'custom';body:string};references?:{kind:string;name:string;version:string;digest:string;body:string}[]}){
 const old=db.prepare('SELECT pattern_id FROM factory_patterns WHERE display_name_key=?').get(input.name.normalize('NFC').toLowerCase()) as any;
 const id=old?.pattern_id??`fp-${randomUUID()}`;const last=db.prepare('SELECT MAX(revision) n FROM factory_pattern_revisions WHERE pattern_id=?').get(id) as any;
 const {body,...type}=input.type;const d=factoryDigest(body);
 const m=strict(PatternManifest,{format:'make-docs.factory-pattern',formatVersion:1,patternId:id,revision:(last?.n??0)+1,displayName:input.name,description:input.description??'',type:{...type,digest:d},definition:input.definition,dependencies:[{kind:'type',name:type.name,version:String(type.version),digest:d},...(input.references??[]).map(({body,...ref})=>ref)],requires:{formatVersion:1,moveTableVersion:1}});
 if(last?.n){const latest=readPattern(db,id,last.n);if(factoryCanonicalJson({...m,revision:last.n})===factoryCanonicalJson(latest.manifest))m.revision=last.n;}
 const rest={format:'make-docs.factory-pattern-export',formatVersion:1,producer:readPackageMeta(),manifest:m,manifestDigest:factoryDigest(factoryCanonicalJson(m as any)),blobs:[{kind:'type',name:type.name,version:String(type.version),digest:d,body},...(input.references??[])]};
 return importPattern(db,factoryCanonicalJson({...rest,exportDigest:factoryDigest(factoryCanonicalJson(rest as any))} as any));
}
export function exportPattern(db:StoreDatabase,selector:string,revision:number|undefined,out:string){try{writeFileSync(out,patternFile(db,selector,revision),{flag:'wx',encoding:'utf8'});}catch(error){if((error as NodeJS.ErrnoException).code==='EEXIST')fail('pattern-export-exists','out','Choose a new file with --out <new-file>.');throw error;}}

/** Review and delete only revisions which no kept plan names. */
export function removePattern(db:StoreDatabase,selector:string,revision?:number,review?:string){
 db.exec('BEGIN IMMEDIATE');try{
 const saved=readPattern(db,selector,revision);const id=saved.manifest.patternId;
 const rows=db.prepare('SELECT revision,manifest_digest FROM factory_pattern_revisions WHERE pattern_id=? ORDER BY revision').all(id) as {revision:number;manifest_digest:string}[];
 const pins=planPins(db,id);
 const pinned=rows.filter(r=>pins.has(r.revision));
 const candidates=rows.filter(r=>(revision===undefined||r.revision===revision)&&!pinned.includes(r));
 const reviewDigest=factoryDigest(factoryCanonicalJson({id,rows,pinned,candidates} as any));
 if(!review){db.exec('COMMIT');return {result:'review',reviewDigest,candidates,pinned};}
 if(review!==reviewDigest)fail('review-mismatch','review','Review the removal again and use its new digest.');
 for(const r of candidates)db.prepare('DELETE FROM factory_pattern_revisions WHERE pattern_id=? AND revision=?').run(id,r.revision);
 if(candidates.length===rows.length)db.prepare('DELETE FROM factory_patterns WHERE pattern_id=?').run(id);
 db.exec('COMMIT');return {result:'removed',removed:candidates.length,pinned};
 }catch(e){db.exec('ROLLBACK');throw e;}
}

function planPins(db:StoreDatabase,id:string):Set<number>{
 const pins=new Set<number>();const walk=(v:any)=>{if(!v||typeof v!=='object')return;if(v.pattern?.id===id)pins.add(v.pattern.revision);for(const child of Object.values(v))walk(child);};
 for(const row of db.prepare('SELECT plan_json FROM factory_workflow_plans').all() as {plan_json:string}[])walk(JSON.parse(row.plan_json));return pins;
}
function retainPatternRevisions(db:StoreDatabase,id:string){
 const pins=planPins(db,id);const rows=db.prepare('SELECT revision FROM factory_pattern_revisions WHERE pattern_id=? ORDER BY revision DESC').all(id) as {revision:number}[];
 for(const row of rows.slice(10))if(!pins.has(row.revision))db.prepare('DELETE FROM factory_pattern_revisions WHERE pattern_id=? AND revision=?').run(id,row.revision);
}
