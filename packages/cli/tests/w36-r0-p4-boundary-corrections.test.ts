import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,readdirSync,realpathSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {planInstall,applyInstallPlan} from '../src/install';import {defaultSelections} from '../src/profile';
import {readInstallationStatus} from '../src/store/installation-state';
import {callMakeDocsMcpTool} from '../src/mcp/tools';
const published210=process.env.MAKE_DOCS_P4_PUBLISHED_210;
let root:string;
beforeEach(()=>{root=realpathSync(mkdtempSync(path.join(os.tmpdir(),'make-docs-p4-boundaries-')));for(const [key,dir] of Object.entries({HOME:'home',USERPROFILE:'home',MAKE_DOCS_HOME:'store',CODEX_HOME:'codex',CLAUDE_CONFIG_DIR:'claude',COPILOT_HOME:'copilot',XDG_CONFIG_HOME:'config',NPM_CONFIG_PREFIX:'prefix',npm_config_cache:'cache'}))vi.stubEnv(key,path.join(root,dir));});
afterEach(()=>{vi.unstubAllEnvs();rmSync(root,{recursive:true,force:true});});
const binary=path.resolve('dist/index.js');
function cli(executable:string,args:string[],cwd:string){if(args[0]==='project'&&!args.includes('--json'))args=[...args,'--json'];const p=spawnSync(process.execPath,[executable,...args],{env:process.env,cwd,encoding:'utf8',timeout:60000});expect(p.error).toBeUndefined();const text=(p.stdout+p.stderr).trim();for(const stream of [p.stdout,p.stderr]){try{return JSON.parse(stream);}catch{}}for(const line of text.split('\n')){try{return JSON.parse(line);}catch{}}throw new Error(text);}
async function install(targetDir:string){const selections=defaultSelections();selections.resourceProjection=[];const plan=await planInstall({targetDir,selections,existingManifest:null});return applyInstallPlan({targetDir,plan,existingManifest:null}).manifest;}
it('MD7-U42: authenticated nested diagnostics agree with CLI without granting writes or changing files',async()=>{
 const parent=path.join(root,'parent');await install(parent);const child=path.join(parent,'child');const manifest=await install(child);
 rmSync(path.join(child,'.make-docs'),{recursive:true});mkdirSync(path.join(child,'.make-docs/backup'),{recursive:true});
 const {prepareGenericMcpSetup,applyGenericMcpSetup}=await import('../src/generic-mcp-setup');const {verifyMakeDocsExecutable}=await import('../src/harness-access');
 const prepared=prepareGenericMcpSetup({clientLabel:'boundary',storeRoot:process.env.MAKE_DOCS_HOME!,executable:verifyMakeDocsExecutable({executablePath:binary})});applyGenericMcpSetup(prepared);
 const env=(prepared.configuration as {mcpServers:{'make-docs':{env:Record<string,string>}}}).mcpServers['make-docs'].env;for(const [key,value]of Object.entries(env))vi.stubEnv(key,value);
 const snapshot=()=>{const rows:unknown[]=[];const visit=(dir:string)=>{for(const entry of readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())visit(p);else rows.push([path.relative(root,p),readFileSync(p).toString('base64')]);}};visit(root);return rows;};// Warm the existing SQLite read-only coordination sidecars before comparing both diagnostic routes.
 readInstallationStatus(child);const {classifyCompatibilityState}=await import('../src/compatibility');await classifyCompatibilityState({targetDir:child});const before=snapshot();
 const status=cli(binary,['project','state','status','--target-root',child],child);
 const mcp=await callMakeDocsMcpTool('project_state_status',{targetRoot:child},{profile:'setup'});
 expect(mcp.result).toMatchObject({projectId:manifest.projectId,projectRoot:child,status:'ownership-unverified',missingLocalInstallationFiles:true});expect(mcp.result).toMatchObject(status);
 const configuredWithoutGrant=await callMakeDocsMcpTool('setup_compatibility_check',{targetDir:parent},{profile:'setup'});expect(configuredWithoutGrant.result).toMatchObject({installedAssets:{state:'compatible'}});
 const compatibility=await callMakeDocsMcpTool('setup_compatibility_check',{targetDir:child},{profile:'setup'});expect(compatibility.result).toMatchObject({auditReport:null,installation:{projectId:manifest.projectId,projectRoot:child,storeHome:process.env.MAKE_DOCS_HOME,missingLocalInstallationFiles:true,nextAction:status.nextAction}});
 await expect(callMakeDocsMcpTool('project_surface_ensure',{targetRoot:child,surface:'assets',allowWrite:true},{profile:'setup'})).rejects.toMatchObject({code:'store-not-configured'});
 const empty=path.join(root,'unregistered');mkdirSync(empty);const emptyDiagnostic=await callMakeDocsMcpTool('setup_compatibility_check',{targetDir:empty},{profile:'setup'});expect(emptyDiagnostic.result).toMatchObject({state:'unknown-shape',auditReport:null,installation:{projectId:null,projectRoot:empty,storeHome:process.env.MAKE_DOCS_HOME}});
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js');const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js');
 const client=new Client({name:'p4-boundary',version:'1.0.0'});const transport=new StdioClientTransport({command:process.execPath,args:[binary,'mcp','--profile','setup'],cwd:child,env:process.env as Record<string,string>,stderr:'pipe'});
 try {await client.connect(transport);const statusReply=await client.callTool({name:'project_state_status',arguments:{targetRoot:child}});expect(statusReply.isError).not.toBe(true);expect(statusReply.structuredContent).toMatchObject({result:{projectId:manifest.projectId,projectRoot:child,status:'ownership-unverified',missingLocalInstallationFiles:true}});
 const compatibilityReply=await client.callTool({name:'setup_compatibility_check',arguments:{targetDir:child}});expect(compatibilityReply.isError).not.toBe(true);expect(compatibilityReply.structuredContent).toMatchObject({result:{installation:{projectId:manifest.projectId,projectRoot:child,storeHome:process.env.MAKE_DOCS_HOME,missingLocalInstallationFiles:true}}});
 const writeReply=await client.callTool({name:'project_surface_ensure',arguments:{targetRoot:child,surface:'assets',allowWrite:true}});expect(writeReply.isError).toBe(true);expect(JSON.stringify(writeReply)).toContain('store-not-configured');
 } finally {await client.close();}
 const key=process.env.MAKE_DOCS_MCP_CONNECTION_KEY;vi.stubEnv('MAKE_DOCS_MCP_CONNECTION_KEY','invalid');
 await expect(callMakeDocsMcpTool('project_state_status',{targetRoot:child},{profile:'setup'})).rejects.toMatchObject({code:'store-denied'});
 await expect(callMakeDocsMcpTool('setup_compatibility_check',{targetDir:child},{profile:'setup'})).rejects.toMatchObject({code:'store-denied'});vi.stubEnv('MAKE_DOCS_MCP_CONNECTION_KEY',key!);
 const after=snapshot();expect(after,JSON.stringify(after.filter(row=>!before.some(old=>JSON.stringify(old)===JSON.stringify(row))).map(row=>(row as string[])[0]))).toEqual(before);expect(readInstallationStatus(child).nextAction).toContain('No parent project configuration');
});
it.skipIf(!published210)('W36-I9: published 2.1.0 prepared layout permits printed upgrade recovery and then requires fresh byte proof',async()=>{
 const published=published210!;
 const project=path.join(root,'project');mkdirSync(project);
 expect(cli(published,['setup','--target',project,'--yes','--no-skills','--project-resources','none','--codex-method','none','--claude-code-method','none','--github-copilot-method','none','--json'],project).status).toBe('complete');
 mkdirSync(path.join(project,'docs/artifacts'),{recursive:true});writeFileSync(path.join(project,'docs/artifacts/note.md'),'User note.\n');const router=path.join(project,'AGENTS.md');writeFileSync(router,readFileSync(router,'utf8')+'\n[Note](docs/artifacts/note.md)\n');
 const preview=cli(published,['project','layout','preview','--target-root',project],project);const prepared=cli(published,['project','layout','prepare','--target-root',project,'--review',preview.reviewDigest,'--mode','cli'],project);
 const refusal=cli(binary,['project','layout','apply',prepared.operationId,'--target-root',project],project);expect(refusal.code).toBe('upgrade-required');
 const bin=path.join(root,'bin');mkdirSync(bin);writeFileSync(path.join(bin,'make-docs'),'#!/bin/sh\nexec '+JSON.stringify(process.execPath)+' '+JSON.stringify(binary)+' "$@"\n',{mode:0o755});
 const recovery=spawnSync('/bin/sh',['-c',refusal.recovery.command+' --json'],{cwd:project,env:{...process.env,PATH:bin+path.delimiter+process.env.PATH},encoding:'utf8',timeout:60000});expect(recovery.error).toBeUndefined();const result=JSON.parse(recovery.stdout);expect(result.status).toBe('complete');expect(result.retiredLayoutOperationIds).toEqual([prepared.operationId]);expect(result.nextAction).toContain('Preview and prepare a new layout.');
 const stale=cli(binary,['project','layout','apply',prepared.operationId,'--target-root',project],project);expect(stale).toMatchObject({code:'snapshot-drift',nextAction:'Preview and prepare a new layout.'});
 const fresh=cli(binary,['project','layout','preview','--target-root',project],project);const next=cli(binary,['project','layout','prepare','--target-root',project,'--review',fresh.reviewDigest,'--mode','cli'],project);const applied=cli(binary,['project','layout','apply',next.operationId,'--target-root',project],project);expect(applied.status,JSON.stringify(applied)).toBe('completed');expect(readFileSync(path.join(project,'docs/assets/project/note.md'),'utf8')).toBe('User note.\n');
});

