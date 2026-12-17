// Facts from the release scenarios and the pinned, published starting states.
// Neither the plan nor update output supplies an expectation.
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildState, currentBusyState } from '../fleet/states.mjs';
import { assertCopies, assertOldUpdate, ROUTER_TEXT, ROUTERS } from '../tests/fleet-proof.mjs';
import { save } from './candidate.mjs';
import { finished, NEW, observe, unchanged } from './check.mjs';
import { digest, hash, snapshot } from './bytes.mjs';

const four = ['alpha', 'beta', 'gamma', 'delta'];
const nested = ['ursa/crates/ursa-core', 'ursa/crates/ursa-host'];
const oldFiles = ['', '.make-docs/system/references/', 'docs/', 'docs/prd/', 'docs/work/'].flatMap(dir => ROUTERS.map(file => dir + file));
const partial = { update: four.slice(1), done: ['alpha'] };
const stopped = { done: ['alpha'], update: ['gamma', 'delta'], needs: { beta: 'unfinished-operation' } };
const ursa = { done: ['lanyard'], needs: { ursa: 'edited' }, trees: 2 };
const mixed = ['latest', '2.1.2'];
const old = { schema: 9, update: four };

// id(s), state, expected nvm and homebrew versions (one value means both), expected project groups.
export const matrix = [
  ['A1', 'old-2.0.9', '2.0.9', { schema: 6, update: four, files: oldFiles, source: '2.0.9', declines: true }],
  ['A2', 'old-2.1.1', '2.1.1', { ...old, source: '2.1.1' }],
  ['A2', 'old-2.1.2', '2.1.2', old],
  ['A3', 'new-tool-2.2.0-schema-9', '2.2.0', old],
  ['A3', 'new-tool-2.2.1-schema-9', '2.2.1', old],
  ['A4', 'gave-up-2.2.0', '2.2.0', partial],
  ['A4', 'mini', '2.2.1', { update: [...four, 'ursa'], done: ['lanyard'] }],
  ['A5', 'one-copy-behind', ['2.2.1', '2.1.2'], partial],
  ['A6', 'tool-newest', 'latest', { ...partial, declines: true }],
  ['A7', 'setup-cancelled', '2.2.1', partial],
  ['A8', 'setup-failed', '2.2.1', stopped],
  ['A9', 'pulled', 'latest', { done: ['local'], record: ['alpha', 'beta'] }],
  ['A10', 'stopped-setup', '2.2.1', stopped],
  ['A11', 'schema-9-pulled', '2.1.2', { schema: 9, update: ['local'], record: ['alpha', 'beta'] }],
  ['A12', 'mixed-copies-new-first', mixed, partial],
  ['A12', 'mixed-copies-old-first', mixed, { ...partial, first: 'homebrew' }],
  ['A13 A51', 'npx-only', [null], { schema: 9, update: ['alpha', 'beta'] }],
  ['A14', 'branch-changed', 'latest', { done: ['alpha'], branch: ['beta'] }],
  ['A15', 'ursa', '2.2.1', { ...ursa, update: nested, trees: 61 }],
  ['A15 A29', 'ursa-remote-changed', '2.2.1', { ...ursa, needs: { ...ursa.needs, [nested[0]]: 'pull-first', [nested[1]]: 'pull-first' } }],
  ['A16', 'ursa-after-pull', 'latest', { ...ursa, done: ['lanyard', ...nested] }],
  ['A16', 'ursa-after-branch-change', 'latest', { ...ursa, branch: nested }],
  ['A17', 'stopped-after-tool', mixed, old],
  ['A17', 'stopped-after-store', 'latest', { update: four }],
  ['A17', 'stopped-in-project', 'latest', { done: ['alpha', 'beta'], update: ['delta'], needs: { gamma: 'unfinished-operation' } }],
  ['A17', 'stopped-after-project-3', 'latest', { done: four.slice(0, 3), update: ['delta'] }],
  ['A18', 'old-update-first', mixed, { ...old, previous: 'nvm' }],
  ['A18', 'old-update-wrong-copy', mixed, { schema: 9, update: ['alpha'], previous: 'homebrew' }],
  ['A19', 'only-problems', 'latest', { done: ['alpha'], needs: { beta: 'edited' } }],
  ['A20', 'all-done', 'latest', { done: ['alpha', 'beta'] }],
  ['A21', 'live-work-schema-9', '2.1.2', { schema: 9, busy: ['alpha'], update: ['beta'], blocked: true, questions: 0 }],
  ['A22', 'live-work-schema-10', '2.2.1', { ...partial, busy: ['beta'], update: ['gamma'], blocked: true, questions: 0 }],
  ['A22', 'live-work-schema-11', 'latest', { ...partial, schema: 11, busy: ['beta'], update: ['gamma'] }],
  ['A23 A24 A25 A26 A27 A28 A29 A30 A31 A32 A33 A34 A35 A36 A37 A38', 'every-project-row', 'latest', {
    schema: 11,
    update: ['safe', 'other-work', 'behind', 'branches', 'family', 'family/packages/child', 'tree'],
    done: ['done'], record: ['pulled'], branch: ['older-text', 'restored-text'], busy: ['busy'],
    gone: ['gone', 'unplugged'], trees: 1, current: 'unlisted',
    needs: {
      merge: 'unfinished-merge', 'file-conflict': 'file-conflict', 'same-files': 'pull-first',
      'tree-listed': 'linked-worktree', edited: 'edited', unverified: 'unverified-record',
      foreign: 'foreign-claim', 'no-evidence': 'no-record', 'missing-file': 'missing-file',
      failed: 'unfinished-operation', unlisted: 'not-in-store',
    },
  }],
  ['A62', 'before-v2', 'latest', { ...partial, current: 'legacy', needs: { legacy: 'before-version-2' } }],
].map(([ids, state, versions, facts]) => ({
  ids: [...ids.split(' '), 'A71'], state, versions,
  schema: 10, questions: 1, first: 'nvm', update: [], done: [], branch: [], record: [], busy: [], needs: {}, gone: [], trees: 0,
  ...facts, skip: [...Object.keys(facts.needs ?? {}), ...facts.busy ?? [], ...facts.gone ?? []],
}));

