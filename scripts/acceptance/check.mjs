// The oracle imports no product code and sees no update output. Compare actual
// bytes with published 2.1.2 and 2.2.1 (this release keeps their successor text).
import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { assertDatabase, assertInside, copyFile, removePlace } from '../fleet/guard.mjs';
import { PACKAGE_NAME } from '../fleet/packages.mjs';
import { assertCopies, assertFolderText } from '../tests/fleet-proof.mjs';
import { unpluggedFolder } from '../fleet/states.mjs';
import { digest, hash, snapshot } from './bytes.mjs';
import { save } from './candidate.mjs';

const ROUTERS = ['AGENTS.md', 'CLAUDE.md'];
const OLD = '1d133cc7511f0db059e343e0fab65f161d4c9773bb7e0035e65653c8fe1889cd';
export const NEW = '271c21eb27c55cacd1b5a0b4db8b6398496bd28959685037c574d7c666946c86';

function router(file) {
  if (!existsSync(file)) return null;
  const bytes = readFileSync(file);
  const begin = Buffer.from('<!-- make-docs:begin -->\n');
  const end = Buffer.from('<!-- make-docs:end -->');
  const a = bytes.indexOf(begin);
  const b = bytes.indexOf(end);
  assert(a >= 0 && b > a && bytes.lastIndexOf(begin) === a && bytes.lastIndexOf(end) === b, file);
  return { block: hash(bytes.subarray(a + begin.length, b)), prefix: hash(bytes.subarray(0, a)), suffix: hash(bytes.subarray(b + end.length)) };
}

// Never let SQLite open the original. Even a read-only connection can touch -shm.
function database(computer, name) {
  const root = computer.fleet.root;
  const source = assertDatabase(root, path.join(computer.store, name));
  const file = path.join(root, 'tmp', 'observe.db');
  for (const ext of ['', '-wal', '-journal', '-shm']) {
    removePlace(root, file + ext);
    if (ext !== '-shm' && existsSync(source + ext)) copyFile(root, source + ext, file + ext);
  }
  const db = new DatabaseSync(assertDatabase(root, file));
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok', name);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [], name);
    const rows = {};
    for (const { name: table } of db.prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name").all()) {
      const statement = db.prepare('SELECT * FROM "' + table.replaceAll('"', '""') + '"');
      rows[table] = statement.all().map(digest).sort();
    }
    const all = sql => db.prepare(sql).all().map(row => ({ ...row }));
    const checkouts = all('SELECT c.checkout_id, c.project_id, c.root_path, l.manifest_json, l.updated_at FROM installation_checkouts c LEFT JOIN installation_ledgers l USING(checkout_id) ORDER BY c.root_path');
    const operations = all('SELECT operation_id, checkout_id, operation, status FROM installation_operations ORDER BY operation_id');
    const locks = all('SELECT * FROM installation_locks');
    const tools = all('SELECT operation_id, operation, status, pid, hostname, metadata_json FROM tool_operations ORDER BY operation_id')
      .map(({ metadata_json, ...row }) => ({ ...row, ...row.operation.startsWith('setup') ? {} : { metadata: JSON.parse(metadata_json) } }));
    // The bridge adds columns. Compare every original field of schema 6
    // separately, while retaining the complete row hashes for refusals.
    const operationsV6 = all('SELECT operation_id, checkout_id, operation, status, before_ledger, after_ledger, created_at, finished_at, plan_complete FROM installation_operations').map(digest).sort();
    return { schema: db.prepare('PRAGMA user_version').get().user_version, rows, checkouts, operations, operationsV6, locks, tools };
  } finally { db.close(); }
}