it('W36-I9 safety: an applied step, failed attempt, or manual layout still requires recovery',async()=>{
 const project=path.join(root,'project');await install(project);mkdirSync(path.join(project,'docs/artifacts'),{recursive:true});writeFileSync(path.join(project,'docs/artifacts/note.md'),'Note.\n');
 const {previewProjectLayout}=await import('../src/layout-plan');const {prepareProjectLayout}=await import('../src/store/layout-state');const {withInstallationDatabase}=await import('../src/store/installation-state');
 const plan=previewProjectLayout(project),prepared=prepareProjectLayout(project,plan.digest,'cli');expect(readInstallationStatus(project)).toMatchObject({status:'recovery-required',pendingOperation:{operation_id:prepared.operationId},nextAction:expect.stringContaining(`project layout apply ${prepared.operationId}`)});
 expect(()=>prepareProjectLayout(project,plan.digest,'cli')).toThrow(`project layout apply ${prepared.operationId}`);
 withInstallationDatabase(project,db=>db.prepare('UPDATE installation_steps SET applied=1 WHERE operation_id=?').run(prepared.operationId));expect(readInstallationStatus(project).status).toBe('recovery-required');
 withInstallationDatabase(project,db=>{db.prepare('UPDATE installation_steps SET applied=0 WHERE operation_id=?').run(prepared.operationId);db.prepare("UPDATE installation_operations SET status='failed' WHERE operation_id=?").run(prepared.operationId);});expect(readInstallationStatus(project).status).toBe('recovery-required');
 withInstallationDatabase(project,db=>db.prepare("UPDATE installation_operations SET status='rolled-back' WHERE operation_id=?").run(prepared.operationId));
 const manual=prepareProjectLayout(project,plan.digest,'manual');expect(readInstallationStatus(project).status).toBe('recovery-required');expect(manual.mode).toBe('manual');
});

