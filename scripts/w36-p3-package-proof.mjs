import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,cpSync,renameSync,readdirSync,statSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const repo=process.cwd(), temp=mkdtempSync(path.join(os.tmpdir(),'w36-p3-eb2-'));
const env={...process.env, HOME:path.join(temp,'home'), MAKE_DOCS_HOME:path.join(temp,'store'), CODEX_HOME:path.join(temp,'codex'), CLAUDE_CONFIG_DIR:path.join(temp,'claude'), COPILOT_HOME:path.join(temp,'copilot'), npm_config_prefix:path.join(temp,'prefix'), npm_config_cache:path.join(temp,'npm-cache'), npm_config_audit:'false', npm_config_fund:'false', npm_config_prefer_offline:'true', MAKE_DOCS_HARNESS_CALLER_IDENTITY:''};
for(const k of ['HOME','CODEX_HOME','CLAUDE_CONFIG_DIR','COPILOT_HOME','npm_config_prefix']) mkdirSync(env[k],{recursive:true});
assert(env.MAKE_DOCS_HOME && env.MAKE_DOCS_HOME.startsWith(temp));
function run(cmd,args,cwd=repo,ok=true){const r=spawnSync(cmd,args,{cwd,env,encoding:'utf8',timeout:180000});if(ok) assert.equal(r.status,0,`${cmd} ${args.join(' ')}\n${r.stderr}\n${r.stdout}`);return r;}
run('npm',['pack','./packages/cli','--pack-destination',temp,'--json']);
const pack=[{filename:readdirSync(temp).find(p=>p.endsWith('.tgz'))}];
const tar=path.join(temp,pack[0].filename), sha=createHash('sha256').update(readFileSync(tar)).digest('hex');
run('npm',['install','--global','--prefix',env.npm_config_prefix,'--ignore-scripts','--no-audit','--no-fund',tar]);
const bin=path.join(env.npm_config_prefix,'bin/make-docs');
const results=[];
function snapshot(dir){if(!existsSync(dir))return {};return Object.fromEntries(readdirSync(dir,{recursive:true}).sort().filter(p=>statSync(path.join(dir,p)).isFile()).map(p=>{const f=path.join(dir,p),s=statSync(f);return[p,{sha:createHash('sha256').update(readFileSync(f)).digest('hex'),mtime:s.mtimeMs}]}));}
for(const runner of ['installed','npx']){
 const base=path.join(temp,runner);mkdirSync(base);env.MAKE_DOCS_HOME=path.join(base,'store');for(const [k,dir] of [['HOME','home'],['CODEX_HOME','codex'],['CLAUDE_CONFIG_DIR','claude'],['COPILOT_HOME','copilot']]){env[k]=path.join(base,dir);mkdirSync(env[k]);}
 const cli=(args,cwd=base,ok=true)=>runner==='installed'?run(bin,args,cwd,ok):run('npm',['exec','--yes','--package',tar,'--','make-docs',...args],cwd,ok);
 const json=(args,cwd=base)=>JSON.parse(cli(args,cwd).stdout);
 const a=path.join(base,'a'),b=path.join(base,'b');mkdirSync(a);
 const setup=json(['setup','--target',a,'--yes','--codex-method','mcp','--claude-code-method','none','--no-github-copilot','--no-skills','--project-resources','none','--json']);
 assert.equal(setup.status,'complete',JSON.stringify(setup));
 cpSync(a,b,{recursive:true});
 const before=cli(['setup','--adopt','--yes','--json'],b,false);assert.notEqual(before.status,0);assert.match(before.stderr+before.stdout,/already has this project ID/);
 const preview=json(['project','checkout','preview','--json'],b);const value=preview.result??preview.value??preview;
 const applied=json(['project','checkout','apply','--review',value.separateReviewDigest,'--json'],b);const registration=applied.result??applied.value??applied;
 assert.match(registration.nextAction,/setup --adopt --yes.*complete the install/);
 assert.equal(registration.nextAction.includes('npx'),runner==='npx');
 assert.match(registration.nextAction,/Your machine setup is reused\./);
 const hostBefore=snapshot(env.HOME);assert(hostBefore[".codex/config.toml"], "The native snapshot must contain the real fixture entry");
 const adopt=json(['setup','--adopt','--yes','--json'],b);
 const hostImmediatelyAfter=snapshot(env.HOME); // Required immediate post-adopt byte/time capture.
 writeFileSync(path.join(base,'post-adopt-native-snapshot.json'),JSON.stringify(hostImmediatelyAfter,null,2));
 assert.equal(adopt.status,'complete',JSON.stringify(adopt));assert.deepEqual(hostImmediatelyAfter,hostBefore);
 const client=new Client({name:'w36-p3-proof',version:'1.0.0'},{capabilities:{}});
 const transport=new StdioClientTransport({command:runner==='installed'?bin:'npm',args:runner==='installed'?['mcp','--profile','setup']:['exec','--yes','--package',tar,'--','make-docs','mcp','--profile','setup'],cwd:b,env,stderr:'pipe'});
 await client.connect(transport);
 let check;
 try { const response=await client.callTool({name:'setup_status',arguments:{targetDir:b,methods:{codex:'mcp','claude-code':'none','github-copilot':'none'}}});assert(!response.isError);check=JSON.parse(response.content.find(c=>c.type==='text').text).result.machine; }
 finally {await client.close();}
 assert(check.states.length===1 && check.states.every(row=>row.state==='current'));assert.deepEqual(snapshot(env.HOME),hostImmediatelyAfter);
 const already=cli(['setup','--adopt','--yes','--json'],b,false);assert.notEqual(already.status,0);assert.match(already.stderr+already.stdout,/cannot be adopted yet/);
 const native=path.join(env.HOME,'.codex/config.toml'), nativeBytes=readFileSync(native);
 const r24=[];
 for(const state of ['missing','invalid-key']) {
   if(state==='missing')rmSync(native);
   else writeFileSync(native,nativeBytes.toString().replace(/(MAKE_DOCS_MCP_CONNECTION_KEY\s*=\s*")[^"]+/, '$1invalid-fixture-key'));
   const other=path.join(base,state);cpSync(a,other,{recursive:true});
   const p=json(['project','checkout','preview','--json'],other);
   const registered=json(['project','checkout','apply','--review',p.separateReviewDigest,'--json'],other);
   assert(!registered.nextAction.includes('Your machine setup is reused.'));
   r24.push({state,lineAbsent:true});
 }
 results.push({runner,R24:{currentLinePresent:true,noncurrent:r24}});
 results.push({runner,R17:{install:'passed',nativeBytesAndTimes:'passed',keyUnchanged:'passed',machineCurrent:'passed'},R18:'passed',registration:registration.nextAction,nativeSnapshot:path.relative(temp,path.join(base,'post-adopt-native-snapshot.json')),systemCheck:{states:check.states.map(({harness,method,state,keyDecision,keyReason})=>({harness,method,state,keyDecision,keyReason}))}});
}
// MD10-D1/D2 exact two-home, moved-holder, cloned-occupant scenario.
const homes=path.join(temp,'foreign-claim');mkdirSync(homes);
const p=path.join(homes,'P'),x=path.join(homes,'X'),bSource=path.join(homes,'B');
const configureHome=(label)=>{env.HOME=path.join(homes,label);mkdirSync(env.HOME);env.MAKE_DOCS_HOME=path.join(env.HOME,'store');env.CODEX_HOME=path.join(env.HOME,'codex');env.CLAUDE_CONFIG_DIR=path.join(env.HOME,'claude');env.COPILOT_HOME=path.join(env.HOME,'copilot');};
const setupArgs=['setup','--yes','--codex-method','none','--claude-code-method','none','--no-github-copilot','--no-skills','--project-resources','none','--json'];
configureHome('H1');mkdirSync(p);run(bin,[...setupArgs,'--target',p]);const storeA=env.MAKE_DOCS_HOME;
configureHome('H2');mkdirSync(bSource);run(bin,[...setupArgs,'--target',bSource]);
run('git',['init','-q',bSource]);run('git',['-C',bSource,'add','-A']);run('git',['-C',bSource,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture']);
renameSync(p,x);run('git',['clone','-q',bSource,p]);env.HOME=path.join(homes,'H1');env.MAKE_DOCS_HOME=storeA;
const foreign=JSON.parse(run(bin,['project','state','status','--target-root',p,'--json']).stdout);
assert.equal(foreign.status,'ownership-unverified');assert.equal(foreign.pathClaim.release.blocker,'release-unavailable-in-this-version');
for(const command of [['project','checkout','preview'],['project','move','preview']]){const preview=JSON.parse(run(bin,[...command,'--target-root',p,'--json']).stdout);assert.deepEqual(preview.pathClaim,foreign.pathClaim);}
results.push({case:'MD10-D1/D2 exact clone scenario',status:'passed',holder:foreign.pathClaim.holder.projectId,occupant:foreign.pathClaim.occupant.projectId});
const report={tarballSha256:sha,tarball:path.basename(tar),results};writeFileSync(path.join(temp,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
