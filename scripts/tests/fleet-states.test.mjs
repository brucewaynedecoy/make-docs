// The long check of the fleet: each state is what its name says. It runs the real published
// packages. Normal pull request checks do not run it. Use: npm run test:fleet
import assert from 'node:assert/strict';
import { accessSync, constants, existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Fleet, STAND_IN } from '../fleet/fleet.mjs';
import { FLEET_MARKER, isInside, removeFleetRoot, writeFile } from '../fleet/guard.mjs';
import { buildState, STATES, unpluggedFolder } from '../fleet/states.mjs';
import { assertCancelled, assertComputer, assertCopies, assertOldUpdate, beforeUpdate, done, edited, half, newText, old, olderText, ROUTERS } from './fleet-proof.mjs';

const WINDOWS = process.platform === 'win32';
// One fixed folder. A folder that a fleet did not make is never removed.
const root = process.env.MAKE_DOCS_FLEET_ROOT ?? path.join(os.tmpdir(), 'make-docs-fleet-states');
const only = process.env.MAKE_DOCS_FLEET_STATES?.split(',');
let fleet;
let NEWEST;
test.before(() => {
  if (existsSync(path.join(root, FLEET_MARKER))) removeFleetRoot(root);
  const candidate = process.env.MAKE_DOCS_FLEET_CANDIDATE;
  // Without a candidate, a stand-in with another version number shows which states have the newest copy.
  fleet = new Fleet({ root, candidate, standIn: !candidate });
  NEWEST = candidate ? fleet.packages.at(-1).version : STAND_IN;
});
test.after(() => {
  if (process.env.MAKE_DOCS_FLEET_KEEP === '1') fleet?.stop();
  else fleet?.remove();
});

const both = version => ({ nvm: version, homebrew: version });
const four = (...rows) => Object.fromEntries(['alpha', 'beta', 'gamma', 'delta'].map((name, index) => [name, rows[index] ?? old()]));
/** Use this copy to read the status. It must be able to open the Store. */
const NVM = { copy: 'nvm' };
const oldStore = (copies, projects, more) => ({ schema: 9, copies, projects, ...more });
const newStore = (copies, projects, more) => ({ schema: 10, copies, projects, read: NVM, ...more });

const NESTED = ['crates/ursa-core', 'crates/ursa-host'];
const NESTED_FILES = NESTED.flatMap(name => ROUTERS.map(file => `${name}/${file}`));
const remoteWork = count => Array.from({ length: count }, (_, index) => `Remote work ${count - index}`);

/** The ursa shape: the root needs the person, and the nested projects have the given row. */
function assertUrsa(computer, { copies = both('2.2.1'), nested = old(), worktrees = 2, remote, after }) {
  const first = { commits: ['Set up the nested projects', 'Set up Make Docs'], text: { '': '2.1.2', [`${NESTED[0]}/`]: '2.1.2', [`${NESTED[1]}/`]: '2.1.2' } };
  const updated = { commits: ['Update Make Docs', ...remoteWork(12), ...first.commits], text: { '': '2.1.2', [`${NESTED[0]}/`]: '2.2.1', [`${NESTED[1]}/`]: '2.2.1' } };
  const branches = { main: after ? updated : first, 'feature/a': first, 'feature/b': first, 'release/old': first };
  for (let index = 1; index <= worktrees; index += 1) branches[`worktree/${index}`] = { commits: first.commits };
  const branch = after ?? 'main';
  const { commits } = branches[branch];
  delete branches[branch];
  const root = edited('title "Agent Instructions of Ursa"', { branch, commits, branches, nested: NESTED, remote, files: branch === 'main' && after ? ['notes/remote.md'] : [], status: [' M AGENTS.md', ' M README.md', 'A  src/draft.rs'] });
  assertComputer(computer, newStore(copies, { lanyard: done(), ursa: root, [`ursa/${NESTED[0]}`]: nested, [`ursa/${NESTED[1]}`]: nested }, { others: ['ursa-worktrees'] }));
  const work = realpathSync.native(computer.work);
  const trees = [...computer.git('ursa', 'worktree', 'list', '--porcelain').matchAll(/^worktree (.+)$/gm)].map(match => path.resolve(match[1]));
  assert.deepEqual(trees.sort(), [path.join(work, 'ursa'), ...Array.from({ length: worktrees }, (_, index) => path.join(work, 'ursa-worktrees', `wt-${index + 1}`))].sort());
}

