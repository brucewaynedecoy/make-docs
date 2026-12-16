// node scripts/acceptance/run.mjs [all|pack|demos|matrix|ID,...] [i/n]
import { hostnameRecovery } from './hostname.mjs';
import { lockedCopy } from './windows.mjs';
import { manager } from './managers.mjs';
import { parity, guidance } from './parity.mjs';
import { matrix, otherCopies, runState } from './matrix.mjs';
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

// D1, D2 and the large D3 repository share matrix starting states. In a
// combined run build each once, including its extra demonstration checks.
const shared = { 'old-2.1.2': 'D1', mini: 'D2', ursa: 'D3' };
async function demonstrate(fleet, plan, includeMatrix) {
  const id = shared[plan.state];
  const built = buildState(fleet, plan.state);
  const c = built.computer;
  const facts = { D1: old, D2: mini, D3: ursa }[id];
  const name = id === 'D3' ? 'D3/ursa' : id;
  function perform() {
    if (!includeMatrix) return upgrade(c, name, facts);
    starting(c, observe(c), facts);
    return runState(fleet, plan, drive, built);
  }
  if (id === 'D1') return withOldServer(c, perform);
  if (id === 'D2') {
    save(fleet.root, 'D2/setup-cancelled.json', built.cancel);
    assertCancelled(c, 'ursa');
  }
  const run = perform();
  if (id === 'D3') remedies(c, name, run, facts.skip, each);
}

const demos = {
  D3(fleet) {
    const c = acceptanceProjects(fleet);
    const run = upgrade(c, 'D3/mixed', mixed);
    remedies(c, 'D3/mixed', run, mixed.skip, each);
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

const list = process.argv[2] === '--list';
const [selection = 'all', part = '1/1', ...extra] = process.argv.slice(list ? 3 : 2);
const [index, total] = part.split('/').map(Number);
assert(!extra.length && /^[1-9]\d*\/[1-9]\d*$/.test(part) && index <= total, 'Choose a part such as 1/2');
if (!list && selection === 'A44' && process.platform !== 'win32') {
  console.log('A44 not run here (requires Windows file sharing and ConPTY)');
  process.exit(0);
}
const requested = selection.split(',');
const include = id => selection === 'all' || requested.includes(id);
const jobs = [
  { ids: ['A44'], name: 'A44', test: lockedCopy },
  ...['pnpm', 'bun'].map(name => ({ ids: ['A42'], name, test: fleet => manager(fleet, name) })),
  { ids: ['A64'], name: 'A64', test: fleet => parity(fleet, drive) },
  { ids: ['A65'], name: 'A65', test: guidance },
  ...matrix.map(plan => {
    const demo = shared[plan.state];
    const withDemo = demo && (selection === 'demos' || include(demo) || demo === 'D1' && include('A63'));
    const withMatrix = selection === 'matrix' || plan.ids.some(include);
    const ids = [...(withMatrix ? plan.ids : []), ...(withDemo ? [demo] : [])];
    if (demo === 'D1' && withDemo) ids.push('A63');
    return { ids, name: plan.state, test: fleet => withDemo ? demonstrate(fleet, plan, withMatrix) : runState(fleet, plan, drive) };
  }),
  { ids: ['A41', 'A71'], name: 'other-copies', test: otherCopies },
  ...Object.entries(demos).map(([id, test]) => ({ ids: [id], name: id, test })),
  { ids: ['A58'], name: 'hostname', test: hostnameRecovery },
];
if (!['all', 'pack', 'demos', 'matrix'].includes(selection)) {
  for (const id of requested) assert(jobs.some(job => job.ids.includes(id)), 'Unknown packed check: ' + id);
}
const selected = jobs.filter(job => selection === 'all' || selection === 'matrix' && job.ids.includes('A71')
  || selection === 'demos' && (job.name in demos || job.ids.some(id => id.startsWith('D'))) || requested.some(id => job.ids.includes(id)));
assert(selection === 'pack' ? total === 1 : index <= selected.length, 'No checks in this part');
// A single case can exercise several IDs. Only claim the requested IDs:
// e.g. A28 alone is not the complete A71 matrix.
const scheduled = selected.filter((_, i) => i % total === index - 1).map(job =>
  ['all', 'matrix', 'demos'].includes(selection) ? job : { ...job, ids: job.ids.filter(include) });
if (list) {
  console.log(JSON.stringify(scheduled, null, 2));
  process.exit(0);
}
const started = Date.now();
const metadata = pack();
const { root, candidate, integrity } = metadata;
const fleet = new Fleet({ root, candidate });
const results = {};
try {
  assert.equal(fleet.packages.at(-1).integrity, integrity);
  console.log('Local latest', fleet.newest, fleet.registryUrl, 'ready in', (Date.now() - started) / 1000, 's');
  for (const { ids, name, test } of scheduled) {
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

// node-pty 1.1 leaves its ConPTY worker and pipes referenced even after
// onExit. Only this standalone driver owns the process. The file holder
// has closed, the evidence is saved and the registry has stopped here.
if (process.platform === 'win32' && scheduled.some(job => job.name === 'A44')) {
  await Promise.all([process.stdout, process.stderr].map(stream =>
    new Promise((resolve, reject) => stream.write('', error => error ? reject(error) : resolve()))));
  process.exit(process.exitCode ?? 0);
}
