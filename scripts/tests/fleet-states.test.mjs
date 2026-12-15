// The long check of the fleet: each state is what its name says. It runs the real published
// packages. Normal pull request checks do not run it. Use: npm run test:fleet
import assert from 'node:assert/strict';
import { accessSync, constants, existsSync, lstatSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Fleet } from '../fleet/fleet.mjs';
import { FLEET_MARKER, isInside, removeFleetRoot } from '../fleet/guard.mjs';
import { buildState, LAST_OLD, STATES, unpluggedFolder } from '../fleet/states.mjs';

const WINDOWS = process.platform === 'win32';
// One fixed folder. A folder that a fleet did not make is never removed.
const root = process.env.MAKE_DOCS_FLEET_ROOT ?? path.join(os.tmpdir(), 'make-docs-fleet-states');
const only = process.env.MAKE_DOCS_FLEET_STATES?.split(',');
let fleet;
test.before(() => {
  if (existsSync(path.join(root, FLEET_MARKER))) removeFleetRoot(root);
  fleet = new Fleet({ root, candidate: process.env.MAKE_DOCS_FLEET_CANDIDATE });
});
test.after(() => {
  if (process.env.MAKE_DOCS_FLEET_KEEP === '1') fleet?.stop();
  else fleet?.remove();
});

const ROUTERS = ['AGENTS.md', 'CLAUDE.md'];
const both = version => ({ nvm: version, homebrew: version });
/** The real version that reads the status. It must be able to open the Store. */
const reader = computer => ({ copy: computer.copies.find(copy => existsSync(copy.script))?.name });

/** Compare what a real version says with the name of the state. */
function assertProject(computer, project, kind, options = reader(computer)) {
  const status = computer.status(project, options);
  const expected = {
    old: { status: 'ready', assets: 'upgrade-required', stale: ROUTERS, edited: [], pending: null },
    done: { status: 'ready', assets: 'compatible', stale: [], edited: [], pending: null },
    // Today a real version says "edited" here, although nobody edited the file.
    changedTogether: { status: 'ready', assets: 'conflict', stale: [], edited: ROUTERS, pending: null },
    edited: { status: 'ready', assets: 'conflict', stale: ['CLAUDE.md'], edited: ['AGENTS.md'], pending: null },
    failed: { status: 'recovery-required', assets: 'conflict', stale: ['CLAUDE.md'], edited: ['AGENTS.md'], pending: 'failed' },
    stopped: { status: 'recovery-required', assets: 'conflict', stale: ['CLAUDE.md'], edited: ['AGENTS.md'], pending: 'pending' },
  }[kind];
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(status[key], value, `${project} must be "${kind}": ${key} is ${JSON.stringify(status[key])}`);
  return status;
}

/** Schema 9 and older: read the record itself. A new version would have to change the Store. */
function assertOldRecords(built, version, schema) {
  const { computer, projects } = built;
  assert.equal(computer.storeFacts().schema, schema);
  for (const project of projects) {
    assert.equal(computer.record(project).manifest.packageVersion, version);
    assert.equal(computer.git(project, 'status', '--short'), '');
  }
}

function assertPartlyDone(built, kinds = {}) {
  const { computer, projects, done } = built;
  assert.equal(computer.storeFacts().schema, 10);
  for (const project of projects) assertProject(computer, project, kinds[project] ?? (done.includes(project) ? 'done' : 'old'));
}

function assertStoppedByPerson(cancel) {
  assert.equal(cancel.timedOut, false);
  assert.match(cancel.text, /Project setup was not approved/);
}

const behind = (computer, project) => Number(computer.git(project, 'rev-list', '--count', 'HEAD..@{upstream}'));
const remoteChanged = (computer, project) => computer.git(project, 'diff', '--name-only', 'HEAD...@{upstream}').split('\n').filter(Boolean);

function assertUrsa(built, { nestedKind = 'old', stillBehind = built.behind, branch = 'main' } = {}) {
  const { computer, nested } = built;
  assert.equal(computer.storeFacts().schema, 10);
  assert.deepEqual(computer.installedVersions(), both(LAST_OLD));
  assertProject(computer, 'lanyard', 'done');
  assertProject(computer, 'ursa', 'edited');
  for (const project of nested) assertProject(computer, project, nestedKind);
  assert.equal(new Set(['ursa', ...nested].map(project => computer.record(project).checkout.project_id)).size, 3);
  assert.equal(computer.git('ursa', 'branch', '--show-current'), branch);
  if (branch === 'main') assert.equal(behind(computer, 'ursa'), stillBehind);
  assert(computer.git('ursa', 'branch', '--format=%(refname:short)').split('\n').length >= 4 + built.worktrees);
  assert.equal(computer.git('ursa', 'worktree', 'list', '--porcelain').match(/^worktree /gm).length, built.worktrees + 1);
  assert.match(computer.git('ursa', 'status', '--short'), /^ ?M AGENTS\.md$/m);
  assert.match(computer.git('ursa', 'status', '--short'), /^A {2}src\/draft\.rs$/m);
}