export function observe(c) {
  const { root } = c.fleet;
  const copies = {};
  for (const copy of c.copies) {
    const pkg = path.join(copy.modules, PACKAGE_NAME, 'package.json');
    if (!existsSync(pkg)) {
      assert(!lstatSync(copy.command, { throwIfNoEntry: false }));
      copies[copy.name] = null;
      continue;
    }
    const manifest = JSON.parse(readFileSync(assertInside(root, pkg)));
    assert.equal(manifest.name, PACKAGE_NAME);
    assert.equal(realpathSync(copy.command), assertInside(root, copy.script));
    const printed = c.makeDocs(['--version'], { copy: copy.name }).stdout.trim();
    copies[copy.name] = { version: manifest.version, printed };
  }
  const store = database(c, 'store.db');
  const backups = {};
  for (const name of readdirSync(c.store).filter(name => name.endsWith('.backup'))) backups[name] = database(c, name);
  const projects = {};
  for (const row of store.checkouts) {
    if (row.root_path === unpluggedFolder()) {
      projects.unplugged = { exists: false, row };
      continue;
    }
    const name = path.relative(c.work, row.root_path);
    const folder = assertInside(root, c.project(name));
    const blocks = Object.fromEntries(ROUTERS.map(file => [file, router(assertInside(root, path.join(folder, file)))]));
    projects[name] = { exists: existsSync(folder), blocks, row };
  }
  // Git refs, objects, index, HEAD, linked trees and remote refs are covered byte for byte.
  return { files: snapshot(root, c.root), remotes: digest(snapshot(root, path.join(root, 'remotes'))), copies, store, backups, projects };
}

export function changes(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(name => before[name] !== after[name]);
}

export function evidence(c, name, before, after) {
  save(c.fleet.root, name + '/after.json', after);
  save(c.fleet.root, name + '/changes.json', {
    files: changes(before.files, after.files),
    tables: changes(Object.fromEntries(Object.entries(before.store.rows).map(([k,v]) => [k,digest(v)])),
      Object.fromEntries(Object.entries(after.store.rows).map(([k,v]) => [k,digest(v)]))),
    records: Object.keys(before.projects).filter(p => digest(before.projects[p].row) !== digest(after.projects[p]?.row)),
  });
}

export function unchanged(before, after) {
  assert.deepEqual(changes(before.files, after.files), [], 'Unexpected changes');
  assert.equal(digest(after), digest(before), 'Computer or Store changed');
}

function checkCopies(c, state, version, copies = { nvm: version, homebrew: version }) {
  for (const [name, expected] of Object.entries(copies)) {
    assert.deepEqual(state.copies[name], expected && { version: expected, printed: expected }, name);
  }
  assertCopies(c, copies);
}

function checkProject(project, block, version, name) {
  assert(project?.exists && project.row.manifest_json, name + ': missing folder or ledger');
  const manifest = JSON.parse(project.row.manifest_json);
  assert.equal(manifest.projectId, project.row.project_id, name);
  assert.equal(manifest.packageVersion, version, name + ' ledger');
  for (const file of ROUTERS) {
    const label = name + '/' + file;
    assert.equal(project.blocks[file]?.block, block, label);
    const recorded = version === '2.1.2' ? OLD : NEW;
    assert.equal(manifest.files[file].hash, recorded, label + ' hash');
    const router = manifest.routerOwnership.routers[file];
    assert.equal(router.installedHash, recorded, label + ' installed');
    assert.equal(router.provenanceState, 'verified', label + ' evidence');
  }
}

