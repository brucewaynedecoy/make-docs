// The proof of a fleet state. It looks at the disk, Git, and the Store from outside. It uses the
// fixed facts of this file and never a fact that the builder of the state gives about itself.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describeTarball, PACKAGE_NAME, PUBLISHED } from '../fleet/packages.mjs';
import { assertFolder, assertInside } from '../fleet/guard.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
export const ROUTERS = ['AGENTS.md', 'CLAUDE.md'];
const FOLDERS = ['.make-docs', '.make-docs/system', ...['contracts', 'prompts', 'references', 'templates'].map(name => `.make-docs/system/${name}`), 'docs', ...['designs', 'plans', 'prd', 'work'].map(name => `docs/${name}`)];
/** The 22 managed files in the folders of a project. AGENTS.md and CLAUDE.md of the project are not here. */
export const FOLDER_FILES = FOLDERS.flatMap(folder => ROUTERS.map(file => `${folder}/${file}`)).sort();

// SHA-256 of the files that the published packages write. AGENTS.md and CLAUDE.md have the same text.
const FOLDER_TEXT = { old: '0fcb3262d3c6ed5bb1a5601f601835499a1ccd3964d3c2fa1a8c060e2894ebc0', new: '4473b29a1b1c5dab751a26f815b66721a8b09689b734ecf584cf0abcf060f411' };
export const ROUTER_TEXT = {
  '2.0.9': 'f853bac8cea8de2d342d5f97412e2be8a31537813fd0872d35e73d1b3828793c',
  '2.1.1': '0a63d3e91837b248ef85388701091ff86e26be9f1955ea36a3dac553148e54f1',
  '2.1.2': 'dcf216521d0264ee552bd8269ff618e12d8da94f956c2a40ff587dc4e56f1426',
  '2.2.0': 'a1416304891c26d01286202ea6c4687e160fd3be01b078262067a45f2dfb39e7',
  '2.2.1': 'a1416304891c26d01286202ea6c4687e160fd3be01b078262067a45f2dfb39e7',
  // The 2.1.2 text with the one change that the state needs.
  'title "My Agent Instructions"': '3215fec0d9fbde4eab58a5a7465d0338d69bcb95c1e576be8d4dcf4356a78dc4',
  'title "Agent Instructions of Ursa"': 'f28dd18bd8e2e7f8f32f9baccbc92bacb4b1eb1ac3c927c0308cbc549bcd16c7',
  'conflict above the block': '10fa0fa023507d9f63ac76c42dbbd94c5b68bffc453a6e639a67a8a6eb3a5155',
};
/** The project config with its own ID and name taken out. */
const CONFIG_TEXT = { old: '46e45111bd2b559d383da143eb8b4f686b42bc3c9b1e2b98d661867843ebccbf', new: '978cd621a3986b910ffedb89dadfc62d7b8a72847298b3d6c838696875421e2c' };

export function assertFolderText(bytes, age, label) {
  assert.equal(digest(FOLDER_FILES.map(name => `${name} ${digest(bytes(name))}\n`).join('')), FOLDER_TEXT[age], `${label}a managed file in a folder has other bytes.`);
}

const SETUP = 'Set up Make Docs';
const UPDATE = 'Update Make Docs';
/** One project: its text, its record, its Git state, and what a real version says about it. */
const row = (says, text, record, git = {}) => ({ says, text: Array.isArray(text) ? text : [text, text], record, branch: 'main', status: [], commits: [SETUP], ...git });
export const old = (version = '2.1.2', git) => row('old', version, version, git);
export const done = (version = '2.2.1', git) => row('done', version, version, { commits: [UPDATE, SETUP], ...git });
export const newText = git => row('changedTogether', '2.2.1', '2.1.2', { commits: [UPDATE, SETUP], ...git });
export const olderText = git => row('changedTogether', '2.1.2', '2.2.1', git);
export const edited = (title = 'title "My Agent Instructions"', git) => row('edited', [title, '2.1.2'], '2.1.2', { status: [' M AGENTS.md'], ...git });
export const half = says => row(says, ['2.2.1', '2.1.2'], '2.1.2', { status: [' M AGENTS.md'] });
/** The branch before the update. `main` has the update. */
export const beforeUpdate = () => olderText({ branch: 'before-update', branches: { main: { commits: [UPDATE, SETUP], text: '2.2.1' } } });

