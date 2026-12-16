// Fast checks of the fleet tools. They need no package and no network. The long checks are in
// fleet-states.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { Fleet } from '../fleet/fleet.mjs';
import { assertInside, assertSafeEnvironment, FLEET_MARKER, openFleetRoot, removeFleetRoot, removePlace, writeFile } from '../fleet/guard.mjs';
import { describeTarball, PACKAGE_NAME, PUBLISHED } from '../fleet/packages.mjs';
import { createRegistryServer } from '../fleet/registry.mjs';
import { STATES } from '../fleet/states.mjs';

const REPOSITORY = path.resolve(import.meta.dirname, '../..');
const base = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'make-docs-fleet-tools-')));
test.after(() => rmSync(base, { recursive: true, force: true }));

test('a fleet refuses each folder that is not its own', () => {
  assert.throws(() => openFleetRoot(''), /absolute folder path/);
  assert.throws(() => openFleetRoot('make-docs-fleet'), /absolute folder path/);
  assert.throws(() => openFleetRoot(path.join(base, 'other')), /starts with "make-docs-fleet"/);
  assert.throws(() => openFleetRoot(path.join(REPOSITORY, 'make-docs-fleet')), /temporary folder|inside a Git repository/);

  const git = path.join(base, 'repository');
  mkdirSync(path.join(git, '.git'), { recursive: true });
  assert.throws(() => openFleetRoot(path.join(git, 'make-docs-fleet')), /inside a Git repository/);

  const used = path.join(base, 'make-docs-fleet-used');
  mkdirSync(used);
  writeFileSync(path.join(used, 'file.txt'), 'mine');
  assert.throws(() => openFleetRoot(used), /no fleet made/);
  assert.throws(() => removeFleetRoot(used), /Only a fleet folder/);
  assert.equal(readFileSync(path.join(used, 'file.txt'), 'utf8'), 'mine');

  if (process.platform !== 'win32') {
    const link = path.join(base, 'make-docs-fleet-link');
    symlinkSync(REPOSITORY, link);
    assert.throws(() => openFleetRoot(link), /is a link/);
  }
});

test('a command stops when one folder is empty or outside the fleet', () => {
  const root = openFleetRoot(path.join(base, 'make-docs-fleet-env'));
  assert.equal(assertInside(root, path.join(root, 'new', 'folder')), path.join(root, 'new', 'folder'));
  assert.throws(() => assertInside(root, root), /outside the fleet/);
  assert.throws(() => assertInside(root, path.join(root, '..', 'x')), /outside the fleet/);
  assert.throws(() => assertInside(root, `${root}/a/../b`), /has "\.\."/);
  assert.throws(() => assertInside(root, ''), /real Store/);
  if (process.platform !== 'win32') {
    symlinkSync(base, path.join(root, 'way-out'));
    assert.throws(() => assertInside(root, path.join(root, 'way-out', 'x')), /goes through a link/);
  }
  const keys = ENVIRONMENT_KEYS;
  const good = Object.fromEntries(keys.map(key => [key, path.join(root, 'home')]));
  assertSafeEnvironment(root, good);
  for (const key of keys) {
    assert.throws(() => assertSafeEnvironment(root, { ...good, [key]: '' }), /is empty/);
    assert.throws(() => assertSafeEnvironment(root, { ...good, [key]: os.homedir() }), /outside the fleet/);
  }
  assert.throws(() => assertSafeEnvironment(root, { ...good, GIT_DIR: path.join(root, 'x') }), /another repository/);
  assert.throws(() => assertSafeEnvironment(root, { ...good, npm_config_prefix: path.join(root, 'x') }), /which copy/);
  removeFleetRoot(root);
  assert.equal(existsSync(root), false);
  assert.equal(existsSync(base), true);
});

