// List the starting states, or build one and keep it for a look by hand.
//   node scripts/fleet/main.mjs list
//   node scripts/fleet/main.mjs build <state> --root <folder> [--candidate <package file>]
//   node scripts/fleet/main.mjs remove --root <folder>
import path from 'node:path';
import { parseArgs } from 'node:util';
import { Fleet } from './fleet.mjs';
import { removeFleetRoot } from './guard.mjs';
import { buildState, STATES } from './states.mjs';

const { positionals: [action, state], values } = parseArgs({ allowPositionals: true, options: { root: { type: 'string' }, candidate: { type: 'string' } } });
if (action === 'list') {
  for (const [id, entry] of Object.entries(STATES)) console.log(`${id.padEnd(26)} ${entry.acceptance.padEnd(8)} ${entry.title}`);
} else if (action === 'build' && state && values.root) {
  const fleet = new Fleet({ root: values.root, candidate: values.candidate && path.resolve(values.candidate) });
  const { computer } = buildState(fleet, state);
  console.log(JSON.stringify({ state, work: computer.work, store: computer.store, copies: computer.installedVersions(), env: computer.env }, null, 2));
  console.log('The npm server runs until you press Ctrl+C.');
  fleet.serverProcess.ref();
  process.on('SIGINT', () => { fleet.stop(); process.exit(0); });
} else if (action === 'remove' && values.root) {
  removeFleetRoot(values.root);
} else {
  console.error('Usage: node scripts/fleet/main.mjs <list | build <state> --root <folder> [--candidate <file>] | remove --root <folder>>');
  process.exitCode = 1;
}
