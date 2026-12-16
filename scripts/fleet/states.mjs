// The starting states of the W38 whole-computer update. Each builder runs the real published
// packages. `acceptance` names the case in docs/work/2026-12-15-w38-r0-one-command-update/.
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { assertInside, linkFile, makeFolder, makeLink, setMode } from './guard.mjs';
import { PACKAGE_NAME } from './packages.mjs';

/** The newest published version without the whole-computer update. */
export const LAST_OLD = '2.2.1';
const TWO_COPIES = version => [{ name: 'nvm', version }, { name: 'homebrew', version }];
const MCP = ['--codex-method', 'mcp', '--claude-code-method', 'mcp', '--github-copilot-method', 'none'];
const CTRL_C = '\u0003';

function setup(computer, project, { extra = [], skill, ...options } = {}) {
  const skills = skill ? ['--skill-scope', 'project', '--selected-skills', skill] : ['--no-skills'];
  const result = computer.json(['setup', '--yes', '--target', computer.project(project), '--project-resources', 'none', ...skills, ...MCP, ...extra], { cwd: computer.project(project), ...options });
  if (!options.stop && result.value?.status !== 'complete') throw new Error(`Setup of ${project} on ${computer.name} did not finish: ${result.value?.failedCondition ?? result.value?.message ?? result.text}`);
  return result;
}

function files(computer, project) {
  computer.write(project, 'README.md', `# ${project}\n`);
  computer.write(project, '.gitignore', '.make-docs/backup/\n');
}

/** A new Git project that the first copy on PATH sets up. */
function addProject(computer, project, { remote, ...options } = {}) {
  computer.initGit(project);
  files(computer, project);
  setup(computer, project, options);
  computer.commit(project, 'Set up Make Docs');
  if (remote) {
    computer.git(project, 'remote', 'add', 'origin', computer.fleet.remote(remote));
    computer.git(project, 'push', '--quiet', '--set-upstream', 'origin', 'main');
  }
}

function oldComputer(fleet, name, version, projects = ['alpha', 'beta', 'gamma', 'delta'], copies = TWO_COPIES(version)) {
  const computer = fleet.computer(name, copies);
  for (const project of projects) addProject(computer, project);
  return { computer, projects };
}

function installAll(computer, version) {
  for (const copy of computer.copies) computer.install(copy.name, version);
}

/** The 2.2.x way: setup in one project. The first one also changes the Store to schema 10. */
function updateOne(computer, project, { commit = true, ...options } = {}) {
  setup(computer, project, options);
  if (commit) computer.commit(project, 'Update Make Docs', 'AGENTS.md', 'CLAUDE.md');
}

/** The Store is at schema 10 and the named projects are done. The others are not updated. */
function partlyDone(fleet, name, { version = LAST_OLD, from = '2.1.2', projects, done = ['alpha'] } = {}) {
  const built = oldComputer(fleet, name, from, projects);
  installAll(built.computer, version);
  for (const project of done) updateOne(built.computer, project);
  return { ...built, done };
}

function claimWork(computer, project) {
  const cwd = computer.project(project);
  computer.makeDocs(['work', 'add', 'Live item'], { cwd });
  computer.makeDocs(['work', 'claim', '1', '--claimant', 'agent-a', '--expected-version', '1', '--task-handle', 'fleet-task', '--ttl', '86400'], { cwd });
}

function removeFolder(computer, project) {
  computer.removeProject(project);
}

const replaceText = (computer, project, from, to) => {
  const text = computer.read(project, 'AGENTS.md');
  if (!text.includes(from)) throw new Error(`AGENTS.md of ${project} has no "${from}".`);
  computer.write(project, 'AGENTS.md', text.replace(from, to));
};

/** Another computer makes Git projects and pushes them. `update` also pushes the 2.2.1 text. */
function firstComputer(fleet, name, projects) {
  const computer = fleet.computer(name, [{ name: 'nvm', version: '2.1.2' }]);
  for (const project of projects) addProject(computer, project, { remote: `${name}-${project}` });
  return {
    computer,
    remote: project => `${name}-${project}`,
    update() {
      computer.install('nvm', LAST_OLD);
      for (const project of projects) { updateOne(computer, project); computer.git(project, 'push', '--quiet'); }
    },
  };
}