const ENVIRONMENT_KEYS = ['HOME', 'USERPROFILE', 'MAKE_DOCS_HOME', 'CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'COPILOT_HOME', 'XDG_CONFIG_HOME', 'NPM_CONFIG_USERCONFIG', 'NPM_CONFIG_CACHE', 'GIT_CONFIG_GLOBAL', 'TMPDIR', 'TMP', 'TEMP', ...(process.platform === 'win32' ? ['APPDATA', 'LOCALAPPDATA'] : [])];

/**
 * Every file, folder, and link of a folder, with a digest of the bytes. It never follows a link:
 * a recursive `readdirSync` does, and a fleet has links to the commands of the system.
 */
function contents(folder, name = '', found = {}) {
  for (const item of readdirSync(path.join(folder, name), { withFileTypes: true })) {
    const place = path.join(name, item.name);
    const target = path.join(folder, place);
    if (item.isSymbolicLink()) found[place] = `link:${readlinkSync(target)}`;
    else if (item.isDirectory()) { found[place] = 'folder'; contents(folder, place, found); }
    else found[place] = item.isFile() ? `${lstatSync(target).size} ${createHash('sha256').update(readFileSync(target)).digest('hex')}` : 'other';
  }
  return found;
}

/**
 * A fleet with one computer, and a folder next to it that belongs to a person. The folder has a
 * file and a Git repository. `escape` tries to change it. After the test it must be the same.
 */
function escapeTest(name, id, escape, options = {}) {
  test(`no escape: ${name}`, options, () => {
    const outside = path.join(base, `person-${id}`);
    mkdirSync(path.join(outside, 'folder'), { recursive: true });
    writeFileSync(path.join(outside, 'folder', 'mine.txt'), 'mine\n');
    const fleet = new Fleet({ root: path.join(base, `make-docs-fleet-${id}`), offline: true });
    const computer = fleet.computer('pc', []);
    const repository = path.join(outside, 'repository');
    const git = (...args) => {
      const result = spawnSync(fleet.git, ['-C', repository, ...args], { encoding: 'utf8', env: computer.env });
      assert.equal(result.status, 0, result.stderr);
    };
    mkdirSync(repository);
    git('init', '--quiet', '--initial-branch=main');
    writeFileSync(path.join(repository, 'file.txt'), 'one\n');
    git('add', '--all');
    git('commit', '--quiet', '-m', 'One');
    const before = contents(outside);
    escape({ fleet, computer, outside, repository });
    assert.deepEqual(contents(outside), before, 'A file outside the fleet changed.');
    if (existsSync(path.join(fleet.root, FLEET_MARKER)) && !lstatSync(fleet.root).isSymbolicLink()) fleet.remove();
    assert.deepEqual(contents(outside), before, 'The removal of the fleet changed a file outside.');
  });
}

escapeTest('a symlinked root', 'linked-root', ({ fleet, computer, outside }) => {
  // The person's folder even has a marker. It names another folder, or the link.
  const link = path.join(base, 'make-docs-fleet-link-to-person');
  symlinkSync(path.join(outside, 'folder'), link, 'junction');
  assert.throws(() => openFleetRoot(link), /is a link/);
  assert.throws(() => removeFleetRoot(link), /is a link/);
  // The root becomes a link while the fleet works.
  const moved = `${fleet.root}-moved`;
  renameSync(fleet.root, moved);
  symlinkSync(path.join(outside, 'folder'), fleet.root, 'junction');
  assert.throws(() => computer.write('alpha', 'mine.txt', 'fleet'), /is a link/);
  assert.throws(() => computer.removeProject('alpha'), /is a link/);
  assert.throws(() => fleet.remove(), /is a link/);
  rmSync(fleet.root);
  symlinkSync(moved, fleet.root, 'junction');
  assert.throws(() => computer.write('alpha', 'file.txt', 'fleet'), /is a link/);
  assert.throws(() => fleet.remove(), /is a link/);
  assert(existsSync(path.join(moved, FLEET_MARKER)));
  rmSync(fleet.root);
  renameSync(moved, fleet.root);
});

escapeTest('a symlinked child', 'linked-child', ({ fleet, computer, outside }) => {
  symlinkSync(outside, path.join(computer.work, 'alpha'), 'junction');
  assert.throws(() => computer.write('alpha/folder', 'mine.txt', 'fleet'), /goes through a link/);
  assert.throws(() => computer.removeFile('alpha/folder', 'mine.txt'), /goes through a link/);
  assert.throws(() => computer.removeProject('alpha/folder'), /goes through a link/);
  assert.throws(() => computer.initGit('alpha/folder'), /goes through a link/);
  assert.throws(() => computer.git('alpha/repository', 'branch', 'fleet'), /goes through a link/);
  assert.throws(() => fleet.run(process.execPath, ['-e', "fs.writeFileSync('new.txt', '')"], { cwd: path.join(computer.work, 'alpha'), env: computer.env }), /goes through a link/);
  // A removal of the link removes only the link.
  computer.removeProject('alpha');
  // The home of a computer, the folder of the copies, and the npm cache are links.
  symlinkSync(outside, path.join(fleet.root, 'computers', 'linked'), 'junction');
  assert.throws(() => fleet.computer('linked', []), /exists/);
  const { env } = computer;
  symlinkSync(outside, path.join(fleet.root, 'other-home'), 'junction');
  assert.throws(() => fleet.baseEnvironment(path.join(fleet.root, 'other-home')), /goes through a link/);
  assert.throws(() => fleet.run(process.execPath, ['-e', ''], { cwd: computer.work, env: { ...env, NPM_CONFIG_CACHE: path.join(fleet.root, 'other-home') } }), /goes through a link/);
  if (process.platform !== 'win32') {
    rmSync(env.NPM_CONFIG_USERCONFIG);
    symlinkSync(path.join(outside, 'folder', 'mine.txt'), env.NPM_CONFIG_USERCONFIG);
    assert.throws(() => fleet.baseEnvironment(computer.home), /goes through a link/);
  }
  // A second name of the same file is not a link that a path check can see.
  linkSync(path.join(outside, 'folder', 'mine.txt'), path.join(computer.work, 'same.txt'));
  assert.throws(() => writeFile(fleet.root, path.join(computer.work, 'same.txt'), 'fleet'), /second name/);
  rmSync(path.join(computer.work, 'same.txt'));
});

escapeTest('".." in a name, and a version that is not a version', 'dots', ({ fleet, computer, outside }) => {
  const up = `../../../../${path.basename(outside)}/folder`;
  for (const name of [up, '..', 'alpha/../../x', '', '.git', 'a b', 'a\\b', path.join(outside, 'folder')]) {
    assert.throws(() => computer.write(name, 'mine.txt', 'fleet'), /not a simple name/, name);
    assert.throws(() => computer.removeProject(name), /not a simple name/, name);
    assert.throws(() => computer.initGit(name), /not a simple name/, name);
    assert.throws(() => fleet.computer(name, []), /not a simple name/, name);
    assert.throws(() => fleet.remote(name), /not a simple name/, name);
    assert.throws(() => fleet.computer('other', [{ name, version: null }]), /not a simple name/, name);
    removePlace(fleet.root, path.join(fleet.root, 'computers', 'other'));
    assert.throws(() => fleet.template(name), /Not a version number/, name);
    if (name) assert.throws(() => computer.write('alpha', name, 'fleet'), /not a simple name|Only Git writes/, name);
  }
  assert.throws(() => fleet.template('9.9.9'), /has no version 9\.9\.9/);
  assert.throws(() => computer.write('alpha', '.git/config', 'fleet'), /Only Git writes/);
  assert.throws(() => removePlace(fleet.root, `${fleet.root}/tmp/../../${path.basename(outside)}`), /has "\.\."/);
});

escapeTest('a redirected Git directory', 'git', ({ fleet, computer, outside, repository }) => {
  const own = project => path.join(computer.project(project), '.git');
  const writes = (project, message) => {
    for (const args of [['branch', 'fleet'], ['commit', '--quiet', '--allow-empty', '-m', 'Fleet']]) {
      assert.throws(() => computer.git(project, ...args), message);
      assert.throws(() => computer.tryGit(project, ...args), message);
    }
    // Make Docs and npm can call Git, so they do not start here.
    assert.throws(() => fleet.run(process.execPath, ['-e', ''], { cwd: computer.project(project), env: computer.env }), message);
  };
  // A .git file names the repository of the person.
  computer.write('file', 'README.md', 'file\n');
  writeFileSync(own('file'), `gitdir: ${path.join(repository, '.git')}\n`);
  writes('file', /real Git folder is outside the fleet/);
  assert.throws(() => computer.initGit('file'), /exists/);
  // A .git link.
  computer.write('link', 'README.md', 'link\n');
  symlinkSync(path.join(repository, '.git'), own('link'), 'junction');
  writes('link', /goes through a link/);
  // The Git folder is inside, and its common folder is outside.
  computer.initGit('common');
  writeFileSync(path.join(own('common'), 'commondir'), `${path.join(repository, '.git')}\n`);
  writes('common', /real Git folder is outside the fleet/);
  // One folder inside the Git folder is a link.
  computer.initGit('refs');
  rmSync(path.join(own('refs'), 'refs'), { recursive: true });
  symlinkSync(path.join(repository, '.git', 'refs'), path.join(own('refs'), 'refs'), 'junction');
  writes('refs', /real Git folder has a link/);
  // A link deeper in the Git folder, where Git writes a branch.
  computer.initGit('heads');
  rmSync(path.join(own('heads'), 'refs', 'heads'), { recursive: true });
  symlinkSync(path.join(repository, '.git', 'refs', 'heads'), path.join(own('heads'), 'refs', 'heads'), 'junction');
  writes('heads', /real Git folder has a link/);
  // The config names other work files.
  computer.initGit('files');
  computer.git('files', 'config', 'core.worktree', repository);
  writes('files', /outside the fleet/);
  // A push would write in the repository of the person.
  computer.initGit('push');
  computer.git('push', 'commit', '--quiet', '--allow-empty', '-m', 'Fleet');
  computer.git('push', 'remote', 'add', 'origin', repository);
  assert.throws(() => computer.git('push', 'push', '--quiet', 'origin', 'main:fleet'), /Git remote is outside the fleet/);
  // An option or the general function cannot go around the check.
  computer.initGit('plain');
  assert.throws(() => computer.git('plain', '-C', repository, 'branch', 'fleet'), /Start with a Git command/);
  assert.throws(() => computer.git('plain', `--git-dir=${path.join(repository, '.git')}`, 'branch', 'fleet'), /Start with a Git command/);
  assert.throws(() => fleet.run(fleet.git, ['-C', repository, 'branch', 'fleet'], { cwd: computer.work, env: computer.env }), /Use runGit/);
  // The same commands work in a repository of the fleet.
  computer.git('plain', 'commit', '--quiet', '--allow-empty', '-m', 'Fleet');
  computer.git('plain', 'remote', 'add', 'origin', fleet.remote('plain'));
  computer.git('plain', 'push', '--quiet', '--set-upstream', 'origin', 'main');
  assert.equal(computer.git('plain', 'rev-list', '--count', 'origin/main'), '1');
  assert(outside);
});

escapeTest('a missing environment variable', 'environment', ({ fleet, computer, outside }) => {
  const write = ['-e', `fs.writeFileSync(${JSON.stringify(path.join(outside, 'new.txt'))}, ''); fs.writeFileSync('new.txt', '')`];
  computer.initGit('alpha');
  const good = computer.env;
  const before = contents(fleet.root);
  for (const key of ENVIRONMENT_KEYS) {
    const { [key]: _, ...missing } = good;
    for (const env of [missing, { ...good, [key]: '' }, { ...good, [key]: outside }]) {
      const refused = env[key] ? /outside the fleet/ : /is empty/;
      computer.env = env;
      assert.throws(() => fleet.run(process.execPath, write, { cwd: computer.work, env }), refused, key);
      assert.throws(() => computer.git('alpha', 'branch', 'fleet'), refused, key);
      assert.throws(() => computer.initGit('beta'), refused, key);
      // The terminal run makes a file for its helper. It must not make it before the check.
      if (process.platform !== 'win32') assert.throws(() => computer.terminal(['setup'], { copy: undefined }), refused, key);
    }
  }
  computer.env = good;
  assert.throws(() => fleet.run(process.execPath, write, { cwd: computer.work }), /is empty/);
  assert.deepEqual(contents(fleet.root), before, 'A refused command made a file.');
});

escapeTest('a missing folder', 'missing', ({ fleet, computer, outside }) => {
  const write = ['-e', `fs.writeFileSync(${JSON.stringify(path.join(outside, 'new.txt'))}, '')`];
  for (const cwd of [computer.project('not-here'), '', undefined]) assert.throws(() => fleet.run(process.execPath, write, { cwd, env: computer.env }), /is missing|is empty/);
  assert.throws(() => computer.git('not-here', 'branch', 'fleet'), /is missing/);
  computer.write('plain', 'README.md', 'plain\n');
  assert.throws(() => computer.git('plain', 'branch', 'fleet'), /Not the root of a Git checkout/);
  // The whole fleet is gone. No write makes it again.
  rmSync(fleet.root, { recursive: true, force: true });
  assert.throws(() => computer.write('alpha', 'README.md', 'fleet'), /fleet folder is missing/);
  assert.throws(() => computer.initGit('alpha'), /fleet folder is missing/);
  assert.throws(() => fleet.remove(), /fleet folder is missing/);
  assert.equal(existsSync(fleet.root), false);
});

escapeTest('a root without the marker', 'no-marker', ({ fleet, computer, outside }) => {
  // This folder has the right name, but it belongs to the person.
  const named = path.join(outside, 'make-docs-fleet-mine');
  mkdirSync(named);
  writeFileSync(path.join(named, 'mine.txt'), 'mine\n');
  const marker = path.join(named, FLEET_MARKER);
  const refuse = message => {
    const before = contents(named);
    for (const act of [() => openFleetRoot(named), () => removeFleetRoot(named), () => removePlace(named, path.join(named, 'mine.txt')), () => writeFile(named, path.join(named, 'mine.txt'), 'fleet')]) assert.throws(act, message);
    assert.deepEqual(contents(named), before);
  };
  refuse(/no fleet made|No fleet marker/);
  // The marker of another fleet, as after a copy of the folder.
  writeFileSync(marker, readFileSync(path.join(fleet.root, FLEET_MARKER)));
  refuse(/another folder/);
  rmSync(marker);
  // A link to a marker is not a marker.
  if (process.platform !== 'win32') {
    const real = path.join(base, 'marker-of-person.json');
    writeFileSync(real, JSON.stringify({ schemaVersion: 1, root: named }));
    symlinkSync(real, marker);
    refuse(/No fleet marker/);
  }
  rmSync(named, { recursive: true });
  // The marker goes away while the fleet works.
  rmSync(path.join(fleet.root, FLEET_MARKER));
  assert.throws(() => computer.write('alpha', 'README.md', 'fleet'), /No fleet marker/);
  assert.throws(() => fleet.remove(), /No fleet marker/);
  assert(existsSync(computer.work));
});

function tarball(manifest) {
  const body = Buffer.from(JSON.stringify(manifest));
  const header = Buffer.alloc(512);
  header.write('package/package.json', 0);
  header.write(`${body.length.toString(8).padStart(11, '0')}\0`, 124);
  return gzipSync(Buffer.concat([header, body, Buffer.alloc(512 - (body.length % 512)), Buffer.alloc(1024)]));
}

test('the local npm server serves Make Docs and passes other packages on', async () => {
  const file = path.join(base, 'candidate.tgz');
  writeFileSync(file, tarball({ name: PACKAGE_NAME, version: '9.9.9', bin: { 'make-docs': 'dist/index.js' } }));
  const packed = describeTarball(file);
  assert.equal(packed.integrity, `sha512-${createHash('sha512').update(readFileSync(file)).digest('base64')}`);
  assert.throws(() => describeTarball(file, PUBLISHED['2.2.1'].integrity), /not the published bytes/);

  const state = { mode: 'online', tags: { latest: '9.9.9' }, packages: [{ ...packed, time: '2026-12-16T00:00:00.000Z' }] };
  const requests = [];
  const server = createRegistryServer({ readState: () => state, log: entry => requests.push(entry) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const metadata = await (await fetch(`${url}/@brucewaynedecoy%2fmake-docs`)).json();
    assert.equal(metadata['dist-tags'].latest, '9.9.9');
    assert.equal(metadata.versions['9.9.9'].dist.integrity, packed.integrity);
    const bytes = Buffer.from(await (await fetch(metadata.versions['9.9.9'].dist.tarball)).arrayBuffer());
    assert.deepEqual(bytes, readFileSync(file));
    const other = await fetch(`${url}/zod`, { redirect: 'manual' });
    assert.equal(other.status, 302);
    assert.equal(other.headers.get('location'), 'https://registry.npmjs.org/zod');
    assert.equal((await fetch(`${url}/@brucewaynedecoy%2fmake-docs`, { method: 'PUT' })).status, 405);
    state.mode = 'no-make-docs';
    assert.equal((await fetch(`${url}/@brucewaynedecoy%2fmake-docs`)).status, 503);
    assert.equal(requests.filter(entry => entry.path === `/${PACKAGE_NAME}`).length, 3);
  } finally { server.close(); }
});

test('the stop hook ends a process right before one project write', () => {
  const root = path.join(base, 'hook');
  const run = (mode, after) => {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(path.join(root, '.make-docs', 'backup'), { recursive: true });
    const script = "import { writeFileSync } from 'node:fs'; for (const file of ['.make-docs/backup/b', 'one', 'two', 'three']) writeFileSync(`${process.env.MAKE_DOCS_FLEET_STOP_ROOT}/${file}`, file);";
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: base, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: `--import=${new URL('../fleet/stop-hook.mjs', import.meta.url).href}`, MAKE_DOCS_FLEET_STOP_ROOT: root, MAKE_DOCS_FLEET_STOP_AFTER: String(after), MAKE_DOCS_FLEET_STOP_MODE: mode } });
    return { result, files: ['.make-docs/backup/b', 'one', 'two', 'three'].filter(file => existsSync(path.join(root, file))) };
  };
  const killed = run('kill', 1);
  assert.notEqual(killed.result.status, 0);
  assert.deepEqual(killed.files, ['.make-docs/backup/b', 'one']);
  const failed = run('fail', 2);
  assert.match(failed.result.stderr, /simulated disk error/);
  assert.deepEqual(failed.files, ['.make-docs/backup/b', 'one', 'two']);
});