const SAYS = {
  old: { status: 'ready', assets: 'upgrade-required', stale: ROUTERS, edited: [], pending: null },
  done: { status: 'ready', assets: 'compatible', stale: [], edited: [], pending: null },
  // Today a real version says "edited" here, although nobody edited the file.
  changedTogether: { status: 'ready', assets: 'conflict', stale: [], edited: ROUTERS, pending: null },
  edited: { status: 'ready', assets: 'conflict', stale: ['CLAUDE.md'], edited: ['AGENTS.md'], pending: null },
  failed: { status: 'recovery-required', assets: 'conflict', stale: ['CLAUDE.md'], edited: ['AGENTS.md'], pending: 'failed' },
  stopped: { status: 'recovery-required', assets: 'conflict', stale: ['CLAUDE.md'], edited: ['AGENTS.md'], pending: 'pending' },
};

const lines = text => text.split(/\r?\n/).filter(Boolean);
const gitText = (computer, project, ...args) => {
  const { status, stdout, stderr } = computer.tryGit(project, ...args);
  assert.equal(status, 0, `Git failed in ${project}: ${stderr}`);
  return stdout;
};

/** Each installed copy has exactly the files of the package, not only its version number. */
const packages = new Map();
export function packageFiles(root, folder) {
  const files = {};
  function visit(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      assert(!item.isSymbolicLink(), 'Unexpected package link: ' + file);
      if (dir === folder && item.name === 'node_modules') continue;
      if (item.isDirectory()) visit(file);
      else {
        assert(item.isFile(), file);
        files[path.relative(folder, file).split(path.sep).join('/')] = digest(readFileSync(file));
      }
    }
  }
  visit(assertFolder(root, folder));
  return files;
}
function expectedPackage(fleet, version) {
  const key = `${fleet.root} ${version}`;
  if (!packages.has(key)) {
    const { file } = fleet.packages.find(item => item.version === version);
    describeTarball(file, PUBLISHED[version]?.integrity);
    packages.set(key, packageFiles(fleet.root, fleet.unpack(version)));
  }
  return packages.get(key);
}
export function assertCopies(computer, copies) {
  assert.deepEqual(computer.copies.map(copy => copy.name).sort(), Object.keys(copies).sort(), 'The copies on this computer.');
  // Only the source-link fixture uses this two-hop link. Check both targets
  // before executing the copy, and compare bytes in the real package folder.
  let source;
  if (copies.linked) {
    const root = computer.fleet.root;
    const folder = assertInside(root, path.join(computer.copy('linked').modules, PACKAGE_NAME), 'linked package', { link: true });
    const checkout = assertInside(root, computer.project('source-checkout'), 'source checkout', { link: true });
    source = assertFolder(root, path.join(computer.fleet.template(copies.linked), ...(process.platform === 'win32' ? [] : ['lib']), 'node_modules', PACKAGE_NAME));
    assert.equal(realpathSync.native(folder), source);
    assert.equal(realpathSync.native(checkout), source);
  }
  assert.deepEqual(computer.installedVersions(), copies, 'The version that each copy prints.');
  for (const [name, version] of Object.entries(copies)) {
    if (!version) continue;
    const folder = name === 'linked' ? source : path.join(computer.copy(name).modules, ...PACKAGE_NAME.split('/'));
    assert.deepEqual(packageFiles(computer.fleet.root, folder), expectedPackage(computer.fleet, version), `The files of the copy ${name} are not the files of ${version}.`);
  }
}