/** A second computer that has the same Git projects at the older text, each in its own Store. */
function secondComputer(fleet, name, first, projects, copies = TWO_COPIES('2.1.2')) {
  const computer = fleet.computer(name, copies);
  addProject(computer, 'local');
  for (const project of projects) {
    computer.clone(first.remote(project), project);
    setup(computer, project, { extra: ['--adopt'] });
  }
  return computer;
}

/** Commits on the remote that do not touch a Make Docs file. One Git run makes all of them. */
function pushCommits(computer, project, count) {
  const tip = computer.git(project, 'rev-parse', 'refs/heads/main');
  let stream = '';
  for (let index = 1; index <= count; index += 1) {
    const message = `Remote work ${index}\n`;
    const body = `line ${index}\n`;
    stream += `commit refs/heads/main\ncommitter Other Person <other@example.invalid> ${1_790_000_000 + index} +0000\ndata ${Buffer.byteLength(message)}\n${message}${index === 1 ? `from ${tip}\n` : ''}M 100644 inline notes/remote.md\ndata ${Buffer.byteLength(body)}\n${body}\n`;
  }
  computer.gitWithInput(project, stream, 'fast-import', '--quiet');
  computer.git(project, 'reset', '--quiet', '--hard', 'main');
  computer.git(project, 'push', '--quiet', 'origin', 'main');
}

/**
 * The `ursa` shape: one repository with a root project that needs a person, two nested projects
 * with their own IDs, several branches, many linked worktrees, uncommitted work, and a main
 * branch far behind the remote that the clone already knows.
 */
function ursa(fleet, name, { behind = 485, worktrees = 61, remoteChangesManagedFiles = false } = {}) {
  const nested = ['ursa/crates/ursa-core', 'ursa/crates/ursa-host'];
  const computer = fleet.computer(name, TWO_COPIES('2.1.2'));
  addProject(computer, 'lanyard');
  addProject(computer, 'ursa');
  for (const project of nested) { files(computer, project); setup(computer, project); }
  computer.commit('ursa', 'Set up the nested projects');
  computer.git('ursa', 'remote', 'add', 'origin', fleet.remote(name));
  for (const branch of ['feature/a', 'feature/b', 'release/old']) computer.git('ursa', 'branch', branch);
  computer.git('ursa', 'push', '--quiet', '--set-upstream', 'origin', 'main');
  for (let index = 1; index <= worktrees; index += 1) {
    const folder = assertInside(fleet.root, path.join(computer.work, 'ursa-worktrees', `wt-${index}`));
    computer.git('ursa', 'worktree', 'add', '--quiet', '-b', `worktree/${index}`, folder, 'main');
  }
  // Another person pushes. Then a fetch tells this clone about it. Nothing is merged.
  const other = fleet.computer(`${name}-other`, [{ name: 'nvm', version: '2.1.2' }]);
  other.clone(name, 'ursa');
  pushCommits(other, 'ursa', behind);
  if (remoteChangesManagedFiles) {
    addProject(other, 'own');
    for (const project of nested) setup(other, project, { extra: ['--adopt'] });
    installAll(other, LAST_OLD);
    for (const project of nested) updateOne(other, project, { commit: false });
    other.commit('ursa', 'Update Make Docs in the nested projects', 'crates');
    other.git('ursa', 'push', '--quiet', 'origin', 'main');
  }
  computer.git('ursa', 'fetch', '--quiet', 'origin');
  installAll(computer, LAST_OLD);
  updateOne(computer, 'lanyard');
  replaceText(computer, 'ursa', '# Agent Instructions', '# Agent Instructions of Ursa');
  computer.write('ursa', 'src/draft.rs', 'fn draft() {}\n');
  computer.git('ursa', 'add', '--', 'src/draft.rs');
  computer.write('ursa', 'README.md', '# ursa\n\nUncommitted work.\n');
  return { computer, root: 'ursa', nested, done: ['lanyard'], behind, worktrees };
}

/** The result that the new command must give for `ursa`: the nested projects are done. */
function ursaUpdated(fleet, name) {
  const built = ursa(fleet, name, { behind: 12, worktrees: 2 });
  for (const project of built.nested) updateOne(built.computer, project, { commit: false });
  return { ...built, done: ['lanyard', ...built.nested] };
}

// The published starts stay on schema 10. Acceptance also needs a current
// Store before claiming work, or the claim blocks conversion for everyone.
function prepareCurrentStore(computer, done) {
  installAll(computer, computer.fleet.newest);
  setup(computer, done);
  if (computer.storeFacts().schema !== 11) throw new Error('Expected schema 11 before claiming work');
}