function checkPlan(c, p, plan, versions) {
  assert.equal(p.schemaVersion, 1);
  assert.equal(p.operation, 'update');
  assert.equal(p.version, c.fleet.newest);
  assert.equal(p.status, plan.blocked ? 'blocked' : plan.questions ? 'approval-required' : 'complete');
  assert.equal(p.store.from, plan.schema);
  assert.equal(p.store.to, 11);
  assert.equal(p.store.result, plan.blocked ? 'blocked' : plan.schema < p.store.to ? 'convert' : 'current');
  assert.deepEqual(p.store.blockers.map(b => b.kind), plan.blocked ? ['agent-work'] : []);
  if (plan.blocked) assert(p.store.blockers[0].text.includes(plan.busy[0]));
  assert.equal(p.tools.length, Object.values(versions).filter(Boolean).length);
  for (const [name, version] of Object.entries(versions)) {
    if (!version) continue;
    const copy = p.tools.find(t => t.path === c.copy(name).command);
    assert(copy, 'Missing copy ' + name);
    assert.equal(copy.manager, 'npm');
    assert.equal(copy.from, version);
    assert.equal(copy.firstOnPath, name === plan.first);
    assert.equal(copy.result, version === c.fleet.newest ? 'current' : 'update');
    if (copy.result === 'update') assert.equal(copy.to, c.fleet.newest);
  }
  if (!versions.nvm) assert.deepEqual(p.agentEntries.map(e => e.problem), ['runner-cache', 'runner-cache']);
  assert.equal(p.worktrees, plan.trees);
  assert.equal(p.missingFolders, Number(plan.gone.includes('gone')));
  assert.equal(p.disconnectedDrives, Number(plan.gone.includes('unplugged')));
  const expected = [];
  for (const [group, projects] of Object.entries({
    update: plan.update, done: plan.done, 'already-new': plan.record, 'older-text': plan.branch, busy: plan.busy, 'needs-you': Object.keys(plan.needs),
  })) {
    for (const name of projects) expected.push([name, group, plan.needs[name] ?? (group === 'busy' ? 'agent-work' : null)]);
  }
  const actual = p.projects.map(row => [path.relative(c.work, row.root), row.group, row.reasonCode]);
  assert.deepEqual(actual.sort(), expected.sort(), 'Project groups, reasons and scan boundary');
  for (const row of p.projects) {
    if (['update', 'already-new', 'older-text'].includes(row.group)) {
      assert.deepEqual(row.files.map(f => f.path).sort(), [...plan.files ?? ROUTERS].sort(), row.name);
      const action = { update: 'update', 'already-new': 'record', 'older-text': 'replace' }[row.group];
      for (const file of row.files) {
        assert.equal(file.change, action, row.name + '/' + file.path);
        if (action === 'replace') assert.equal(hash(file.newText), NEW);
      }
    }
    if (row.reasonCode === 'pull-first') assert.match(row.nextAction, /git pull.*update/i);
    if (row.reasonCode === 'before-version-2') assert.match(row.nextAction, /make-docs setup.*back it up/i);
  }
}

function screen(text, plan) {
  if (plan.branch.length) {
    const preview = text.split('◆')[0];
    assert.match(preview, /Older Make Docs text, cause unknown/);
    for (const file of ROUTERS) assert(preview.includes(file + '   text from Make Docs 2.1.2'));
    const lines = preview.split(/\r?\n/).filter(line => line.startsWith('    |'));
    assert.equal(hash(lines.map(line => line.slice(6)).join('\n') + '\n'), NEW, 'Complete replacement before approval');
  }
  if (plan.state === 'every-project-row') {
    assert.match(text, /1 already done\s+done/);
    assert.match(text, /other-work[^\n]*branch main\s+2 files\s+You have other uncommitted work here\. It stays/);
    assert.match(text, /branches[^\n]*branch main/);
    assert.match(text, /drive that is not connected/);
    assert.match(text, /does not search the disk[\s\S]*make-docs setup/);
  }
  if (plan.state === 'npx-only') {
    const before = text.split('◆')[0];
    assert.match(before, /temporary npx folder/);
    assert.match(before, /make-docs setup system/);
  }
  if (plan.state === 'before-v2') assert.match(text, /before version 2[\s\S]*make-docs setup/);
  if (plan.blocked) assert(text.toLowerCase().includes('agent holds work in ' + plan.busy[0]));
}

