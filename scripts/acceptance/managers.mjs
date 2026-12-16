// Real global installs, a private manager home and registry, and a forwarding
// executable to record the exact arguments chosen by the packed updater.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { assertInside, makeFolder, setMode, writeFile } from '../fleet/guard.mjs';
import { PACKAGE_NAME } from '../fleet/packages.mjs';
import { snapshot } from './bytes.mjs';
import { save } from './candidate.mjs';
import { checkTerminal, terminal } from './terminal.mjs';

export function manager(fleet, tool) {
  const executable = process.env.PATH.split(path.delimiter).filter(path.isAbsolute)
    .map(folder => path.join(folder, tool)).find(existsSync);
  if (!executable) return { skipped: tool + ' unavailable' };
  const c = fleet.computer('manager-' + tool);
  const pnpm = tool === 'pnpm';
  const home = makeFolder(fleet.root, path.join(c.home, pnpm ? '.local/share/pnpm' : '.bun'));
  const bin = pnpm ? home : makeFolder(fleet.root, path.join(home, 'bin'));
  const shim = path.join(c.copy().bin, tool);
  const log = path.join(fleet.root, 'tmp', tool + '.log');
  const env = c.env;
  Object.assign(env, {
    [pnpm ? 'PNPM_HOME' : 'BUN_INSTALL']: home,
    PATH: bin + path.delimiter + env.PATH, FLEET_MANAGER: realpathSync(executable), FLEET_MANAGER_LOG: log,
    BUN_CONFIG_REGISTRY: fleet.registryUrl, XDG_DATA_HOME: path.join(c.home, '.local/share'),
  });
  writeFile(fleet.root, shim, '#!/bin/sh\nset -eu\nprintf "%s\\n" "$*" >> "$FLEET_MANAGER_LOG"\nexec "$FLEET_MANAGER" "$@"\n');
  setMode(fleet.root, shim, 0o755);
  const options = { cwd: c.home, env };
  const name = 'A42/' + tool;
  const start = fleet.run(shim, ['add', '--global', PACKAGE_NAME + '@2.2.1'], options);
  save(fleet.root, name + '/install.json', start);
  const version = () => {
    const command = assertInside(fleet.root, path.join(bin, 'make-docs'), 'manager command', { link: !pnpm });
    if (!pnpm) {
      const expected = assertInside(fleet.root, path.join(home, 'install/global/node_modules', PACKAGE_NAME, 'dist/index.js'));
      assert.equal(realpathSync(command), expected, 'Bun must point to its own global package');
    }
    return fleet.run(command, ['--version'], options).stdout.trim();
  };
  assert.equal(version(), '2.2.1');
  writeFile(fleet.root, log, '');
  const before = { files: snapshot(fleet.root, c.root) };
  const result = c.makeDocs(['update', '--json'], { cwd: c.home, check: false });
  save(fleet.root, name + '/plan.json', result);
  const copies = JSON.parse(result.stdout).tools.filter(t => t.manager === tool);
  assert.equal(copies.length, 1, tool + ' discovery');
  const [copy] = copies;
  assert.equal(copy.from, '2.2.1');
  const expected = 'add --global ' + PACKAGE_NAME + '@' + fleet.newest;
  const named = copy.result === 'named-only';
  if (named) assert(copy.nextAction.includes(tool + ' ' + expected));
  else assert.equal(copy.result, 'update');
  const run = terminal(c, name, { installed: true, answer: named ? undefined : 'yes', before });
  checkTerminal(run, named ? 0 : 1);
  const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean);
  save(fleet.root, name + '/calls.json', calls);
  assert.deepEqual(calls, named ? [] : [expected]);
  assert.equal(run.exitCode, 0);
  assert.equal(version(), named ? '2.2.1' : fleet.newest);
  if (named) assert.deepEqual(snapshot(fleet.root, c.root), before.files);
  else {
    const installed = snapshot(fleet.root, c.root);
    const again = terminal(c, name + '/repeat', { installed: true });
    checkTerminal(again, 0);
    assert.equal(again.exitCode, 0);
    assert.deepEqual(snapshot(fleet.root, c.root), installed);
    assert.deepEqual(readFileSync(log, 'utf8').split('\n').filter(Boolean), [expected]);
  }
}