/** The bytes, the Git state, and the record of one project. */
export function assertProject(computer, facts, project, expected, { read } = {}) {
  const folder = computer.project(project);
  const work = realpathSync.native(computer.work);
  const [top, ...nested] = project.split('/');
  const label = `${project}: `;
  const checkout = facts.checkouts.find(item => item.root_path === path.join(work, ...project.split('/')));
  const bytes = name => readFileSync(path.join(folder, ...name.split('/')));

  for (const [index, file] of ROUTERS.entries()) {
    const text = expected.text[index];
    if (text === null) assert.equal(existsSync(path.join(folder, file)), false, `${label}${file} must be missing.`);
    else assert.equal(digest(bytes(file)), ROUTER_TEXT[text], `${label}${file} is not the text of ${text}.`);
  }
  if (expected.record !== null) {
    const age = expected.text[1] === '2.0.9' ? 'old' : 'new';
    assertFolderText(bytes, age, label);
    const config = bytes('.make-docs/config.yaml').toString('utf8');
    const id = /projectId: ([0-9a-f-]{36})/.exec(config)?.[1];
    assert(id, `${label}the config has no project ID.`);
    if (expected.record !== undefined && expected.says !== 'foreign') assert.equal(checkout?.project_id, id, `${label}the Store has another project ID.`);
    assert.equal(digest(config.replace(id, 'ID').replace(/projectName: \S+?(,?)$/m, 'projectName: NAME$1')), CONFIG_TEXT[age], `${label}the config has other bytes.`);
  }

  const manifest = facts.ledgers.find(item => item.checkoutId === checkout?.checkout_id)?.manifest;
  assert.equal(manifest?.packageVersion, expected.record ?? undefined, `${label}the version in the Store record.`);

  // Nested projects are part of the repository of the top project.
  if (!nested.length) {
    const ownFiles = prefix => [...FOLDER_FILES, ...ROUTERS, 'README.md', '.gitignore', '.make-docs/config.yaml'].map(file => prefix + file);
    const tracked = [...ownFiles(''), ...(expected.nested ?? []).flatMap(name => ownFiles(`${name}/`)), ...(expected.files ?? [])].sort();
    assert.equal(gitText(computer, project, 'branch', '--show-current').trim(), expected.branch, `${label}the open branch.`);
    assert.deepEqual(lines(gitText(computer, project, 'status', '--porcelain', '--untracked-files=all')), expected.status, `${label}the staged and unstaged changes.`);
    assert.deepEqual(lines(gitText(computer, project, 'log', '--format=%s')), expected.commits, `${label}the commits.`);
    assert.deepEqual(lines(gitText(computer, project, 'ls-tree', '-r', '--name-only', 'HEAD')).sort(), tracked, `${label}the committed files.`);
    for (const name of ['', ...(expected.nested ?? []).map(name => `${name}/`)]) {
      const title = name ? `${project}/${name.slice(0, -1)}` : expected.title ?? project;
      assert.equal(gitText(computer, project, 'show', `HEAD:${name}README.md`), expected.readme ?? `# ${title}\n`, `${label}the committed ${name}README.md.`);
      assert.equal(gitText(computer, project, 'show', `HEAD:${name}.gitignore`), '.make-docs/backup/\n', `${label}the committed ${name}.gitignore.`);
    }
    const branches = expected.branches ?? {};
    const found = lines(gitText(computer, project, 'for-each-ref', '--format=%(refname:short)', 'refs/heads'));
    assert.deepEqual(found.sort(), [expected.branch, ...Object.keys(branches)].sort(), `${label}the branches.`);
    for (const [branch, { commits, text }] of Object.entries(branches)) {
      assert.deepEqual(lines(gitText(computer, project, 'log', '--format=%s', branch)), commits, `${label}the commits of ${branch}.`);
      for (const [name, version] of Object.entries(typeof text === 'string' ? { '': text } : text ?? {})) {
        for (const file of ROUTERS) assert.equal(digest(gitText(computer, project, 'show', `${branch}:${name}${file}`)), ROUTER_TEXT[version], `${label}${name}${file} on ${branch} is not the text of ${version}.`);
      }
    }
    if (expected.remote) {
      assert.equal(Number(gitText(computer, project, 'rev-list', '--count', 'HEAD..@{upstream}')), expected.remote.behind, `${label}the commits that only the remote has.`);
      if (expected.remote.files) assert.deepEqual(lines(gitText(computer, project, 'diff', '--name-only', 'HEAD...@{upstream}')), expected.remote.files, `${label}the files that the remote changed.`);
    }
  } else assert(existsSync(path.join(computer.project(top), '.git')), `${label}the top project has no repository.`);

  if (read && SAYS[expected.says]) {
    const status = computer.status(project, read);
    for (const [key, value] of Object.entries(SAYS[expected.says])) assert.deepEqual(status[key], value, `${label}a real version must say "${expected.says}". ${key} is ${JSON.stringify(status[key])}.`);
  }
}

