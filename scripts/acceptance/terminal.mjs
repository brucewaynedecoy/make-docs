import assert from 'node:assert/strict';
import path from 'node:path';
import { assertFolder, writeFile } from '../fleet/guard.mjs';
import { digest } from './bytes.mjs';
import { save } from './candidate.mjs';

const KEYS = { yes: '\r', no: '\x1b[B\r', cancel: '\x03', eof: '', review: '\x03' };

export function terminal(computer, name, { answer, answers, before, marker, args = ['update'], cwd = computer.home, installed = false, observe = {}, timeout = 90 }) {
  const { fleet } = computer;
  const env = { ...computer.env, ...observe };
  assert.equal(env.MAKE_DOCS_UPDATE_SEARCH_LIMIT, fleet.root);
  assert.equal(env.MAKE_DOCS_UPDATE_SEARCH_ROOT, computer.root);
  const command = [...computer.commandLine(installed ? {} : { npx: 'latest' }), ...args];
  const specification = path.join(fleet.root, 'tmp', 'acceptance.json');
  const spec = {
    command, cwd: assertFolder(fleet.root, cwd), timeout, maxQuestions: answers?.length ?? (answer ? 1 : 0),
    closeInput: answer === 'eof',
    answers: answers ?? (answer ? [{ match: answer === 'review' ? '^(?!Ok to proceed)' : '(?i)update|upgrade|apply these changes|^change the Store now[?]$', keys: KEYS[answer] }] : []),
    ...before && {
      observe: [computer.copy().node, path.join(import.meta.dirname, 'bytes.mjs'), fleet.root, computer.root, ...marker ? [marker] : []],
      expectedDigest: digest(before.files),
    },
  };
  writeFile(fleet.root, specification, JSON.stringify(spec));
  const result = fleet.run('/usr/bin/env', ['python3', '-B', path.resolve(import.meta.dirname, '../fleet/terminal.py'), specification],
    { cwd, env, timeout: 120_000, check: false });
  save(fleet.root, name + '/driver.log', result.stderr);
  assert.equal(result.status, 0, result.stderr);
  const { text, ...run } = JSON.parse(result.stdout);
  save(fleet.root, name + '/terminal.txt', text);
  save(fleet.root, name + '/terminal.json', { command, cwd, answer, answers, ...run });
  return { ...run, text };
}

export function checkTerminal(run, count) {
  assert(!run.timedOut, 'Terminal timed out');
  assert.equal(run.unexpected, null, 'Unexpected prompt or pre-approval change: ' + run.unexpected);
  assert.equal(run.questions.length, count, 'Wrong number of questions. See terminal.txt');
}
