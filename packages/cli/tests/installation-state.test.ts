import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync, renameSync, symlinkSync, chmodSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { acquireStoreAccess, CURRENT_STORE_SCHEMA_VERSION, formatStoreIssue, makeStoreIssue, openStoreDatabase, recoverDeadStoreAccessSessions, StoreUnavailableError } from '../src/store/database';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { withInstallationOperation, withInstallationDatabase, sealInstallationOperation, preparePlannedFileChange, recordPlannedFileChange, readInstallationStatus, recoverInstallationOperation, readDeclarativeProjectId, readMigrationState, recordMigrationState, acquireInstallationLock, releaseInstallationLock, getInstallationCheckoutId, canonicalInstallationPath } from '../src/store/installation-state';
import { serializeOperationError } from '../src/operations/context';
import * as platformModule from '../src/platform';

const { platform } = platformModule;
let temp:string, project:string, store:string;
beforeEach(()=>{temp=mkdtempSync(path.join(os.tmpdir(),'make-docs-installation-'));project=path.join(temp,'project');store=path.join(temp,'store');mkdirSync(project);});
afterEach(()=>rmSync(temp,{recursive:true,force:true}));
function operation(fn:()=>void) {return withInstallationOperation(project,'test.change',fn,{storeRoot:store});}
function replace(relative:string,content:string) {recordPlannedFileChange(project,relative,{kind:'file',content},()=>{mkdirSync(path.dirname(path.join(project,relative)),{recursive:true});writeFileSync(path.join(project,relative),content);});}
function pendingId() {const status=readInstallationStatus(project,store);return (status as any).pendingOperation.operation_id as string;}
async function waitUntil(check:()=>boolean, timeoutMs=5000) {const deadline=Date.now()+timeoutMs;while(!check()){if(Date.now()>=deadline)throw new Error('Timed out waiting for child process state.');await new Promise(resolve=>setTimeout(resolve,20));}}

