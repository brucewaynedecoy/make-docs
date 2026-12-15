// Fast checks of the fleet tools. They need no package and no network. The long checks are in
// fleet-states.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { assertInside, assertSafeEnvironment, FLEET_MARKER, openFleetRoot, removeFleetRoot } from '../fleet/guard.mjs';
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
    assert.throws(() => openFleetRoot(link), /temporary folder|inside a Git repository/);
  }
});

test('a command stops when one folder is empty or outside the fleet', () => {
  const root = openFleetRoot(path.join(base, 'make-docs-fleet-env'));
  assert.equal(assertInside(root, path.join(root, 'new', 'folder')), path.join(root, 'new', 'folder'));
  assert.throws(() => assertInside(root, root), /outside the fleet/);
  assert.throws(() => assertInside(root, path.join(root, '..', 'x')), /outside the fleet/);
  assert.throws(() => assertInside(root, ''), /real Store/);
  if (process.platform !== 'win32') {
    symlinkSync(base, path.join(root, 'way-out'));
    assert.throws(() => assertInside(root, path.join(root, 'way-out', 'x')), /outside the fleet/);
  }
  const keys = ['HOME', 'USERPROFILE', 'MAKE_DOCS_HOME', 'CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'COPILOT_HOME', 'XDG_CONFIG_HOME', 'NPM_CONFIG_USERCONFIG', 'NPM_CONFIG_CACHE', 'GIT_CONFIG_GLOBAL', 'TMPDIR', 'TMP', 'TEMP'];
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
