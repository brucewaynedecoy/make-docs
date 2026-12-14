import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { guard } from './release-guards.mjs';

const digest = createHash('sha256').update('candidate').digest('hex');
function fixture(t, { base = '1.0.0', head = base, files = {}, before = {}, mainMovedTo } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'md6-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const homes = Object.fromEntries(['HOME','MAKE_DOCS_HOME','CODEX_HOME','CLAUDE_CONFIG_DIR','XDG_CONFIG_HOME','COPILOT_HOME','npm_config_prefix'].map(k => [k, join(root,k)]));
  for (const value of Object.values(homes)) { assert.ok(value.startsWith(root + '/')); mkdirSync(value); }
  assert.ok(homes.MAKE_DOCS_HOME);
  const cwd = join(root,'project'); mkdirSync(cwd);
  const env = { ...process.env, ...homes, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(root,'empty'), GIT_AUTHOR_NAME:'Fixture', GIT_AUTHOR_EMAIL:'fixture@example.invalid', GIT_COMMITTER_NAME:'Fixture', GIT_COMMITTER_EMAIL:'fixture@example.invalid' };
  const git = (...args) => execFileSync('git', args, { cwd, env, encoding:'utf8', stdio:['ignore','pipe','pipe'] }).trim();
  const put = (path, value) => { mkdirSync(join(cwd,path,'..'), { recursive:true }); writeFileSync(join(cwd,path),value); };
  const pkg = v => put('packages/cli/package.json',JSON.stringify({name:'@brucewaynedecoy/make-docs',version:v}));
  git('init'); pkg(base); for (const [p,v] of Object.entries(before)) put(p,v); git('add','.');git('commit','-m','base'); const ref = git('rev-parse','HEAD');
  pkg(head); for (const [p,v] of Object.entries(files)) v === null ? rmSync(join(cwd,p)) : put(p,v);
  git('add','.');git('commit','--allow-empty','-m','head');
  const headRef = git('rev-parse','HEAD');
  let baseRef = ref;
  if (mainMovedTo) {
    git('checkout','--detach',ref); pkg(mainMovedTo); git('add','.'); git('commit','-m','main release');
    baseRef = git('rev-parse','HEAD'); git('checkout','--detach',headRef);
  }
  put('candidate.tgz','candidate');
  const inputs = { EVENT_TYPE:'pull_request', BASE_REF:baseRef, HEAD_REF:'HEAD', BRANCH_NAME:'feature', GITHUB_REPOSITORY:'fixture/repo', TARBALL:join(cwd,'candidate.tgz') };
  let calls=0;
  return { cwd, git, run: (changes={}, lookup=()=>404) => guard({...inputs,...changes},{cwd, gitEnv:env, fetcher:async (url, options) => { calls++; const answer=lookup(url, options); if (answer instanceof Error) throw answer; return {status:typeof answer==='number'?answer:200,json:async()=>answer}; }}), calls:()=>calls };
}
const file = v => `.github/release-candidates/v${v}.sha256`;
const release = v => ({BRANCH_NAME:`release/v${v}`});
const rejects = (p, re) => assert.rejects(p,re);
test('MD6-V1 ordinary reports without lookup',async t=>{const f=fixture(t);const r=await f.run({},()=>{throw Error('unexpected');});assert.equal(r.compare,false);assert.equal(r.digest,digest);assert.match(r.message,/not compared/);assert.equal(f.calls(),0);});
test('MD6-V2 manual off',async t=>{assert.equal((await fixture(t).run({EVENT_TYPE:'workflow_dispatch',CHECK_RELEASE_DIGEST:'false'})).compare,false);});
test('MD6-V3 manual match',async t=>{assert.equal((await fixture(t,{files:{[file('1.0.0')]:digest+'\n'}}).run({EVENT_TYPE:'workflow_dispatch',CHECK_RELEASE_DIGEST:'true'})).compare,true);});
test('MD6-V4 manual mismatch',async t=>{await rejects(fixture(t,{files:{[file('1.0.0')]:'0'.repeat(64)}}).run({EVENT_TYPE:'workflow_dispatch',CHECK_RELEASE_DIGEST:'true'}),/differs from the reviewed digest/);});
test('MD6-V5 ordinary version change',async t=>{await rejects(fixture(t,{head:'1.1.0'}).run(),/release\/v<version>/);});
test('MD6-V6 npm published modification',async t=>{await rejects(fixture(t,{before:{[file('1.0.0')]:'0'.repeat(64)},files:{[file('1.0.0')]:digest}}).run({},()=>({version:'1.0.0'})),/v1.0.0.*published.*release-candidates/);});
test('MD6-V7 GitHub published deletion',async t=>{await rejects(fixture(t,{before:{[file('1.0.0')]:digest},files:{[file('1.0.0')]:null}}).run({},u=>u.includes('api.github')?{draft:false,tag_name:'v1.0.0'}:404),/published/);});
test('MD6-V8 unpublished bump',async t=>{assert.equal((await fixture(t,{head:'1.1.0',files:{[file('1.1.0')]:digest}}).run(release('1.1.0'))).compare,true);});
test('MD6-V9 candidate replacement, draft is unpublished',async t=>{assert.equal((await fixture(t,{before:{[file('1.0.0')]:'0'.repeat(64)},files:{[file('1.0.0')]:digest}}).run(release('1.0.0'),u=>u.includes('api.github')?{draft:true,tag_name:'v1.0.0'}:404)).compare,true);});
test('MD6-V10 declared published',async t=>{await rejects(fixture(t).run(release('1.0.0'),()=>({version:'1.0.0'})),/published/);});
test('MD6-V11 branch mismatch',async t=>{await rejects(fixture(t).run(release('1.1.0')),/differs/);});
test('MD6-V12 other digest',async t=>{await rejects(fixture(t,{files:{[file('2.0.0')]:digest}}).run(release('1.0.0')),/Only the release pull request for v2.0.0/);});
test('MD6-V13 needed lookup fails closed',async t=>{for(const value of [500,429,new Error('offline'),{}]) await rejects(fixture(t,{files:{[file('1.0.0')]:digest}}).run({},()=>value),/lookup failed.*Rerun/);});
test('MD6-V14 latest order and prerelease',async t=>{for(const [head,answer,fail,tag] of [['1.0.0',{'dist-tags':{latest:'2.0.0'}},true],['3.0.0',{'dist-tags':{latest:'2.0.0'}},false,'latest'],['1.0.0',404,false,'latest'],['1.0.0',{'dist-tags':{}},false,'latest'],['1.0.0-rc.1',500,false,'next']]){const f=fixture(t,{head});const p=f.run({GUARD_MODE:'publish'},()=>answer);if(fail) await rejects(p,/move latest backward.*No package was staged/);else assert.equal((await p).distTag,tag);if(tag==='next')assert.equal(f.calls(),0);}});
test('MD6-V15 declared release lookup fails without digest change',async t=>{await rejects(fixture(t).run(release('1.0.0'),()=>500),/lookup failed.*Rerun/);});
test('MD6-V16 failed or unknown latest',async t=>{for(const answer of [500,{}, {'dist-tags':{latest:'2.0.0-rc.1'}}])await rejects(fixture(t).run({GUARD_MODE:'publish'},()=>answer),/No package was staged|no package was staged/);});
test('MD6-V17 rename checks old published name',async t=>{await rejects(fixture(t,{before:{[file('1.0.0')]:digest},files:{[file('1.0.0')]:null,[file('2.0.0')]:digest},head:'2.0.0'}).run(release('2.0.0'),u=>u.endsWith('/1.0.0')?{version:'1.0.0'}:404),/v1.0.0 is published/);});
test('MD6-V18 fork, label, hostile branch',async t=>{const f=fixture(t,{head:'1.1.0',files:{[file('1.1.0')]:digest}});assert.equal((await f.run({...release('1.1.0'),FORK:'true'})).compare,true);await rejects(f.run({LABELS:'release'}),/Only a release/);await rejects(f.run({BRANCH_NAME:'release/v1.1.0;$(touch injected)'}),/does not name a valid version.*Use release\/v<package version>/);});

