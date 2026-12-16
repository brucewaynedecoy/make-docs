// Focused negative controls. No release packages or network.
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { hash, snapshot } from '../acceptance/bytes.mjs';
import { refusedWithoutWrites } from '../acceptance/mcp.mjs';
import { checkTerminal, terminal } from '../acceptance/terminal.mjs';
import { Fleet } from '../fleet/fleet.mjs';
import { makeLink, setMode } from '../fleet/guard.mjs';
import { packageFiles } from './fleet-proof.mjs';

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
  const before = { files: { db: file('db'), project: file('mine') }, store: { schema: 10, rows: { t: ['old'] } } };
  const after = { ...before, files: { ...before.files, db: file('repacked'), 'db-shm': file('index'), 'db-wal': file('') } };
  refusedWithoutWrites(before, after, 'db');
  for (const change of [{ 'db-wal': file('write') }, { 'db-shm': 'link:777:elsewhere' }, { project: file('new') }, { extra: file('') }]) {
    assert.throws(() => refusedWithoutWrites(before, { ...after, files: { ...after.files, ...change } }, 'db'));
  }
  for (const change of [{ schema: 11 }, { rows: { t: ['new'] } }]) {
    assert.throws(() => refusedWithoutWrites(before, { ...after, store: { ...after.store, ...change } }, 'db'));
  }
});