const PROVE = {
  'old-2.0.9'(built) { assert.deepEqual(built.computer.installedVersions(), both('2.0.9')); assertOldRecords(built, '2.0.9', 6); },
  'old-2.1.1'(built) { assert.deepEqual(built.computer.installedVersions(), both('2.1.1')); assertOldRecords(built, '2.1.1', 9); },
  'old-2.1.2'(built) { assert.deepEqual(built.computer.installedVersions(), both('2.1.2')); assertOldRecords(built, '2.1.2', 9); },
  'new-tool-2.2.0-schema-9'(built) { assert.deepEqual(built.computer.installedVersions(), both('2.2.0')); assertOldRecords(built, '2.1.2', 9); },
  'new-tool-2.2.1-schema-9'(built) {
    const { computer } = built;
    assert.deepEqual(computer.installedVersions(), both('2.2.1'));
    assertOldRecords(built, '2.1.2', 9);
    const update = computer.makeDocs(['update'], { check: false });
    assert.notEqual(update.status, 0, 'The old update refuses here.');
    assert.equal(computer.storeFacts().schema, 9);
  },
  'gave-up-2.2.0'(built) { assert.deepEqual(built.computer.installedVersions(), both('2.2.0')); assertPartlyDone(built); },
  'mini'(built) {
    const { computer } = built;
    assert.deepEqual(computer.installedVersions(), both('2.2.1'));
    assertStoppedByPerson(built.cancel);
    assertPartlyDone(built);
    assert.equal(computer.git('ursa', 'status', '--short'), '');
    assert.deepEqual(computer.storeFacts().operations.filter(row => row.status !== 'completed'), []);
    // Both agent tools start the copy that is first on PATH.
    for (const file of [path.join(computer.env.CODEX_HOME, 'config.toml'), path.join(computer.home, '.claude.json')]) assert(readFileSync(file, 'utf8').includes(WINDOWS ? 'make-docs' : computer.copy('nvm').script), file);
  },
  'one-copy-behind'(built) { assert.deepEqual(built.computer.installedVersions(), { nvm: LAST_OLD, homebrew: '2.1.2' }); assertPartlyDone(built); },
  'tool-newest'(built) { assert.deepEqual(built.computer.installedVersions(), both(fleet.newest)); assertPartlyDone(built); },
  'setup-cancelled'(built) { assertStoppedByPerson(built.cancel); assertPartlyDone(built); assert.equal(built.computer.git('beta', 'status', '--short'), ''); },
  'setup-failed'(built) { assertPartlyDone(built, { beta: 'failed' }); assert.deepEqual(built.computer.storeFacts().locks, []); assert.equal(built.computer.git('beta', 'status', '--short'), 'M AGENTS.md'); },
  'pulled'(built) {
    assertPartlyDone(built, { alpha: 'changedTogether', beta: 'changedTogether' });
    for (const project of built.pulled) for (const file of ROUTERS) assert.equal(built.computer.read(project, file), built.first.read(project, file));
    for (const project of built.pulled) assertProject(built.first, project, 'done');
  },
  'stopped-setup'(built) {
    const { computer } = built;
    const facts = computer.storeFacts();
    assert.equal(facts.locks.length, 1);
    assert.throws(() => process.kill(Number(facts.locks[0].pid), 0), { code: 'ESRCH' }, 'The process of the lock must be gone.');
    assertPartlyDone(built, { beta: 'stopped' });
    // This one dead lock stops setup in every other project today.
    const other = computer.json(['setup', '--yes', '--target', computer.project('gamma')], { cwd: computer.project('gamma') });
    assert.match(other.value.message, /active installation lock/);
  },
  'schema-9-pulled'(built) {
    const { computer } = built;
    assert.equal(computer.storeFacts().schema, 9);
    assert.deepEqual(computer.installedVersions(), both('2.1.2'));
    for (const project of built.pulled) {
      assert.equal(computer.record(project).manifest.packageVersion, '2.1.2');
      for (const file of ROUTERS) assert.equal(computer.read(project, file), built.first.read(project, file));
      assertProject(computer, project, 'changedTogether');
    }
  },
  'mixed-copies-new-first'(built) { assert.deepEqual(built.computer.installedVersions(), { nvm: fleet.newest, homebrew: '2.1.2' }); assert.equal(built.computer.pathOrder[0], 'nvm'); assertPartlyDone(built); },
  'mixed-copies-old-first'(built) {
    const { computer } = built;
    assert.deepEqual(computer.installedVersions(), { nvm: fleet.newest, homebrew: '2.1.2' });
    assertPartlyDone(built);
    assert.equal(computer.env.PATH.split(path.delimiter)[0], computer.copy('homebrew').bin);
    assert.notEqual(computer.json(['project', 'state', 'status', '--json'], { copy: 'homebrew', cwd: computer.project('beta') }).value?.status, 'ready', 'The old copy cannot use the new Store.');
  },
  'npx-only'(built) {
    const { computer, projects } = built;
    assert.deepEqual(computer.installedVersions(), { nvm: null });
    assertOldRecords(built, '2.1.2', 9);
    for (const project of projects) assertProject(computer, project, 'done', { npx: '2.1.2' });
    assert.match(readFileSync(path.join(computer.env.CODEX_HOME, 'config.toml'), 'utf8'), /_npx/, 'The agent entry names the temporary npx folder.');
  },
  'branch-changed'(built) {
    const { computer } = built;
    assertPartlyDone(built, { beta: 'changedTogether' });
    assert.equal(computer.git('beta', 'branch', '--show-current'), 'before-update');
    assert.equal(computer.git('beta', 'status', '--short'), '');
    assert.equal(computer.record('beta').manifest.packageVersion, LAST_OLD);
  },
  'ursa'(built) { assert.equal(built.behind, 485); assert(built.worktrees > 60); assertUrsa(built); assert.deepEqual(remoteChanged(built.computer, 'ursa'), ['notes/remote.md']); },
  'ursa-remote-changed'(built) {
    assertUrsa(built, { stillBehind: built.behind + 1 });
    assert.deepEqual(remoteChanged(built.computer, 'ursa'), [...built.nested.flatMap(project => ROUTERS.map(file => `${project.slice('ursa/'.length)}/${file}`)), 'notes/remote.md']);
  },
  'ursa-after-pull'(built) { assertUrsa(built, { nestedKind: 'done', stillBehind: 0 }); },
  'ursa-after-branch-change'(built) { assertUrsa(built, { nestedKind: 'changedTogether', branch: 'feature/a' }); },
  'stopped-after-tool'(built) { assert.deepEqual(built.computer.installedVersions(), { nvm: fleet.newest, homebrew: '2.1.2' }); assertOldRecords(built, '2.1.2', 9); },
  'stopped-after-store'(built) { assert.deepEqual(built.computer.installedVersions(), both(fleet.newest)); assertPartlyDone(built); assert.equal(built.computer.storeFacts().checkouts.length, built.projects.length); },
  'stopped-in-project'(built) { assertPartlyDone(built, { gamma: 'stopped' }); },
  'stopped-after-project-3'(built) { assert.equal(built.done.length, 3); assertPartlyDone(built); },
  'old-update-first'(built) {
    assert.equal(built.update.status, 0);
    assert.match(built.update.stdout, /completed/);
    assert.deepEqual(built.computer.installedVersions(), { nvm: fleet.newest, homebrew: '2.1.2' });
    assertOldRecords(built, '2.1.2', 9);
  },
  'old-update-wrong-copy'(built) {
    assert.match(built.update.stdout, /completed/);
    assert.deepEqual(built.computer.installedVersions(), { nvm: fleet.newest, homebrew: '2.1.2' }, 'The homebrew copy ran, and the nvm copy changed.');
  },
  'only-problems'(built) { assert.deepEqual(built.computer.installedVersions(), both(fleet.newest)); assertPartlyDone(built, { beta: 'edited' }); },
  'all-done'(built) { assert.deepEqual(built.computer.installedVersions(), both(fleet.newest)); assert.deepEqual(built.done, built.projects); assertPartlyDone(built); },
  'live-work-schema-9'(built) {
    const { computer } = built;
    assertOldRecords(built, '2.1.2', 9);
    const [claim] = computer.storeFacts().claims;
    assert(new Date(claim.expires_at) > new Date());
    computer.install('nvm', LAST_OLD);
    const refused = computer.json(['setup', '--yes', '--target', computer.project('beta'), '--github-copilot-method', 'none'], { cwd: computer.project('beta') });
    assert.match(refused.value.message, /live claims/);
    assert.equal(computer.storeFacts().schema, 9);
    computer.install('nvm', '2.1.2');
  },
  'live-work-schema-10'(built) { assertPartlyDone(built); assert.equal(built.computer.storeFacts().claims.length, 1); },
  'every-project-row'(built) {
    const { computer } = built;
    assert.equal(computer.storeFacts().schema, 10);
    for (const project of ['safe', 'other-work', 'behind', 'same-files', 'branches', 'family', 'family/packages/child', 'tree', 'tree-listed', 'busy', 'merge', 'file-conflict']) assertProject(computer, project, 'old');
    assertProject(computer, 'done', 'done');
    for (const project of ['pulled', 'older-text', 'restored-text']) assertProject(computer, project, 'changedTogether');
    assert.equal(computer.record('pulled').manifest.packageVersion, '2.1.2');
    for (const project of ['older-text', 'restored-text']) assert.equal(computer.record(project).manifest.packageVersion, LAST_OLD);
    assertProject(computer, 'edited', 'edited');
    assertProject(computer, 'failed', 'failed');
    assert.match(computer.git('other-work', 'status', '--short'), /\?\? notes\.md/);
    for (const [project, file] of [['merge', 'README.md'], ['file-conflict', 'AGENTS.md']]) assert.equal(computer.git(project, 'diff', '--name-only', '--diff-filter=U'), file);
    assert.equal(behind(computer, 'behind'), 7);
    assert.deepEqual(remoteChanged(computer, 'behind'), ['notes/remote.md']);
    assert.deepEqual(remoteChanged(computer, 'same-files'), ROUTERS);
    assert.equal(computer.git('branches', 'branch', '--format=%(refname:short)').split('\n').length, 4);
    assert.notEqual(computer.record('family').checkout.project_id, computer.record('family/packages/child').checkout.project_id);
    for (const tree of ['tree-listed', 'tree-unlisted']) assert(lstatSync(path.join(computer.project(tree), '.git')).isFile(), 'A linked worktree has a .git file.');
    assert(computer.record('tree-listed').manifest);
    assert.equal(computer.record('tree-unlisted').checkout, null);
    assert.equal(computer.storeFacts().claims.length, 1);
    assert(computer.status('unverified').untrusted.length > 0);
    assert.deepEqual(computer.status('missing-file').missing, ['CLAUDE.md']);
    assert.equal(computer.status('foreign').foreignClaim, true);
    assert(computer.record('no-evidence').checkout && !computer.record('no-evidence').manifest);
    assert.equal(computer.status('unlisted').status, 'portable-unregistered');
    for (const project of ['gone', 'unplugged']) assert.equal(existsSync(computer.project(project)), false);
    const roots = computer.storeFacts().checkouts.map(row => row.root_path);
    assert.equal(roots.filter(folder => path.basename(folder) === 'gone').length, 1);
    assert(roots.includes(unpluggedFolder()));
    assert.equal(existsSync(path.dirname(unpluggedFolder())), false);
  },
  'other-copies'({ computer, source }) {
    assert.deepEqual(computer.installedVersions(), { nvm: LAST_OLD, linked: '2.1.2', locked: '2.1.2' });
    assert(lstatSync(path.dirname(path.dirname(computer.copy('linked').script))).isSymbolicLink());
    assert(existsSync(path.join(source, 'package.json')));
    assert(existsSync(path.join(computer.project('app'), 'node_modules', '@brucewaynedecoy', 'make-docs', 'package.json')));
    if (!WINDOWS && process.getuid() !== 0) assert.throws(() => accessSync(computer.copy('locked').modules, constants.W_OK));
  },
};

test('each state has a proof', () => assert.deepEqual(Object.keys(PROVE).sort(), Object.keys(STATES).sort()));

for (const [id, state] of Object.entries(STATES)) {
  const skip = (only && !only.includes(id)) ? 'not selected' : (WINDOWS && state.terminal ? 'the fleet terminal needs macOS or Linux' : false);
  test(`W38-${state.acceptance} ${id}: ${state.title}`, { skip }, () => {
    const built = buildState(fleet, id);
    PROVE[id](built);
    const folders = built.computer.storeFacts()?.checkouts.map(row => row.root_path) ?? [];
    for (const folder of folders) assert(folder === unpluggedFolder() || isInside(fleet.root, folder), `The Store names a folder outside the fleet: ${folder}`);
  });
}
