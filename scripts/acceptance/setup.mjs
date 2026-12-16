// The full first-install path. Include Copilot, opt into a project Skill,
// and approve both reviews so even the final Git hook offer is reached.
import assert from 'node:assert/strict';
import { digest, snapshot } from './bytes.mjs';
import { save } from './candidate.mjs';
import { changes } from './check.mjs';
import { checkTerminal, terminal } from './terminal.mjs';

const questions = [
  ['Which agent platforms', '\x1b[B\x1b[B \r'],
  ['Install the Make Docs git hooks automatically'],
  ['Codex connection method'],
  ['Claude Code connection method'],
  ['GitHub Copilot CLI connection method'],
  ['Install optional Skills', '\x1b[A\r'],
  ['Where should skills be installed'],
  ['Select skills to install', ' \r'],
  ['Which system resources'],
  ['Apply the reviewed changes', '\x1b[A\r'],
  ['Install make-docs with this plan'],
  ['Install these three Make Docs git hooks'],
];

export function cancelSetup(fleet, each) {
  each(questions.map((_, i) => i + 1), count => {
    const c = fleet.computer('first-' + count);
    c.initGit('fresh');
    const cwd = c.project('fresh');
    const name = 'A72/' + count;
    const before = snapshot(fleet.root, c.root);
    const answers = questions.slice(0, count).map(([title, keys = '\r'], index) => ({
      match: '^' + title, keys: index + 1 === count ? '\x03' : keys,
    }));
    const run = terminal(c, name, { installed: true, args: ['setup'], cwd, answers, timeout: 20 });
    const after = snapshot(fleet.root, c.root);
    const files = changes(before, after);
    save(fleet.root, name + '/changes.json', { before: digest(before), after: digest(after), files });
    checkTerminal(run, count);
    for (const [index, title] of run.questions.entries()) assert(title.startsWith(questions[index][0]), title);
    assert.equal(run.exitCode, 0);
    assert.doesNotMatch(run.afterAnswer, /◆/);
    assert.match(run.afterAnswer, /Setup stopped\. No later step ran\./);
    for (const scope of ['This computer', 'Store', 'This project']) assert(run.afterAnswer.includes(scope + ': no change.'), scope);
    assert.match(run.afterAnswer, /Next: .*make-docs setup/);
    assert.deepEqual(files, [], 'The first setup changed the computer');
  });
}