const PROVE = {
  'old-2.0.9': ({ computer }) => assertComputer(computer, { ...oldStore(both('2.0.9'), four(old('2.0.9'), old('2.0.9'), old('2.0.9'), old('2.0.9'))), schema: 6 }),
  'old-2.1.1': ({ computer }) => assertComputer(computer, oldStore(both('2.1.1'), four(old('2.1.1'), old('2.1.1'), old('2.1.1'), old('2.1.1')))),
  'old-2.1.2': ({ computer }) => assertComputer(computer, oldStore(both('2.1.2'), four())),
  'new-tool-2.2.0-schema-9': ({ computer }) => assertComputer(computer, oldStore(both('2.2.0'), four())),
  'new-tool-2.2.1-schema-9'({ computer }) {
    assertComputer(computer, oldStore(both('2.2.1'), four()));
    const update = computer.makeDocs(['update'], { check: false });
    assert.notEqual(update.status, 0, 'The old update refuses here.');
    assertComputer(computer, oldStore(both('2.2.1'), four()));
  },
  'gave-up-2.2.0': ({ computer }) => assertComputer(computer, newStore(both('2.2.0'), four(done('2.2.0')))),
  'mini'({ computer }) {
    assertComputer(computer, newStore(both('2.2.1'), { lanyard: done(), ursa: old(), alpha: old(), beta: old(), gamma: old(), delta: old() }));
    assertCancelled(computer, 'ursa');
    // Both agent tools start the copy that is first on PATH.
    for (const file of [path.join(computer.env.CODEX_HOME, 'config.toml'), path.join(computer.home, '.claude.json')]) assert(readFileSync(file, 'utf8').includes(WINDOWS ? 'make-docs' : computer.copy('nvm').script), file);
  },
  'one-copy-behind': ({ computer }) => assertComputer(computer, newStore({ nvm: '2.2.1', homebrew: '2.1.2' }, four(done()))),
  'tool-newest': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), four(done()))),
  'setup-cancelled'({ computer }) { assertComputer(computer, newStore(both('2.2.1'), four(done()))); assertCancelled(computer, 'beta'); },
  'setup-failed': ({ computer }) => assertComputer(computer, newStore(both('2.2.1'), four(done(), half('failed')), { open: { beta: 'failed' } })),
  'pulled': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), { local: done(), alpha: newText({ remote: { behind: 0 } }), beta: newText({ remote: { behind: 0 } }) })),
  'stopped-setup'({ computer }) {
    assertComputer(computer, newStore(both('2.2.1'), four(done(), half('stopped')), { open: { beta: 'pending' }, lock: 'beta' }));
    // This one dead lock stops setup in every other project today.
    const other = computer.json(['setup', '--yes', '--target', computer.project('gamma')], { cwd: computer.project('gamma') });
    assert.match(other.value.message, /active installation lock/);
  },
  'schema-9-pulled': ({ computer }) => assertComputer(computer, oldStore(both('2.1.2'), { local: old('2.1.2', { says: 'done' }), alpha: newText({ remote: { behind: 0 } }), beta: newText({ remote: { behind: 0 } }) }, { read: NVM })),
  'mixed-copies-new-first'({ computer }) {
    assertComputer(computer, newStore({ nvm: NEWEST, homebrew: '2.1.2' }, four(done())));
    assert.equal(computer.env.PATH.split(path.delimiter)[0], computer.copy('nvm').bin);
  },
  'mixed-copies-old-first'({ computer }) {
    assertComputer(computer, newStore({ nvm: NEWEST, homebrew: '2.1.2' }, four(done())));
    assert.equal(computer.env.PATH.split(path.delimiter)[0], computer.copy('homebrew').bin);
    assert.notEqual(computer.json(['project', 'state', 'status', '--json'], { copy: 'homebrew', cwd: computer.project('beta') }).value?.status, 'ready', 'The old copy cannot use the new Store.');
  },
  'npx-only'({ computer }) {
    // The record and the text are the same version, so 2.1.2 calls the project done.
    const project = old('2.1.2', { says: 'done' });
    assertComputer(computer, oldStore({ nvm: null }, { alpha: project, beta: project }, { read: { npx: '2.1.2' } }));
    assert.match(readFileSync(path.join(computer.env.CODEX_HOME, 'config.toml'), 'utf8'), /_npx/, 'The agent entry names the temporary npx folder.');
  },
  'branch-changed': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), { alpha: done(), beta: beforeUpdate() })),
  'ursa': ({ computer }) => assertUrsa(computer, { worktrees: 61, remote: { behind: 485, files: ['notes/remote.md'] } }),
  'ursa-remote-changed': ({ computer }) => assertUrsa(computer, { remote: { behind: 13, files: [...NESTED_FILES, 'notes/remote.md'] } }),
  'ursa-after-pull': ({ computer }) => assertUrsa(computer, { copies: both(NEWEST), nested: done(), remote: { behind: 0 }, after: 'main' }),
  'ursa-after-branch-change': ({ computer }) => assertUrsa(computer, { copies: both(NEWEST), nested: olderText(), after: 'feature/a' }),
  'stopped-after-tool': ({ computer }) => assertComputer(computer, oldStore({ nvm: NEWEST, homebrew: '2.1.2' }, four())),
  'stopped-after-store': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), four())),
  'stopped-in-project': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), four(done(), done(), half('stopped')), { open: { gamma: 'pending' }, lock: 'gamma' })),
  'stopped-after-project-3': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), four(done(), done(), done()))),
  'old-update-first'({ computer }) { assertComputer(computer, oldStore({ nvm: NEWEST, homebrew: '2.1.2' }, four(), { toolUpdates: 1 })); assertOldUpdate(computer, 'nvm'); },
  // The homebrew copy ran, and the nvm copy changed.
  'old-update-wrong-copy'({ computer }) { assertComputer(computer, oldStore({ nvm: NEWEST, homebrew: '2.1.2' }, { alpha: old() }, { toolUpdates: 1 })); assertOldUpdate(computer, 'homebrew'); },
  'only-problems': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), { alpha: done(), beta: edited() })),
  'all-done': ({ computer }) => assertComputer(computer, newStore(both(NEWEST), { alpha: done(), beta: done() })),
  'live-work-schema-9'({ computer }) {
    const state = oldStore(both('2.1.2'), { alpha: old(), beta: old() }, { claims: ['alpha'] });
    assertComputer(computer, state);
    computer.install('nvm', '2.2.1');
    const refused = computer.json(['setup', '--yes', '--target', computer.project('beta'), '--github-copilot-method', 'none'], { cwd: computer.project('beta') });
    assert.match(refused.value.message, /live claims/);
    computer.install('nvm', '2.1.2');
    assertComputer(computer, state);
  },
  'live-work-schema-10': ({ computer }) => assertComputer(computer, newStore(both('2.2.1'), { alpha: done(), beta: old(), gamma: old() }, { claims: ['beta'] })),
  'every-project-row'({ computer }) {
    const conflict = { commits: ['Main change', 'Set up Make Docs'], branches: { side: { commits: ['Side change', 'Set up Make Docs'] } } };
    const same = { commits: ['Set up Make Docs'], text: '2.1.2' };
    const managed = ['.make-docs', '.make-docs/system', '.make-docs/system/contracts', '.make-docs/system/prompts', '.make-docs/system/references', '.make-docs/system/templates', '', 'docs', 'docs/designs', 'docs/plans', 'docs/prd', 'docs/work'].flatMap(folder => ROUTERS.map(file => ` D ${folder && `${folder}/`}${file}`));
    assertComputer(computer, newStore(both('2.2.1'), {
      safe: old(),
      done: done(),
      pulled: newText({ remote: { behind: 0 } }),
      'older-text': beforeUpdate(),
      'restored-text': olderText(),
      'other-work': old('2.1.2', { status: [' M README.md', '?? notes.md'] }),
      merge: old('2.1.2', { ...conflict, status: ['UU README.md'], readme: 'Main text.\n# merge\n' }),
      'file-conflict': { ...old('2.1.2', { ...conflict, status: ['UU AGENTS.md'] }), text: ['conflict above the block', '2.1.2'] },
      behind: old('2.1.2', { remote: { behind: 7, files: ['notes/remote.md'] } }),
      'same-files': old('2.1.2', { remote: { behind: 1, files: ROUTERS } }),
      branches: old('2.1.2', { branches: { one: same, two: same, three: same } }),
      family: old('2.1.2', { nested: ['packages/child'], commits: ['Set up the nested project', 'Set up Make Docs'] }),
      'family/packages/child': old(),
      tree: old('2.1.2', { branches: { 'tree-listed': same, 'tree-unlisted': same } }),
      // A linked worktree is one more checkout of the same project.
      'tree-listed': old('2.1.2', { title: 'tree', sameProject: true, branch: 'tree-listed', branches: { main: same, 'tree-unlisted': same } }),
      busy: old(),
      edited: edited(),
      unverified: old('2.1.2', { says: 'unverified' }),
      foreign: old('2.1.2', { says: 'foreign', title: 'occupant', remote: { behind: 0 } }),
      'no-evidence': { ...old('2.1.2', { says: 'no-evidence', status: managed }), text: [null, null], record: null },
      'missing-file': { ...old('2.1.2', { says: 'missing', status: [' D CLAUDE.md'] }), text: ['2.1.2', null] },
      failed: half('failed'),
    }, { others: ['tree-unlisted', 'unlisted'], gone: ['gone', unpluggedFolder()], open: { failed: 'failed' }, claims: ['busy'] }));
    for (const tree of ['tree-listed', 'tree-unlisted']) assert(lstatSync(path.join(computer.project(tree), '.git')).isFile(), 'A linked worktree has a .git file.');
    assert(computer.status('unverified').untrusted.length > 0);
    assert.deepEqual(computer.status('missing-file').missing, ['CLAUDE.md']);
    assert.equal(computer.status('foreign').foreignClaim, true);
    assert.equal(computer.status('unlisted').status, 'portable-unregistered');
    assert.equal(existsSync(path.dirname(unpluggedFolder())), false);
  },
  'other-copies'({ computer }) {
    assertCopies(computer, { nvm: '2.2.1', linked: '2.1.2', locked: '2.1.2' });
    assert.equal(computer.storeFacts(), null);
    assert(lstatSync(path.dirname(path.dirname(computer.copy('linked').script))).isSymbolicLink());
    assert(lstatSync(path.join(computer.work, 'source-checkout')).isSymbolicLink());
    assert.equal(JSON.parse(readFileSync(path.join(computer.project('app'), 'node_modules', '@brucewaynedecoy', 'make-docs', 'package.json'), 'utf8')).version, '2.1.2');
    if (!WINDOWS && process.getuid() !== 0) assert.throws(() => accessSync(computer.copy('locked').modules, constants.W_OK));
  },
};

