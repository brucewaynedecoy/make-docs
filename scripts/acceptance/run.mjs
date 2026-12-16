// node scripts/acceptance/run.mjs [all|pack|demos|matrix|ID,...] [i/n]
import { lockedCopy } from './windows.mjs';
import { manager } from './managers.mjs';
import { parity, guidance } from './parity.mjs';
import { matrix, runState } from './matrix.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Fleet } from '../fleet/fleet.mjs';
import { acceptanceProjects, buildState } from '../fleet/states.mjs';
import { assertCancelled } from '../tests/fleet-proof.mjs';
import { pack, save } from './candidate.mjs';
import { evidence, finished, observe, starting, unchanged } from './check.mjs';
import { terminal, checkTerminal } from './terminal.mjs';
import { remedies } from './remedies.mjs';
import { interrupt } from './resume.mjs';
import { withOldServer } from './mcp.mjs';
import { cancelSetup } from './setup.mjs';

const four = ['alpha', 'beta', 'gamma', 'delta'];
const old = { schema: 9, update: four, done: [], skip: [], record: [], branch: [] };
const mini = { ...old, schema: 10, update: [...four, 'ursa'], done: ['lanyard'] };
const mixed = {
  schema: 10, update: ['local', 'other-work', 'tree', 'clean-skill'], done: [], record: ['pulled'], branch: ['older-text'],
  skip: ['edited', 'unverified', 'foreign', 'no-evidence', 'gone', 'hard-link', 'wrong-skill', 'linked'],
};
const ursa = { ...old, schema: 10, update: ['ursa/crates/ursa-core', 'ursa/crates/ursa-host'], done: ['lanyard'], skip: ['ursa'] };

// Write both sides even on a refusal, an extra prompt or a timeout.
function drive(c, name, options) {
  const before = observe(c);
  save(c.fleet.root, name + '/before.json', before);
  let run, after;
  try {
    run = terminal(c, name, { ...options, before });
  } finally {
    after = observe(c);
    evidence(c, name, before, after);
  }
  checkTerminal(run, options.answer ? 1 : 0);
  return { before, after, run };
}

function upgrade(c, name, plan) {
  starting(c, observe(c), plan);
  const { before, after, run } = drive(c, name, { answer: 'yes' });
  finished(c, before, after, plan);
  if (plan.skip.length === 0) assert.equal(run.exitCode, 0);
  return run;
}

function each(labels, test) {
  const errors = [];
  for (const label of labels) {
    try { test(label); } catch (error) { errors.push(label + ': ' + error.stack); }
  }
  if (errors.length) throw new Error(errors.join('\n'));
}

const demos = {
  async D1(fleet) {
    const c = buildState(fleet, 'old-2.1.2', 'd1').computer;
    await withOldServer(c, () => upgrade(c, 'D1', old));
  },
  D2(fleet) {
    const { computer, cancel } = buildState(fleet, 'mini', 'd2');
    save(fleet.root, 'D2/setup-cancelled.json', cancel);
    assertCancelled(computer, 'ursa');
    upgrade(computer, 'D2', mini);
  },
  D3(fleet) {
    each(['mixed', 'ursa'], shape => {
      const c = shape === 'mixed' ? acceptanceProjects(fleet) : buildState(fleet, 'ursa', 'd3-ursa').computer;
      const plan = shape === 'mixed' ? mixed : ursa;
      const name = 'D3/' + shape;
      const run = upgrade(c, name, plan);
      remedies(c, name, run, plan.skip, each);
    });
  },
  D4(fleet) {
    each(['copy', 'npm', 'store', 'project'], site => {
      const c = buildState(fleet, 'old-2.1.2', 'stop-' + site).computer;
      starting(c, observe(c), old);
      interrupt(c, site, old, drive);
    });
  },
  D5(fleet) {
    const c = buildState(fleet, 'old-2.1.2', 'd5').computer;
    starting(c, observe(c), old);
    each(['no', 'cancel', 'eof', 'repeat'], answer => {
      if (answer === 'repeat') {
        upgrade(c, 'D5/first', old);
        const { before, after, run } = drive(c, 'D5/repeat', { installed: true });
        unchanged(before, after);
        assert.equal(run.exitCode, 0);
      } else {
        const { before, after, run } = drive(c, 'D5/' + answer, { answer });
        unchanged(before, after);
        assert.equal(run.exitCode, 1, 'Expected a normal decline on ' + answer);
      }
    });
  },
  A72(fleet) { cancelSetup(fleet, each); },
};

