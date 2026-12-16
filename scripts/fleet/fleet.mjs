// Test computers for the W38 whole-computer update. A fleet is one folder with a local npm
// server, Git remotes, and computers. Each computer has its own home, Store, install folders,
// and projects. The real published packages make every state. See scripts/fleet/README.md.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
// Only reads. Every change of a file or a folder is a function of guard.mjs.
import { constants, existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { assertDatabase, assertFileName, assertFolder, assertGitFolders, assertInside, assertName, assertSafeEnvironment, assertVersion, copyFile, copyFolder, linkFile, makeFolder, makeLink, moveFile, openFleetRoot, removeFleetRoot, removePlace, writeFile } from './guard.mjs';
import { describeTarball, PACKAGE_NAME, publishedPackages } from './packages.mjs';

const WINDOWS = process.platform === 'win32';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const STOP_HOOK = path.join(HERE, 'stop-hook.mjs');
const TERMINAL = path.join(HERE, 'terminal.py');
/** Not a real version. It comes after the last old version. */
export const STAND_IN = '2.2.2-fleet.1';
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
   * @param {{root: string, candidate?: string, offline?: boolean, standIn?: boolean}} options `candidate` is a
   * package file. It becomes `latest`. Without it, the newest published version is `latest`.
   * `standIn` makes a candidate from the files of the newest published version with another
   * version number. A test can then see the difference between the newest and the last old version.
   * `offline` gives a fleet with no package and no npm server, for the fast safety checks.
   */
  constructor({ root, candidate, offline = false, standIn = false } = {}) {
    this.root = openFleetRoot(root);
    this.git = findOnPath('git');
    if (!this.git) throw new Error('The fleet needs Git.');
    this.systemPath = path.join(this.root, 'system');
    assertSafeEnvironment(this.root, this.environment(path.join(this.root, 'home')));
    for (const folder of ['tools', 'server', 'home', 'tmp', 'npm-cache', 'remotes', 'computers', 'templates']) makeFolder(this.root, path.join(this.root, folder));
    this.#prepareTools();
    const env = this.baseEnvironment(path.join(this.root, 'home'));
    this.packages = [];
    if (offline) return;
    this.packages = publishedPackages({ root: this.root, npm: (args, cwd) => this.run(this.npm.file, [...this.npm.args, ...args], { cwd, env, check: false }) });
    if (candidate || standIn) {
      const file = path.join(this.root, 'packages', 'candidate.tgz');
      removePlace(this.root, file);
      if (candidate) copyFile(this.root, candidate, file);
      else this.#packStandIn(file);
      const packed = describeTarball(file);
      if (this.packages.some(entry => entry.version === packed.version)) throw new Error(`The candidate has the published version ${packed.version}. Pack it with a new version.`);
      this.packages.push({ ...packed, time: '2026-12-16T00:00:00.000Z' });
    }
    this.newest = this.packages.at(-1).version;
    this.#startServer();
  }

  /** The files of one package, from the checked bytes. The folder has the name "package". */
  unpack(version) {
    const packed = this.packages.find(entry => entry.version === assertVersion(version));
    if (!packed) throw new Error(`The fleet has no version ${version}.`);
    const folder = path.join(this.root, 'unpacked', version);
    removePlace(this.root, folder);
    makeFolder(this.root, folder);
    this.run('tar', ['-xzf', packed.file, '-C', folder], { cwd: folder, env: this.environment(path.join(this.root, 'home')) });
    return path.join(folder, 'package');
  }

  #packStandIn(file) {
    const folder = this.unpack(this.packages.at(-1).version);
    const manifest = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8'));
    writeFile(this.root, path.join(folder, 'package.json'), `${JSON.stringify({ ...manifest, version: STAND_IN }, null, 2)}\n`);
    // npm makes the file, because the tar of macOS adds its own files.
    const { stdout } = this.run(this.npm.file, [...this.npm.args, 'pack', folder, '--ignore-scripts', '--json', '--pack-destination', path.dirname(folder)], { cwd: folder, env: this.environment(path.join(this.root, 'home')) });
    const [{ filename }] = Object.values(JSON.parse(stdout));
    moveFile(this.root, path.join(path.dirname(folder), filename), file);
  }

  #prepareTools() {
    const tools = path.join(this.root, 'tools');
    this.node = path.join(tools, WINDOWS ? 'node.exe' : 'node');
    if (!existsSync(this.node)) copyFile(this.root, realpathSync(process.execPath), this.node, constants.COPYFILE_FICLONE);
    const npm = path.join(tools, 'npm');
    if (!existsSync(npm)) copyFolder(this.root, realNpmPackage(), npm, { verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE });
    this.npm = { file: this.node, args: [path.join(npm, 'bin', 'npm-cli.js')] };
    // The system folders can hold a real npm or make-docs. Link every other command instead.
    if (!WINDOWS && !existsSync(this.systemPath)) {
      makeFolder(this.root, this.systemPath);
      makeLink(this.root, this.git, path.join(this.systemPath, 'git'), { system: true });
      for (const folder of ['/usr/bin', '/bin']) {
        if (!lstatSync(folder).isDirectory()) continue; // /bin often aliases /usr/bin on Linux.
        for (const name of readdirSync(folder)) {
          const link = path.join(this.systemPath, name);
          if (!REPLACED_TOOLS.has(name) && !lstatSync(link, { throwIfNoEntry: false })) makeLink(this.root, path.join(folder, name), link, { system: true });
        }
      }
    }
  }

  /** The environment of a command. It inherits only a few named values. It makes no file. */
  environment(home, pathFolders = []) {
    const place = assertInside(this.root, home, 'HOME');
    for (const folder of pathFolders) assertInside(this.root, folder, 'PATH folder');
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => INHERITED.test(key)));
    const noProxy = [env.NO_PROXY ?? env.no_proxy, '127.0.0.1', 'localhost'].filter(Boolean).join(',');
    const system = WINDOWS ? [path.dirname(this.git), path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')] : [this.systemPath];
    Object.assign(env, {
      HOME: place, USERPROFILE: place, MAKE_DOCS_HOME: path.join(place, '.make-docs'),
      MAKE_DOCS_UPDATE_SEARCH_LIMIT: this.root, MAKE_DOCS_UPDATE_SEARCH_ROOT: path.dirname(place),
      CODEX_HOME: path.join(place, '.codex'), CLAUDE_CONFIG_DIR: path.join(place, '.claude'), COPILOT_HOME: path.join(place, '.copilot'),
      XDG_CONFIG_HOME: path.join(place, '.config'),
      NPM_CONFIG_USERCONFIG: path.join(place, '.npmrc'), NPM_CONFIG_CACHE: path.join(this.root, 'npm-cache'),
      GIT_CONFIG_GLOBAL: path.join(place, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', GIT_CEILING_DIRECTORIES: path.dirname(this.root),
      TMPDIR: path.join(this.root, 'tmp'), TMP: path.join(this.root, 'tmp'), TEMP: path.join(this.root, 'tmp'),
      NO_PROXY: noProxy, no_proxy: noProxy,
      PATH: [...pathFolders, ...system].join(path.delimiter),
    });
    if (WINDOWS) Object.assign(env, { APPDATA: path.join(place, 'AppData', 'Roaming'), LOCALAPPDATA: path.join(place, 'AppData', 'Local') });
    return env;
  }

  /** The same environment with its home folder, npm file, and Git file. The check comes first. */
  baseEnvironment(home, pathFolders = []) {
    const env = this.environment(home, pathFolders);
    assertSafeEnvironment(this.root, env);
    makeFolder(this.root, env.HOME);
    writeFile(this.root, env.NPM_CONFIG_USERCONFIG, `registry=${this.registryUrl ?? 'http://127.0.0.1:9/'}\naudit=false\nfund=false\nupdate-notifier=false\nloglevel=error\n`);
    writeFile(this.root, env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Fleet Person\n\temail = fleet@example.invalid\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n[pull]\n\tff = only\n[advice]\n\tdetachedHead = false\n');
    return env;
  }

  #startServer() {
    const folder = path.join(this.root, 'server');
    const [state, port, log] = ['state.json', 'port', 'requests.jsonl'].map(name => path.join(folder, name));
    removePlace(this.root, port);
    writeFile(this.root, log, '');
    this.server = { state, log };
    this.setRegistry({ mode: 'online', tags: { latest: this.newest } });
    this.serverProcess = spawn(process.execPath, [path.join(HERE, 'registry.mjs'), this.root, state, port, log], { cwd: assertFolder(this.root, folder), stdio: ['pipe', 'ignore', 'pipe'] });
    this.serverProcess.unref();
    this.serverProcess.stdin.unref?.();
    this.serverProcess.stderr.unref?.();
    for (let turn = 0; turn < 100 && !(existsSync(port) && readFileSync(port, 'utf8')); turn += 1) sleep(50);
    if (!existsSync(port)) throw new Error('The local npm server did not start. A sandbox can refuse a local port.');
    this.registryUrl = `http://127.0.0.1:${readFileSync(port, 'utf8')}/`;
    // A home from an earlier run still names the old port.
    for (const name of readdirSync(path.join(this.root, 'computers'))) {
      const npmrc = path.join(this.root, 'computers', name, 'home', '.npmrc');
      if (existsSync(npmrc)) writeFile(this.root, npmrc, readFileSync(npmrc, 'utf8').replace(/^registry=.*$/m, `registry=${this.registryUrl}`));
    }
  }

  /** Change what npm sees: the tags, a deprecation text, or a server that is off. */
  setRegistry({ mode, tags, deprecated } = {}) {
    const old = existsSync(this.server.state) ? JSON.parse(readFileSync(this.server.state, 'utf8')) : {};
    const next = { mode: mode ?? old.mode, tags: tags ?? old.tags, deprecated: deprecated ?? old.deprecated ?? {} };
    const packages = this.packages.map(entry => ({ ...entry, deprecated: next.deprecated[entry.version] }));
    writeFile(this.root, `${this.server.state}.next`, JSON.stringify({ ...next, packages }));
    moveFile(this.root, `${this.server.state}.next`, this.server.state);
  }

  /** Requests for Make Docs. A test can prove that a command asked npm once, or never. */
  makeDocsRequests() {
    return readFileSync(this.server.log, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)).filter(entry => entry.path.includes(PACKAGE_NAME));
  }

  /** Run one command inside the fleet. Git has its own functions, because it needs more checks. */
  run(file, args, options = {}) {
    if (/^git(?:\.exe)?$/i.test(path.basename(file))) throw new Error('Use runGit, so the fleet can check the real Git folders.');
    this.assertGitNearby(options.cwd, options.env);
    return this.#execute(file, args, options);
  }

  /** Run Git in one checkout. It stops when Git would write in a folder outside the fleet. */
  runGit(folder, args, { bare = false, ...options } = {}) {
    if (!/^[a-z][a-z-]*$/.test(args[0] ?? '')) throw new Error(`Start with a Git command. An option before it can point Git at another repository: ${args[0]}`);
    const ask = question => this.#execute(this.git, ['-C', folder, ...question], { cwd: folder, env: options.env }).stdout;
    assertSafeEnvironment(this.root, options.env);
    const place = assertGitFolders(this.root, folder, ask, { bare });
    // A push writes in the remote, and a fetch reads it. Each remote is a folder of the fleet.
    const settings = this.#execute(this.git, ['-C', place, 'config', '--null', '--get-regexp', '^(remote\\..*\\.(push)?url|remote\\.pushdefault|branch\\..*\\.(push)?remote|url\\..*)$'], { cwd: place, env: options.env, check: false }).stdout;
    for (const setting of settings.split('\0').filter(Boolean)) {
      const [key, address = ''] = setting.split('\n');
      if (key.startsWith('url.')) throw new Error(`Git would change the address of a remote: ${key}`);
      // A branch can name a remote, such as "origin". A remote always has a folder.
      if (!/url$/.test(key) && /^[A-Za-z0-9_-]+$/.test(address)) continue;
      assertInside(this.root, address, 'Git remote');
    }
    return this.#execute(this.git, ['-C', place, ...args], { cwd: place, ...options });
  }

  /** Make a new repository or a clone. The folder has no .git before, so nothing can redirect it. */
  makeRepository(folder, { bare = false, from, env }) {
    const place = assertInside(this.root, folder, 'Git folder');
    if (lstatSync(bare || from ? place : path.join(place, '.git'), { throwIfNoEntry: false })) throw new Error(`This Git folder exists: ${place}`);
    assertSafeEnvironment(this.root, env);
    const source = from && assertFolder(this.root, from, 'Git remote');
    makeFolder(this.root, path.dirname(place));
    this.#execute(this.git, source ? ['clone', '--quiet', source, place] : ['init', '--quiet', ...(bare ? ['--bare'] : []), '--initial-branch=main', place], { cwd: path.dirname(place), env });
    return place;
  }

  /** Make Docs and npm can call Git themselves, so the checkout around the work folder is checked too. */
  assertGitNearby(cwd, env) {
    assertSafeEnvironment(this.root, env);
    for (let folder = assertFolder(this.root, cwd ?? ''); folder !== this.root; folder = path.dirname(folder)) {
      if (!lstatSync(path.join(folder, '.git'), { throwIfNoEntry: false })) continue;
      assertGitFolders(this.root, folder, question => this.#execute(this.git, ['-C', folder, ...question], { cwd: folder, env }).stdout);
      return;
    }
  }

  #execute(file, args, { cwd, env, timeout = 180_000, check = true, input } = {}) {
    const place = assertFolder(this.root, cwd ?? '');
    assertSafeEnvironment(this.root, env);
    const result = spawnSync(file, args, { cwd: place, env, encoding: 'utf8', timeout, input: input ?? '', maxBuffer: 64 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (check && result.status !== 0) throw new Error(`Command failed (${result.status ?? result.signal}): ${[path.basename(file), ...args].join(' ')}\n${result.stdout}\n${result.stderr}`);
    return { status: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr };
  }

  /** npm installs each version one time. A copy of the result then goes into each install folder. */
  template(version) {
    assertVersion(version);
    if (!this.packages.some(entry => entry.version === version)) throw new Error(`The fleet has no version ${version}.`);
    const prefix = path.join(this.root, 'templates', version);
    if (!existsSync(path.join(prefix, '.done'))) {
      removePlace(this.root, prefix);
      makeFolder(this.root, prefix);
      const env = this.baseEnvironment(path.join(this.root, 'home'), [path.join(this.root, 'tools')]);
      this.run(this.npm.file, [...this.npm.args, 'install', '--global', '--prefix', prefix, '--ignore-scripts', `${PACKAGE_NAME}@${version}`], { cwd: prefix, env });
      writeFile(this.root, path.join(prefix, '.done'), '');
    }
    return prefix;
  }

  computer(name, copies) {
    assertName(name, 'computer');
    const root = path.join(this.root, 'computers', name);
    if (existsSync(root)) throw new Error(`Computer ${name} exists. Use a new fleet or a new name.`);
    return new Computer(this, name, copies);
  }

  /** A bare Git remote in a folder. */
  remote(name) {
    const folder = path.join(this.root, 'remotes', `${assertName(name, 'remote')}.git`);
    const env = this.environment(path.join(this.root, 'home'));
    if (!existsSync(folder)) this.makeRepository(folder, { bare: true, env });
    this.runGit(folder, ['rev-parse', '--is-bare-repository'], { bare: true, env });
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
    this.name = assertName(name, 'computer');
    this.root = path.join(fleet.root, 'computers', name);
    this.home = path.join(this.root, 'home');
    this.work = path.join(this.root, 'work');
    /** Each Make Docs command and its result. A proof reads this, not the words of the builder. */
    this.runs = [];
    makeFolder(fleet.root, this.work);
    this.copies = copies.map(copy => this.#makeCopy(copy.name));
    this.pathOrder = this.copies.map(copy => copy.name);
    this.env = fleet.baseEnvironment(this.home, this.copies.map(copy => copy.bin));
    this.store = this.env.MAKE_DOCS_HOME;
    for (const copy of copies) if (copy.version) this.install(copy.name, copy.version);
  }

  #makeCopy(name) {
    const { root } = this.fleet;
    assertName(name, 'copy');
    const prefix = name === 'nvm' ? path.join(this.home, '.nvm', 'versions', 'node', process.version) : path.join(this.root, 'opt', name);
    const bin = WINDOWS ? prefix : path.join(prefix, 'bin');
    const modules = WINDOWS ? path.join(prefix, 'node_modules') : path.join(prefix, 'lib', 'node_modules');
    makeFolder(root, bin);
    makeFolder(root, modules);
    // Each folder has its own Node and npm. npm then finds this folder as its own prefix, as on
    // a real computer. No copy can reach the real install folder.
    const node = path.join(bin, WINDOWS ? 'node.exe' : 'node');
    linkFile(root, this.fleet.node, node);
    copyFolder(root, path.join(root, 'tools', 'npm'), path.join(modules, 'npm'), { verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE });
    for (const tool of ['npm', 'npx']) {
      if (WINDOWS) copyFile(root, path.join(modules, 'npm', 'bin', `${tool}.cmd`), path.join(bin, `${tool}.cmd`));
      else makeLink(root, path.join('..', 'lib', 'node_modules', 'npm', 'bin', `${tool}-cli.js`), path.join(bin, tool));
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
    const { root } = this.fleet;
    const copy = this.copy(name);
    const template = this.fleet.template(version);
    const from = WINDOWS ? template : path.join(template, 'lib');
    const scope = PACKAGE_NAME.split('/')[0];
    removePlace(root, path.join(copy.modules, scope));
    copyFolder(root, path.join(from, 'node_modules', scope), path.join(copy.modules, scope), { verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE });
    removePlace(root, copy.command);
    if (WINDOWS) copyFile(root, path.join(template, 'make-docs.cmd'), copy.command);
    else makeLink(root, path.join('..', path.relative(copy.prefix, copy.script)), copy.command);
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
    const result = this.fleet.run(file, [...prefix, ...args], { cwd, env, ...options });
    this.runs.push({ args, cwd, copy: this.copy(copy).name, ...result });
    return result;
  }

  commandLine({ copy, npx } = {}) {
    const chosen = this.copy(copy);
    if (npx && !/^[a-z]+$/.test(npx)) assertVersion(npx);
    if (npx) return [chosen.node, chosen.npx, '-y', `${PACKAGE_NAME}@${npx}`];
    return WINDOWS ? [chosen.node, chosen.script] : [chosen.command];
  }

  /** Run a command as a person: a real terminal, keys, and a count of the questions. */
  terminal(args, { cwd = this.work, copy, npx, answers = [], otherwise, timeout = 60 } = {}) {
    if (WINDOWS) throw new Error('The fleet terminal needs macOS or Linux.');
    const specification = path.join(this.fleet.root, 'tmp', `terminal-${this.name}.json`);
    const place = assertFolder(this.fleet.root, cwd);
    this.fleet.assertGitNearby(place, this.env);
    writeFile(this.fleet.root, specification, JSON.stringify({ command: [...this.commandLine({ copy, npx }), ...args], cwd: place, answers, otherwise, timeout }));
    const result = this.fleet.run('/usr/bin/env', ['python3', TERMINAL, specification], { cwd, env: this.env, timeout: (timeout + 30) * 1000 });
    const answer = JSON.parse(result.stdout);
    this.runs.push({ args, cwd, copy: this.copy(copy).name, terminal: answer });
    return answer;
  }

  json(args, options = {}) {
    const result = this.makeDocs(args, { check: false, ...options });
    const text = [result.stdout, result.stderr].find(stream => stream.includes('{')) ?? '';
    try { return { exitCode: result.status, value: JSON.parse(text.slice(text.indexOf('{'))) }; } catch { return { exitCode: result.status, value: null, text: result.stdout + result.stderr }; }
  }

  project(name) {
    return path.join(this.work, ...name.split('/').map(part => assertName(part, 'project')));
  }

  /** Git always gets a full path that was checked. It never uses the current folder. */
  git(project, ...args) {
    return this.fleet.runGit(this.project(project), args, { env: this.env }).stdout.trim();
  }

  tryGit(project, ...args) {
    return this.fleet.runGit(this.project(project), args, { env: this.env, check: false });
  }

  gitWithInput(project, input, ...args) {
    return this.fleet.runGit(this.project(project), args, { env: this.env, input });
  }

  initGit(project) {
    this.fleet.makeRepository(this.project(project), { env: this.env });
  }

  clone(remote, project) {
    this.fleet.makeRepository(this.project(project), { from: this.fleet.remote(remote), env: this.env });
  }

  write(project, file, text) {
    writeFile(this.fleet.root, path.join(this.project(project), ...assertFileName(file).split('/')), text);
  }

  removeFile(project, file) {
    removePlace(this.fleet.root, path.join(this.project(project), ...assertFileName(file).split('/')));
  }

  removeProject(project) {
    removePlace(this.fleet.root, this.project(project));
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
    const database = new DatabaseSync(assertDatabase(this.fleet.root, file), { readOnly: true });
    try {
      const tables = new Set(database.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(row => row.name));
      const all = (table, columns, rest = '') => (tables.has(table) ? database.prepare(`SELECT ${columns} FROM ${table} ${rest}`).all().map(row => ({ ...row })) : []);
      return {
        schema: Number(database.prepare('PRAGMA user_version').get().user_version),
        checkouts: all('installation_checkouts', 'checkout_id, project_id, root_path'),
        ledgers: all('installation_ledgers', 'checkout_id, manifest_json').map(row => ({ checkoutId: row.checkout_id, manifest: JSON.parse(row.manifest_json) })),
        operations: all('installation_operations', 'operation, status, checkout_id'),
        locks: all('installation_locks', 'root_path, pid, hostname'),
        tools: all('tool_operations', 'operation, status, pid, hostname, metadata_json'),
        claims: all('work_claims', 'project_id, claimant, expires_at'),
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
    const database = new DatabaseSync(assertDatabase(this.fleet.root, path.join(this.store, 'store.db')));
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