/** Commit a personal edit. The result puts the branch back. */
function commitEdit(computer, project, file, text, ...options) {
  const before = computer.git(project, 'rev-parse', 'HEAD');
  computer.write(project, file, text);
  computer.git(project, 'commit', '--quiet', ...options, '--', file);
  return () => {
    computer.git(project, 'reset', '--quiet', '--soft', before);
    computer.git(project, 'restore', '--staged', '--worktree', '--', file);
  };
}
const installed = (copy, version) => ({ computer }) => {
  const before = computer.installedVersions()[copy];
  computer.install(copy, version);
  return () => computer.install(copy, before);
};
const removeLock = ({ computer }) => {
  let rows;
  computer.editStore(database => { rows = database.prepare('SELECT * FROM installation_locks').all(); database.exec('DELETE FROM installation_locks'); });
  assert.equal(rows.length, 1);
  return () => computer.editStore(database => { for (const row of rows) database.prepare('INSERT INTO installation_locks (root_path, token, pid, hostname, acquired_at) VALUES (?,?,?,?,?)').run(row.root_path, row.token, row.pid, row.hostname, row.acquired_at); });
};
const lockOf = (column, choose) => ({ computer }) => {
  const [before] = computer.storeFacts().locks;
  const value = choose(computer);
  computer.editStore(database => database.prepare(`UPDATE installation_locks SET ${column}=?`).run(value));
  return () => computer.editStore(database => database.prepare(`UPDATE installation_locks SET ${column}=?`).run(before[column]));
};