test('each starting point and each project row has a state', () => {
  const work = readFileSync(path.join(REPOSITORY, 'docs/work/2026-12-15-w38-r0-one-command-update/00-index.md'), 'utf8');
  const covered = new Set(Object.values(STATES).flatMap(({ acceptance }) => {
    const [first, last = first] = acceptance.split('-').map(id => Number(id.slice(1)));
    return Array.from({ length: last - first + 1 }, (_, index) => `A${first + index}`);
  }));
  for (let number = 1; number <= 38; number += 1) {
    assert(covered.has(`A${number}`), `No state for A${number}.`);
    assert.match(work, new RegExp(`\\| A${number} \\|`), `The backlog has no case A${number}.`);
  }
  for (const id of Object.keys(STATES)) assert(work.includes(`\`${id}\``), `The backlog does not name the state ${id}.`);
});

test('a fleet marker names its own folder', () => {
  const root = openFleetRoot(path.join(base, 'make-docs-fleet-marker'));
  writeFileSync(path.join(root, FLEET_MARKER), JSON.stringify({ schemaVersion: 1, root: REPOSITORY }));
  assert.throws(() => openFleetRoot(root), /another folder/);
  assert.throws(() => removeFleetRoot(root), /another folder/);
  assert(existsSync(path.join(REPOSITORY, 'package.json')));
});
