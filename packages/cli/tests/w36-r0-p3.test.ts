import {randomUUID} from 'node:crypto';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, expect, it} from 'vitest';
import {makeDocsInvocation} from '../src/self/invocation';
import {withInstallationOperation, readInstallationStatus, previewInstallationCheckoutMove, getInstallationCheckoutId, canonicalInstallationPath, validateMachineStoreRoot} from '../src/store/installation-state';
import {createExecutionContext} from '../src/operations/context';
import {invokeOperation} from '../src/operations/registry';
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach(dir => rmSync(dir, {recursive: true, force: true})));
function fixture() {
 const temp = mkdtempSync(path.join(os.tmpdir(), 'w36-p3-')); dirs.push(temp);
 const root = path.join(temp, 'project'), store = path.join(temp, 'store');
 mkdirSync(path.join(root, '.make-docs'), {recursive: true});
 const holder = randomUUID(), occupant = randomUUID();
 const config = (id: string) => writeFileSync(path.join(root, '.make-docs/config.yaml'), `projectId: ${id}\n`);
 config(holder); withInstallationOperation(root, 'test.seed', () => {}, {storeRoot: store, projectId: holder}); config(occupant);
 return {root, store, holder, occupant, temp};
}
it.each([
 ['/prefix/lib/node_modules/make-docs/dist/index.js', 'make-docs'],
 ['/cache/_npx/abc/node_modules/make-docs/dist/index.js', 'npx'],
 ['/cache/dlx-123/make-docs/dist/index.js', 'pnpm dlx'],
 ['/cache/bunx-123/make-docs/dist/index.js', 'bunx'],
 ['/maintainer/checkout/src/index.ts', 'make-docs'],
])('A14 invocation %s', (binary, runner) => {
 const result = makeDocsInvocation({argv1: binary, realpath: x => x}, '2.1.1');
 expect(result).toBe(runner === 'make-docs' ? runner : `${runner} @brucewaynedecoy/make-docs@2.1.1`);
});
it('MD10-D1 D2 D5: status and preview report one terminal foreign claim', () => {
 const f = fixture(), before = readFileSync(path.join(f.store, 'store.db'));
 const status = readInstallationStatus(f.root, f.store);
 expect(status.status).toBe('ownership-unverified'); expect(status.storeAvailable).toBe(true);
 const preview = previewInstallationCheckoutMove(f.root, undefined, f.store);
 expect(preview.status).toBe('blocked'); expect(preview.pathClaim).toEqual(('pathClaim' in status ? status.pathClaim : null));
 expect(preview.pathClaim?.holder.projectId).toBe(f.holder);
 expect(preview.pathClaim?.occupant.projectId).toBe(f.occupant);
 expect(preview.nextAction).toContain('project release preview');expect(preview.nextAction).toContain('Ask the person:');expect(preview.nextAction).not.toContain('release-unavailable-in-this-version');
 expect(readFileSync(path.join(f.store, 'store.db'))).toEqual(before);
});
it('MD10-D3: core refusal carries the same claim', () => {
 const f = fixture(); const status = readInstallationStatus(f.root, f.store);
 try { getInstallationCheckoutId(f.root, f.store); throw new Error('expected refusal'); }
 catch (e) { expect(e).toMatchObject({code: 'ownership-unverified', pathClaim: ('pathClaim' in status ? status.pathClaim : null), nextAction: status.nextAction}); }
});
it('MD10-S1 S2 S3: direct machine checks ignore cwd and invalid config', async () => {
 const f = fixture(); mkdirSync(path.join(f.temp, 'invalid', '.make-docs'), {recursive:true});
 writeFileSync(path.join(f.temp, 'invalid', '.make-docs/config.yaml'), '[invalid');
 for (const cwd of [f.temp, f.root, '/', path.join(f.temp, 'invalid')]) {
  const context = createExecutionContext({cwd, storeRoot: f.store, surface: 'cli', route:'direct-cli'});
  const result = await invokeOperation('setup.store.check', {}, context);
  expect(result.value).toBeTruthy();
 }
});
it('MD10-S4: explicit containment remains refused', () => {
 const f = fixture(); expect(() => validateMachineStoreRoot(f.store, f.temp)).toThrow();
});

