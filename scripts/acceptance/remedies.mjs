import assert from 'node:assert/strict';
import { save } from './candidate.mjs';
import { terminal, checkTerminal } from './terminal.mjs';

// This is a separate check of the advice. Never evaluate shell text. Only
// exercise the independently specified, safe commands in these fixtures.
export function remedies(c, name, run, projects, each) {
  const lines = run.afterAnswer.split(/\r?\n/);
  const commands = { edited: 'setup reconfigure', unverified: 'setup reconfigure', 'no-evidence': 'setup', foreign: 'project release preview', ursa: 'setup reconfigure', 'wrong-skill': 'setup skills' };
  each(projects, project => {
    // Missing folders have one count in the plan and no action.
    if (project === 'gone') return assert.match(run.text, /\b1 [^\n]*folder[^\n]*gone/i);
    // A root can also occur in the commit instructions and as the prefix of
    // both nested projects. Match its own row in the list of problems.
    const start = lines.findIndex(line => line.trim().endsWith(' ' + c.project(project)) &&
      !line.trim().startsWith('Folder:'));
    assert(start >= 0, project + ' missing from the end screen');
    const row = lines.slice(start, start + 4).join('\n');
    if (project === 'hard-link') {
      assert.match(row, /AGENTS\.md.*hard link/i);
      assert.match(row, /copy this file/i);
      return;
    }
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
    assert(row.includes('`make-docs ' + command + '`'), 'Missing next step for ' + project);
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
  if (projects.includes('ursa')) {
    assert.match(run.text, /485 commits behind.*git pull/i);
    // The remote is a local bare repository. Exercise the advice only after
    // proving the updater left the remote and local Git history alone.
    const pull = c.tryGit('ursa', 'pull');
    save(c.fleet.root, name + '/pull.json', pull);
    assert.equal(pull.status, 0, pull.stderr);
    assert.equal(c.git('ursa', 'rev-list', '--count', 'HEAD..origin/main'), '0');
  }
}
