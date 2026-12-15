import assert from 'node:assert/strict';
import { save } from './candidate.mjs';
import { terminal, checkTerminal } from './terminal.mjs';

// This is a separate check of the advice. Never evaluate shell text. Only
// exercise the independently specified, safe commands in these fixtures.
export function remedies(c, name, screen, projects, each) {
  const commands = { edited: 'setup reconfigure', unverified: 'setup reconfigure', 'no-evidence': 'setup', foreign: 'project release preview', ursa: 'setup reconfigure' };
  each(projects, project => {
    if (project === 'gone') return assert.match(screen, /1 .*folder.*gone/i);
    const start = screen.indexOf(c.project(project));
    assert(start >= 0, project + ' missing from the end screen');
    const row = screen.slice(start).split(/\r?\n/).slice(0, 4).join('\n');
    if (project === 'linked') {
      assert.match(row, /merge.*branch/i);
      c.commit('tree', 'Fixture owner accepts updated files', 'AGENTS.md', 'CLAUDE.md');
      c.git('linked', 'merge', '--ff-only', 'main');
      const run = terminal(c, name + '/merge', { installed: true, answer: 'yes' });
      checkTerminal(run, 1);
      assert.equal(c.record('linked').manifest.packageVersion, c.fleet.newest);
      return;
    }
    const command = commands[project];
    assert(row.includes('make-docs ' + command), 'Missing next step for ' + project);
    const args = command.split(' ');
    const cwd = c.project(project);
    const dest = name + '/review-' + project;
    if (args[0] === 'setup') {
      const run = terminal(c, dest, { installed: true, args, cwd, answer: 'review' });
      checkTerminal(run, 1); // Reached review. Cancel without approving a repair.
    } else {
      const result = c.makeDocs(args, { cwd, check: false });
      save(c.fleet.root, dest + '/preview.json', result);
      assert.equal(result.status, 0, command);
    }
  });
}