/**
 * Break a state on purpose. The proof must then fail with this message. Each break gives a
 * function that repairs the state. A break without one is the last of its state.
 */
const BREAK = {
  'mini': [
    ['an old second copy', installed('homebrew', '2.1.2'), /The version that each copy prints/],
    ['a staged change in ursa', ({ computer }) => { computer.write('ursa', 'README.md', 'Mine.\n'); computer.git('ursa', 'add', '--', 'README.md'); return () => computer.git('ursa', 'restore', '--staged', '--worktree', '--', 'README.md'); }, /ursa: the staged and unstaged changes/],
    ['another version in the Store record', ({ computer }) => {
      const { checkout, manifest } = computer.record('gamma');
      const save = value => computer.editStore(database => database.prepare('UPDATE installation_ledgers SET manifest_json=? WHERE checkout_id=?').run(JSON.stringify(value), checkout.checkout_id));
      save({ ...manifest, packageVersion: '2.2.1' });
      return () => save(manifest);
    }, /gamma: the version in the Store record/],
    // The builder left one project out and also says so in its own list.
    ['a missing project', built => {
      const { checkout } = built.computer.record('gamma');
      built.computer.editStore(database => {
        database.exec('PRAGMA foreign_keys=OFF');
        for (const table of ['installation_ledgers', 'installation_operations', 'installation_checkouts']) database.prepare(`DELETE FROM ${table} WHERE checkout_id=?`).run(checkout.checkout_id);
      });
      built.computer.removeProject('gamma');
      built.projects = built.projects.filter(project => project !== 'gamma');
    }, /The projects in the work folder/],
  ],
  'pulled': [
    ['copies without the new command', installed('nvm', '2.2.1'), /The version that each copy prints/],
    ['a second copy without the new command', installed('homebrew', '2.2.1'), /The version that each copy prints/],
  ],
  'branch-changed': [
    ['a copy without the new command', installed('nvm', '2.2.1'), /The version that each copy prints/],
    ['a committed personal edit', ({ computer }) => commitEdit(computer, 'beta', 'AGENTS.md', `${computer.read('beta', 'AGENTS.md')}\nMy rule.\n`, '-m', 'My rule'), /beta: AGENTS\.md is not the text of 2\.1\.2/],
    ['a committed personal edit with the old commit text', ({ computer }) => commitEdit(computer, 'beta', 'README.md', '# beta\n\nMine.\n', '--amend', '--no-edit'), /beta: the committed README\.md/],
    ['a personal commit with no managed file', ({ computer }) => commitEdit(computer, 'beta', 'README.md', '# beta\n\nMine.\n', '-m', 'Mine'), /beta: the commits/],
  ],
  'ursa-after-pull': [['a copy without the new command', installed('homebrew', '2.2.1'), /The version that each copy prints/]],
  'ursa-after-branch-change': [
    ['a copy without the new command', installed('nvm', '2.2.1'), /The version that each copy prints/],
    ['a committed personal edit', ({ computer }) => commitEdit(computer, 'ursa', `${NESTED[0]}/AGENTS.md`, `${computer.read('ursa', `${NESTED[0]}/AGENTS.md`)}\nMy rule.\n`, '-m', 'My rule'), /ursa: the commits|ursa-core: AGENTS\.md is not the text/],
  ],
  'stopped-setup': [
    ['a removed lock', removeLock, /The project that holds the setup lock/],
    ['a lock of another project', lockOf('root_path', computer => realpathSync.native(computer.project('gamma'))), /The project that holds the setup lock/],
    ['a lock of a live process', lockOf('pid', () => process.pid), /The process of the lock must be gone/],
  ],
  'stopped-in-project': [['a removed lock', removeLock, /The project that holds the setup lock/]],
  'all-done': [['a changed file in an installed copy', ({ computer }) => {
    const { script } = computer.copy('homebrew');
    writeFile(fleet.root, script, `${readFileSync(script, 'utf8')}\n// changed\n`);
    return () => computer.install('homebrew', NEWEST);
  }, /The files of the copy homebrew are not the files of/]],
};

test('each state has a proof', () => {
  assert.deepEqual(Object.keys(PROVE).sort(), Object.keys(STATES).sort());
  for (const id of Object.keys(BREAK)) assert(STATES[id], id);
});

for (const [id, state] of Object.entries(STATES)) {
  const skip = (only && !only.includes(id)) ? 'not selected' : (WINDOWS && state.terminal ? 'the fleet terminal needs macOS or Linux' : false);
  test(`W38-${state.acceptance} ${id}: ${state.title}`, { skip }, async context => {
    const built = buildState(fleet, id);
    PROVE[id](built);
    const folders = built.computer.storeFacts()?.checkouts.map(row => row.root_path) ?? [];
    for (const folder of folders) assert(folder === unpluggedFolder() || isInside(fleet.root, folder), `The Store names a folder outside the fleet: ${folder}`);
    for (const [name, act, message] of BREAK[id] ?? []) {
      await context.test(`the proof fails with ${name}`, () => {
        const repair = act(built);
        assert.throws(() => PROVE[id](built), message);
        if (!repair) return;
        repair();
        PROVE[id](built);
      });
    }
  });
}
