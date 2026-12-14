import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parse, stringify } from 'yaml';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const [fixtureInput, baseline210, baseline211, candidate, output] = process.argv.slice(2);
assert(fixtureInput && baseline210 && baseline211 && candidate && output, 'Pass fixture root, published 2.1.0 CLI, published 2.1.1 CLI, candidate CLI, and output file.');
const fixture = realpathSync(fixtureInput);
assert(fixture.startsWith(realpathSync(os.tmpdir()) + path.sep), 'Proof must use an isolated temporary root.');
assert(path.basename(fixture).startsWith('make-docs-w36-p4'), 'Unexpected fixture root.');
for (const binary of [baseline210, baseline211, candidate]) assert(existsSync(binary));
for (const [binary,version] of [[baseline210,"2.1.0"],[baseline211,"2.1.1"]]) assert.equal(JSON.parse(readFileSync(path.join(path.dirname(binary),"..","package.json"),"utf8")).version,version);
const digest = value => createHash('sha256').update(value).digest('hex');
const canonical = value => JSON.stringify(value, (_, entry) => typeof entry === 'bigint' ? String(entry) : entry);
function files(root) {
  if (!existsSync(root)) return [];
  const rows = [];
  const visit = directory => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.isFile()) rows.push({path: path.relative(root, absolute).split(path.sep).join('/'), digest: digest(readFileSync(absolute)), mtime: statSync(absolute).mtimeMs});
    }
  };
  visit(root);
  return rows.sort((a,b) => a.path.localeCompare(b.path));
}
function storeRows(store) {
  const file = path.join(store, 'store.db');
  if (!existsSync(file)) return [];
  const db = new DatabaseSync(file, {readOnly:true});
  try {
    return db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({name}) => {
      const raw = db.prepare(`SELECT * FROM "${name.replaceAll('"','""')}"`).all();
      const rows = raw.map(canonical).sort();
      let records;
      if (name === 'installation_ledgers') records = raw.map(row => {
        const manifest = JSON.parse(row.manifest_json);
        return {checkoutId:row.checkout_id, schemaVersion:manifest.schemaVersion, packageVersion:manifest.packageVersion, files:manifest.files, routerOwnership:manifest.routerOwnership, resourceProjection:manifest.resourceProjection};
      });
      if (name === 'installation_checkouts') records = raw;
      if (name === 'tool_operations') records = raw.filter(row => String(row.operation).startsWith('setup.system.receipt')).map(row => ({operationId:row.operation_id,operation:row.operation,status:row.status,receipt:JSON.parse(row.metadata_json)}));
      return {table:name, count:rows.length, digest:digest(canonical(rows)), ...(records ? {records} : {})};
    });
  } finally { db.close(); }
}
function snapshot(f) {
  return {project:files(f.project), host:files(f.home), storeRows:storeRows(f.store), globalConfig:existsSync(path.join(f.store,'config.json')) ? digest(readFileSync(path.join(f.store,'config.json'))) : null, mcpConnections:existsSync(path.join(f.store,'config.json')) ? Object.entries(JSON.parse(readFileSync(path.join(f.store,'config.json'),'utf8')).settings?.harnesses??{}).filter(([,value])=>value.mcpConnection).map(([harness,value])=>({harness,...value.mcpConnection})) : [], locks:['installation-bootstrap.lock','global-assets.lock','installation-lease-recovery.lock','removal.lock'].map(name => ({name,digest:existsSync(path.join(f.store,name)) ? digest(readFileSync(path.join(f.store,name))) : null}))};
}
function run(f, binary, argv) {
  const child = spawnSync(process.execPath, [binary,...argv], {cwd:f.project,env:f.env,encoding:'utf8',timeout:60000});
  return decode(child);
}
function decode(child) {
  assert.ifError(child.error);
  let value = null;
  for (const stream of [child.stdout,child.stderr]) {
    for (let start=stream.indexOf('{'); start>=0; start=stream.indexOf('{',start+1)) {
      let depth=0, quoted=false, escaped=false;
      for (let end=start; end<stream.length; end++) {
        const char=stream[end];
        if(quoted) { if(escaped) escaped=false; else if(char==='\\') escaped=true; else if(char==='"') quoted=false; continue; }
        if(char==='"') quoted=true;
        else if(char==='{') depth++;
        else if(char==='}' && --depth===0) { try { const parsed=JSON.parse(stream.slice(start,end+1)); if(parsed.schemaVersion || typeof parsed.ok==='boolean') value=parsed; } catch {} break; }
      }
      if(value) break;
    }
    if(value) break;
  }
  return {status:child.status, value};
}
function runCommand(f, command) {
  const bin=path.resolve(path.dirname(candidate),'..','..','..','.bin');
  return decode(spawnSync('sh',['-c',command],{cwd:f.project,env:{...f.env,PATH:bin+path.delimiter+f.env.PATH},encoding:'utf8',timeout:60000}));
}
function mcpConnection(f) {
  const toml = path.join(f.home,'.codex/config.toml');
  if (!existsSync(toml)) return {};
  const text = readFileSync(toml,'utf8');
  return Object.fromEntries(['MAKE_DOCS_MCP_CONNECTION_ID','MAKE_DOCS_MCP_CONNECTION_KEY'].map(key => [key,new RegExp(`${key}\\s*=\\s*"([^"]+)"`).exec(text)?.[1]]).filter(([,value])=>value));
}
async function mcp(f, name, args, connection) {
  const client = new Client({name:'w36-p4-upgrade-proof',version:'1'}, {capabilities:{}});
  const transport = new StdioClientTransport({command:process.execPath,args:[candidate,'mcp','--profile','setup'],cwd:f.project,env:{...f.env,...connection},stderr:'pipe'});
  await client.connect(transport);
  try {
    const result = await client.callTool({name,arguments:args});
    const block = result.content.find(block=>block.type==='text');
    return {isError:result.isError===true,value:JSON.parse(block.text)};
  } finally { await client.close(); }
}
const reports = [];
const variants = process.env.MAKE_DOCS_P4_PROOF_VARIANTS === '' ? [] : process.env.MAKE_DOCS_P4_PROOF_VARIANTS?.split(',') ?? ['none','configured','edited','resources','config-none'];
assert(variants.every(variant=>['none','configured','edited','resources','config-none','carried'].includes(variant)));
for (const variant of variants) {
  const editedVariant=variant==='edited'||variant==='carried';
  const root = path.join(fixture,`final-${variant}`);
  assert(!existsSync(root), `Scenario already exists: ${variant}`);
  const f = {root,home:path.join(root,'home'),store:path.join(root,'store'),project:path.join(root,'project')};
  mkdirSync(f.home,{recursive:true}); mkdirSync(f.project);
  f.env=Object.fromEntries(Object.entries(process.env).filter(([key,value])=>value!==undefined && ['PATH','TMPDIR','TMP','TEMP','SystemRoot','WINDIR','PATHEXT','LANG','LC_ALL'].includes(key)));
  Object.assign(f.env,{HOME:f.home,USERPROFILE:f.home,MAKE_DOCS_HOME:f.store,CODEX_HOME:path.join(f.home,'.codex'),CLAUDE_CONFIG_DIR:path.join(f.home,'.claude'),COPILOT_HOME:path.join(f.home,'.copilot'),XDG_CONFIG_HOME:path.join(f.home,'.config'),NPM_CONFIG_PREFIX:path.join(root,'prefix'),npm_config_userconfig:path.join(f.home,'.npmrc')});
  assert(f.env.MAKE_DOCS_HOME);
  const methods = variant==='configured' ? ['mcp','mcp','none'] : ['none','none','none'];
  const flags=['--codex-method',methods[0],'--claude-code-method',methods[1],'--github-copilot-method',methods[2]];
  writeFileSync(path.join(f.project,'user.txt'),'User content must survive.\n');
  if(variant==='configured') { mkdirSync(path.join(f.home,'.codex'),{recursive:true}); writeFileSync(path.join(f.home,'.codex/config.toml'),'# fixture_user_marker\n'); writeFileSync(path.join(f.home,'.claude.json'),JSON.stringify({fixtureUserSetting:true})); }
  const initial=run(f,baseline210,['setup','--yes','--target',f.project,'--project-resources',variant==='resources'||variant==='config-none'?'all':'none','--no-skills',...flags]);
  assert.equal(initial.status,0); assert.equal(initial.value.status,'complete');
  if (variant==='resources' || variant==='config-none') {
    const file=path.join(f.project,'.make-docs/config.yaml');
    const config=parse(readFileSync(file,'utf8'));
    if (variant==='resources') delete config.resourceProjection;
    else config.resourceProjection=[];
    writeFileSync(file,stringify(config));
  }
  let connection=mcpConnection(f);
  if (variant!=='configured') {
    const generic=run(f,candidate,['setup','system','--yes','--target',f.project,'--generic-mcp-client','w36-p4-proof',...flags]);
    assert.equal(generic.status,0);
    const configuration=generic.value.genericMcp?.configuration ?? generic.value.machine?.genericMcp?.configuration;
    assert(configuration,'Generic fixture connection configuration was not returned.');
    connection=configuration.mcpServers['make-docs'].env;
    const configFile=path.join(f.project,'.make-docs/config.yaml');
    const config=parse(readFileSync(configFile,'utf8'));
    config.harnessIntegrations ??=[];
    config.harnessIntegrations.push({harness:'generic-mcp-w36-p4-proof',mode:'narrow',method:'mcp',accessCeiling:{store:'write',project:'write',hostConfig:'none'}});
    writeFileSync(configFile,stringify(config));
  }
  const originalRouter=readFileSync(path.join(f.project,'AGENTS.md'),'utf8');
  if (editedVariant) {
    const router=path.join(f.project,'AGENTS.md');
    writeFileSync(router,readFileSync(router,'utf8').replace('# Agent Instructions','# User edited instructions'));
  }
  const before=snapshot(f);
  const old=run(f,baseline211,['project','surface','ensure','assets','--target-root',f.project,'--json']);
  assert.notEqual(old.status,0); assert.match(old.value.message,/Router evidence/);
  assert.deepEqual(snapshot(f),before);
  const refused=run(f,candidate,['project','surface','ensure','assets','--target-root',f.project,'--json']);
  if(variant==='resources'||variant==='config-none') assert(['upgrade-required','managed-asset-conflict'].includes(refused.value.code));
  else assert.equal(refused.value.code,editedVariant?'managed-asset-conflict':'upgrade-required');
  const afterRefusal=snapshot(f);
  assert.deepEqual(afterRefusal,before);
  if(variant==='resources') { assert.deepEqual(refused.value.recovery.keeps.resources,['contract','prompt','reference','template']); assert.equal(refused.value.recovery.keeps.resourcesSource,'ledger'); }
  if(variant==='config-none') { assert.equal(refused.value.recovery.keeps.resourcesSource,'config'); assert.equal(refused.value.recovery.resourcesPending.applied.length,4); assert.deepEqual(refused.value.recovery.resourcesPending.desired,[]); }
  const transported=await mcp(f,'project_surface_ensure',{targetRoot:f.project,surface:'assets',allowWrite:true},connection);
  assert.equal(transported.isError,true);
  assert.equal(transported.value.code,refused.value.code);
  assert.deepEqual(transported.value.compatibility,refused.value.compatibility);
  assert.deepEqual(transported.value.recovery,refused.value.recovery);
  assert.deepEqual(snapshot(f),before);
  const reviewedFlags=editedVariant?['--yes','--conflicts','keep']:refused.value.recovery.argv.includes('--yes')?[]:['--yes'];
  const dry=run(f,candidate,[...refused.value.recovery.argv.slice(1),...reviewedFlags,'--dry-run']);
  assert.equal(dry.status,0,canonical(dry.value)); assert.deepEqual(snapshot(f),before);
  const recovered=runCommand(f,refused.value.recovery.command+(reviewedFlags.length?' '+reviewedFlags.join(' '):''));
  assert.equal(recovered.status,0,canonical(recovered.value)); assert.equal(recovered.value.status,'complete');
  assert.equal(readFileSync(path.join(f.project,'user.txt'),'utf8'),'User content must survive.\n');
  const after=snapshot(f);
  const beforeFiles=new Map(before.project.map(file=>[file.path,file.digest]));
  const afterFiles=new Map(after.project.map(file=>[file.path,file.digest]));
  assert.equal(afterFiles.get('.make-docs/config.yaml'),beforeFiles.get('.make-docs/config.yaml'));
  const removed=[...beforeFiles.keys()].filter(file=>!afterFiles.has(file));
  if(variant==='resources') assert.deepEqual(removed,[]);
  if(variant==='none'||variant==='configured') {
    const visible=[...new Set([...beforeFiles.keys(),...afterFiles.keys()])].filter(file=>!file.startsWith('.make-docs/backup/')&&!file.startsWith('.make-docs/conflicts/')&&beforeFiles.get(file)!==afterFiles.get(file)).sort();
    assert.deepEqual(visible,['AGENTS.md','CLAUDE.md','docs/work/AGENTS.md','docs/work/CLAUDE.md']);
  }
  let afterRepeat=null;
  if(!editedVariant) {
    assert.deepEqual(mcpConnection(f),variant==='configured'?connection:{});
    if(variant==='configured') { assert.match(readFileSync(path.join(f.home,'.codex/config.toml'),'utf8'),/fixture_user_marker/); assert.equal(parse(readFileSync(path.join(f.home,'.claude.json'),'utf8')).fixtureUserSetting,true); }
    const retry=run(f,candidate,['project','surface','ensure','assets','--target-root',f.project,'--json']);
    assert.equal(retry.status,0);
    const repeatBefore=snapshot(f);
    const repeat=run(f,candidate,['project','surface','ensure','assets','--target-root',f.project,'--json']);
    assert.equal(repeat.status,0); assert.deepEqual(snapshot(f),repeatBefore);
    const mcpRetry=await mcp(f,'project_surface_ensure',{targetRoot:f.project,surface:'assets',allowWrite:true},connection);
    assert.equal(mcpRetry.isError,false); assert.deepEqual(snapshot(f),repeatBefore);
    afterRepeat=snapshot(f);
  } else {
    assert.match(readFileSync(path.join(f.project,'AGENTS.md'),'utf8'),/# User edited instructions/);
    const keptBefore=snapshot(f);
    assert.equal(run(f,candidate,['project','surface','ensure','assets','--target-root',f.project,'--json']).value.code,'managed-asset-conflict');
    assert.deepEqual(snapshot(f),keptBefore);
  }
  if(variant==='carried') {
    writeFileSync(path.join(f.project,'AGENTS.md'),originalRouter);
    for(const version of ['2.1.2','2.1.3']) {
      const packageRoot=path.resolve(path.dirname(candidate),'..');
      const readerRoot=path.join(root,`reader-${version}`);
      cpSync(packageRoot,readerRoot,{recursive:true});
      if(!existsSync(path.join(readerRoot,'node_modules'))) symlinkSync(path.resolve(packageRoot,'..','..'),path.join(readerRoot,'node_modules'),'dir');
      const metaFile=path.join(readerRoot,'package.json');
      const meta=JSON.parse(readFileSync(metaFile,'utf8'));meta.version=version;writeFileSync(metaFile,JSON.stringify(meta));
      const readBefore=snapshot(f);
      const result=run(f,path.join(readerRoot,'dist/index.js'),['project','surface','ensure','assets','--target-root',f.project,'--json']);
      assert.equal(result.value.code,'upgrade-required');
      assert.equal(result.value.compatibility.runningVersion,version);
      assert.equal(result.value.compatibility.assets.find(asset=>asset.path==='AGENTS.md').recordedSourceVersion,'unknown');
      assert.deepEqual(snapshot(f),readBefore);
    }
  }
  reports.push({variant,methods,baselineReproduced:true,refusalCode:refused.value.code,transportParity:true,refusalUnchanged:true,dryRunUnchanged:true,recoveryComplete:true,repeatUnchanged:!editedVariant,before,afterRefusal,afterRecovery:after,afterRepeat,carriedReaders:variant==='carried'?['2.1.2','2.1.3']:undefined,afterCarriedReads:variant==='carried'?snapshot(f):undefined});
}
if(process.env.MAKE_DOCS_P4_PROOF_MATRIX==='1') {
  const variants=['foundation','edited-current','broken','missing','unsafe','owned-older','owned-equal','owned-incomplete','owned-inactive','untracked','incomplete','ambiguous','contradictory','preserved-export','superseded-managed','conflict'];
  for(const variant of variants.filter(variant=>!process.env.MAKE_DOCS_P4_MATRIX_VARIANTS||process.env.MAKE_DOCS_P4_MATRIX_VARIANTS.split(',').includes(variant))) {
    const root=path.join(fixture,`matrix-${variant}`), home=path.join(root,'home');
    const f={root,home,store:path.join(root,'store'),project:path.join(root,'project')};
    mkdirSync(home,{recursive:true});mkdirSync(f.project);
    f.env=Object.fromEntries(Object.entries(process.env).filter(([key,value])=>value!==undefined && ['PATH','TMPDIR','TMP','TEMP','LANG','LC_ALL'].includes(key)));
    Object.assign(f.env,{HOME:home,USERPROFILE:home,MAKE_DOCS_HOME:f.store,CODEX_HOME:path.join(home,'.codex'),CLAUDE_CONFIG_DIR:path.join(home,'.claude'),COPILOT_HOME:path.join(home,'.copilot'),XDG_CONFIG_HOME:path.join(home,'.config'),NPM_CONFIG_PREFIX:path.join(root,'prefix'),npm_config_userconfig:path.join(home,'.npmrc')});
    const flags=['--codex-method','none','--claude-code-method','none','--github-copilot-method','none'];
    assert.equal(run(f,candidate,['setup','--yes','--target',f.project,'--project-resources','none','--no-skills',...flags]).status,0);
    const generic=run(f,candidate,['setup','system','--yes','--target',f.project,'--generic-mcp-client','w36-p4-proof',...flags]);
    assert.equal(generic.status,0);
    const connection=(generic.value.genericMcp?.configuration??generic.value.machine?.genericMcp?.configuration).mcpServers['make-docs'].env;
    const configPath=path.join(f.project,'.make-docs/config.yaml'), config=parse(readFileSync(configPath,'utf8'));
    config.harnessIntegrations??=[];config.harnessIntegrations.push({harness:'generic-mcp-w36-p4-proof',mode:'narrow',method:'mcp',accessCeiling:{store:'write',project:'write',hostConfig:'none'}});writeFileSync(configPath,stringify(config));
    const db=new DatabaseSync(path.join(f.store,'store.db'));db.function('make_docs_write_guard',()=>null);
    const row=db.prepare('SELECT manifest_json FROM installation_ledgers').get();
    const ledger=JSON.parse(row.manifest_json), file=path.join(f.project,'AGENTS.md'), current=readFileSync(file,'utf8');
    const managedHash=text=>digest(text.slice(text.indexOf('<!-- make-docs:begin -->')+'<!-- make-docs:begin -->'.length,text.indexOf('<!-- make-docs:end -->')).trim()+'\n');
    if(variant==='foundation') {
      for(const relative of ['.make-docs/AGENTS.md','.make-docs/CLAUDE.md']) {
        const destination=path.join(f.project,relative), old=readFileSync(destination,'utf8').replace('# Make Docs System Router','# Prior System Router');
        writeFileSync(destination,old);const hash=managedHash(old);ledger.files[relative].hash=hash;Object.assign(ledger.routerOwnership.routers[relative],{installedHash:hash,expectedSourceHash:hash});
      }
    } else if(variant==='edited-current') {
      const hash=managedHash(current.replace('# Agent Instructions','# Prior instructions'));ledger.files['AGENTS.md'].hash=hash;Object.assign(ledger.routerOwnership.routers['AGENTS.md'],{installedHash:hash,expectedSourceHash:hash});
    } else if(variant==='broken') writeFileSync(file,current.replace('<!-- make-docs:end -->',''));
    else if(variant==='missing'||variant==='unsafe') { rmSync(file);if(variant==='unsafe')symlinkSync(path.join(root,'absent'),file); }
    else if(variant==='untracked') { delete ledger.files['AGENTS.md'];delete ledger.routerOwnership.routers['AGENTS.md']; }
    else {
      const router=ledger.routerOwnership.routers['AGENTS.md'];
      if(variant.startsWith('owned-')) {
        ledger.files['AGENTS.md'].ownershipClass='project-owned';Object.assign(router,{ownershipClass:'project-owned',adoptionReceipt:{receiptId:'fixture-kept',adoptedAt:ledger.updatedAt,priorOwnershipClass:'managed-snapshot',evidenceRefs:['fixture:keep']}});
        if(variant==='owned-older')writeFileSync(file,'User prefix stays.\n'+current.replace('# Agent Instructions','# Prior instructions'));
        if(variant==='owned-incomplete')router.provenanceState='incomplete';
        if(variant==='owned-inactive')router.lifecycleDisposition='preserved-export';
      } else if(['incomplete','ambiguous','contradictory'].includes(variant)) {
        router.provenanceState=variant;
        if(variant!=='incomplete')router.competingClaims=['one','two'].map(id=>({sourcePackage:ledger.packageName,sourceVersion:ledger.packageVersion,sourceImmutableRef:`fixture:${id}`,evidenceRefs:[`fixture:${id}`]}));
      } else router.lifecycleDisposition=variant;
      ledger.packageVersion='2.1.0';for(const record of Object.values(ledger.routerOwnership.routers)){record.sourceVersion='2.1.0';record.sourceImmutableRef=`package:${ledger.packageName}@2.1.0`;}
    }
    db.prepare('UPDATE installation_ledgers SET manifest_json=?').run(JSON.stringify(ledger));db.close();
    const before=snapshot(f), guard=run(f,candidate,['project','surface','ensure','assets','--target-root',f.project,'--json']);
    const owned=['owned-older','owned-equal'].includes(variant);
    if(!owned) {
      assert.equal(guard.value.code,variant==='untracked'?'ledger-invalid':variant==='foundation'?'upgrade-required':variant==='unsafe'?'managed-asset-unsafe':'managed-asset-conflict',variant);
      assert.deepEqual(snapshot(f),before);
      const transported=await mcp(f,'project_surface_ensure',{targetRoot:f.project,surface:'assets',allowWrite:true},connection);
      assert.equal(transported.value.code,guard.value.code);assert.deepEqual(transported.value.compatibility,guard.value.compatibility);assert.deepEqual(transported.value.recovery,guard.value.recovery);assert.deepEqual(snapshot(f),before);
    } else assert.equal(guard.status,0,canonical({variant,result:guard.value}));
    if(variant==='untracked'){assert.equal(guard.value.recovery,null);reports.push({variant,packedMatrix:true,transportParity:true,refusalUnchanged:true,ledgerInvalid:true});continue;}
    const diagnostic=await mcp(f,'setup_compatibility_check',{targetDir:f.project},connection);
    assert.equal(diagnostic.isError,false,variant);
    if(variant==='unsafe') {assert.equal(guard.value.recovery,null);reports.push({variant,packedMatrix:true,refusalUnchanged:true,transportParity:true,recoveryOffered:false});continue;}
    const beforeReview=snapshot(f);
    if(!['foundation','broken','missing','edited-current'].includes(variant)) {
      for(const batch of [[],['--conflicts','overwrite']]) {
        const noChoice=run(f,candidate,['setup','reconfigure','--yes','--target',f.project,...flags,...batch]);
        if(owned)assert.equal(noChoice.status,0,variant);else assert(noChoice.status!==0||noChoice.value?.status==='blocked',variant);
        assert.equal(readFileSync(file,'utf8'),variant==='owned-older'?'User prefix stays.\n'+current.replace('# Agent Instructions','# Prior instructions'):current);
        if(!owned)assert.deepEqual(snapshot(f).storeRows,beforeReview.storeRows);
      }
    }
    const argv=['setup','reconfigure','--yes','--target',f.project,...flags,...(variant==='foundation'||variant==='missing'?[]:['--conflict-resolution',variant==='broken'?'AGENTS.md=keep':'AGENTS.md=overwrite'])];
    const dryBefore=snapshot(f), dry=run(f,candidate,[...argv,'--dry-run']);assert.equal(dry.status,0,variant);assert.deepEqual(snapshot(f),dryBefore);
    const repaired=run(f,candidate,argv);assert.equal(repaired.status,0,canonical({variant,result:repaired.value}));assert.equal(repaired.value.status,'complete',canonical({variant,result:repaired.value}));
    const ready=run(f,candidate,['project','surface','ensure','assets','--target-root',f.project,'--json']);
    if(variant==='broken') {assert.equal(ready.value.code,'managed-asset-conflict');reports.push({variant,packedMatrix:true,transportParity:true,dryRunUnchanged:true,keptProtected:true});continue;}
    assert.equal(ready.status,0,variant);
    const after=snapshot(f);assert.equal((await mcp(f,'project_surface_ensure',{targetRoot:f.project,surface:'assets',allowWrite:true},connection)).isError,false);assert.deepEqual(snapshot(f),after);
    if(variant==='owned-equal')assert.equal(after.project.find(item=>item.path==='AGENTS.md').mtime,before.project.find(item=>item.path==='AGENTS.md').mtime);
    reports.push({variant,packedMatrix:true,transportParity:true,dryRunUnchanged:true,recoveryComplete:true,repeatUnchanged:true,metadataOnly:variant==='owned-equal'});
  }
}

const scrub=(key,value)=>key==='MAKE_DOCS_MCP_CONNECTION_KEY'?'<redacted>':typeof value==='string'?[fixture,...[candidate,baseline210,baseline211].flatMap(binary=>[path.dirname(realpathSync(binary)),path.dirname(binary)])].reduce((text,root,index)=>text.replaceAll(root,index===0?'<fixture>':'<package-dist>').replaceAll(root.toLowerCase(),index===0?'<fixture>':'<package-dist>'),value).replace(/\/Users\/[^/]+/g,'<host-home>'):value;
writeFileSync(output,JSON.stringify({schemaVersion:1,results:reports},scrub,2)+'\n');
console.log(JSON.stringify({scenarios:reports.length,passed:reports.length,failed:0}));
