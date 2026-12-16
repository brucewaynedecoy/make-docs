// node scripts/acceptance/run.mjs [all|pack|D1|D2|D3|D4|D5|A72]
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
      const c = shape === 'mixed' ? acceptanceProjects(fleet) : buildState(fleet, 'ursa').computer;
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

const [selection = 'all', ...extra] = process.argv.slice(2);
assert(!extra.length && ['all', 'pack', ...Object.keys(demos)].includes(selection), 'Choose pack, all, D1 to D5 or A72');
const started = Date.now();
const metadata = pack();
const { root, candidate, integrity } = metadata;
const fleet = new Fleet({ root, candidate });
const results = {};
try {
  assert.equal(fleet.packages.at(-1).integrity, integrity);
  console.log('Local latest', fleet.newest, fleet.registryUrl, 'ready in', (Date.now() - started) / 1000, 's');
  for (const [id, test] of Object.entries(demos)) {
    if (selection !== 'all' && selection !== id) continue;
    console.log('Running', id);
    const begin = Date.now();
    try {
      await test(fleet);
      results[id] = { status: 'pass' };
    } catch (error) {
      results[id] = { status: 'fail', error: error.stack };
      console.error(error.message.slice(0, 600));
      process.exitCode = 1;
    }
    results[id].seconds = (Date.now() - begin) / 1000;
    console.log(id, results[id].status, results[id].seconds, 's');
    save(root, 'results.json', { ...metadata, evidence: path.join(root, 'evidence'), results });
  }
  save(root, 'requests.jsonl', readFileSync(fleet.server.log, 'utf8'));
} finally { fleet.stop(); }