export function currentBusyState(fleet, name) {
  if (name === 'every-project-row') return everyProjectRow(fleet, name, true);
  if (name !== 'live-work-schema-11') throw new Error('Unknown busy state: ' + name);
  const built = partlyDone(fleet, name, { projects: ['alpha', 'beta', 'gamma'] });
  prepareCurrentStore(built.computer, 'alpha');
  claimWork(built.computer, 'beta');
  return built;
}

function everyProjectRow(fleet, name, current = false) {
  const first = firstComputer(fleet, `${name}-first`, ['pulled', 'behind', 'same-files', 'occupant', 'unlisted']);
  const computer = fleet.computer(name, TWO_COPIES('2.1.2'));
  const own = ['safe', 'done', 'older-text', 'restored-text', 'other-work', 'merge', 'file-conflict', 'branches', 'family', 'tree', 'busy', 'edited', 'unverified', 'foreign', 'no-evidence', 'missing-file', 'gone', 'unplugged', 'failed'];
  for (const project of own) addProject(computer, project);
  files(computer, 'family/packages/child');
  setup(computer, 'family/packages/child');
  computer.commit('family', 'Set up the nested project');
  for (const project of ['pulled', 'behind', 'same-files']) {
    computer.clone(first.remote(project), project);
    setup(computer, project, { extra: ['--adopt'] });
  }
  // Two linked worktrees. Only the second one gets its own record in the Store.
  for (const tree of ['tree-unlisted', 'tree-listed']) computer.git('tree', 'worktree', 'add', '--quiet', '-b', tree, assertInside(fleet.root, computer.project(tree)), 'main');
  registerCheckout(computer, 'tree-listed');
  installAll(computer, LAST_OLD);
  updateOne(computer, 'done');

  // The text is older than the record: a branch change, and a restored file.
  computer.git('older-text', 'branch', 'before-update');
  updateOne(computer, 'older-text');
  computer.git('older-text', 'switch', '--quiet', 'before-update');
  updateOne(computer, 'restored-text', { commit: false });
  computer.git('restored-text', 'restore', '--', 'AGENTS.md', 'CLAUDE.md');

  computer.write('other-work', 'notes.md', 'My work.\n');
  computer.write('other-work', 'README.md', '# other-work\n\nMy change.\n');

  // A merge that is not finished. In "file-conflict" the managed file itself is in conflict.
  for (const [project, file] of [['merge', 'README.md'], ['file-conflict', 'AGENTS.md']]) {
    computer.git(project, 'switch', '--quiet', '-c', 'side');
    computer.write(project, file, `Side text.\n${computer.read(project, file)}`);
    computer.commit(project, 'Side change');
    computer.git(project, 'switch', '--quiet', 'main');
    computer.write(project, file, `Main text.\n${computer.read(project, file)}`);
    computer.commit(project, 'Main change');
    computer.tryGit(project, 'merge', '--quiet', 'side');
  }
  for (const branch of ['one', 'two', 'three']) computer.git('branches', 'branch', branch);

  pushCommits(first.computer, 'behind', 7);
  first.computer.install('nvm', LAST_OLD);
  for (const project of ['pulled', 'same-files']) { updateOne(first.computer, project); first.computer.git(project, 'push', '--quiet'); }
  computer.git('pulled', 'pull', '--quiet');
  for (const project of ['behind', 'same-files']) computer.git(project, 'fetch', '--quiet');

  replaceText(computer, 'edited', '# Agent Instructions', '# My Agent Instructions');
  computer.removeFile('missing-file', 'CLAUDE.md');
  removeFolder(computer, 'foreign');
  computer.clone(first.remote('occupant'), 'foreign');
  computer.clone(first.remote('unlisted'), 'unlisted');
  removeFolder(computer, 'gone');
  computer.makeDocs(['setup', 'remove', '--yes', '--target', computer.project('no-evidence')], { cwd: computer.project('no-evidence') });
  if (current) prepareCurrentStore(computer, 'done');
  claimWork(computer, 'busy');
  setup(computer, 'failed', { stop: { project: computer.project('failed'), after: 1, mode: 'fail' } });

  const drive = unpluggedFolder();
  if (existsSync(path.dirname(drive))) throw new Error(`This computer has the drive that the fleet uses as "not connected": ${drive}`);
  const byRoot = project => realpathSync.native(computer.project(project));
  computer.editStore(database => {
    // By hand: no test can connect and remove a real drive.
    database.prepare('UPDATE installation_checkouts SET root_path=?, root_path_key=? WHERE root_path=?').run(drive, drive, byRoot('unplugged'));
    // By hand: no supported command writes an unverified record for a file that it knows.
    const row = database.prepare('SELECT l.checkout_id, l.manifest_json FROM installation_ledgers l JOIN installation_checkouts c USING (checkout_id) WHERE c.root_path=?').get(byRoot('unverified'));
    const manifest = JSON.parse(row.manifest_json);
    for (const router of Object.values(manifest.routerOwnership.routers)) router.provenanceState = 'incomplete';
    database.prepare('UPDATE installation_ledgers SET manifest_json=? WHERE checkout_id=?').run(JSON.stringify(manifest), row.checkout_id);
  });
  removeFolder(computer, 'unplugged');
  return { computer, first: first.computer };
}

