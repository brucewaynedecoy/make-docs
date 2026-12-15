// Test computers for the W38 whole-computer update. A fleet is one folder with a local npm
// server, Git remotes, and computers. Each computer has its own home, Store, install folders,
// and projects. The real published packages make every state. See scripts/fleet/README.md.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants, copyFileSync, cpSync, existsSync, lstatSync, linkSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { assertInside, assertSafeEnvironment, openFleetRoot, removeFleetRoot } from './guard.mjs';
import { describeTarball, PACKAGE_NAME, publishedPackages } from './packages.mjs';

const WINDOWS = process.platform === 'win32';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const STOP_HOOK = path.join(HERE, 'stop-hook.mjs');
const TERMINAL = path.join(HERE, 'terminal.py');
/** Names that must come from a fleet folder and never from the real computer. */
const REPLACED_TOOLS = new Set(['node', 'npm', 'npx', 'corepack', 'pnpm', 'pnpx', 'bun', 'bunx', 'volta', 'fnm', 'asdf', 'mise', 'brew', 'make-docs', 'codex', 'claude', 'copilot']);
const INHERITED = /^(?:LANG|LC_ALL|SystemRoot|WINDIR|PATHEXT|ComSpec|(?:HTTPS?|ALL|NO)_PROXY)$/i;

const digest = value => createHash('sha256').update(value).digest('hex');
const sleep = milliseconds => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);

function findOnPath(name) {
  const names = WINDOWS ? [`${name}.exe`, `${name}.cmd`] : [name];
  for (const folder of (process.env.PATH ?? '').split(path.delimiter)) {
    for (const candidate of names) if (folder && existsSync(path.join(folder, candidate))) return path.join(folder, candidate);
  }
  return null;
}

function realNpmPackage() {
  const beside = path.dirname(realpathSync(process.execPath));
  const command = findOnPath('npm');
  const candidates = [
    path.join(beside, '..', 'lib', 'node_modules', 'npm'),
    path.join(beside, 'node_modules', 'npm'),
    ...(command ? [path.resolve(path.dirname(realpathSync(command)), '..'), path.join(path.dirname(command), 'node_modules', 'npm')] : []),
  ];
  const found = candidates.find(folder => existsSync(path.join(folder, 'bin', 'npm-cli.js')));
  if (!found) throw new Error('The npm package of this Node was not found.');
  return realpathSync(found);
}

export class Fleet {
  /**
   * @param {{root: string, candidate?: string}} options `candidate` is a package file. It
   * becomes `latest`. Without it, the newest published version is `latest`.
   */
  constructor({ root, candidate } = {}) {
    this.root = openFleetRoot(root);
    for (const folder of ['tools', 'server', 'home', 'tmp', 'npm-cache', 'remotes', 'computers', 'templates']) mkdirSync(path.join(this.root, folder), { recursive: true });
    this.#prepareTools();
    const env = this.baseEnvironment(path.join(this.root, 'home'));
    this.packages = publishedPackages({ root: this.root, npm: this.npm, env });
    if (candidate) {
      const file = path.join(this.root, 'packages', 'candidate.tgz');
      copyFileSync(candidate, file);
      const packed = describeTarball(file);
      if (this.packages.some(entry => entry.version === packed.version)) throw new Error(`The candidate has the published version ${packed.version}. Pack it with a new version.`);
      this.packages.push({ ...packed, time: '2026-12-16T00:00:00.000Z' });
    }
    this.newest = this.packages.at(-1).version;
    this.hasCandidate = Boolean(candidate);
    this.#startServer();
  }

