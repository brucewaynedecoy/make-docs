// Focused negative controls. No release packages or network.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { hash, snapshot } from '../acceptance/bytes.mjs';
import { refusedWithoutWrites } from '../acceptance/mcp.mjs';
import { checkTerminal, terminal } from '../acceptance/terminal.mjs';
import { isLockedCopyPrompt } from '../acceptance/windows.mjs';
import { Fleet } from '../fleet/fleet.mjs';
import { STATES } from '../fleet/states.mjs';
import { makeLink, setMode } from '../fleet/guard.mjs';
import { packageFiles } from './fleet-proof.mjs';

test('ConPTY answers only the locked copy question with either prompt marker', () => {
  const advice = 'Did you already update these projects on another computer?';
  const question = 'Update 1 copy of Make Docs now?';
  for (const marker of ['*', '◆']) {
    const prefix = advice + '\r\n\x1b[36m' + marker + '\x1b[0m  ';
    assert(!isLockedCopyPrompt(prefix));
    assert(!isLockedCopyPrompt(prefix + question.slice(0, -1)));
    assert(!isLockedCopyPrompt(prefix + 'Update 2 copies of Make Docs now?'));
    assert(isLockedCopyPrompt(prefix + question + '\r\n|  > Yes /   No'));
  }
  assert(!isLockedCopyPrompt(advice + '\r\n' + question));
});

test('packed jobs cover each start once, including in two disjoint parts', () => {
  const list = (...args) => JSON.parse(execFileSync(process.execPath,
    [path.resolve(import.meta.dirname, '../acceptance/run.mjs'), '--list', ...args]));
  const all = list('all');
  const names = jobs => jobs.map(job => job.name).sort();
  assert.deepEqual(names([...list('all', '1/2'), ...list('all', '2/2')]), names(all));
  assert.equal(new Set(names(all)).size, all.length);
  assert.deepEqual(names(list('matrix')), [...Object.keys(STATES), 'before-v2', 'live-work-schema-11'].sort());
  assert.deepEqual(names(list('A22')), ['live-work-schema-10', 'live-work-schema-11']);
  assert.deepEqual(names(list('A28,A38')), ['every-project-row']);
  assert.deepEqual(list('A28')[0].ids, ['A28']);
  assert.deepEqual(names(list('A3')), ['new-tool-2.2.0-schema-9', 'new-tool-2.2.1-schema-9']);
  assert.deepEqual(names(list('D1')), ['old-2.1.2']);
  const rows = readFileSync(path.resolve(import.meta.dirname, '../acceptance/inventory.tsv'), 'utf8').trimEnd().split('\n').slice(1);
  assert.equal(rows.length, 72);
  rows.forEach((row, i) => {
    const [id, check, reason, coverage] = row.split('\t');
    assert.equal(id, 'A' + (i + 1));
    assert(check && reason && ['partial', 'full', 'not run here', 'release step'].includes(coverage), id);
    if (check.startsWith('matrix ')) assert(all.some(job => job.ids.includes(id)), id);
  });
});

test('approval driver fails closed and really closes input', { skip: process.platform === 'win32' }, t => {
  const fleet = new Fleet({ root: path.join(os.tmpdir(), 'make-docs-fleet-controls-' + process.pid), offline: true });
  t.after(() => fleet.remove());
  const c = fleet.computer('control', [{ name: 'nvm', version: null }]);
  c.write('example', 'note', 'keep');
  const file = path.join(c.project('example'), 'note');
  const read = () => snapshot(fleet.root, c.root);
  const initial = read();
  setMode(fleet.root, file, 0o711);
  assert.notEqual(initial['work/example/note'], read()['work/example/note']);
  makeLink(fleet.root, 'note', path.join(c.project('example'), 'link'));
  assert.match(read()['work/example/link'], /^link:.*:note$/);
  c.write('pkg', 'index.js', '');
  makeLink(fleet.root, fleet.systemPath, path.join(c.project('pkg'), 'commands'), { type: 'dir' });
  assert.throws(() => packageFiles(fleet.root, c.project('pkg')), /Unexpected package link/);
  assert.equal(read()['work/pkg/commands/git'], undefined);

  const prompt = `
    if (!process.stdin.isTTY || !process.stdout.isTTY) process.exit(10);
    process.stdin.setRawMode(true);
    process.stdin.on("end", () => process.exit(7));
    process.stdin.on("error", e => process.exit(e.code === "EIO" ? 7 : 11));
    console.log("◆ Update the computer now?");
  `;
  function run(id, body, answer = 'yes', files = read()) {
    c.commandLine = () => [c.copy().node, '-e', body];
    return terminal(c, id, { answer, timeout: 3, args: [], before: { files } });
  }
  const choice = prompt + 'process.stdin.on("data", data => process.exit(data[0]));';
  for (const [answer, code] of Object.entries({ yes: 13, no: 27, cancel: 3, eof: 7 })) {
    const result = run(answer, choice, answer);
    checkTerminal(result, 1);
    assert.equal(result.exitCode, code, answer);
  }
  const conversion = run('conversion', choice.replace('Update the computer now?', 'Change the Store now?'));
  checkTerminal(conversion, 1);
  assert.equal(conversion.exitCode, 13);
  const repeat = run('twice', prompt + 'process.stdin.on("data", () => console.log("◆ Update the computer now?"));');
  assert.equal(repeat.questions.length, 2);
  assert.throws(() => checkTerminal(repeat, 1), /Unexpected/);
  const npm = run('npm', 'console.log("Ok to proceed? (y)"); process.stdin.resume();');
  assert.throws(() => checkTerminal(npm, 1), /Unexpected/);
  const changed = run('changed', choice, 'yes', initial);
  assert.throws(() => checkTerminal(changed, 1), /changed before approval/);
  const timeout = run('timeout', 'process.stdin.resume();');
  assert.throws(() => checkTerminal(timeout, 0), /timed out/);
});


test('A63 tolerates only SQLite bookkeeping on refusal', () => {
  const file = bytes => '600:' + hash(bytes);
  const before = { files: { db: file('db'), project: file('mine') }, store: { schema: 11, rows: { t: ['old'] } } };
  const after = { ...before, files: { ...before.files, db: file('repacked'), 'db-shm': file('index'), 'db-wal': file('') } };
  refusedWithoutWrites(before, after, 'db');
  for (const change of [{ 'db-wal': file('write') }, { 'db-shm': 'link:777:elsewhere' }, { project: file('new') }, { extra: file('') }]) {
    assert.throws(() => refusedWithoutWrites(before, { ...after, files: { ...after.files, ...change } }, 'db'));
  }
  for (const change of [{ schema: 12 }, { rows: { t: ['new'] } }]) {
    assert.throws(() => refusedWithoutWrites(before, { ...after, store: { ...after.store, ...change } }, 'db'));
  }
});