/** A folder on a drive that is not connected. Nothing is ever written there. */
export function unpluggedFolder() {
  if (process.platform === 'win32') return 'Q:\\make-docs-fleet-drive\\unplugged';
  return path.posix.join(process.platform === 'darwin' ? '/Volumes' : '/media', 'make-docs-fleet-drive', 'unplugged');
}

export const STATES = {
  'old-2.0.9': { acceptance: 'A1', title: '2.0.9 in both copies, schema 6, nothing updated', build: (fleet, name) => oldComputer(fleet, name, '2.0.9') },
  'old-2.1.1': { acceptance: 'A2', title: '2.1.1 in both copies, schema 9, nothing updated', build: (fleet, name) => oldComputer(fleet, name, '2.1.1') },
  'old-2.1.2': { acceptance: 'A2', title: '2.1.2 in both copies, schema 9, nothing updated', build: (fleet, name) => oldComputer(fleet, name, '2.1.2') },
  'new-tool-2.2.0-schema-9': { acceptance: 'A3', title: '2.2.0 installed, the Store is still at schema 9', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2'); installAll(built.computer, '2.2.0'); return built; } },
  'new-tool-2.2.1-schema-9': { acceptance: 'A3', title: '2.2.1 installed, the Store is still at schema 9', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2'); installAll(built.computer, '2.2.1'); return built; } },
  'gave-up-2.2.0': { acceptance: 'A4', title: '2.2.0, schema 10, one project done, then the person gave up', build: (fleet, name) => partlyDone(fleet, name, { version: '2.2.0' }) },
  'mini': {
    acceptance: 'A4', terminal: true, title: "The owner's Mini: both copies 2.2.1, schema 10, lanyard done, setup cancelled in ursa, others not updated",
    build(fleet, name) {
      const built = partlyDone(fleet, name, { projects: ['lanyard', 'ursa', 'alpha', 'beta', 'gamma', 'delta'], done: ['lanyard'] });
      built.cancel = built.computer.terminal(['setup'], { cwd: built.computer.project('ursa'), otherwise: CTRL_C });
      return { ...built, cancelled: 'ursa' };
    },
  },
  'one-copy-behind': { acceptance: 'A5', title: 'Schema 10, and the second copy is still 2.1.2', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2'); built.computer.install('nvm', LAST_OLD); updateOne(built.computer, 'alpha'); return { ...built, done: ['alpha'] }; } },
  'tool-newest': { acceptance: 'A6', title: 'Both copies are the newest version, projects are left', build: (fleet, name) => { const built = partlyDone(fleet, name); installAll(built.computer, fleet.newest); return built; } },
  'setup-cancelled': { acceptance: 'A7', terminal: true, title: 'A person cancelled setup in one project before a write', build: (fleet, name) => { const built = partlyDone(fleet, name); const cancel = built.computer.terminal(['setup'], { cwd: built.computer.project('beta'), otherwise: CTRL_C }); return { ...built, cancel, cancelled: 'beta' }; } },
  'setup-failed': { acceptance: 'A8', title: 'Setup failed in one project after its first file', build: (fleet, name) => { const built = partlyDone(fleet, name); setup(built.computer, 'beta', { stop: { project: built.computer.project('beta'), after: 1, mode: 'fail' } }); return { ...built, unfinished: 'beta' }; } },
  'pulled': {
    acceptance: 'A9', title: 'Another computer updated the projects, and this one pulled them',
    build(fleet, name) {
      const projects = ['alpha', 'beta'];
      const first = firstComputer(fleet, `${name}-first`, projects);
      const computer = secondComputer(fleet, name, first, projects);
      first.update();
      installAll(computer, LAST_OLD);
      updateOne(computer, 'local');
      for (const project of projects) computer.git(project, 'pull', '--quiet');
      installAll(computer, fleet.newest);
      return { computer, projects: ['local', ...projects], done: ['local'], pulled: projects, first: first.computer };
    },
  },
  'stopped-setup': { acceptance: 'A10', title: 'Setup ended in the middle after it changed one file. Its lock stays', build: (fleet, name) => { const built = partlyDone(fleet, name); setup(built.computer, 'beta', { stop: { project: built.computer.project('beta'), after: 1, mode: 'kill' } }); return { ...built, unfinished: 'beta' }; } },
  'schema-9-pulled': {
    acceptance: 'A11', title: 'Schema 9 and 2.1.2, with updated files from another computer',
    build(fleet, name) {
      const projects = ['alpha', 'beta'];
      const first = firstComputer(fleet, `${name}-first`, projects);
      const computer = secondComputer(fleet, name, first, projects);
      first.update();
      for (const project of projects) computer.git(project, 'pull', '--quiet');
      return { computer, projects: ['local', ...projects], pulled: projects, first: first.computer };
    },
  },
  'mixed-copies-new-first': { acceptance: 'A12', title: 'One new and one old copy, the new copy is first on PATH', build: (fleet, name) => { const built = partlyDone(fleet, name); built.computer.install('homebrew', '2.1.2'); built.computer.install('nvm', fleet.newest); return built; } },
  'mixed-copies-old-first': { acceptance: 'A12', title: 'One new and one old copy, the old copy is first on PATH', build: (fleet, name) => { const built = partlyDone(fleet, name); built.computer.install('homebrew', '2.1.2'); built.computer.install('nvm', fleet.newest); built.computer.orderPath('homebrew', 'nvm'); return built; } },
  'npx-only': {
    acceptance: 'A13', title: 'No installed copy. npx made the Store and the projects',
    build(fleet, name) {
      const computer = fleet.computer(name, [{ name: 'nvm', version: null }]);
      const projects = ['alpha', 'beta'];
      for (const project of projects) addProject(computer, project, { npx: '2.1.2' });
      return { computer, projects };
    },
  },
  'branch-changed': { acceptance: 'A14', title: 'A project changed to an older branch after its update', build: (fleet, name) => { const built = partlyDone(fleet, name, { projects: ['alpha', 'beta'], done: [] }); const { computer } = built; computer.git('beta', 'branch', 'before-update'); updateOne(computer, 'alpha'); updateOne(computer, 'beta'); computer.git('beta', 'switch', '--quiet', 'before-update'); installAll(computer, fleet.newest); return { ...built, done: ['alpha'], olderText: ['beta'] }; } },
  'ursa': { acceptance: 'A15', title: 'The ursa shape. The remote did not change the managed files', build: (fleet, name) => ursa(fleet, name) },
  'ursa-remote-changed': { acceptance: 'A15', title: 'The ursa shape. The remote changed the managed files of the nested projects', build: (fleet, name) => ursa(fleet, name, { behind: 12, worktrees: 2, remoteChangesManagedFiles: true }) },
  'ursa-after-pull': { acceptance: 'A16', title: 'The ursa shape after the update, a pull, and a commit', build: (fleet, name) => { const built = ursaUpdated(fleet, name); built.computer.git('ursa', 'pull', '--quiet'); built.computer.git('ursa', 'commit', '--quiet', '-m', 'Update Make Docs', '--', ...built.nested.flatMap(project => ['AGENTS.md', 'CLAUDE.md'].map(file => path.posix.join(project.slice('ursa/'.length), file)))); installAll(built.computer, fleet.newest); return built; } },
  'ursa-after-branch-change': { acceptance: 'A16', title: 'The ursa shape after the update, a pull, a commit, and a change to an older branch', build: (fleet, name) => { const built = STATES['ursa-after-pull'].build(fleet, name); built.computer.git('ursa', 'switch', '--quiet', 'feature/a'); return { ...built, done: ['lanyard'], olderText: built.nested }; } },
  'stopped-after-tool': { acceptance: 'A17', title: 'A run stopped after the first copy', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2'); built.computer.install('nvm', fleet.newest); return built; } },
  'stopped-after-store': { acceptance: 'A17', title: 'A run stopped after the Store change, before the first project', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2'); installAll(built.computer, LAST_OLD); convertOnly(built.computer); installAll(built.computer, fleet.newest); return { ...built, done: [] }; } },
  'stopped-in-project': { acceptance: 'A17', title: 'A run stopped inside the third project', build: (fleet, name) => { const built = partlyDone(fleet, name, { done: ['alpha', 'beta'] }); setup(built.computer, 'gamma', { stop: { project: built.computer.project('gamma'), after: 1, mode: 'kill' } }); installAll(built.computer, fleet.newest); return { ...built, unfinished: 'gamma' }; } },
  'stopped-after-project-3': { acceptance: 'A17', title: 'A run stopped after the third project', build: (fleet, name) => { const built = partlyDone(fleet, name, { done: ['alpha', 'beta', 'gamma'] }); installAll(built.computer, fleet.newest); return built; } },
  'old-update-first': { acceptance: 'A18', title: 'The person ran the old `make-docs update` first', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2'); built.update = built.computer.makeDocs(['update'], { check: false }); return built; } },
  'old-update-wrong-copy': { acceptance: 'A18', title: 'The old `update` of one copy changed the other copy', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2', ['alpha']); built.update = built.computer.makeDocs(['update'], { copy: 'homebrew', check: false }); return built; } },
  'only-problems': { acceptance: 'A19', title: 'Only an edited project and Store conversion remain', build: (fleet, name) => { const built = partlyDone(fleet, name, { projects: ['alpha', 'beta'] }); replaceText(built.computer, 'beta', '# Agent Instructions', '# My Agent Instructions'); installAll(built.computer, fleet.newest); return { ...built, edited: ['beta'] }; } },
  'all-done': { acceptance: 'A20', title: 'Every copy and project is done before Store conversion', build: (fleet, name) => { const built = partlyDone(fleet, name, { projects: ['alpha', 'beta'], done: ['alpha', 'beta'] }); installAll(built.computer, fleet.newest); return built; } },
  'live-work-schema-9': { acceptance: 'A21', title: 'An agent holds work, and the Store must change', build: (fleet, name) => { const built = oldComputer(fleet, name, '2.1.2', ['alpha', 'beta']); claimWork(built.computer, 'alpha'); return { ...built, busy: ['alpha'] }; } },
  'live-work-schema-10': { acceptance: 'A22', title: 'An agent holds work on schema 10 before conversion', build: (fleet, name) => { const built = partlyDone(fleet, name, { projects: ['alpha', 'beta', 'gamma'] }); claimWork(built.computer, 'beta'); return { ...built, busy: ['beta'] }; } },
  'every-project-row': { acceptance: 'A23-A38', title: 'One project for each row of the project table', build: everyProjectRow },
  'other-copies': {
    acceptance: 'A41', title: 'Copies that the command only names: a source link, a folder with no write access, a project dependency',
    build(fleet, name) {
      const computer = fleet.computer(name, [{ name: 'nvm', version: LAST_OLD }, { name: 'linked', version: null }, { name: 'locked', version: '2.1.2' }]);
      const source = computer.project('source-checkout');
      const template = path.join(fleet.template('2.1.2'), ...(process.platform === 'win32' ? [] : ['lib']), 'node_modules', ...PACKAGE_NAME.split('/'));
      makeFolder(fleet.root, path.dirname(source));
      makeLink(fleet.root, template, source, { type: 'junction' });
      const linked = computer.copy('linked');
      makeFolder(fleet.root, path.dirname(path.dirname(path.dirname(linked.script))));
      makeLink(fleet.root, source, path.dirname(path.dirname(linked.script)), { type: 'junction' });
      makeLink(fleet.root, path.join('..', path.relative(linked.prefix, linked.script)), linked.command);
      computer.initGit('app');
      computer.write('app', 'package.json', '{"name":"app","private":true}\n');
      const copy = computer.copy('nvm');
      fleet.run(copy.node, [copy.npm, 'install', '--ignore-scripts', `${PACKAGE_NAME}@2.1.2`], { cwd: computer.project('app'), env: computer.env });
      const locked = computer.copy('locked');
      for (const folder of [locked.modules, path.dirname(path.dirname(path.dirname(locked.script))), locked.bin]) setMode(fleet.root, folder, 0o555);
      return { computer, projects: [], source };
    },
  },
};

/** Save a folder as one more checkout of a project that the Store has at another folder. */
function registerCheckout(computer, project) {
  const cwd = computer.project(project);
  const preview = computer.json(['project', 'checkout', 'preview', '--json'], { cwd });
  const review = preview.value?.separateReviewDigest;
  if (!review) throw new Error(`No checkout review for ${project}: ${JSON.stringify(preview)}`);
  computer.makeDocs(['project', 'checkout', 'apply', '--review', review], { cwd });
  setup(computer, project, { extra: ['--adopt'] });
}

/**
 * Change only the Store. Setup of a folder with a project ID that this Store does not know
 * changes the Store first. Then it stops, because the person must choose adoption.
 */
function convertOnly(computer) {
  computer.initGit('stranger');
  computer.write('stranger', '.make-docs/config.yaml', 'projectId: 5b0e7c1e-6f0d-4c57-9a36-0d5a7f3f1c11\n');
  const result = computer.json(['setup', '--yes', '--target', computer.project('stranger'), '--no-skills', ...MCP], { cwd: computer.project('stranger') });
  removeFolder(computer, 'stranger');
  if (computer.storeFacts().schema !== 10) throw new Error(`The Store change did not run: ${JSON.stringify(result)}`);
}

export function buildState(fleet, id, name = id) {
  const state = STATES[id];
  if (!state) throw new Error(`Unknown state: ${id}. Known states: ${Object.keys(STATES).join(', ')}`);
  return { id, ...state.build(fleet, name) };
}

// Small mixed computer for D3. Keep each problem independent of a live claim,
// a stopped setup, or a missing drive. The larger every-project-row stays separate.
export function acceptanceProjects(fleet) {
  const first = firstComputer(fleet, 'upstream', ['pulled', 'occupant']);
  const c = secondComputer(fleet, 'mixed', first, ['pulled']);
  for (const project of ['other-work', 'older-text', 'edited', 'unverified', 'foreign', 'no-evidence', 'gone', 'tree']) addProject(c, project);
  addProject(c, 'hard-link');
  linkFile(fleet.root, path.join(c.project('hard-link'), 'AGENTS.md'), path.join(c.home, 'second-name.md'));
  for (const name of ['clean-skill', 'wrong-skill']) addProject(c, name, { skill: 'archive-docs' });
  const link = '.claude/skills/archive-docs';
  c.write('outside', 'SKILL.md', 'Personal Skill outside the project.\n');
  c.removeFile('wrong-skill', link);
  makeLink(fleet.root, c.project('outside'), path.join(c.project('wrong-skill'), link), { type: 'dir' });
  c.git('tree', 'worktree', 'add', '--quiet', '-b', 'linked', assertInside(fleet.root, c.project('linked')), 'main');
  registerCheckout(c, 'linked');
  c.git('older-text', 'branch', 'before-update');
  installAll(c, LAST_OLD);
  updateOne(c, 'older-text');
  c.git('older-text', 'switch', '--quiet', 'before-update');
  first.update();
  c.git('pulled', 'pull', '--quiet');
  c.write('other-work', 'README.md', 'My draft.\n');
  c.write('other-work', 'notes.md', 'Untracked work.\n');
  c.write('other-work', 'AGENTS.md', 'Personal heading\r\n' + c.read('other-work', 'AGENTS.md') + '\nPersonal ending.  \n');
  replaceText(c, 'edited', '# Agent Instructions', '# My Agent Instructions');
  c.removeProject('foreign');
  c.clone(first.remote('occupant'), 'foreign');
  c.removeProject('gone');
  c.makeDocs(['setup', 'remove', '--yes', '--target', c.project('no-evidence')], { cwd: c.project('no-evidence') });
  // No supported command can deliberately mark its own records unverified.
  const { checkout, manifest } = c.record('unverified');
  for (const router of Object.values(manifest.routerOwnership.routers)) router.provenanceState = 'incomplete';
  c.editStore(db => db.prepare('UPDATE installation_ledgers SET manifest_json=? WHERE checkout_id=?').run(JSON.stringify(manifest), checkout.checkout_id));
  return c;
}