it('review attempt 2: unchanged setup and a machine config change retain the prepared-layout review and a non-looping exit',async()=>{
 mkdirSync(process.env.HOME!,{recursive:true});
 const project=path.join(root,'project');mkdirSync(project);
 const args=['setup','--target',project,'--yes','--no-skills','--project-resources','none','--codex-method','none','--github-copilot-method','none','--json'];
 expect(cli(binary,[...args,'--claude-code-method','none'],project).status).toBe('complete');
 mkdirSync(path.join(project,'docs/artifacts'),{recursive:true});writeFileSync(path.join(project,'docs/artifacts/note.md'),'Pending note.\n');
 const {previewProjectLayout}=await import('../src/layout-plan');const {prepareProjectLayout}=await import('../src/store/layout-state');const {pendingLayoutApplyNextAction}=await import('../src/store/installation-state');
 const preview=previewProjectLayout(project),prepared=prepareProjectLayout(project,preview.digest,'cli');
 for(const method of ['none','mcp']) {
  const result=cli(binary,[...args,'--claude-code-method',method],project);
  expect(result.status,JSON.stringify(result)).toBe('blocked');expect(result.projectRecovery).toMatchObject({operationId:prepared.operationId,operation:'project.layout.prepare'});
  expect(result.nextAction).toContain(`project layout apply ${prepared.operationId}`);expect(result.nextAction).not.toMatch(/setup again|run.*setup/i);expect(result.projectRecovery.nextAction).toBe(result.nextAction);
  expect(readInstallationStatus(project)).toMatchObject({status:'recovery-required',pendingOperation:{operation_id:prepared.operationId}});
 }
 const humanArgs=args.filter(value=>value!=='--json');
 const humanEntry=path.join(root,'human-cli.mjs');writeFileSync(humanEntry,`Object.defineProperty(process.stdout,'isTTY',{value:true});process.argv[1]=${JSON.stringify(binary)};await import(${JSON.stringify(binary)});`);
 const blockedText=spawnSync(process.execPath,[humanEntry,...humanArgs,'--claude-code-method','none'],{cwd:project,env:process.env,encoding:'utf8',timeout:60000});expect(blockedText.error).toBeUndefined();
 const reason='This setup run cannot retire the prepared layout before its other work. Apply the reviewed layout first.';
 expect(blockedText.stdout.split(reason)).toHaveLength(2);expect((blockedText.stdout.match(/Next:/g) ?? [])).toHaveLength(1);
 const previous=process.argv[1];process.argv[1]='/cache/_npx/fixture/node_modules/@brucewaynedecoy/make-docs/dist/index.js';
 try {expect(pendingLayoutApplyNextAction(project)).toContain('npx "@brucewaynedecoy/make-docs@');}finally{process.argv[1]=previous;}
 expect(readFileSync(path.join(project,'docs/artifacts/note.md'),'utf8')).toBe('Pending note.\n');
 humanArgs[humanArgs.indexOf('--project-resources')+1]='template';
 const appliedText=spawnSync(process.execPath,[humanEntry,...humanArgs,'--claude-code-method','none'],{cwd:project,env:process.env,encoding:'utf8',timeout:60000});expect(appliedText.error).toBeUndefined();expect(appliedText.status,appliedText.stdout+appliedText.stderr).toBe(0);
 expect(appliedText.stdout).toContain(`Retired prepared layout operations: ${prepared.operationId}.`);expect(appliedText.stdout.split('Preview and prepare a new layout.')).toHaveLength(2);

});