/**
 * The whole computer. `projects` is the full list: a project that is missing, or one too many,
 * fails. `others` names the rest of the work folder. `gone` names Store records with no folder.
 */
export function assertComputer(computer, { schema, copies, projects, others = [], gone = [], lock = null, open = {}, claims = [], toolUpdates = 0, read = null }) {
  assertCopies(computer, copies);
  const facts = computer.storeFacts();
  assert(facts, 'This computer has no Store.');
  assert.equal(facts.schema, schema, 'The Store schema.');
  const work = realpathSync.native(computer.work);
  const at = project => path.join(work, ...project.split('/'));
  const names = Object.keys(projects);
  const tops = names.filter(name => !name.includes('/'));
  assert.deepEqual(readdirSync(work).sort(), [...tops, ...others].sort(), 'The projects in the work folder.');
  const listed = [...names.filter(name => projects[name].record !== undefined).map(at), ...gone.map(name => (path.isAbsolute(name) ? name : at(name)))];
  assert.deepEqual(facts.checkouts.map(item => item.root_path).sort(), listed.sort(), 'The projects in the Store.');

  // Who holds the lock. The process of a stopped setup is gone.
  assert.deepEqual(facts.locks.map(item => [item.root_path, item.hostname]), lock ? [[at(lock), os.hostname()]] : [], 'The project that holds the setup lock.');
  if (lock) assert.throws(() => process.kill(Number(facts.locks[0].pid), 0), { code: 'ESRCH' }, 'The process of the lock must be gone.');
  const rootOf = id => facts.checkouts.find(item => item.checkout_id === id)?.root_path;
  assert.deepEqual(facts.operations.filter(item => item.status !== 'completed').map(item => [rootOf(item.checkout_id), item.operation, item.status]), Object.entries(open).map(([project, status]) => [at(project), 'setup', status]), 'The setup operations that are not complete.');
  assert.deepEqual(facts.tools.filter(item => item.status !== 'completed'), [], 'The tool operations that are not complete.');
  assert.equal(facts.tools.filter(item => item.operation === 'tool.update').length, toolUpdates, 'The completed tool updates.');
  assert.deepEqual(facts.claims.map(item => [item.project_id, item.claimant]), claims.map(project => [facts.checkouts.find(item => item.root_path === at(project))?.project_id, 'agent-a']), 'The live claims.');
  for (const claim of facts.claims) assert(new Date(claim.expires_at) > new Date(), 'The claim must be live.');
  assert.equal(new Set(facts.checkouts.map(item => item.project_id)).size, facts.checkouts.length - names.filter(name => projects[name].sameProject).length, 'Each project has its own ID.');

  for (const [project, expected] of Object.entries(projects)) assertProject(computer, facts, project, expected, { read });
  return facts;
}

/** The person pressed Ctrl+C at each question of setup in this project, and setup changed nothing. */
export function assertCancelled(computer, project) {
  const runs = computer.runs.filter(run => run.terminal);
  assert.deepEqual(runs.map(run => [run.args, run.cwd]), [[['setup'], computer.project(project)]], 'The runs in a terminal.');
  assert.equal(runs[0].terminal.timedOut, false);
  assert.match(runs[0].terminal.text, /Project setup was not approved/);
}

/** The old command ran one time, from this copy, and said that it was done. */
export function assertOldUpdate(computer, copy) {
  const runs = computer.runs.filter(run => run.args[0] === 'update');
  assert.deepEqual(runs.map(run => [run.copy, run.status]), [[copy, 0]]);
  assert.match(runs[0].stdout, /completed/);
}