export function runState(fleet, plan, drive, built) {
  const { state, previous } = plan;
  const legacy = state === 'before-v2';
  const { computer: c } = built ?? (plan.schema === 11 && plan.busy.length
    ? currentBusyState(fleet, state) : buildState(fleet, legacy ? 'tool-newest' : state, state));
  if (legacy) {
    c.initGit('legacy');
    c.write('legacy', '.make-docs/manifest.json', JSON.stringify({ schemaVersion: 1, packageVersion: '1.0.0', files: {} }));
    c.write('legacy', 'README.md', 'Keep this project.\n');
  }
  if (previous) assertOldUpdate(c, previous);
  const name = 'matrix/' + state;
  const versions = {};
  const pair = Array.isArray(plan.versions) ? plan.versions : [plan.versions, plan.versions];
  pair.forEach((v, i) => { versions[i ? 'homebrew' : 'nvm'] = v === 'latest' ? fleet.newest : v; });
  assertCopies(c, versions);
  const cwd = plan.current ? c.project(plan.current) : c.home;
  const installed = versions[plan.first] === fleet.newest;
  const before = observe(c);
  assert.equal(before.store.schema, plan.schema);
  for (const project of plan.update) {
    for (const file of ROUTERS) assert.equal(before.files['work/' + project + '/' + file].split(':')[1], ROUTER_TEXT[plan.source ?? '2.1.2'], project);
  }
  for (const flag of ['--json', '--dry-run']) {
    const result = c.makeDocs(['update', flag], { cwd, npx: installed ? undefined : 'latest', check: false });
    save(fleet.root, name + '/' + flag.slice(2) + '.json', result);
    assert.equal(digest(snapshot(fleet.root, c.root)), digest(before.files), flag + ' wrote files');
    assert.equal(result.status, plan.blocked ? 1 : flag === '--json' && plan.questions ? 2 : 0, flag);
    if (flag === '--json') checkPlan(c, JSON.parse(result.stdout), plan, versions);
  }
  const options = { cwd, installed };
  if (plan.declines) {
    for (const answer of ['no', 'cancel', 'eof']) {
      const decline = drive(c, name + '/' + answer, { ...options, answer });
      unchanged(before, decline.after);
      assert.equal(decline.run.exitCode, 1);
    }
  }
  const first = drive(c, name + '/first', { ...options, answer: plan.questions ? 'yes' : undefined });
  unchanged(before, first.before);
  assert.equal(first.run.exitCode, plan.blocked ? 1 : 0, 'First exit');
  if (plan.busy.length) {
    assert.equal(before.store.rows.work_claims.length, plan.busy.length);
    assert.deepEqual(first.after.store.rows.work_claims, before.store.rows.work_claims, 'Live claims changed');
  }
  if (plan.questions) finished(c, before, first.after, plan);
  else unchanged(before, first.after);
  const repeat = drive(c, name + '/repeat', { cwd, installed: !plan.blocked && Boolean(versions.nvm) });
  unchanged(first.after, repeat.before);
  unchanged(first.after, repeat.after);
  assert.equal(repeat.run.exitCode, plan.blocked ? 1 : 0, 'Repeat exit');
  screen(first.run.text, plan);
  if (state === 'all-done') assert.match(repeat.run.text, /Everything is up to date/);
  return first.run;
}

// The last fleet start has no Store. Do not let the observer create one.
// A41 is a plan-only complement to A71. Root can write through mode 0555.
export function otherCopies(fleet) {
  if (process.getuid() === 0) return { skipped: 'needs a non-root account for the read-only prefix' };
  const { computer: c } = buildState(fleet, 'other-copies');
  const before = snapshot(fleet.root, c.root);
  const cwd = c.project('app');
  const result = c.makeDocs(['update', '--json'], { cwd, npx: 'latest', check: false });
  save(fleet.root, 'matrix/other-copies/json.json', result);
  assert.equal(digest(snapshot(fleet.root, c.root)), digest(before), 'Plan changed the computer');
  assert.equal(result.status, 2);
  const plan = JSON.parse(result.stdout);
  assert.equal(plan.store.result, 'absent');
  assert.deepEqual(plan.projects, []);
  assert.deepEqual(plan.tools.map(t => [t.manager, t.from, t.result]).sort(), [
    ['link', '2.1.2', 'named-only'], ['npm', '2.1.2', 'named-only'],
    ['npm', '2.2.1', 'update'], ['project', '2.1.2', 'named-only'],
  ]);
  for (const tool of plan.tools.filter(t => t.result === 'named-only')) {
    if (tool.manager === 'link') assert.match(tool.nextAction, /source folder/);
    else assert(tool.nextAction.includes('@' + fleet.newest), tool.manager + ' exact step');
  }
}