import {cpSync, renameSync, symlinkSync, existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {vi} from 'vitest';
import {STORE_MIGRATIONS, registerStoreWriteGuard} from '../src/store/database';
import {withInstallationDatabase} from '../src/store/installation-state';
import {prepareGenericMcpSetup, applyGenericMcpSetup} from '../src/generic-mcp-setup';
import {verifyMakeDocsExecutable} from '../src/harness-access';
import {callMakeDocsMcpTool} from '../src/mcp/tools';
import {MCP_CONNECTION_ID_ENV, MCP_CONNECTION_KEY_ENV} from '../src/mcp-connection';
import {spawnSync} from 'node:child_process';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
const binary=path.resolve('dist/index.js');
function rows(store:string){const db=new DatabaseSync(path.join(store,'store.db'),{readOnly:true});try{return db.prepare('SELECT * FROM installation_checkouts ORDER BY checkout_id').all();}finally{db.close();}}
function grant(f:ReturnType<typeof fixture>){
 const plan=prepareGenericMcpSetup({clientLabel:'p3-proof',storeRoot:f.store,executable:verifyMakeDocsExecutable({executablePath:binary})});
 const connection=(plan.configuration as any).mcpServers['make-docs'].env;applyGenericMcpSetup(plan);
 vi.stubEnv('MAKE_DOCS_HOME',f.store);vi.stubEnv(MCP_CONNECTION_ID_ENV,connection.MAKE_DOCS_MCP_CONNECTION_ID);vi.stubEnv(MCP_CONNECTION_KEY_ENV,connection.MAKE_DOCS_MCP_CONNECTION_KEY);
 writeFileSync(path.join(f.root,'.make-docs/config.yaml'),JSON.stringify({projectId:f.occupant,harnessIntegrations:[{harness:'generic-mcp-p3-proof',mode:'narrow',method:'mcp',accessCeiling:{store:'write',project:'write',hostConfig:'none'}}]}));
 return connection;
}
it.each([6,7,8])('MD10-D4 legacy schema %s reports claim and preserves conversion next action',version=>{
 const f=fixture(), replacement=f.store+'-legacy';mkdirSync(replacement);
 const old=new DatabaseSync(path.join(replacement,'store.db')), current=new DatabaseSync(path.join(f.store,'store.db'),{readOnly:true});
 try{
  registerStoreWriteGuard(old as any);
  for(const m of STORE_MIGRATIONS.filter(m=>m.version<=version)){for(const sql of m.statements)old.exec(sql);old.exec(`PRAGMA user_version=${m.version}`);}
  for(const table of ['installation_checkouts','installation_operations']){
   const cols=(old.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map(c=>c.name);
   const insert=old.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(()=>'?').join(',')})`);
   for(const row of current.prepare(`SELECT ${cols.join(',')} FROM ${table}`).all() as any[])insert.run(...cols.map(c=>row[c]));
  }
 }finally{old.close();current.close();}
 rmSync(f.store,{recursive:true});renameSync(replacement,f.store);
 const status=readInstallationStatus(f.root,f.store);expect(status).toMatchObject({storeAvailable:true,pathClaim:{holder:{projectId:f.holder}},nextAction:expect.stringContaining('legacy transfer')});
 expect(previewInstallationCheckoutMove(f.root,undefined,f.store).pathClaim).toEqual('pathClaim' in status?status.pathClaim:null);
});
it('MD10-D4 pending tool precedence and selected Store through both operation surfaces',async()=>{
 const f=fixture();withInstallationDatabase(f.root,db=>db.prepare("INSERT INTO tool_operations VALUES ('pending-proof','update','pending',1,'fixture','{}','2026-12-01',NULL)").run(),{storeRoot:f.store});
 grant(f);
 for(const surface of ['cli','mcp'] as const){
  const result=surface==='cli'?(await invokeOperation('project.state.status',{targetRoot:f.root},createExecutionContext({cwd:f.temp,storeRoot:f.store,surface:'cli',route:'direct-cli'}))).value:(await callMakeDocsMcpTool('project_state_status',{targetRoot:f.root},{profile:'setup'})).result;
  expect(result).toMatchObject({status:'recovery-required',pathClaim:{occupant:{projectId:f.occupant}},store:{databasePath:path.join(canonicalInstallationPath(f.store),'store.db')},nextAction:expect.stringContaining('tool operation')});
 }
});
it('MD10-D8 D9: held name notice and exact path matching',()=>{
 const f=fixture();withInstallationDatabase(f.root,db=>db.prepare('UPDATE project_register SET project_name=? WHERE project_id=?').run('shared-name',f.holder),{storeRoot:f.store});
 writeFileSync(path.join(f.root,'.make-docs/config.yaml'),`projectId: ${f.occupant}\nprojectName: shared-name\n`);
 expect(previewInstallationCheckoutMove(f.root,undefined,f.store).pathClaim?.nameNotice).toMatchObject({name:'shared-name',heldBy:f.holder});
 const nested=path.join(f.root,'nested');mkdirSync(path.join(nested,'.make-docs'),{recursive:true});writeFileSync(path.join(nested,'.make-docs/config.yaml'),`projectId: ${randomUUID()}\n`);
 expect(previewInstallationCheckoutMove(nested,undefined,f.store).pathClaim).toBeUndefined();
 expect(previewInstallationCheckoutMove(f.temp,undefined,f.store).pathClaim).toBeUndefined();
});
it('MD10-D11 local macOS symlink alias and recreated path select the same claim',()=>{
 const f=fixture(), alias=path.join(f.temp,'alias');symlinkSync(f.root,alias);
 expect(previewInstallationCheckoutMove(alias,undefined,f.store).pathClaim).toEqual(previewInstallationCheckoutMove(f.root,undefined,f.store).pathClaim);
 const saved=readFileSync(path.join(f.root,'.make-docs/config.yaml'));rmSync(f.root,{recursive:true});mkdirSync(path.join(f.root,'.make-docs'),{recursive:true});writeFileSync(path.join(f.root,'.make-docs/config.yaml'),saved);
 expect(previewInstallationCheckoutMove(f.root,undefined,f.store).pathClaim?.holder.projectId).toBe(f.holder);
});
it('MD10-D2 D3 D5 W36-I15: CLI and MCP previews/refusals end without a repeated command',async()=>{
 const f=fixture();grant(f);const before=rows(f.store);
 for(const operation of ['project.checkout-register.preview','project.checkout-move.preview','project.state.status']){
  const cli=(await invokeOperation(operation,{targetRoot:f.root},createExecutionContext({cwd:f.root,storeRoot:f.store,surface:'cli',route:'direct-cli'}))).value;
  const tool={'project.checkout-register.preview':'checkout_register_preview','project.checkout-move.preview':'checkout_move_preview','project.state.status':'project_state_status'}[operation]!;
  const mcp=(await callMakeDocsMcpTool(tool,{targetRoot:f.root},{profile:'setup'})).result;
  expect(mcp).toEqual(cli);expect(mcp).toMatchObject({pathClaim:{release:{supported:true,blocker:null}},nextAction:expect.stringContaining('project release preview')});
  expect((mcp as any).nextAction).toContain('Ask the person:');expect(JSON.stringify(mcp)).not.toContain('release-unavailable-in-this-version');
  expect((mcp as any).nextAction).not.toMatch(/Run.*(?:state status|setup remove|store clean|--adopt)/);
 }
 for(const route of ['direct-cli','mcp','native-rule'] as const){
  const outcome=await invokeOperation('project.checkout-register.apply',{targetRoot:f.root,reviewDigest:'a'.repeat(64)},createExecutionContext({cwd:f.root,storeRoot:f.store,surface:route==='mcp'?'mcp':'cli',route,writesAllowed:true})).catch(e=>e);
  // Non-admitted routes terminate with an admission denial; direct CLI retains the core refusal.
  expect(outcome.code).toMatch(/store-|ownership-unverified/);expect(outcome.nextAction??outcome.message).toBeTruthy();
 }
 const admittedRefusal=await callMakeDocsMcpTool('checkout_register_apply',{targetRoot:f.root,reviewDigest:'a'.repeat(64),allowWrite:true},{profile:'setup'}).catch(e=>e);
 expect(admittedRefusal).toMatchObject({code:'store-unsafe',details:{priorCode:'ownership-unverified',pathClaim:{holder:{projectId:f.holder}}},nextAction:expect.stringContaining('project release preview')});
 expect(admittedRefusal.nextAction).toContain('Ask the person:');expect(JSON.stringify(admittedRefusal)).not.toContain('release-unavailable-in-this-version');
 expect(rows(f.store)).toEqual(before);
});
it('MD10-S4 S5 S6 S7 S11: real MCP grants, implicit cwd, explicit containment and sequential admission',async()=>{
 const f=fixture();grant(f);vi.spyOn(process,'cwd').mockReturnValue(f.root);
 expect((await callMakeDocsMcpTool('setup_store_check',{}, {profile:'setup'})).result).toMatchObject({kind:'store-check'});
 expect((await callMakeDocsMcpTool('setup_store_check',{targetRoot:f.root}, {profile:'setup'})).result).toMatchObject({kind:'store-check'});
 await expect(callMakeDocsMcpTool('setup_store_check',{targetRoot:f.temp},{profile:'setup'})).rejects.toThrow();
 vi.mocked(process.cwd).mockReturnValue(f.temp);
 await expect(callMakeDocsMcpTool('setup_store_check',{}, {profile:'setup'})).rejects.toMatchObject({code:'store-not-configured',nextAction:expect.stringContaining('in a terminal')});
 await expect(callMakeDocsMcpTool('project_state_status',{}, {profile:'setup'})).rejects.toMatchObject({code:'store-unavailable',message:expect.stringContaining('Unsafe Store path')}); // Authenticated diagnostics still enforce Store containment and grant no writes.
 await expect(callMakeDocsMcpTool('checkout_register_apply',{targetRoot:f.temp,reviewDigest:'a'.repeat(64),allowWrite:true},{profile:'setup'})).rejects.toThrow();
 const native=createExecutionContext({cwd:f.temp,storeRoot:f.store,surface:'cli',route:'native-rule'});
 await expect(invokeOperation('setup.store.check',{},native)).rejects.toMatchObject({code:'store-not-configured',nextAction:expect.stringContaining('in a terminal')});
 const direct=createExecutionContext({cwd:f.temp,storeRoot:f.store,surface:'cli',route:'direct-cli',writesAllowed:true});
 await invokeOperation('setup.store.check',{},direct);
 await expect(invokeOperation('project.checkout-register.apply',{reviewDigest:'a'.repeat(64)},direct)).rejects.toThrow();
});
it('MD10-D7 S9: CLI and MCP check/clean preserve all path claims',async()=>{
 const f=fixture();grant(f);const before=rows(f.store);
 for(const dryRun of [true,false]){
  for(const id of ['setup.store.check','setup.store.clean']){
   await invokeOperation(id,id.endsWith('clean')?{yes:true}:{},createExecutionContext({cwd:f.temp,storeRoot:f.store,surface:'cli',route:'direct-cli',writesAllowed:true,dryRun}));
   const result=await callMakeDocsMcpTool(id.endsWith('clean')?'setup_store_clean':'setup_store_check',{targetRoot:f.root,...(id.endsWith('clean')?{yes:true,allowWrite:true,dryRun}:{})},{profile:'setup'});
   expect(result.result).toBeDefined();expect(rows(f.store)).toEqual(before);
  }
 }
});
it('MD10-S12 CLI target flag is refused',()=>{
 const f=fixture();const r=spawnSync(process.execPath,[binary,'setup','store','check','--target-root',f.root],{env:{...process.env,MAKE_DOCS_HOME:f.store},encoding:'utf8'});
 expect(r.status).not.toBe(0);expect(r.stderr+r.stdout).toMatch(/target-root|Unknown/);
});
it.each(['symlink','corrupt','newer','inside-bound'])('MD10-S8: %s Store gives same refusal from every cwd',async kind=>{
 const f=fixture();
 if(kind==='symlink'){renameSync(path.join(f.store,'store.db'),path.join(f.temp,'real.db'));symlinkSync(path.join(f.temp,'real.db'),path.join(f.store,'store.db'));}
 if(kind==='corrupt')writeFileSync(path.join(f.store,'store.db'),'not a database');
 if(kind==='newer'){const raw=new DatabaseSync(path.join(f.store,'store.db'));raw.exec('PRAGMA user_version=99');raw.close();}
 if(kind==='inside-bound'){withInstallationDatabase(f.root,db=>db.prepare('UPDATE installation_checkouts SET root_path=?,root_path_key=?').run(canonicalInstallationPath(f.temp),canonicalInstallationPath(f.temp)),{storeRoot:f.store});}
 for(const operation of ['setup.store.check','setup.store.clean']){
  const outcomes=[];
  for(const cwd of [f.temp,f.root,'/'])outcomes.push(await invokeOperation(operation,operation.endsWith('clean')?{yes:true}:{},createExecutionContext({cwd,storeRoot:f.store,surface:'cli',route:'direct-cli',writesAllowed:true})).catch(e=>e));
  expect(outcomes[0].code).toMatch(/store-/);expect(outcomes.map(e=>e.code)).toEqual(Array(3).fill(outcomes[0].code));
 }
});
it('MD10-S10 project containment gives machine maintenance action without a loop',async()=>{
 const f=fixture();const e=await invokeOperation('project.checkout-register.preview',{targetRoot:f.temp},createExecutionContext({cwd:f.temp,storeRoot:f.store,surface:'cli',route:'direct-cli'})).catch(e=>e);
 expect(e.nextAction).toContain('setup store check');expect(e.nextAction).not.toContain('project state status');expect(e.message).not.toMatch(/run the command again|retry.*command/i);
});
it('MD10-D6: setup removal retains binding, moved checkout refuses without project changes',()=>{
 const f=fixture(), installed=path.join(f.temp,'installed');mkdirSync(installed);
 const cli=(args:string[],root:string)=>spawnSync(process.execPath,[binary,...args,'--target',root,'--yes',...(args.includes('remove')?[]:['--json'])],{env:{...process.env,MAKE_DOCS_HOME:f.store},encoding:'utf8',timeout:60000});
 const setup=cli(['setup','--codex-method','none','--claude-code-method','none','--no-github-copilot','--no-skills','--project-resources','none'],installed);
 expect(setup.status,setup.stderr+setup.stdout).toBe(0);
 const before=rows(f.store);const removal=cli(['setup','remove'],installed);expect(removal.status,removal.stderr+removal.stdout).toBe(0);expect(rows(f.store)).toEqual(before);
 const moved=path.join(f.temp,'moved');renameSync(installed,moved);const config=readFileSync(path.join(moved,'.make-docs/config.yaml'));
 const refusal=cli(['setup','remove'],moved);expect(refusal.status).not.toBe(0);expect(readFileSync(path.join(moved,'.make-docs/config.yaml'))).toEqual(config);expect(rows(f.store)).toEqual(before);
},60000);
it('MD10-D3 W36-I15: executable setup and guarded commands retain terminal claim facts',()=>{
 const f=fixture();
 for(const args of [['setup','--yes','--json'],['setup','reconfigure','--dry-run','--yes','--json'],['setup','remove','--yes']]){
  const r=spawnSync(process.execPath,[binary,...args,'--target',f.root],{env:{...process.env,MAKE_DOCS_HOME:f.store},encoding:'utf8',timeout:60000});
  const text=r.stdout+r.stderr;
  expect(text,args.join(' ')).toContain('project release preview');expect(text).toContain('Ask the person:');expect(text).not.toContain('release-unavailable-in-this-version');
  expect(text).toContain(f.holder);expect(text).toContain(f.occupant);expect(text).not.toMatch(/Run.*project state status/);
 }
});
it('MD10-S11 nested production machine session never admits a contained project call',async()=>{
 const f=fixture();const connection=grant(f);
 for(const route of ['direct-cli','mcp'] as const){
  const context=createExecutionContext({cwd:f.root,storeRoot:f.store,surface:route==='mcp'?'mcp':'cli',route,writesAllowed:true,mcpConnectionId:connection.MAKE_DOCS_MCP_CONNECTION_ID,mcpConnectionKey:connection.MAKE_DOCS_MCP_CONNECTION_KEY});
  await expect(context.withStoreSession('read','setup.store.check',{store:'read',project:'none',hostConfig:'none'},f.root,()=>invokeOperation('project.checkout-register.apply',{targetRoot:f.temp,reviewDigest:'a'.repeat(64)},context),'cwd')).rejects.toThrow();
 }
});
it('MD10-D4 missing schema-required table is unsafe rather than an empty claim',()=>{
 const f=fixture();const raw=new DatabaseSync(path.join(f.store,'store.db'));registerStoreWriteGuard(raw as any);raw.exec('DROP TABLE factory_assignments');raw.close();
 expect(readInstallationStatus(f.root,f.store)).toMatchObject({status:'store-unsafe',storeAvailable:false});
});

import {runCli} from '../src/cli';
import * as invocation from '../src/self/invocation';
import {HarnessOperationAccessDeniedError} from '../src/operations/harness-policy';
it.each([false,true])('review 1: setup wording reflects an actual folder binding (%s)',async bound=>{
 const f=fixture();
 if(bound)writeFileSync(path.join(f.root,'.make-docs/config.yaml'),`projectId: ${f.holder}\n`);
 else { f.root=path.join(f.temp,'unbound');mkdirSync(path.join(f.root,'.make-docs'),{recursive:true});writeFileSync(path.join(f.root,'.make-docs/config.yaml'),`projectId: ${f.occupant}\n`); }
 vi.stubEnv('MAKE_DOCS_HOME',f.store);
 const out=vi.spyOn(process.stdout,'write').mockImplementation(()=>true);
 await runCli(['setup','--target',f.root,'--yes','--json']);
 const result=JSON.parse(out.mock.calls.map(c=>String(c[0])).join(''));
 expect(result.status).toBe('blocked');
 expect(result.nextAction).toContain(bound?'This checkout is registered':'to register this checkout');
 if(!bound)expect(result.nextAction).not.toContain('This checkout is registered');
});
it('review 3: adopt and work next keep foreign claim, code and priorCode',async()=>{
 const f=fixture();vi.stubEnv('MAKE_DOCS_HOME',f.store);
 await expect(runCli(['setup','--adopt','--target',f.root,'--yes','--json'])).rejects.toMatchObject({code:'ownership-unverified',priorCode:'ownership-unverified',pathClaim:{holder:{projectId:f.holder},occupant:{projectId:f.occupant}}});
 const context=createExecutionContext({surface:'cli',route:'direct-cli',cwd:f.root,storeRoot:f.store});
 const error=await invokeOperation('work.queue.next',{targetRoot:f.root},context).catch(e=>e);
 expect(error).toMatchObject({code:'store-unsafe',details:{priorCode:'ownership-unverified',pathClaim:{holder:{projectId:f.holder}}}});
 expect(error.nextAction).toContain('project release preview');expect(error.nextAction).toContain('Ask the person:');expect(JSON.stringify(error)).not.toContain('release-unavailable-in-this-version');expect(error.message).not.toContain('not bound to the Store');
 grant(f);
 await expect(callMakeDocsMcpTool('work_next',{targetRoot:f.root},{profile:'all'})).rejects.toMatchObject({code:'store-unsafe',details:{priorCode:'ownership-unverified',pathClaim:{holder:{projectId:f.holder}}}});
});
it('review 4: machine denial uses the shared package-runner invocation',()=>{
 vi.spyOn(invocation,'makeDocsInvocation').mockReturnValue('npx @brucewaynedecoy/make-docs@2.1.1');
 const error=new HarnessOperationAccessDeniedError('setup.store.check','no grant','/fixture');
 expect(error.nextAction).toBe('Run `npx @brucewaynedecoy/make-docs@2.1.1 setup store check` in a terminal.');
});
it('review 5: project list remains diagnostic under a foreign claim',async()=>{
 const f=fixture();grant(f);
 const direct=await invokeOperation('project.register.list',{targetRoot:f.root},createExecutionContext({surface:'cli',route:'direct-cli',cwd:f.root,storeRoot:f.store}));
 expect(direct.value).toBeDefined();
 await expect(callMakeDocsMcpTool('project_list',{targetRoot:f.root},{profile:'all'})).resolves.toBeDefined();
});
it('review 6: persisted package proof contains no absolute temporary paths',()=>{
 const proof=JSON.parse(readFileSync(path.resolve('../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a14/p3-package-proof.json'),'utf8'));
 expect(proof.tarball).toBe(path.basename(proof.tarball));expect(proof.temp).toBeUndefined();
 expect(JSON.stringify(proof)).not.toMatch(/\/var\/folders\/|\/private\/var\/|\/Users\//);
 for(const result of proof.results)if(result.nativeSnapshot)expect(path.isAbsolute(result.nativeSnapshot)).toBe(false);
});

import {isMachineSetupCurrent, runSystemSetupCommand} from '../src/setup-system';
it('MD12-R24: reuse requires every selected harness current and reads without native writes',async()=>{
 const f=fixture(),home=path.join(f.temp,'home');mkdirSync(home);
 for(const [key,value] of Object.entries({HOME:home,CODEX_HOME:path.join(home,'.codex'),CLAUDE_CONFIG_DIR:path.join(home,'.claude'),COPILOT_HOME:path.join(home,'.copilot')}))vi.stubEnv(key,value);
 writeFileSync(path.join(f.root,'.make-docs/config.yaml'),`projectId: ${f.holder}\n`);
 const options={dryRun:false,yes:true,targetRoot:f.root,storeRoot:f.store,machineRoot:home,executable:verifyMakeDocsExecutable({executablePath:binary}),harnesses:{codex:true,'claude-code':true,'github-copilot':false},methods:{codex:'mcp' as const,'claude-code':'mcp' as const}};
 await runSystemSetupCommand(options);
 const codex=path.join(home,'.codex/config.toml'),before=readFileSync(codex);
 const previousExecutable=process.argv[1];process.argv[1]=binary;
 try {
  expect(await isMachineSetupCurrent(f.root,f.store)).toBe(true);
  expect(readFileSync(codex)).toEqual(before);
  rmSync(path.join(home,'.claude.json'));
  expect(await isMachineSetupCurrent(f.root,f.store)).toBe(false);
  expect(readFileSync(codex)).toEqual(before);
 } finally {process.argv[1]=previousExecutable;}
});

import {pathClaim} from '../src/store/installation-state';
it('review 2: an unbound folder with invalid projectId has no path claim',()=>{
 const f=fixture(),unbound=path.join(f.temp,'unbound-invalid');
 mkdirSync(path.join(unbound,'.make-docs'),{recursive:true});
 writeFileSync(path.join(unbound,'.make-docs/config.yaml'),'projectId: []\n');
 withInstallationDatabase(f.root,db=>expect(pathClaim(db,canonicalInstallationPath(unbound))).toBeNull(),{storeRoot:f.store,readOnly:true});
});

// Issue #88 item 1: a folder path is never inside a printed command.
it('#88: an access refusal names the command to run in the project folder, with the path as text after it',async()=>{
 const {projectFolderNextAction}=await import('../src/operations/harness-policy');
 const folder='/fixture/my project/$(x) `y` "z" C:\\Users\\me';
 const commands=(text:string)=>[...text.matchAll(/`([^`]*)`/g)].map(match=>match[1]);
 const denied=new HarnessOperationAccessDeniedError('work.next','no grant',folder),unconfigured=new HarnessOperationAccessDeniedError('work.next','no grant',folder,'store-not-configured');
 expect(denied.nextAction).toBe(`Go to the project folder and run \`make-docs setup\` there to review machine and project access. Project folder: ${folder}`);
 expect(unconfigured.nextAction).toBe(`Go to the project folder and run \`make-docs setup --generic-mcp-client <label>\` there for an unsupported MCP client, or run normal setup there and select Codex, Claude Code, or GitHub Copilot CLI. Project folder: ${folder}`);
 expect(denied.code).toBe('store-denied');expect(unconfigured.code).toBe('store-not-configured');
 const plain='/fixture/project';
 for(const text of [new HarnessOperationAccessDeniedError('work.next','no grant',plain).nextAction,new HarnessOperationAccessDeniedError('work.next','no grant',plain,'store-not-configured').nextAction,projectFolderNextAction('make-docs project state status','and review the Store state.',plain)]){
  for(const command of commands(text)){expect(command).not.toContain(plain);expect(command).not.toMatch(/--target|"/);}
  expect(text.endsWith(` Project folder: ${plain}`)).toBe(true);
 }
 expect(projectFolderNextAction('make-docs project state status','and use its exact recovery action.',plain)).toBe('Go to the project folder and run `make-docs project state status` there and use its exact recovery action. Project folder: /fixture/project');
});
it('#88: no message in packages/cli/src puts a folder path inside a command',async()=>{
 const {readFileSync,readdirSync}=await import('node:fs'),{join}=await import('node:path');
 const files:string[]=[],walk=(folder:string):void=>{for(const entry of readdirSync(folder,{withFileTypes:true})){const file=join(folder,entry.name);if(entry.isDirectory()){if(file!==join('src','mcp','assets'))walk(file);}else if(/\.(ts|tsx|mjs)$/.test(entry.name))files.push(file);}};
 walk('src');expect(files.length).toBeGreaterThan(200);
 // Each rule finds one way to put a folder path into a command: in a template, by joining strings, in an argument
 // array next to its flag, through a quote function, or by rendering an argument array as text.
 const folderName='(?:[\\w$]+\\.)?(?:targetRoot|targetDir|projectRoot|projectFolder|root|rootPath|folder|cwd)\\b';
 const rules:[string,RegExp][]=[
  ['template',/--target(?:-root)?[ =]['"\\]*\$\{/g],
  ['join',/--target(?:-root)?[ =]?['"\\]*['"`]\s*(?:\+|\.concat\()/g],
  ['argument array',/['"`]--target(?:-root)?['"`]\s*,\s*(?:[A-Za-z_$][\w$]*|\$\{)/g],
  ['JSON quotes',new RegExp(`JSON\\.stringify\\(${folderName}\\)\\}`,'g')],
  ['quote function',new RegExp(`(?:quote\\w*|\\w*Quote|shellEscape|escapeShell\\w*)\\(${folderName}`,'g')],
  ['rendered argument array',/\bargv(?:\.map\([^;\n]*\))?\.join\(|render\w*Command\(\s*argv\b/g],
  // A function that makes shell quotes by hand. A new one needs a review here.
  ['shell quotes',/\.replace(?:All)?\(\s*(?:\/'\/g|"'")/g],
 ];
 const find=(file:string,source:string)=>rules.flatMap(([rule,pattern])=>[...source.matchAll(pattern)].map(match=>`${file.replaceAll('\\','/')}: ${rule}: ${match[0]}`));
 // The rules find the forms that earlier versions had, and the near variants of those forms.
 for(const [rule,old] of [
  ['template','`make-docs setup --target ${targetRoot}`'],['template','`make-docs setup --target-root="${root}"`'],
  ['join','"make-docs setup --target " + targetRoot'],['join',"'make-docs setup --target '.concat(targetRoot)"],
  ['argument array','const argv = [...makeDocsInvocation().split(" "), "setup", "reconfigure", "--target", targetRoot];'],['argument array',"['make-docs','setup','--target-root',\n  input.targetRoot].join(' ')"],
  ['JSON quotes','`make-docs setup ${JSON.stringify(input.targetRoot)}`'],['quote function','`cd ${shellQuote(root)}`'],['quote function','`cd ${singleQuote(input.projectRoot)}`'],
  ['rendered argument array','return { argv, command: renderRecoveryCommand(argv), interactive };'],['rendered argument array','argv.map(value => quote(value)).join(" ")'],
  ['shell quotes','"\'" + value.replaceAll("\'", "\'\\"\'\\"\'") + "\'"'],
 ] as const)expect(find('sample',old).map(entry=>entry.split(': ')[1]),old).toContain(rule);
 const found=files.flatMap(file=>find(file,readFileSync(file,'utf8'))).sort();
 expect(found).toEqual([
  // The one command under the exception: a test runs it, and the shipped doctor reference names it.
  'src/operations/project/doctor/index.ts: quote function: singleQuote(root',
  "src/operations/project/doctor/index.ts: shell quotes: .replace(/'/g",
  // Machine argument lists. No text holds them: `recovery.argv`, the arguments of the Copilot hook run, and the
  // start of a newer version by `make-docs update`.
  'src/self/update/command.ts: argument array: "--target", currentFolder',
  'src/operations/installed-assets.ts: argument array: "--target", targetRoot',
  'src/store/agent-hook-runs.ts: argument array: "--target-root", root',
  // The words that the person typed, in the text of an unknown command.
  'src/run/cli.ts: rendered argument array: argv.join(',
  // The text of an installed hook script or hook entry, not a command for the person.
  "src/git-hooks.ts: shell quotes: .replace(/'/g","src/harness-access/native.ts: shell quotes: .replace(/'/g",
  // SQL text.
  'src/store/database.ts: shell quotes: .replaceAll("\'"','src/store/maintenance.ts: shell quotes: .replaceAll("\'"',
  // Evidence commands: a work unit, a note, and JSON values. None is a folder path.
  'src/store/evidence-events.ts: shell quotes: .replaceAll("\'"','src/store/evidence-transfer.ts: shell quotes: .replaceAll("\'"',
 ].sort());
});
it('#88: each next action that names a command for a folder gives the path as text after the command',async()=>{
 const {projectFolderNextAction,isPlainCommandWord,commandPathWord,commandPathValues,joinNextActions}=await import('../src/project-folder-next-action');
 const {skillChangesNextAction}=await import('../src/migration'),{skillAdoptionRecoveryAction}=await import('../src/skills-adoption'),{settleChoices}=await import('../src/operations/work/work-store/conflict-report');
 const {checkoutReleaseApplyNextAction,canonicalInstallationPath}=await import('../src/store/installation-state');
 const folder='/fixture/my project/$(x) `y` "z" C:\\Users\\me',digest='a'.repeat(64);
 const commands=(text:string)=>[...text.matchAll(/`([^`]*)`/g)].map(match=>match[1]);
 // A plain folder shows that no command holds the path. The unsafe folder shows the exact text.
 const plain='/fixture/project',texts=(root:string)=>[skillChangesNextAction(2,root),skillAdoptionRecoveryAction(root,'op-1'),checkoutReleaseApplyNextAction(root,'checkout-1',digest)];
 for(const text of texts(plain)){
  expect(commands(text).length).toBeGreaterThan(0);
  for(const command of commands(text)){expect(command).not.toContain(plain);expect(command).not.toMatch(/--target/);}
  expect(text.endsWith(` Project folder: ${plain}`)).toBe(true);
 }
 expect(skillChangesNextAction(2,folder)).toBe(`Full setup leaves 2 Skill file changes to \`make-docs setup skills\`. Go to the project folder and run \`make-docs setup skills\` there to apply them. Project folder: ${folder}`);
 expect(skillChangesNextAction(1)).toBe('Full setup leaves 1 Skill file change to `make-docs setup skills`. Run it to apply that change.');
 expect(skillAdoptionRecoveryAction(folder,'op-1')).toBe(`Go to the project folder and run \`make-docs project state recover op-1 --resume --dry-run\` there to inspect the recovery. Project folder: ${folder}`);
 expect(checkoutReleaseApplyNextAction(folder,'checkout-1',digest)).toMatch(new RegExp(`^Go to the project folder and run \`.*make-docs project release apply --checkout "checkout-1" --review ${digest}\` there to release the claim\\. Project folder: `));
 expect(checkoutReleaseApplyNextAction(folder,'checkout-1',digest).endsWith(` Project folder: ${folder}`)).toBe(true);
 expect(canonicalInstallationPath).toBeTypeOf('function');
 // A relative path value stays in a command only when it is a plain word in every shell.
 for(const word of ['docs/work/2026-01-01-x/01-phase.md','docs/a=docs/b','a_b.c:d@e+f'])expect(isPlainCommandWord(word)).toBe(true);
 for(const word of ['docs/my work','a$b','a`b','a"b',"a'b",'C:\\Users\\me','a%PATH%','--flag','=ls','=','@scope/x','a;b','a&b','a|b','a(b)','','a*b'])expect(isPlainCommandWord(word)).toBe(false);
 expect(commandPathValues('--exclude','<path>',[])).toEqual({args:'',note:''});
 expect(commandPathValues('--exclude','<path>',['docs/a','docs/b'])).toEqual({args:' --exclude docs/a --exclude docs/b',note:''});
 // A value that starts with `-` gets `./`, so the parser does not read it as a flag. zsh expands a word that starts with `=`.
 expect(commandPathWord('--cache')).toBe('./--cache');expect(commandPathWord('./--cache')).toBe('./--cache');expect(commandPathWord('docs/a')).toBe('docs/a');expect(commandPathWord('=ls')).toBeNull();expect(commandPathWord('-my folder')).toBeNull();
 expect(commandPathValues('--exclude','<path>',['--cache'])).toEqual({args:' --exclude ./--cache',note:''});
 // Each unsafe value has its own line, so a comma in a value does not look like two values. A plain value stays in the command.
 const mixed=commandPathValues('--exclude','<path>',['docs/a','docs/my work','a, b','=ls','-my folder']);
 expect(mixed).toEqual({args:' --exclude docs/a --exclude <path>',note:' Give `--exclude <path>` once for each of these values. Each line is one value:\n  docs/my work\n  a, b\n  =ls\n  ./-my folder\n'});
 const listed=projectFolderNextAction(`make-docs project doctor check${mixed.args}`,`to check.${mixed.note}`,plain);
 expect(listed.endsWith('\n  ./-my folder\nProject folder: /fixture/project')).toBe(true);expect(joinNextActions([listed,'Next text.'])).toBe(`${listed}\nNext text.`);
 const safe=settleChoices('both-changed','docs/work/x/01-phase.md'),unsafe=settleChoices('both-changed',"docs/work/it's spaced/01-phase.md");
 for(const choice of safe){expect(choice.command).toContain(' docs/work/x/01-phase.md');expect(choice.effect).not.toContain('<path>');}
 for(const choice of unsafe){expect(choice.command).toContain('<path>');expect(choice.command).not.toContain('spaced');expect(choice.effect.endsWith(" Put the path of this file in place of `<path>`: docs/work/it's spaced/01-phase.md")).toBe(true);}
 // A path ends its line: the next action after it starts on a new line. Other parts join with one space, as before.
 const {setupFollowUpAction}=await import('../src/migration');
 expect(joinNextActions(['Add the entry.','Run setup again.'])).toBe('Add the entry. Run setup again.');
 expect(joinNextActions([projectFolderNextAction('make-docs setup system','again.',folder),'docs/a.md is kept unchanged.'])).toBe(`Go to the project folder and run \`make-docs setup system\` there again. Project folder: ${folder}\ndocs/a.md is kept unchanged.`);
 expect(joinNextActions([])).toBe('');
 expect(setupFollowUpAction(projectFolderNextAction('make-docs setup system','again.',plain),1,plain)).toBe('Go to the project folder and run `make-docs setup system` there again. Project folder: /fixture/project\nFull setup leaves 1 Skill file change to `make-docs setup skills`. Go to the project folder and run `make-docs setup skills` there to apply that change. Project folder: /fixture/project');
 // A saved next action is cut at 1024 characters. The command comes first, so the cut never reaches it.
 const long=projectFolderNextAction('make-docs project state status','before recovery.',`/${'long-folder/'.repeat(120)}`).slice(0,1024);
 expect(long.startsWith('Go to the project folder and run `make-docs project state status` there before recovery. Project folder: /long-folder/')).toBe(true);expect(long).toHaveLength(1024);
 expect(projectFolderNextAction('make-docs setup','again.',folder)).toBe(`Go to the project folder and run \`make-docs setup\` there again. Project folder: ${folder}`);
});