describe('Store-owned installation safety',()=>{
  it('reads absent Store without creating anything',()=>{expect(readInstallationStatus(project,store).status).toBe('unregistered');expect(readMigrationState(project,'receipt','none',store)).toBeNull();expect(existsSync(store)).toBe(false);expect(existsSync(path.join(project,'.make-docs'))).toBe(false);});
  it('rejects a Store inside project or through a symlink before project writes',()=>{const local=path.join(project,'state');expect(()=>withInstallationOperation(project,'test',()=>replace('a','x'),{storeRoot:local})).toThrow(/The Store is inside this folder/);expect(existsSync(local)).toBe(false);const alias=path.join(temp,'alias');symlinkSync(project,alias);expect(()=>withInstallationOperation(project,'test',()=>{}, {storeRoot:path.join(alias,'state')})).toThrow(/The Store is inside this folder/);});
  it('preserves damaged Store bytes and project files',()=>{mkdirSync(store);const db=path.join(store,'store.db');writeFileSync(db,'corrupt bytes');expect(()=>operation(()=>replace('a','x'))).toThrow();expect(readFileSync(db,'utf8')).toBe('corrupt bytes');expect(existsSync(path.join(project,'.make-docs'))).toBe(false);});
  it('saves only payload references and stable identity, no local state/manifest',()=>{operation(()=>replace('note.md','private document body'));const id=readDeclarativeProjectId(project);expect(id).toBeTruthy();expect(existsSync(path.join(project,'.make-docs/state'))).toBe(false);expect(existsSync(path.join(project,'.make-docs/manifest.json'))).toBe(false);withInstallationDatabase(project,db=>{const step=db.prepare("SELECT after_json FROM installation_steps WHERE relative_path='note.md'").get() as any;expect(step.after_json).not.toContain('private document body');expect(step.after_json).toContain('payload');expect(db.prepare('PRAGMA user_version').get()).toEqual({user_version:CURRENT_STORE_SCHEMA_VERSION});},{storeRoot:store,readOnly:true});operation(()=>replace('note.md','updated'));expect(readDeclarativeProjectId(project)).toBe(id);});
  it('preserves config comments and fields',()=>{mkdirSync(path.join(project,'.make-docs'));writeFileSync(path.join(project,'.make-docs/config.yaml'),'# human note\nlabels: {}\n');operation(()=>{});expect(readFileSync(path.join(project,'.make-docs/config.yaml'),'utf8')).toContain('# human note\nlabels: {}');});
  it('holds a failed operation and resumes only its known change',()=>{expect(()=>operation(()=>{replace('note.md','new');sealInstallationOperation(project);throw new Error('injected');})).toThrow('injected');const id=pendingId();expect(()=>operation(()=>replace('other','unsafe'))).toThrow(/recover/);expect(existsSync(path.join(project,'other'))).toBe(false);expect(recoverInstallationOperation(project,id,'resume',true,store).status).toBe('ready');expect(recoverInstallationOperation(project,id,'resume',false,store).status).toBe('completed');expect(readFileSync(path.join(project,'note.md'),'utf8')).toBe('new');});
  it.each([false, true])('reuses a FULL writer through nesting and releases it on exit (throw=%s)', throws => {
    let writer!: DatabaseSync;
    const run = () => operation(() => {
      writer = withInstallationDatabase(project, db => db);
      operation(() => replace('nested.md', 'saved'));
      withInstallationDatabase(project, db => {
        expect(db).toBe(writer);
        expect(db.prepare('PRAGMA synchronous').get()).toEqual({ synchronous: 2 });
        expect(db.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 });
      });
      withInstallationDatabase(project, db => {
        expect(() => db.exec('CREATE TABLE forbidden(id INTEGER)')).toThrow(/readonly/i);
      }, { readOnly: true });
      if (throws) throw new Error('injected exit');
    });
    if (throws) expect(run).toThrow('injected exit');
    else run();
    expect(() => writer.prepare('SELECT 1')).toThrow();
    expect(existsSync(path.join(store, 'store-access.lock'))).toBe(false);
    rmSync(store, { recursive: true });
    operation(() => replace('fresh.md', 'fresh'));
    expect(readInstallationStatus(project, store)).toMatchObject({ storeAvailable: true, pendingOperation: null });
  });

  it.each([false, true])('rolls back and evicts a writer left in a transaction (throw=%s)', throws => {
    operation(() => {
      const writer = withInstallationDatabase(project, db => db);
      const failure = new Error('injected transaction failure');
      const attempt = () => withInstallationDatabase(project, db => {
        expect(db).toBe(writer);
        db.exec("BEGIN IMMEDIATE; INSERT INTO tool_operations VALUES ('uncommitted','self.update','pending',1,'host','{}','today',NULL)");
        if (throws) throw failure;
      });
      expect(attempt).toThrow(throws ? failure : /left an open transaction/);
      expect(writer.isOpen).toBe(false);
      withInstallationDatabase(project, db => {
        expect(db === writer).toBe(false);
        expect(db.isTransaction).toBe(false);
        expect(db.prepare("SELECT 1 FROM tool_operations WHERE operation_id='uncommitted'").get()).toBeUndefined();
      });
      replace('after.md', 'saved');
    });
    withInstallationDatabase(project, db => {
      expect(db.prepare("SELECT applied FROM installation_steps WHERE relative_path='after.md'").get()).toEqual({ applied: 1 });
    }, { storeRoot: store, readOnly: true });
  });

  it.each([true, false])('handles Windows metadata guards across a growing WAL checkpoint (birth time available=%s)', hasBirthTime => {
    operation(() => {});
    const file = path.join(store, 'store.db');
    const windows = platformModule.createPlatformService('win32');
    operation(() => {
      const before = statSync(file);
      const service = vi.spyOn(platformModule, 'platform', 'get').mockReturnValue({
        ...platform,
        captureFileGuard(stats, kind) {
          // Simulate a Windows file number outside JavaScript's safe integer range.
          return windows.captureFileGuard(Object.assign(stats, {
            ino: 2 ** 53, birthtimeMs: hasBirthTime ? stats.birthtimeMs : 0,
          }), kind);
        },
      });
      try {
        const first = withInstallationDatabase(project, db => {
          db.exec(`CREATE TABLE checkpoint_growth AS SELECT zeroblob(1048576) AS data;
                   DROP TABLE checkpoint_growth;
                   PRAGMA wal_checkpoint(TRUNCATE);`);
          return db;
        });
        expect(statSync(file).size).toBeGreaterThan(before.size);
        if (!hasBirthTime) expect(() => first.prepare('SELECT 1')).toThrow();
        const second = withInstallationDatabase(project, db => db);
        expect(second === first).toBe(hasBirthTime);
        if (!hasBirthTime) expect(() => second.prepare('SELECT 1')).toThrow();
      } finally {
        service.mockRestore();
      }
    });
    expect(existsSync(path.join(store, 'store-access.lock'))).toBe(false);
    expect(readInstallationStatus(project, store)).toMatchObject({ storeAvailable: true, pendingOperation: null });
  });

  it.skipIf(process.platform === 'win32')('refuses a replacement database before writing through a stale handle', () => {
    const file = path.join(store, 'store.db');
    expect(() => operation(() => {
      replace('first.md', 'saved');
      renameSync(file, file + '.old');
      writeFileSync(file, 'replacement');
      replace('second.md', 'unsafe');
    })).toThrow(expect.objectContaining({ code: 'store-unavailable' }));
    expect(existsSync(path.join(project, 'second.md'))).toBe(false);
    expect(readFileSync(file, 'utf8')).toBe('replacement');
  });

  it('restores the journal chain and ordinal after a failed link and resumes the sealed fallback', () => {
    operation(() => {});
    expect(() => operation(() => {
      replace('note.md', 'first');
      const link = preparePlannedFileChange(project, 'note.md', { kind: 'symlink', target: 'other.md' }, () => {
        throw new Error('link denied');
      });
      expect(link).toThrow('link denied');
      preparePlannedFileChange(project, 'note.md', { kind: 'file', content: 'fallback' }, () => {});
      sealInstallationOperation(project);
      throw new Error('power loss');
    })).toThrow('power loss');
    const id = pendingId();
    withInstallationDatabase(project, db => {
      const rows = db.prepare('SELECT * FROM installation_steps WHERE operation_id=? ORDER BY ordinal').all(id);
      expect(rows).toMatchObject([
        { ordinal: 1, relative_path: 'note.md', before_json: '{"kind":"missing"}', applied: 1 },
        { ordinal: 2, relative_path: 'note.md', before_json: rows[0].after_json, applied: 0 },
      ]);
    }, { storeRoot: store, readOnly: true });
    expect(recoverInstallationOperation(project, id, 'resume', false, store).status).toBe('completed');
    expect(readFileSync(path.join(project, 'note.md'), 'utf8')).toBe('fallback');
  });

  it('resumes a fully saved multi-step plan from its latest file state',()=>{expect(()=>operation(()=>{
    const first=preparePlannedFileChange(project,'note.md',{kind:'file',content:'first'},()=>writeFileSync(path.join(project,'note.md'),'first'));
    const second=preparePlannedFileChange(project,'note.md',{kind:'file',content:'second'},()=>writeFileSync(path.join(project,'note.md'),'second'));
    const third=preparePlannedFileChange(project,'other.md',{kind:'file',content:'third'},()=>writeFileSync(path.join(project,'other.md'),'third'));
    sealInstallationOperation(project);first();second();throw new Error('power loss');
  })).toThrow();const id=pendingId();expect(recoverInstallationOperation(project,id,'resume',false,store).status).toBe('completed');expect(readFileSync(path.join(project,'other.md'),'utf8')).toBe('third');});
  it('does not claim resume is safe when the complete plan was not recorded',()=>{expect(()=>operation(()=>{replace('note.md','x');throw new Error('fault');})).toThrow();const id=pendingId();expect(recoverInstallationOperation(project,id,'resume',false,store).status).toBe('blocked');const status=readInstallationStatus(project,store);expect(status.status).toBe('recovery-required');expect(status.nextAction).toContain('--rollback --dry-run');expect(status.nextAction).not.toContain('--resume');});
  it('rolls back only affected files and preserves unrelated Store rows',()=>{writeFileSync(path.join(project,'note.md'),'original');expect(()=>operation(()=>{replace('note.md','changed');throw new Error('fault');})).toThrow();const id=pendingId();writeFileSync(path.join(project,'unrelated'),'keep');recordMigrationState(project,'receipt','other',{message:'keep'},store);expect(recoverInstallationOperation(project,id,'rollback',false,store).status).toBe('rolled-back');expect(readFileSync(path.join(project,'note.md'),'utf8')).toBe('original');expect(readFileSync(path.join(project,'unrelated'),'utf8')).toBe('keep');expect(readMigrationState(project,'receipt','other',store)).toEqual({message:'keep'});});
  it('blocks recovery over later user edits',()=>{expect(()=>operation(()=>{replace('note.md','planned');throw new Error('fault');})).toThrow();const id=pendingId();writeFileSync(path.join(project,'note.md'),'later user edit');expect(recoverInstallationOperation(project,id,'rollback',true,store).status).toBe('blocked');expect(()=>recoverInstallationOperation(project,id,'rollback',false,store)).toThrow(/preserves/);expect(readFileSync(path.join(project,'note.md'),'utf8')).toBe('later user edit');});
  it('refuses another checkout operation even when project IDs match',()=>{expect(()=>operation(()=>{replace('note.md','x');throw new Error('fault');})).toThrow();const id=pendingId();const clone=path.join(temp,'clone');mkdirSync(path.join(clone,'.make-docs'),{recursive:true});writeFileSync(path.join(clone,'.make-docs/config.yaml'),readFileSync(path.join(project,'.make-docs/config.yaml')));expect(()=>withInstallationOperation(clone,'clone',()=>{}, {storeRoot:store})).toThrow(/checkout move|separate checkout/i);expect(()=>recoverInstallationOperation(clone,id,'resume',false,store)).toThrow();});
  it('waits for a live writer and then acquires the same checkout',async()=>{const lock=acquireInstallationLock(project,store);const child=spawn(process.execPath,['--import','tsx','--input-type=module','-e',`const [project,store]=process.argv.slice(1);import { acquireInstallationLock,releaseInstallationLock } from './packages/cli/src/store/installation-state.ts'; const lock=acquireInstallationLock(project,store); releaseInstallationLock(lock);`,project,store],{cwd:path.resolve('../..'),stdio:['ignore','pipe','pipe']});const exited=once(child,'exit');let stderr='';child.stderr.on('data',value=>{stderr+=value});try{await new Promise(resolve=>setTimeout(resolve,150));expect(child.exitCode).toBeNull();}finally{releaseInstallationLock(lock);}const [code]=await exited;expect(code,stderr).toBe(0);});
  it('reads Store state while another process holds a checkout writer',async()=>{
    operation(()=>{});const ready=path.join(temp,'reader-ready');const release=path.join(temp,'reader-release');const script=`const [project,store,ready,release]=process.argv.slice(1);import{withInstallationOperation}from'./packages/cli/src/store/installation-state.ts';import{existsSync,writeFileSync}from'node:fs';const wait=new Int32Array(new SharedArrayBuffer(4));withInstallationOperation(project,'held-writer',()=>{writeFileSync(ready,'ready');while(!existsSync(release))Atomics.wait(wait,0,0,20);},{storeRoot:store});`;const child=spawn(process.execPath,['--import','tsx','--input-type=module','-e',script,project,store,ready,release],{cwd:path.resolve('../..'),stdio:['ignore','pipe','pipe']});const exited=once(child,'exit');let stderr='';child.stderr.on('data',value=>{stderr+=value});try{await waitUntil(()=>existsSync(ready));const status=readInstallationStatus(project,store);expect(status.status).toBe('writer-active');expect(status.storeAvailable).toBe(true);}finally{writeFileSync(release,'go');}const [code]=await exited;expect(code,stderr).toBe(0);
  });
  it('runs managed operations for separate checkouts at the same time',async()=>{
    const second=path.join(temp,'second');mkdirSync(second);const release=path.join(temp,'release');
    const ready=[path.join(temp,'ready-a'),path.join(temp,'ready-b')];const roots=[project,second];
    const children=roots.map((root,index)=>{const script=`const [root,store,ready,release]=process.argv.slice(1);import {withInstallationOperation,recordPlannedFileChange} from './packages/cli/src/store/installation-state.ts';import{existsSync,writeFileSync}from'node:fs';import path from'node:path';const resultFile=path.join(root,'result.txt');const wait=new Int32Array(new SharedArrayBuffer(4));withInstallationOperation(root,'concurrent',()=>{recordPlannedFileChange(root,'result.txt',{kind:'file',content:'done'},()=>writeFileSync(resultFile,'done'));writeFileSync(ready,'ready');while(!existsSync(release))Atomics.wait(wait,0,0,20);},{storeRoot:store});`;return spawn(process.execPath,['--import','tsx','--input-type=module','-e',script,root,store,ready[index],release],{cwd:path.resolve('../..'),stdio:['ignore','pipe','pipe']});});
    const stderr=['',''];const exits=children.map(child=>once(child,'exit'));children.forEach((child,index)=>child.stderr.on('data',value=>{stderr[index]+=value}));
    try{try{await waitUntil(()=>ready.every(file=>existsSync(file)),10_000);}catch(error){const state=existsSync(store)?readdirSync(store).map(name=>{const target=path.join(store,name);return statSync(target).isDirectory()?`${name}/[${readdirSync(target).map(entry=>`${entry}:${readFileSync(path.join(target,entry),'utf8')}`).join(',')}]`:name.endsWith('.lock')?`${name}:${readFileSync(target,'utf8')}`:name;}).join('\n'):'Store absent';throw new Error(`${String(error)}\nStore: ${store}\n${state}\nchild-a ${children[0].pid}:\n${stderr[0]}\nchild-b ${children[1].pid}:\n${stderr[1]}`);}writeFileSync(release,'go');const results=await Promise.all(exits);results.forEach(([code],index)=>expect(code,stderr[index]).toBe(0));expect(readFileSync(path.join(project,'result.txt'),'utf8')).toBe('done');expect(readFileSync(path.join(second,'result.txt'),'utf8')).toBe('done');}
    finally{writeFileSync(release,'go');for(const child of children)if(child.exitCode===null)child.kill('SIGKILL');}
  },20_000);
  it('keeps shared Store sessions safe under 20 processes and five checkouts',async()=>{
    operation(()=>{});const roots=[project,...Array.from({length:4},(_,index)=>path.join(temp,`stress-${index}`))];for(const root of roots.slice(1)){mkdirSync(root);withInstallationOperation(root,'prepare',()=>{},{storeRoot:store});}
    const children=Array.from({length:20},(_,index)=>{const root=roots[index%roots.length];const file=`result-${index}.txt`;const script=`import {withInstallationOperation,recordPlannedFileChange} from './packages/cli/src/store/installation-state.ts';import{writeFileSync}from'node:fs';const wait=new Int32Array(new SharedArrayBuffer(4));for(let attempt=1;attempt<=3;attempt++){try{withInstallationOperation(${JSON.stringify(root)},'stress',()=>recordPlannedFileChange(${JSON.stringify(root)},${JSON.stringify(file)},{kind:'file',content:'done'},()=>writeFileSync(${JSON.stringify(path.join(root,file))},'done')),{storeRoot:${JSON.stringify(store)}});break;}catch(error){if(error?.code!=='store-unavailable'||error?.issue?.code!=='contention-timeout'||error?.issue?.retryable!==true||attempt===3)throw error;Atomics.wait(wait,0,0,attempt*100);}}`;return spawn(process.execPath,['--import','tsx','--input-type=module','-e',script],{cwd:path.resolve('../..'),stdio:['ignore','pipe','pipe']});});
    const stderr=Array.from({length:children.length},()=>"");const exits=children.map(child=>once(child,'exit'));children.forEach((child,index)=>child.stderr.on('data',value=>{stderr[index]+=value}));
    const results=await Promise.all(exits);results.forEach(([code],index)=>expect(code,stderr[index]).toBe(0));for(let index=0;index<20;index++)expect(readFileSync(path.join(roots[index%roots.length],`result-${index}.txt`),'utf8')).toBe('done');
  },45_000);
  it('uses one secure Store session record for nested process access',()=>{
    operation(()=>{});const directory=path.join(store,'store-access.lock');const first=acquireStoreAccess(store);const second=acquireStoreAccess(store);
    try{const entries=readdirSync(directory);expect(entries).toHaveLength(1);const file=path.join(directory,entries[0]);const record=JSON.parse(readFileSync(file,'utf8'));expect(record).toMatchObject({version:1,pid:process.pid,hostname:os.hostname()});expect(record.token).toBe(entries[0].replace(/\.json$/,''));expect(Number.isNaN(Date.parse(record.startedAt))).toBe(false);if(process.platform!=='win32'){expect(statSync(directory).mode&0o777).toBe(0o700);expect(statSync(file).mode&0o777).toBe(0o600);}second();expect(existsSync(file)).toBe(true);}finally{first();}
    expect(existsSync(directory)).toBe(false);
  });
  it('keeps live legacy leases and replaces only a proven-dead local lease',()=>{
    operation(()=>{});const access=path.join(store,'store-access.lock');const active=JSON.stringify({token:'legacy-live',pid:process.pid,hostname:os.hostname(),startedAt:new Date().toISOString()});writeFileSync(access,active,{mode:0o600});
    let error:unknown;try{acquireStoreAccess(store,false,0);}catch(value){error=value;}expect(error).toBeInstanceOf(StoreUnavailableError);const issue=(error as StoreUnavailableError).issue;expect(issue).toMatchObject({code:'contention-timeout'});expect(platform.samePath(issue.path,access)).toBe(true);expect(readFileSync(access,'utf8')).toBe(active);rmSync(access);
    writeFileSync(access,JSON.stringify({token:'legacy-dead',pid:2147483647,hostname:os.hostname(),startedAt:new Date().toISOString()}),{mode:0o600});const release=acquireStoreAccess(store,false,0);expect(statSync(access).isDirectory()).toBe(true);release();expect(existsSync(access)).toBe(false);
  });
  it.each([
    ['remote',JSON.stringify({token:'legacy-remote',pid:process.pid,hostname:`${os.hostname()}-other`,startedAt:new Date().toISOString()})],
    ['malformed','{"token":'],
  ])('preserves an unverified %s legacy lease',(_name,raw)=>{
    operation(()=>{});const access=path.join(store,'store-access.lock');writeFileSync(access,raw,{mode:0o600});let error:unknown;try{acquireStoreAccess(store,false,0);}catch(value){error=value;}expect(error).toBeInstanceOf(StoreUnavailableError);expect((error as StoreUnavailableError).issue.code).toBe('owner-unverified');expect(readFileSync(access,'utf8')).toBe(raw);
  });
  it('removes dead shared sessions and preserves live shared sessions',()=>{
    operation(()=>{});const directory=path.join(store,'store-access.lock');mkdirSync(directory,{mode:0o700});const startedAt=new Date().toISOString();const dead=path.join(directory,'dead.json');const live=path.join(directory,'live.json');writeFileSync(dead,JSON.stringify({version:1,token:'dead',pid:2147483647,hostname:os.hostname(),startedAt}),{mode:0o600});writeFileSync(live,JSON.stringify({version:1,token:'live',pid:process.pid,hostname:os.hostname(),startedAt}),{mode:0o600});const result=recoverDeadStoreAccessSessions(store);expect(result.removed).toEqual(['store-access.lock/dead.json']);expect(result.active).toEqual([{file:live,pid:process.pid,hostname:os.hostname()}]);expect(existsSync(dead)).toBe(false);expect(existsSync(live)).toBe(true);
  });
  it('keeps Store issue detail in CLI and MCP error data',()=>{
    const native=Object.assign(new Error('permission denied by test'),{code:'EACCES'});const issue=makeStoreIssue('io-error',path.join(store,'store.db'),'open Store database',native,{attempts:2,waitedMs:25});const error=new StoreUnavailableError(issue);expect(error.message).toContain('needs read and write access');expect(error.message).toContain('No project files changed.');expect(serializeOperationError(error)).toMatchObject({code:'store-unavailable',issue:{code:'access-denied',systemCode:'EACCES',operation:'open Store database',attempts:2,waitedMs:25}});expect(makeStoreIssue('io-error',store,'test',Object.assign(new Error('blocked'),{code:'EPERM'})).code).toBe('access-denied');expect(makeStoreIssue('io-error',store,'test',Object.assign(new Error('read only'),{code:'EROFS'})).code).toBe('read-only-filesystem');const after=formatStoreIssue(issue,{projectMutationStarted:true,pendingOperationId:'operation-test'});expect(after).toContain('Project files may have changed.');expect(after).toContain('Pending operation: operation-test.');expect(after).toContain('make-docs project state status');expect(after).not.toContain('No project files changed.');
  });
  it('never retries the project mutation callback after a failure',()=>{
    let calls=0;let error:unknown;try{operation(()=>{calls++;replace('once.md','once');throw new Error('one callback failure');});}catch(value){error=value;}expect(calls).toBe(1);expect(readFileSync(path.join(project,'once.md'),'utf8')).toBe('once');expect((error as Error).message).toContain('Project files may have changed.');expect((error as Error).message).toContain('Failed operation:');
  });
  it('does not rebind a moved directory during an ordinary operation',()=>{operation(()=>replace('note.md','content'));const before=getInstallationCheckoutId(project,store);const moved=path.join(temp,'moved');renameSync(project,moved);expect(()=>withInstallationOperation(moved,'move',()=>{}, {storeRoot:store})).toThrow(/checkout move|separate checkout/i);withInstallationDatabase(moved,db=>expect((db.prepare('SELECT checkout_id,root_path FROM installation_checkouts').get() as {checkout_id:string;root_path:string})).toEqual({checkout_id:before,root_path:canonicalInstallationPath(project)}),{storeRoot:store,readOnly:true});});
  it('does not treat a historical operation path as durable ownership',()=>{operation(()=>replace('note.md','content'));const before=getInstallationCheckoutId(project,store);const moved=path.join(temp,'moved');renameSync(project,moved);writeFileSync(path.join(moved,'note.md'),'changed after move');expect(()=>withInstallationOperation(moved,'move',()=>{}, {storeRoot:store})).toThrow(/checkout move|separate checkout/i);withInstallationDatabase(moved,db=>expect((db.prepare('SELECT checkout_id,root_path FROM installation_checkouts').get() as {checkout_id:string;root_path:string})).toEqual({checkout_id:before,root_path:canonicalInstallationPath(project)}),{storeRoot:store,readOnly:true});expect(readFileSync(path.join(moved,'note.md'),'utf8')).toBe('changed after move');});
  it('refuses dangling Store database links without creating their destinations',()=>{
    mkdirSync(store);const outside=path.join(temp,'outside.sqlite');symlinkSync(outside,path.join(store,'store.db'));
    expect(()=>operation(()=>replace('note','x'))).toThrow(/Unsafe|symbolic/);
    expect(existsSync(outside)).toBe(false);expect(existsSync(path.join(project,'.make-docs'))).toBe(false);
    expect(()=>openStoreDatabase(store)).toThrow(/Unsafe/);
  });
  it('preserves an unknown version-zero Store in all open paths',()=>{
    mkdirSync(store);const file=path.join(store,'store.db');const db=new DatabaseSync(file);db.exec('CREATE TABLE unknown_data(value TEXT); INSERT INTO unknown_data VALUES ("original")'.replace('"original"',"'original'"));db.close();
    const bytes=readFileSync(file);expect(()=>operation(()=>{})).toThrow();expect(()=>openStoreDatabase(store)).toThrow();expect(readFileSync(file)).toEqual(bytes);
  });
  it('reports a pending machine operation and blocks project writers',()=>{
    operation(()=>{});withInstallationDatabase(project,db=>db.prepare("INSERT INTO tool_operations VALUES ('tool-pending','self.update','pending',1,'host','{}','today',NULL)").run(),{storeRoot:store});
    const status=readInstallationStatus(project,store);expect(status.status).toBe('recovery-required');expect((status as any).toolOperations[0].operationId).toBe('tool-pending');expect(()=>operation(()=>replace('note','x'))).toThrow(/Tool operation/);expect(existsSync(path.join(project,'note'))).toBe(false);
  });
  it('creates an absent target only after its durable operation intent',()=>{
    rmSync(project,{recursive:true});operation(()=>replace('note.md','created'));expect(readFileSync(path.join(project,'note.md'),'utf8')).toBe('created');
    withInstallationDatabase(project,db=>expect(db.prepare("SELECT before_json FROM installation_steps WHERE relative_path='.'").get()).toEqual({before_json:'{"kind":"missing"}'}),{storeRoot:store,readOnly:true});
  });

  it('keeps the pending operation when step recording fails after the file write',()=>{
    operation(()=>{});
    withInstallationDatabase(project,db=>db.exec("CREATE TRIGGER fail_step BEFORE UPDATE OF applied ON installation_steps WHEN NEW.relative_path='note.md' BEGIN SELECT RAISE(ABORT,'injected step write failure'); END"),{storeRoot:store});
    expect(()=>operation(()=>{const apply=preparePlannedFileChange(project,'note.md',{kind:'file',content:'durable'},()=>writeFileSync(path.join(project,'note.md'),'durable'));sealInstallationOperation(project);apply();})).toThrow(/step write failure/);
    const id=pendingId();expect(readFileSync(path.join(project,'note.md'),'utf8')).toBe('durable');
    withInstallationDatabase(project,db=>db.exec('DROP TRIGGER fail_step'),{storeRoot:store});
    expect(recoverInstallationOperation(project,id,'resume',false,store).status).toBe('completed');
  });
  it('keeps the pending operation when its final receipt cannot commit',()=>{
    operation(()=>{});
    withInstallationDatabase(project,db=>db.exec("CREATE TRIGGER fail_receipt BEFORE UPDATE OF status ON installation_operations WHEN NEW.status='completed' BEGIN SELECT RAISE(ABORT,'injected receipt failure'); END"),{storeRoot:store});
    expect(()=>operation(()=>replace('note.md','durable'))).toThrow(/receipt failure/);
    const id=pendingId();expect(readFileSync(path.join(project,'note.md'),'utf8')).toBe('durable');
    withInstallationDatabase(project,db=>db.exec('DROP TRIGGER fail_receipt'),{storeRoot:store});
    expect(recoverInstallationOperation(project,id,'resume',false,store).status).toBe('completed');
  });

  it('recovers an actual exited writer using Store intent and exact file bytes',()=>{
    const script=`const [project,store,crashFile]=process.argv.slice(1);import {withInstallationOperation,recordPlannedFileChange,sealInstallationOperation} from './packages/cli/src/store/installation-state.ts';import{writeFileSync}from'node:fs';withInstallationOperation(project,'crash',()=>{recordPlannedFileChange(project,'crash.md',{kind:'file',content:'saved'},()=>writeFileSync(crashFile,'saved'));sealInstallationOperation(project);process.exit(23);},{storeRoot:store});`;
    const child=spawnSync(process.execPath,['--import','tsx','--input-type=module','-e',script,project,store,path.join(project,'crash.md')],{cwd:path.resolve('../..'),encoding:'utf8'});
    expect(child.status,child.stderr).toBe(23);const id=pendingId();
    expect(()=>operation(()=>replace('must-not-run.md','no'))).toThrow(/stopped|recover/i);expect(existsSync(path.join(project,'must-not-run.md'))).toBe(false);
    expect(recoverInstallationOperation(project,id,'resume',true,store).status).toBe('ready');
    expect(existsSync(path.join(store,'store-access.lock'))).toBe(false);
    expect(recoverInstallationOperation(project,id,'resume',false,store).status).toBe('completed');
    expect(readFileSync(path.join(project,'crash.md'),'utf8')).toBe('saved');expect(existsSync(path.join(store,'store-access.lock'))).toBe(false);
  });

  it('refuses a read-only Store before touching project files',()=>{
    // chmod cannot create a denied directory on Windows. The typed Windows
    // EACCES and EPERM paths are covered by the Store issue contract below.
    if(process.platform==='win32'||process.getuid?.()===0)return;
    operation(()=>{});const config=readFileSync(path.join(project,'.make-docs/config.yaml'));chmodSync(store,0o500);
    try{let error:unknown;try{operation(()=>replace('new.md','no'));}catch(value){error=value;}expect(error).toBeInstanceOf(StoreUnavailableError);expect((error as StoreUnavailableError).issue.code).toBe('access-denied');expect((error as Error).message).toContain('needs read and write access');expect((error as Error).message).toContain('No project files changed.');expect(existsSync(path.join(project,'new.md'))).toBe(false);expect(readFileSync(path.join(project,'.make-docs/config.yaml'))).toEqual(config);}finally{chmodSync(store,0o700);}
  });
  it('preserves newer Store data and rejects foreign drive syntax on this host',()=>{
    mkdirSync(store);const file=path.join(store,'store.db');const db=new DatabaseSync(file);db.exec('PRAGMA user_version=99');db.close();const before=readFileSync(file);expect(()=>operation(()=>{})).toThrow(/newer/);expect(readFileSync(file)).toEqual(before);expect(existsSync(path.join(project,'.make-docs'))).toBe(false);
    if(process.platform!=='win32')expect(()=>withInstallationOperation(project,'test',()=>{},{storeRoot:'C:\\MakeDocs\\Store'})).toThrow(/Windows/);
  });

});
