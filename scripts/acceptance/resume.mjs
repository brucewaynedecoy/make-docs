import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { writeFile } from '../fleet/guard.mjs';
import { save } from './candidate.mjs';
import { terminal, checkTerminal } from './terminal.mjs';
import { snapshot, digest } from './bytes.mjs';
import { finished } from './check.mjs';

export function interrupt(c, site, plan, drive) {
  const name = 'D4/' + site;
  const trace = path.join(c.fleet.root, 'evidence', name, 'trace.jsonl');
  writeFile(c.fleet.root, trace, '');
  const events = () => readFileSync(trace, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const installs = () => events().filter(e => e.event === 'install');
  const observe = { NODE_OPTIONS: '--import=' + new URL('./interrupt.mjs', import.meta.url).href, MD_TRACE: trace, MD_STOP: site };
  const { before, after: stopped } = drive(c, name + '/stop', { answer: 'yes', observe });
  assert(events().some(e => e.site === site), 'Missed the requested kill point');
  const first = ['copy', 'npm'].includes(site);
  const updated = Object.keys(stopped.copies).filter(k => stopped.copies[k].printed === c.fleet.newest);
  assert.equal(updated.length, first ? 1 : 2);
  assert.equal(installs().length, updated.length);
  assert.equal(stopped.store.schema, site === 'project' ? 11 : 9);
  const pending = stopped.store.tools.filter(r => r.status === 'pending');
  assert.equal(pending.length, site === 'npm' ? 1 : 0);
  if (site === 'npm') {
    assert(events().some(e => e.event === 'exit' && e.status === 0), 'npm did not finish');
    const [intent] = pending;
    assert(intent.pid > 0 && intent.hostname);
    assert.equal(intent.pid, events().find(e => e.site === site).pid);
    assert.equal(intent.metadata.manager, 'npm');
    assert.equal(intent.metadata.prefix, c.copy(updated[0]).prefix);
    assert.equal(intent.metadata.targetVersion, c.fleet.newest);
  }
  const resume = { ...observe, MD_STOP: '' };
  if (site === 'npm') {
    // This copy looks current on disk. Only a version check after Yes can
    // discover that it cannot answer. Record the start outside the computer.
    const file = c.copy(updated[0]).script;
    const bytes = readFileSync(file);
    const marker = path.join(path.dirname(trace), 'unknown', 'started.json');
    const guard = new URL('../fleet/guard.mjs', import.meta.url).href;
    try {
      writeFile(c.fleet.root, file, `
        import(${JSON.stringify(guard)}).then(({ writeFile }) => {
          writeFile(${JSON.stringify(c.fleet.root)}, ${JSON.stringify(marker)}, JSON.stringify(process.argv.slice(2)));
          process.exit(17);
        });
      `);
      const unreadable = () => snapshot(c.fleet.root, c.root);
      const current = unreadable();
      const run = terminal(c, name + '/unknown', { answer: 'yes', before: { files: current }, marker, observe: resume });
      checkTerminal(run, 1);
      assert.deepEqual(JSON.parse(readFileSync(marker)), ['--version']);
      assert(run.exitCode > 0, 'Expected a normal refusal after Yes');
      assert.equal(installs().length, 1);
      const after = digest(unreadable());
      save(c.fleet.root, name + '/unknown/digests.json', { before: digest(current), after });
      assert.equal(after, digest(current), 'Changed an unresolved computer');
    } finally { writeFile(c.fleet.root, file, bytes); }
  }
  const partial = plan.update.filter(p => stopped.projects[p].blocks['AGENTS.md'].block !== stopped.projects[p].blocks['CLAUDE.md'].block);
  const [half] = partial;
  assert.equal(partial.length, site === 'project' ? 1 : 0, 'Expected exactly one router written in the stopped project');
  let { after, run } = drive(c, name + '/resume', { answer: 'yes', observe: resume });
  if (half && after.store.operations.some(row => row.status === 'pending')) {
    // A listed, recoverable project is also a valid result. Check all the other
    // work first, so that a later run cannot mask an incomplete resume.
    const project = stopped.projects[half];
    assert.equal(digest(after.projects[half]), digest(project), 'Unapproved partial repair');
    for (const p of plan.update.filter(p => p !== half)) {
      assert.equal(JSON.parse(after.projects[p].row.manifest_json).packageVersion, c.fleet.newest, p);
    }
    const cwd = c.project(half);
    assert(run.afterAnswer.includes(cwd), 'Missing half-written project');
    const op = after.store.operations.find(row => row.checkout_id === project.row.checkout_id && row.status === 'pending');
    assert(op, 'No pending operation on the named checkout');
    let advice = run.afterAnswer;
    if (advice.includes('make-docs setup store clean')) {
      const clean = c.makeDocs(['setup', 'store', 'clean'], { cwd, check: false });
      save(c.fleet.root, name + '/clean.json', clean);
      assert.equal(clean.status, 0, 'Dead lock remedy refused');
      const next = terminal(c, name + '/after-clean', { installed: true, observe: resume });
      checkTerminal(next, 0);
      advice = next.afterAnswer;
    }
    const recover = ['project', 'state', 'recover', op.operation_id];
    const flag = ['--resume', '--rollback'].find(f => advice.includes(['make-docs', ...recover, f].join(' ')));
    assert(flag, 'Missing recovery command for ' + half);
    const result = c.makeDocs([...recover, flag], { cwd, check: false });
    save(c.fleet.root, name + '/recover.json', result);
    assert.equal(result.status, 0, 'Recovery refused');
    const retry = drive(c, name + '/after-recovery', { answer: flag === '--rollback' ? 'yes' : undefined, installed: true, observe: resume });
    after = retry.after;
  }
  assert.equal(installs().length, 2, 'Repeated npm after interruption');
  for (const copy of c.copies) {
    const matches = installs().filter(e => e.args.includes(copy.npm));
    assert.equal(matches.length, 1, copy.name);
    const { args } = matches[0];
    assert.equal(args[args.indexOf('--prefix') + 1], copy.prefix);
    assert(args.includes('@brucewaynedecoy/make-docs@' + c.fleet.newest));
  }
  finished(c, before, after, plan);
}
