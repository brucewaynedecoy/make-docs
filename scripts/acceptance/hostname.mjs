import assert from 'node:assert/strict';
import { hostname } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFile } from '../fleet/guard.mjs';
import { buildState } from '../fleet/states.mjs';
import { save } from './candidate.mjs';
import { snapshot, digest } from './bytes.mjs';
import { checkTerminal, terminal } from './terminal.mjs';

// Simulate a rename in child processes only. Keep the crashed writer's original
// hostname, token, checkout, and operation intact throughout the recovery.
export function hostnameRecovery(fleet) {
  // Stop the candidate on its own schema. Keep one older copy so update
  // must check the writer's lock before replacing that copy.
  const { computer: c } = buildState(fleet, 'mixed-copies-new-first', 'hostname');
  const cwd = c.project('beta');
  c.json(['setup', '--yes', '--target', cwd, '--project-resources', 'none', '--no-skills',
    '--codex-method', 'mcp', '--claude-code-method', 'mcp', '--github-copilot-method', 'none'],
    { cwd, stop: { project: cwd, after: 1, mode: 'kill' } });
  assert.equal(c.storeFacts().schema, 11);
  const hook = path.join(fleet.root, 'tmp', 'renamed.mjs');
  writeFile(fleet.root, hook, "import os from 'node:os'; import { syncBuiltinESMExports } from 'node:module'; os.hostname = () => 'renamed-test-host'; syncBuiltinESMExports();");
  const renamed = { ...c.env, NODE_OPTIONS: '--import=' + pathToFileURL(hook).href };
  const invoke = (name, args, env = renamed) => {
    const result = c.makeDocs(args, { cwd, env, npx: 'latest', check: false });
    save(fleet.root, 'hostname/' + name + '.json', result);
    return result;
  };
  const state = ['project', 'state', 'status', '--json'];
  const original = JSON.parse(invoke('original', state, c.env).stdout);
  assert.equal(original.status, 'recovery-required');
  const id = original.pendingOperation.operation_id;
  const recover = ['project', 'state', 'recover', id, '--resume'];
  const evidence = () => {
    let rows;
    c.editStore(db => {
      rows = [db.prepare('SELECT * FROM installation_locks').all(),
        db.prepare('SELECT * FROM installation_operations WHERE operation_id=?').all(id),
        db.prepare('SELECT * FROM installation_steps WHERE operation_id=? ORDER BY ordinal').all(id)];
    });
    return { rows, files: digest(snapshot(fleet.root, cwd)) };
  };
  const before = evidence();
  assert.equal(before.rows[0][0].hostname, hostname());
  const update = invoke('refusal', ['update', '--json']);
  assert.equal(update.status, 1);
  const plan = JSON.parse(update.stdout);
  const action = plan.store.blockers.find(b => b.kind === 'setup-running').nextAction;
  assert(action.includes(hostname()));
  assert.match(action, /original computer/);
  assert.match(action, /previous hostname/);
  assert.equal(plan.projects.find(p => p.name === 'beta').nextAction, action);
  const status = JSON.parse(invoke('status', state).stdout);
  assert.equal(status.status, 'ownership-unverified');
  assert.equal(status.nextAction, action);
  assert(invoke('check', ['setup', 'store', 'check']).stdout.includes(action));
  for (const mode of ['--resume', '--rollback']) {
    const args = [...recover.slice(0, -1), mode];
    const preview = JSON.parse(invoke(mode + '-preview', [...args, '--dry-run', '--json']).stdout);
    assert.equal(preview.status, 'blocked');
    assert.equal(preview.nextAction, action);
    assert.deepEqual(preview.changes, []);
    const apply = invoke(mode + '-apply', args);
    assert.equal(apply.status, 1);
    assert.equal(JSON.parse(apply.stderr).nextAction, action);
    assert.deepEqual(evidence(), before);
  }
  // Return to the original hostname. Never edit the lock to make recovery pass.
  const ready = JSON.parse(invoke('restored', state, c.env).stdout);
  assert.equal(ready.status, 'recovery-required');
  assert(ready.nextAction.includes(id));
  assert.equal(JSON.parse(invoke('preview', [...recover, '--dry-run', '--json'], c.env).stdout).status, 'ready');
  assert.equal(invoke('applied', recover, c.env).status, 0);
  assert.deepEqual(evidence().rows[0], []);
  const retry = terminal(c, 'hostname/update', { answer: 'yes' });
  checkTerminal(retry, 1);
  assert.equal(retry.exitCode, 0);
  const final = invoke('complete', ['update', '--json'], c.env);
  assert.equal(final.status, 0);
  assert(JSON.parse(final.stdout).projects.every(p => p.group === 'done'));
}
