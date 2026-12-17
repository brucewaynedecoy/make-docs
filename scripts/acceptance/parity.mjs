import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { copyFolder, removePlace } from '../fleet/guard.mjs';
import { PACKAGE_NAME } from '../fleet/packages.mjs';
import { buildState } from '../fleet/states.mjs';
import { snapshot } from './bytes.mjs';
import { save } from './candidate.mjs';
import { observe, unchanged } from './check.mjs';

// Same checkout, same identity, same starting Store. Backup operations have
// separate IDs. Compare all project files outside Git and the backup history,
// and the entire checkout/manifest record apart from its wall-clock fields.
function installed(c) {
  const files = Object.fromEntries(Object.entries(snapshot(c.fleet.root, c.project('beta')))
    .filter(([key]) => !key.startsWith('.git/') && !key.startsWith('.make-docs/backup/')));
  const { manifest_json, updated_at, ...checkout } = observe(c).projects.beta.row;
  const manifest = JSON.parse(manifest_json);
  assert.equal(manifest.packageVersion, c.fleet.newest);
  delete manifest.updatedAt;
  for (const router of Object.values(manifest.routerOwnership.routers)) delete router.lastVerifiedAt;
  return { files, checkout, manifest };
}

export function parity(fleet, drive) {
  const c = buildState(fleet, 'tool-newest', 'parity').computer;
  const original = observe(c);
  const copy = path.join(fleet.root, 'parity-start');
  copyFolder(fleet.root, c.root, copy, { verbatimSymlinks: true });
  const cwd = c.project('beta');
  const result = c.json(['setup', '--yes', '--target', cwd, '--project-resources', 'none', '--no-skills',
    '--codex-method', 'mcp', '--claude-code-method', 'mcp', '--github-copilot-method', 'none'], { cwd });
  save(fleet.root, 'A64/setup.json', result);
  assert.equal(result.value?.status, 'complete');
  const setup = installed(c);
  save(fleet.root, 'A64/setup-record.json', setup);
  removePlace(fleet.root, c.root);
  copyFolder(fleet.root, copy, c.root, { verbatimSymlinks: true });
  unchanged(original, observe(c));
  const { run } = drive(c, 'A64/update', { installed: true, answer: 'yes', cwd });
  assert.equal(run.exitCode, 0);
  const updated = installed(c);
  save(fleet.root, 'A64/update-record.json', updated);
  assert.deepEqual(updated, setup);
}

export function guidance(fleet) {
  const c = fleet.computer('guidance', [{ name: 'nvm', version: fleet.newest }]);
  const first = `npx -y "${PACKAGE_NAME}@latest" update`;
  const releaseNotes = 'docs/assets/project/2026-12-15-v2.2.2-release-notes.md';
  const next = 'make-docs update';
  const docs = ['README.md', 'packages/cli/README.md', 'docs/assets/user/cli-upgrade-upgrading-make-docs.md',
    releaseNotes];
  const texts = Object.fromEntries(docs.map(file => [file, readFileSync(path.resolve(import.meta.dirname, '../..', file), 'utf8')]));
  texts.packed = readFileSync(path.join(c.copy().modules, PACKAGE_NAME, 'README.md'), 'utf8');
  for (const [name, args] of Object.entries({ help: ['--help'], update: ['update', '--help'] })) {
    const result = c.makeDocs(args, { cwd: c.home });
    texts[name] = result.stdout;
    save(fleet.root, 'A65/' + name + '.txt', result.stdout);
  }
  // Top-level help is a command index. Upgrade instructions live in
  // update --help, whose first line is the command title, before Usage.
  assert.match(texts.help, /update\s+Update Make Docs on this computer/);
  assert.match(texts.help, /make-docs update --dry-run/);
  assert.match(texts.update, /Usage:\s+make-docs update .*--dry-run.*--json.*--yes/);
  assert.match(texts.update, /2\s+Work is left, and a person must approve/);
  for (const [name, text] of Object.entries(texts)) {
    if (name === 'help') continue;
    // The 2.2.2 release notes preserve the original spelling.
    const start = name === releaseNotes ? `npx -y ${PACKAGE_NAME}@latest update` : first;
    assert(text.includes(start), name + ': first command');
    const instructions = name === 'update' ? text.slice(text.indexOf('\n')) : text;
    assert(instructions.indexOf(next) > instructions.indexOf(start), name + ': later command');
    assert.match(text, /--dry-run/, name);
    if (name !== 'update') assert.match(text, /git pull/, name);
    assert.match(text, /one question/i, name);
  }
  for (const guide of ['getting-started-installing-make-docs', 'cli-lifecycle-managing-installations']) {
    const text = readFileSync(path.resolve(import.meta.dirname, '../../docs/assets/user', guide + '.md'), 'utf8');
    const expected = guide.startsWith('cli-') ? first : `npx -y "${PACKAGE_NAME}@latest" update`;
    assert(text.includes(expected), guide);
    if (guide.startsWith('cli-')) assert(text.includes(next), guide);
  }
}