  #prepareTools() {
    const tools = path.join(this.root, 'tools');
    this.node = path.join(tools, WINDOWS ? 'node.exe' : 'node');
    if (!existsSync(this.node)) copyFileSync(realpathSync(process.execPath), this.node, constants.COPYFILE_FICLONE);
    const npm = path.join(tools, 'npm');
    if (!existsSync(npm)) cpSync(realNpmPackage(), npm, { recursive: true, dereference: true, mode: constants.COPYFILE_FICLONE });
    this.npm = { file: this.node, args: [path.join(npm, 'bin', 'npm-cli.js')] };
    this.git = findOnPath('git');
    if (!this.git) throw new Error('The fleet needs Git.');
    // The system folders can hold a real npm or make-docs. Link every other command instead.
    this.systemPath = path.join(this.root, 'system');
    if (!WINDOWS && !existsSync(this.systemPath)) {
      mkdirSync(this.systemPath);
      symlinkSync(this.git, path.join(this.systemPath, 'git'));
      for (const folder of ['/usr/bin', '/bin']) {
        for (const name of readdirSync(folder)) {
          const link = path.join(this.systemPath, name);
          if (!REPLACED_TOOLS.has(name) && !lstatSync(link, { throwIfNoEntry: false })) symlinkSync(path.join(folder, name), link);
        }
      }
    }
  }

  /** The environment of a command. It inherits only a few named values. */
  baseEnvironment(home, pathFolders = []) {
    const place = assertInside(this.root, home, 'HOME');
    mkdirSync(place, { recursive: true });
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => INHERITED.test(key)));
    const noProxy = [env.NO_PROXY ?? env.no_proxy, '127.0.0.1', 'localhost'].filter(Boolean).join(',');
    const system = WINDOWS ? [path.dirname(this.git), path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')] : [this.systemPath];
    Object.assign(env, {
      HOME: place, USERPROFILE: place, MAKE_DOCS_HOME: path.join(place, '.make-docs'),
      CODEX_HOME: path.join(place, '.codex'), CLAUDE_CONFIG_DIR: path.join(place, '.claude'), COPILOT_HOME: path.join(place, '.copilot'),
      XDG_CONFIG_HOME: path.join(place, '.config'),
      NPM_CONFIG_USERCONFIG: path.join(place, '.npmrc'), NPM_CONFIG_CACHE: path.join(this.root, 'npm-cache'),
      GIT_CONFIG_GLOBAL: path.join(place, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', GIT_CEILING_DIRECTORIES: path.dirname(this.root),
      TMPDIR: path.join(this.root, 'tmp'), TMP: path.join(this.root, 'tmp'), TEMP: path.join(this.root, 'tmp'),
      NO_PROXY: noProxy, no_proxy: noProxy,
      PATH: [...pathFolders, ...system].join(path.delimiter),
    });
    if (WINDOWS) Object.assign(env, { APPDATA: path.join(place, 'AppData', 'Roaming'), LOCALAPPDATA: path.join(place, 'AppData', 'Local') });
    writeFileSync(env.NPM_CONFIG_USERCONFIG, `registry=${this.registryUrl ?? 'http://127.0.0.1:9/'}\naudit=false\nfund=false\nupdate-notifier=false\nloglevel=error\n`);
    writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Fleet Person\n\temail = fleet@example.invalid\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n[pull]\n\tff = only\n[advice]\n\tdetachedHead = false\n');
    assertSafeEnvironment(this.root, env);
    return env;
  }

  #startServer() {
    const folder = path.join(this.root, 'server');
    const [state, port, log] = ['state.json', 'port', 'requests.jsonl'].map(name => path.join(folder, name));
    rmSync(port, { force: true });
    writeFileSync(log, '');
    this.server = { state, log };
    this.setRegistry({ mode: 'online', tags: { latest: this.newest } });
    this.serverProcess = spawn(process.execPath, [path.join(HERE, 'registry.mjs'), state, port, log], { cwd: folder, stdio: ['pipe', 'ignore', 'pipe'] });
    this.serverProcess.unref();
    this.serverProcess.stdin.unref?.();
    this.serverProcess.stderr.unref?.();
    for (let turn = 0; turn < 100 && !(existsSync(port) && readFileSync(port, 'utf8')); turn += 1) sleep(50);
    if (!existsSync(port)) throw new Error('The local npm server did not start. A sandbox can refuse a local port.');
    this.registryUrl = `http://127.0.0.1:${readFileSync(port, 'utf8')}/`;
    // A home from an earlier run still names the old port.
    for (const name of readdirSync(path.join(this.root, 'computers'))) {
      const npmrc = path.join(this.root, 'computers', name, 'home', '.npmrc');
      if (existsSync(npmrc)) writeFileSync(npmrc, readFileSync(npmrc, 'utf8').replace(/^registry=.*$/m, `registry=${this.registryUrl}`));
    }
  }

  /** Change what npm sees: the tags, a deprecation text, or a server that is off. */
  setRegistry({ mode, tags, deprecated } = {}) {
    const old = existsSync(this.server.state) ? JSON.parse(readFileSync(this.server.state, 'utf8')) : {};
    const next = { mode: mode ?? old.mode, tags: tags ?? old.tags, deprecated: deprecated ?? old.deprecated ?? {} };
    const packages = this.packages.map(entry => ({ ...entry, deprecated: next.deprecated[entry.version] }));
    writeFileSync(`${this.server.state}.next`, JSON.stringify({ ...next, packages }));
    renameSync(`${this.server.state}.next`, this.server.state);
  }

  /** Requests for Make Docs. A test can prove that a command asked npm once, or never. */
  makeDocsRequests() {
    return readFileSync(this.server.log, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)).filter(entry => entry.path.includes(PACKAGE_NAME));
  }

  /** Run one command inside the fleet. */
  run(file, args, { cwd, env, timeout = 180_000, check = true, input } = {}) {
    const place = assertInside(this.root, cwd ?? '', 'work folder');
    assertSafeEnvironment(this.root, env);
    const result = spawnSync(file, args, { cwd: place, env, encoding: 'utf8', timeout, input: input ?? '', maxBuffer: 64 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (check && result.status !== 0) throw new Error(`Command failed (${result.status ?? result.signal}): ${[path.basename(file), ...args].join(' ')}\n${result.stdout}\n${result.stderr}`);
    return { status: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr };
  }

  /** npm installs each version one time. A copy of the result then goes into each install folder. */
  template(version) {
    const prefix = path.join(this.root, 'templates', version);
    if (!existsSync(path.join(prefix, '.done'))) {
      rmSync(prefix, { recursive: true, force: true });
      mkdirSync(prefix, { recursive: true });
      const env = this.baseEnvironment(path.join(this.root, 'home'), [path.join(this.root, 'tools')]);
      this.run(this.npm.file, [...this.npm.args, 'install', '--global', '--prefix', prefix, '--ignore-scripts', `${PACKAGE_NAME}@${version}`], { cwd: prefix, env });
      writeFileSync(path.join(prefix, '.done'), '');
    }
    return prefix;
  }

  computer(name, copies) {
    assert.match(name, /^[a-z0-9][a-z0-9.-]*$/);
    const root = path.join(this.root, 'computers', name);
    if (existsSync(root)) throw new Error(`Computer ${name} exists. Use a new fleet or a new name.`);
    return new Computer(this, name, copies);
  }

  /** A bare Git remote in a folder. */
  remote(name) {
    const folder = path.join(this.root, 'remotes', `${name}.git`);
    if (!existsSync(folder)) this.run(this.git, ['init', '--quiet', '--bare', '--initial-branch=main', folder], { cwd: path.join(this.root, 'remotes'), env: this.baseEnvironment(path.join(this.root, 'home')) });
    return folder;
  }

  stop() {
    this.serverProcess?.stdin.end();
    this.serverProcess?.kill();
  }

  remove() {
    this.stop();
    removeFleetRoot(this.root);
  }
}

/** One computer: a home, a Store, install folders, and projects. */
export class Computer {
  /** @param copies `[{ name: 'nvm' | 'homebrew', version: string | null }]`, first on PATH first. */
  constructor(fleet, name, copies = [{ name: 'nvm', version: fleet.newest }]) {
    this.fleet = fleet;
    this.name = name;
    this.root = path.join(fleet.root, 'computers', name);
    this.home = path.join(this.root, 'home');
    this.work = path.join(this.root, 'work');
    mkdirSync(this.work, { recursive: true });
    this.copies = copies.map(copy => this.#makeCopy(copy.name));
    this.pathOrder = this.copies.map(copy => copy.name);
    this.env = fleet.baseEnvironment(this.home, this.copies.map(copy => copy.bin));
    this.store = this.env.MAKE_DOCS_HOME;
    for (const copy of copies) if (copy.version) this.install(copy.name, copy.version);
  }

  #makeCopy(name) {
    const prefix = name === 'nvm' ? path.join(this.home, '.nvm', 'versions', 'node', process.version) : path.join(this.root, 'opt', name);
    const bin = WINDOWS ? prefix : path.join(prefix, 'bin');
    const modules = WINDOWS ? path.join(prefix, 'node_modules') : path.join(prefix, 'lib', 'node_modules');
    mkdirSync(bin, { recursive: true });
    mkdirSync(modules, { recursive: true });
    // Each folder has its own Node and npm. npm then finds this folder as its own prefix, as on
    // a real computer. No copy can reach the real install folder.
    const node = path.join(bin, WINDOWS ? 'node.exe' : 'node');
    try { linkSync(this.fleet.node, node); } catch { copyFileSync(this.fleet.node, node); }
    cpSync(path.join(this.fleet.root, 'tools', 'npm'), path.join(modules, 'npm'), { recursive: true, mode: constants.COPYFILE_FICLONE });
    for (const tool of ['npm', 'npx']) {
      if (WINDOWS) copyFileSync(path.join(modules, 'npm', 'bin', `${tool}.cmd`), path.join(bin, `${tool}.cmd`));
      else symlinkSync(path.join('..', 'lib', 'node_modules', 'npm', 'bin', `${tool}-cli.js`), path.join(bin, tool));
    }
    return { name, prefix, bin, modules, node, npm: path.join(modules, 'npm', 'bin', 'npm-cli.js'), npx: path.join(modules, 'npm', 'bin', 'npx-cli.js'), command: path.join(bin, WINDOWS ? 'make-docs.cmd' : 'make-docs'), script: path.join(modules, ...PACKAGE_NAME.split('/'), 'dist', 'index.js') };
  }

  copy(name = this.pathOrder[0]) {
    const copy = this.copies.find(entry => entry.name === name);
    if (!copy) throw new Error(`No copy ${name} on ${this.name}.`);
    return copy;
  }

  /** Replace the files of one copy. Nothing opens the Store. */
  install(name, version) {
    const copy = this.copy(name);
    const template = this.fleet.template(version);
    const from = WINDOWS ? template : path.join(template, 'lib');
    const scope = PACKAGE_NAME.split('/')[0];
    rmSync(path.join(copy.modules, scope), { recursive: true, force: true });
    cpSync(path.join(from, 'node_modules', scope), path.join(copy.modules, scope), { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE });
    rmSync(copy.command, { force: true });
    if (WINDOWS) copyFileSync(path.join(template, 'make-docs.cmd'), copy.command);
    else symlinkSync(path.join('..', path.relative(copy.prefix, copy.script)), copy.command);
  }

  /** Put another copy first on PATH. */
  orderPath(...names) {
    this.pathOrder = names;
    this.env = this.fleet.baseEnvironment(this.home, names.map(name => this.copy(name).bin));
  }

  installedVersions() {
    return Object.fromEntries(this.copies.map(copy => [copy.name, existsSync(copy.script) ? this.makeDocs(['--version'], { copy: copy.name, cwd: this.work }).stdout.trim() : null]));
  }

  /** Run one installed copy, or `npx` with an exact version. */
  makeDocs(args, { cwd = this.work, copy, npx, stop, ...options } = {}) {
    const env = { ...this.env };
    if (stop) {
      Object.assign(env, { MAKE_DOCS_FLEET_STOP_ROOT: assertInside(this.fleet.root, stop.project), MAKE_DOCS_FLEET_STOP_AFTER: String(stop.after), MAKE_DOCS_FLEET_STOP_MODE: stop.mode });
      env.NODE_OPTIONS = `--import=${new URL('./stop-hook.mjs', import.meta.url).href}`;
      assert(existsSync(STOP_HOOK));
    }
    const [file, ...prefix] = this.commandLine({ copy, npx });
    return this.fleet.run(file, [...prefix, ...args], { cwd, env, ...options });
  }

  commandLine({ copy, npx } = {}) {
    const chosen = this.copy(copy);
    if (npx) return [chosen.node, chosen.npx, '-y', `${PACKAGE_NAME}@${npx}`];
    return WINDOWS ? [chosen.node, chosen.script] : [chosen.command];
  }

  /** Run a command as a person: a real terminal, keys, and a count of the questions. */
  terminal(args, { cwd = this.work, copy, npx, answers = [], otherwise, timeout = 60 } = {}) {
    if (WINDOWS) throw new Error('The fleet terminal needs macOS or Linux.');
    const specification = path.join(this.fleet.root, 'tmp', `terminal-${this.name}.json`);
    writeFileSync(specification, JSON.stringify({ command: [...this.commandLine({ copy, npx }), ...args], cwd: assertInside(this.fleet.root, cwd), answers, otherwise, timeout }));
    const result = this.fleet.run('/usr/bin/env', ['python3', TERMINAL, specification], { cwd, env: this.env, timeout: (timeout + 30) * 1000 });
    return JSON.parse(result.stdout);
  }

  json(args, options = {}) {
    const result = this.makeDocs(args, { check: false, ...options });
    const text = [result.stdout, result.stderr].find(stream => stream.includes('{')) ?? '';
    try { return { exitCode: result.status, value: JSON.parse(text.slice(text.indexOf('{'))) }; } catch { return { exitCode: result.status, value: null, text: result.stdout + result.stderr }; }
  }

  project(name) {
    return path.join(this.work, ...name.split('/'));
  }

  /** Git always gets a full path that was checked. It never uses the current folder. */
  git(project, ...args) {
    const folder = assertInside(this.fleet.root, this.project(project), 'Git folder');
    if (!existsSync(path.join(folder, '.git'))) throw new Error(`Not the root of a Git checkout: ${folder}`);
    return this.fleet.run(this.fleet.git, ['-C', folder, ...args], { cwd: folder, env: this.env }).stdout.trim();
  }

  tryGit(project, ...args) {
    const folder = assertInside(this.fleet.root, this.project(project), 'Git folder');
    if (!existsSync(path.join(folder, '.git'))) throw new Error(`Not the root of a Git checkout: ${folder}`);
    return this.fleet.run(this.fleet.git, ['-C', folder, ...args], { cwd: folder, env: this.env, check: false });
  }

  initGit(project) {
    const folder = assertInside(this.fleet.root, this.project(project), 'Git folder');
    mkdirSync(folder, { recursive: true });
    this.fleet.run(this.fleet.git, ['init', '--quiet', '--initial-branch=main', folder], { cwd: folder, env: this.env });
  }

  clone(remote, project) {
    const folder = assertInside(this.fleet.root, this.project(project), 'Git folder');
    mkdirSync(path.dirname(folder), { recursive: true });
    this.fleet.run(this.fleet.git, ['clone', '--quiet', this.fleet.remote(remote), folder], { cwd: this.work, env: this.env });
  }

  write(project, file, text) {
    const target = assertInside(this.fleet.root, path.join(this.project(project), file), 'file');
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
  }

  read(project, file) {
    return readFileSync(path.join(this.project(project), file), 'utf8');
  }

  commit(project, message, ...files) {
    this.git(project, 'add', ...(files.length ? ['--', ...files] : ['--all']));
    this.git(project, 'commit', '--quiet', '-m', message);
  }

  /** The state that one real version reports for a project. */
  status(project, options = {}) {
    const { value, text } = this.json(['project', 'state', 'status', '--json'], { cwd: this.project(project), ...options });
    if (!value) throw new Error(`No status for ${project}: ${text}`);
    const items = value.installedAssets?.items ?? [];
    return {
      status: value.status, assets: value.installedAssets?.state ?? null, installedBy: value.installationVersion ?? null,
      pending: value.pendingOperation?.status ?? null, foreignClaim: Boolean(value.pathClaim),
      stale: items.filter(item => item.freshness === 'stale').map(item => item.path),
      edited: items.filter(item => item.integrity === 'edited').map(item => item.path),
      missing: items.filter(item => item.integrity === 'missing').map(item => item.path),
      untrusted: items.filter(item => !['trusted', 'project-owned'].includes(item.trust)).map(item => item.path),
    };
  }

  /** Read Store facts with SQLite. No Make Docs code runs, so an older Store stays as it is. */
  storeFacts() {
    const file = path.join(this.store, 'store.db');
    if (!existsSync(file)) return null;
    const database = new DatabaseSync(file, { readOnly: true });
    try {
      const tables = new Set(database.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(row => row.name));
      const all = (table, columns, rest = '') => (tables.has(table) ? database.prepare(`SELECT ${columns} FROM ${table} ${rest}`).all().map(row => ({ ...row })) : []);
      return {
        schema: Number(database.prepare('PRAGMA user_version').get().user_version),
        checkouts: all('installation_checkouts', 'checkout_id, project_id, root_path'),
        ledgers: all('installation_ledgers', 'checkout_id, manifest_json').map(row => ({ checkoutId: row.checkout_id, manifest: JSON.parse(row.manifest_json) })),
        operations: all('installation_operations', 'operation, status, checkout_id'),
        locks: all('installation_locks', 'root_path, pid'),
        tools: all('tool_operations', 'operation, status, metadata_json'),
        claims: all('work_claims', 'claimant, expires_at'),
      };
    } finally { database.close(); }
  }

  /** The record of one project in the Store. */
  record(project) {
    const facts = this.storeFacts();
    const root = realpathSync.native(this.project(project));
    const checkout = facts?.checkouts.find(row => row.root_path === root) ?? null;
    return { checkout, manifest: facts?.ledgers.find(row => row.checkoutId === checkout?.checkout_id)?.manifest ?? null };
  }

  /**
   * Change the Store by hand. Use it only for a state that no published version can make on a
   * test computer. Each use says so in its state.
   */
  editStore(change) {
    const database = new DatabaseSync(assertInside(this.fleet.root, path.join(this.store, 'store.db'), 'Store'));
    try {
      database.function('make_docs_write_guard', () => null);
      change(database);
    } finally { database.close(); }
  }

  /** Every file of the computer with its digest, for a test that says "nothing changed". */
  snapshot() {
    const files = {};
    const visit = folder => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const target = path.join(folder, entry.name);
        const key = path.relative(this.root, target).split(path.sep).join('/');
        if (entry.isSymbolicLink()) files[key] = `link:${readlinkSync(target)}`;
        else if (entry.isDirectory()) visit(target);
        else if (entry.isFile()) files[key] = digest(readFileSync(target));
      }
    };
    visit(this.root);
    return files;
  }
}