function checkLinks(c, state) {
  const file = lstatSync(path.join(c.project('hard-link'), 'AGENTS.md'), { bigint: true });
  const other = lstatSync(path.join(c.home, 'second-name.md'), { bigint: true });
  assert(file.isFile() && other.isFile() && file.nlink === 2n && file.dev === other.dev && file.ino === other.ino);
  const skill = '.agents/skills/archive-docs';
  const link = '.claude/skills/archive-docs';
  for (const name of ['clean-skill', 'wrong-skill']) {
    const manifest = JSON.parse(state.projects[name].row.manifest_json);
    assert.deepEqual(manifest.selections.selectedSkills, ['archive-docs']);
    assert.equal(manifest.selections.skillScope, 'project');
    const record = manifest.files[link].skillExposure;
    assert.equal(record.mode, 'symlink');
    assert.equal(record.canonicalPayloadPath, skill);
    assert.equal(record.symlinkTarget, '../../' + skill);
    const target = readlinkSync(path.join(c.project(name), link));
    assert.equal(target, name === 'clean-skill' ? '../../' + skill : c.project('outside'));
    const payload = skill + '/SKILL.md';
    const expected = 'd377b2457f1acbc4494c6cf4e5bd2aaa2e56693568a44b1bbe061ceef90e2651';
    assert.equal(manifest.files[payload].hash, expected);
    assert.equal(state.files['work/' + name + '/' + payload].split(':')[1], expected);
  }
  assert(state.files['work/outside/SKILL.md']);
}

export function starting(c, before, plan) {
  assert.equal(before.store.schema, plan.schema);
  checkCopies(c, before, plan.schema === 9 ? '2.1.2' : '2.2.1');
  assert.deepEqual(before.store.locks, []);
  for (const file of ['home/.codex/config.toml', 'home/.claude.json']) assert(before.files[file], file);
  const names = [...plan.update, ...plan.done, ...plan.skip, ...plan.record, ...plan.branch];
  assert.deepEqual(Object.keys(before.projects).sort(), names.sort(), 'Checkouts');
  if (plan.skip.includes('foreign')) {
    checkLinks(c, before);
    for (const name of ['hard-link', 'wrong-skill']) checkProject(before.projects[name], OLD, '2.1.2', name);
    const p = before.projects;
    assert(!p.gone.exists && p.gone.row.manifest_json);
    assert(!p['no-evidence'].row.manifest_json);
    assert(!c.read('foreign', '.make-docs/config.yaml').includes(p.foreign.row.project_id));
    assert.notEqual(p.edited.blocks['AGENTS.md'].block, OLD);
    assert.equal(JSON.parse(p.unverified.row.manifest_json).routerOwnership.routers['AGENTS.md'].provenanceState, 'incomplete');
    assert.equal(p.tree.row.project_id, p.linked.row.project_id);
    assert.match(before.files['work/linked/.git'], /^\d+:/);
    assert.equal(c.git('older-text', 'branch', '--show-current'), 'before-update');
    assert(c.read('other-work', 'AGENTS.md').includes('Personal ending.'));
    assert(before.files['work/other-work/notes.md']);
  }
  if (plan.skip.includes('ursa')) {
    assert.equal(c.git('ursa', 'rev-list', '--count', 'HEAD..origin/main'), '485');
    assert.equal(c.git('ursa', 'worktree', 'list', '--porcelain').match(/^worktree /gm)?.length, 62);
    assert.notEqual(before.projects.ursa.blocks['AGENTS.md'].block, OLD);
    assert(before.files['work/ursa/src/draft.rs']);
  }
  for (const name of plan.update) checkProject(before.projects[name], OLD, '2.1.2', name);
  for (const name of plan.done) checkProject(before.projects[name], NEW, '2.2.1', name);
  for (const name of plan.record) checkProject(before.projects[name], NEW, '2.1.2', name);
  for (const name of plan.branch) checkProject(before.projects[name], OLD, '2.2.1', name);
}