test('Workflow wiring keeps guards before staging with read-only PR permissions',()=>{
  const platform=readFileSync(new URL('../.github/workflows/platform-safety.yml',import.meta.url),'utf8');
  const publish=readFileSync(new URL('../.github/workflows/publish-npm.yml',import.meta.url),'utf8');
  assert.match(platform,/pull_request:/);assert.doesNotMatch(platform,/pull_request_target|id-token: write|contents: write/);
  assert.match(platform,/BRANCH_NAME: \$\{\{ github.head_ref \}\}/);
  assert.match(platform,/CHECK_RELEASE_DIGEST: \$\{\{ needs.changes.outputs.release \}\}/);
  assert.ok(publish.includes('npm stage publish'));assert.ok(publish.indexOf('GUARD_MODE: publish') < publish.indexOf('npm stage publish'));
});

test('Review R1: main release does not turn an older ordinary branch into a version change',async t=>{
  const f=fixture(t,{mainMovedTo:'1.1.0'});
  assert.equal((await f.run()).compare,false);
  assert.equal(f.calls(),0);
});
test('Review R1: declared candidate compares version against merge base',async t=>{
  const f=fixture(t,{mainMovedTo:'1.1.0',before:{[file('1.0.0')]:digest}});
  assert.equal((await f.run(release('1.0.0'))).compare,true);
});
test('Review R3: token sent only to GitHub API',async t=>{
  const f=fixture(t,{files:{[file('1.0.0')]:digest}});
  await f.run({...release('1.0.0'),GITHUB_TOKEN:'fixture-token'},(url,options)=>{
    assert.equal(options.headers.Authorization,url.startsWith('https://api.github.com/')?'Bearer fixture-token':undefined);
    return 404;
  });
  assert.equal(f.calls(),2);
});
test('Review R5: invalid release branch names recovery action',async t=>{
  await rejects(fixture(t).run({BRANCH_NAME:'release/vfoo'}),/Branch release\/vfoo does not name a valid version. Use release\/v<package version>/);
});
test('Review R2/R4: twins match and declared release always requests package proof',()=>{
  const section=body=>body.slice(body.indexOf('# Package Version and Release Digest'));
  assert.equal(section(readFileSync(new URL('../CLAUDE.md',import.meta.url),'utf8')),section(readFileSync(new URL('../AGENTS.md',import.meta.url),'utf8')));
  const workflow=readFileSync(new URL('../.github/workflows/platform-safety.yml',import.meta.url),'utf8');
  assert.match(workflow,/fetch-depth: 0/);
  assert.match(workflow,/GITHUB_TOKEN: \$\{\{ github.token \}\}/);
  assert.match(workflow,/RELEASE: \$\{\{ steps.guards.outputs.release \}\}/);
  assert.match(workflow,/if \[ "\$EVENT_TYPE" != "pull_request" \] \|\| \[ "\$RELEASE" = true \]; then\n            echo "package=true"/);
});