const [selection = 'all', part = '1/1', ...extra] = process.argv.slice(2);
const [index, total] = part.split('/').map(Number);
assert(!extra.length && /^[1-9]\d*\/[1-9]\d*$/.test(part) && index <= total, 'Choose a part such as 1/2');
if (selection === 'A44' && process.platform !== 'win32') {
  console.log('A44 not run here (requires Windows file sharing and ConPTY)');
  process.exit(0);
}
const jobs = [
  { ids: ['A44'], name: 'A44', test: lockedCopy },
  ...['pnpm', 'bun'].map(name => ({ ids: ['A42'], name, test: fleet => manager(fleet, name) })),
  { ids: ['A64'], name: 'A64', test: fleet => parity(fleet, drive) },
  { ids: ['A65'], name: 'A65', test: guidance },
  ...matrix.map(plan => ({ ids: plan.ids, name: plan.state, test: fleet => runState(fleet, plan, drive) })),
  ...Object.entries(demos).map(([id, test]) => ({ ids: [id], name: id, test })),
];
const requested = selection.split(',');
if (!['all', 'pack', 'demos', 'matrix'].includes(selection)) {
  for (const id of requested) assert(jobs.some(job => job.ids.includes(id)), 'Unknown packed check: ' + id);
}
const selected = jobs.filter(job => selection === 'all' || selection === 'matrix' && job.ids.includes('A71')
  || selection === 'demos' && job.name in demos || requested.some(id => job.ids.includes(id)));
assert(selection === 'pack' ? total === 1 : index <= selected.length, 'No checks in this part');
const started = Date.now();
const metadata = pack();
const { root, candidate, integrity } = metadata;
const fleet = new Fleet({ root, candidate });
const results = {};
try {
  assert.equal(fleet.packages.at(-1).integrity, integrity);
  console.log('Local latest', fleet.newest, fleet.registryUrl, 'ready in', (Date.now() - started) / 1000, 's');
  for (const [i, { ids, name, test }] of selected.entries()) {
    if (i % total !== index - 1) continue;
    console.log('Running', name);
    const begin = Date.now();
    let failure, skipped;
    try { skipped = (await test(fleet))?.skipped; } catch (error) {
      failure = error.stack;
      console.error(error.message.slice(0, 600));
      process.exitCode = 1;
    }
    const seconds = (Date.now() - begin) / 1000;
    for (const id of ids) {
      const row = results[id] ??= { status: 'pass', seconds: 0, cases: {} };
      if (failure) row.status = 'fail';
      row.seconds += seconds;
      if (skipped && !failure && row.status !== 'fail') row.status = 'not run here';
      row.cases[name] = { seconds, error: failure, skipped };

    }
    save(root, 'results.json', { ...metadata, selection, part, evidence: path.join(root, 'evidence'), results });
  }
  for (const [id, row] of Object.entries(results)) {
    const detail = Object.entries(row.cases).map(([name, entry]) =>
      name + ' ' + (entry.error ? 'fail' : entry.skipped ? 'not run (' + entry.skipped + ')' : 'pass'));
    console.log(id, row.status, row.seconds.toFixed(1), 's', detail.join(', '));
  }
  save(root, 'requests.jsonl', readFileSync(fleet.server.log, 'utf8'));
} finally { fleet.stop(); }