export function finished(c, before, after, plan) {
  if (plan.skip.includes('hard-link')) checkLinks(c, after);
  const installed = Object.entries(before.copies);
  const changed = c.copies.filter(copy => before.copies[copy.name] && before.copies[copy.name].version !== c.fleet.newest);
  checkCopies(c, after, c.fleet.newest, Object.fromEntries(installed.map(([name, copy]) => [name, copy && c.fleet.newest])));
  assert.equal(after.store.schema, 11);
  assert.deepEqual(after.store.locks, before.store.locks);
  assert.equal(after.remotes, before.remotes, 'A Git remote changed');
  assert.deepEqual(Object.keys(after.projects), Object.keys(before.projects));
  for (const table of ['installation_operations', 'installation_steps', 'tool_operations']) {
    const hashes = store => table === 'installation_operations' && plan.schema === 6 ? store.operationsV6 : store.rows[table];
    const kept = new Set(hashes(after.store));
    assert(hashes(before.store).every(h => kept.has(h)), table + ' lost history');
  }
  const added = after.store.tools.filter(row => !before.store.tools.some(old => old.operation_id === row.operation_id));
  assert.equal(added.length, plan.schema === 6 ? 0 : changed.length, 'One saved npm operation per changed copy on schema 9+');
  assert(added.every(row => row.status === 'completed'), 'Unfinished npm operation');
  const unfinished = state => state.store.operations.filter(row => row.status !== 'completed');
  assert.deepEqual(unfinished(after), unfinished(before), 'Unfinished project operation');
  const backups = Object.entries(after.backups).filter(([name]) => !(name in before.backups));
  if (plan.schema < after.store.schema) {
    assert(backups.length > 0, 'Missing Store backup');
    for (const [name, backup] of backups) {
      assert.equal(backup.schema, plan.schema, name);
      for (const [table, rows] of Object.entries(before.store.rows)) {
        const saved = new Set(backup.rows[table]);
        assert(rows.every(h => saved.has(h)), name + ' lost rows in ' + table);
      }
    }
  } else assert.equal(backups.length, 0, 'Already converted');
  for (const [name, old] of Object.entries(before.backups)) assert.equal(digest(after.backups[name]), digest(old), name);

  const write = [...plan.update, ...plan.branch];
  const allowed = new Set(write.flatMap(name => (plan.files ?? ROUTERS).map(file => 'work/' + name + '/' + file)));
  for (const file of changes(before.files, after.files)) {
    // A killed setup leaves a process access lock as well as the durable
    // project lock. Only the former is reaped when the next writer enters.
    if (['stopped-setup', 'stopped-in-project'].includes(plan.state) &&
      /^home\/\.make-docs\/store-access\.lock(?:\/[a-f0-9-]+\.json)?$/.test(file) &&
      file in before.files && !(file in after.files)) continue;
    if (file.startsWith('home/.make-docs/store.db') || changed.some(copy => file.startsWith(path.relative(c.root, copy.prefix) + '/'))) continue;
    // A clone has no ignored backup directories until its first local write.
    if (!(file in before.files) && write.some(name => {
      const backup = 'work/' + name + '/.make-docs/backup';
      return file.startsWith(backup + '/operations/') ||
        ([backup, backup + '/operations'].includes(file) && after.files[file]?.startsWith('dir:'));
    })) continue;
    assert(allowed.has(file), 'Unexpected change: ' + file);
    assert.equal(before.files[file].split(':')[0], after.files[file].split(':')[0], file + ' mode');
  }
  for (const [name, old] of Object.entries(before.projects)) {
    const project = after.projects[name];
    if (plan.skip.includes(name) || plan.done.includes(name)) {
      assert.equal(digest(project), digest(old), name + ' must stay unchanged');
      continue;
    }
    checkProject(project, NEW, c.fleet.newest, name);
    if (plan.schema === 6) assertFolderText(file => readFileSync(assertInside(c.fleet.root, path.join(c.project(name), file))), 'new', name);
    assert.equal(project.row.checkout_id, old.row.checkout_id, name);
    assert.equal(project.row.project_id, old.row.project_id, name);
    const manifest = row => JSON.parse(row.manifest_json);
    assert.deepEqual(manifest(project.row).selections, manifest(old.row).selections, name);
    for (const file of ROUTERS) {
      for (const part of ['prefix', 'suffix']) assert.equal(project.blocks[file][part], old.blocks[file][part], name + '/' + file + ' ' + part);
    }
  }
}
