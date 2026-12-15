// Folder safety for the W38 fleet. `assertInside` is the one check. Every write, every removal,
// and the work folder of every command go through it right before they happen.
// A fleet works only inside its own folder in the system temporary folder. It never uses the
// real home, the real Store, or a repository of the person.
import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, linkSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const FLEET_MARKER = '.make-docs-fleet.json';
const FLEET_NAME = /^make-docs-fleet(?:-[a-z0-9][a-z0-9-]*)?$/;
const entry = target => lstatSync(target, { throwIfNoEntry: false });

/** Resolve a path through its deepest existing parent, so a link cannot hide the real place. */
export function realPlace(target) {
  let existing = path.resolve(target);
  const missing = [];
  while (!entry(existing)) {
    const parent = path.dirname(existing);
    if (parent === existing) break;
    missing.unshift(path.basename(existing));
    existing = parent;
  }
  // A dangling link throws here. That is the safe result.
  return path.join(realpathSync.native(existing), ...missing);
}

export function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/** One part of a path: a computer, a copy, a remote, or one level of a project name. */
export function assertName(value, label = 'name') {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/.test(value)) throw new Error(`The ${label} is not a simple name: ${JSON.stringify(value)}`);
  return value;
}

/** A file path in a project. A part can start with one dot, but it is never "..", and never ".git". */
export function assertFileName(value) {
  for (const part of typeof value === 'string' ? value.split('/') : ['']) {
    if (part.toLowerCase() === '.git') throw new Error(`Only Git writes in a .git folder: ${value}`);
    assertName(part.replace(/^\./, ''), 'file name');
  }
  return value;
}

/** A full version number, such as 2.2.1 or 2.2.2-rc.1. */
export function assertVersion(value) {
  if (typeof value !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(value)) throw new Error(`Not a version number: ${JSON.stringify(value)}`);
  return value;
}

function temporaryFolders() {
  const candidates = [os.tmpdir(), ...(process.platform === 'win32' ? [] : ['/tmp', '/private/tmp', '/private/var/folders'])];
  return [...new Set(candidates.filter(folder => existsSync(folder)).map(folder => realpathSync.native(folder)))];
}

/** The folder must be real, not a link, and its own marker must name it. */
function assertOwnRoot(root) {
  if (typeof root !== 'string' || !path.isAbsolute(root)) throw new Error('A fleet needs an absolute folder path. An empty path stops here.');
  if (!FLEET_NAME.test(path.basename(root))) throw new Error(`Only a fleet folder can be used. Wrong folder: ${root}`);
  const folder = entry(root);
  if (!folder) throw new Error(`The fleet folder is missing: ${root}`);
  if (folder.isSymbolicLink()) throw new Error(`The fleet folder is a link: ${root}`);
  if (!folder.isDirectory() || realpathSync.native(root) !== root) throw new Error(`The fleet folder is not at its real path: ${root}`);
  const marker = path.join(root, FLEET_MARKER);
  if (!entry(marker)?.isFile()) throw new Error(`Only a fleet folder can be used. No fleet marker in ${root}.`);
  const saved = JSON.parse(readFileSync(marker, 'utf8'));
  if (saved.schemaVersion !== 1 || saved.root !== root) throw new Error(`This fleet was made for another folder. Wrong folder: ${root}`);
}

/** Open or make a fleet folder. Refuse every folder that a fleet did not make. */
export function openFleetRoot(requested) {
  if (typeof requested !== 'string' || !path.isAbsolute(requested)) throw new Error('A fleet needs an absolute folder path. An empty path stops here.');
  if (requested.split(/[\\/]/).includes('..')) throw new Error(`A fleet folder path has no "..". Wrong folder: ${requested}`);
  if (!FLEET_NAME.test(path.basename(requested))) throw new Error(`A fleet folder name starts with "make-docs-fleet". Wrong folder: ${requested}`);
  if (entry(requested)?.isSymbolicLink()) throw new Error(`The fleet folder is a link: ${requested}`);
  // The system temporary folder itself can have a link above it, such as /tmp on macOS.
  const root = realPlace(requested);
  if (!temporaryFolders().some(folder => isInside(folder, root))) throw new Error(`A fleet works only in the system temporary folder. Wrong folder: ${root}`);
  for (let folder = root; folder !== path.dirname(folder); folder = path.dirname(folder)) {
    if (entry(path.join(folder, '.git'))) throw new Error(`A fleet never works inside a Git repository. Wrong folder: ${root}`);
  }
  const marker = path.join(root, FLEET_MARKER);
  if (entry(root) && !entry(marker) && readdirSync(root).length > 0) throw new Error(`This folder has files that no fleet made. Wrong folder: ${root}`);
  if (!entry(marker)) {
    mkdirSync(root, { recursive: true });
    writeFileSync(marker, `${JSON.stringify({ schemaVersion: 1, root })}\n`, { flag: 'wx' });
  }
  assertOwnRoot(root);
  return root;
}

/**
 * The one folder check. It reads the disk on each call, so call it right before the use. It
 * stops when the root is not the fleet's own real folder, when the path leaves the root, or when
 * any part of the path is a link. `link: true` permits a link as the last part, for a removal
 * of the link itself.
 */
export function assertInside(root, target, label = 'folder', { link = false } = {}) {
  if (typeof target !== 'string' || target === '') throw new Error(`The ${label} is empty. An empty MAKE_DOCS_HOME means the real Store.`);
  if (!path.isAbsolute(target)) throw new Error(`The ${label} is not a full path: ${target}`);
  if (target.split(/[\\/]/).includes('..')) throw new Error(`The ${label} has "..": ${target}`);
  assertOwnRoot(root);
  const place = path.resolve(target);
  if (!isInside(root, place)) throw new Error(`The ${label} is outside the fleet. Wrong folder: ${place}`);
  const parts = path.relative(root, place).split(path.sep);
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const found = entry(current);
    if (!found) break;
    const last = index === parts.length - 1;
    if (found.isSymbolicLink() && !(last && link)) throw new Error(`The ${label} goes through a link and can be outside the fleet: ${current}`);
    if (!last && !found.isDirectory()) throw new Error(`The ${label} goes through a file: ${current}`);
  }
  // The walk found no link. This second proof uses the real path that the system gives.
  if (!isInside(root, link ? path.join(realPlace(path.dirname(place)), path.basename(place)) : realPlace(place))) throw new Error(`The ${label} is outside the fleet. Wrong folder: ${place}`);
  return place;
}

/** A folder that a command uses must exist. */
export function assertFolder(root, target, label = 'work folder') {
  const place = assertInside(root, target, label);
  if (!entry(place)?.isDirectory()) throw new Error(`The ${label} is missing: ${place}`);
  return place;
}

/** A second name of the same file can be outside the fleet, so such a file is not changed. */
function assertFile(root, target, label = 'file') {
  const place = assertInside(root, target, label);
  const found = entry(place);
  if (found && !found.isFile()) throw new Error(`The ${label} is not a file: ${place}`);
  if (found && found.nlink > 1) throw new Error(`The ${label} has a second name that can be outside the fleet: ${place}`);
  return place;
}

function assertNew(root, target, label) {
  const place = assertInside(root, target, label);
  if (entry(place)) throw new Error(`The ${label} exists: ${place}`);
  return place;
}

// The only functions of the fleet that change a file or a folder.
export const makeFolder = (root, target) => { mkdirSync(assertInside(root, target), { recursive: true }); return target; };
export const writeFile = (root, target, text) => { makeFolder(root, path.dirname(target)); writeFileSync(assertFile(root, target), text); };
export const appendFile = (root, target, text) => appendFileSync(assertFile(root, target), text);
export const copyFile = (root, from, to, mode) => copyFileSync(from, assertNew(root, to, 'copy'), mode);
export const copyFolder = (root, from, to, options) => cpSync(from, assertNew(root, to, 'copy'), { ...options, recursive: true });
export const linkFile = (root, from, to) => linkSync(assertInside(root, from, 'file'), assertNew(root, to, 'file'));
export const moveFile = (root, from, to) => renameSync(assertInside(root, from, 'file'), assertFile(root, to));
export const setMode = (root, target, mode) => chmodSync(assertInside(root, target), mode);
/** A removal never follows a link. It removes the link itself. */
export const removePlace = (root, target) => rmSync(assertInside(root, target, 'folder', { link: true }), { recursive: true, force: true });
/** `system: true` is only for the links to the commands of the system. No write goes through a link. */
export function makeLink(root, destination, place, { type, system = false } = {}) {
  const link = assertNew(root, place, 'link');
  if (!system && !isInside(root, path.resolve(path.dirname(link), destination))) throw new Error(`The link goes outside the fleet: ${destination}`);
  symlinkSync(destination, link, type);
}

/** A database for a write. SQLite also writes the files next to it. */
export function assertDatabase(root, file) {
  const place = assertFile(root, file, 'Store');
  if (!entry(place)) throw new Error(`The Store is missing: ${place}`);
  for (const suffix of ['-wal', '-shm', '-journal']) assertFile(root, `${place}${suffix}`, 'Store');
  return place;
}

const HOME_KEYS = ['HOME', 'USERPROFILE', 'MAKE_DOCS_HOME', 'CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'COPILOT_HOME', 'XDG_CONFIG_HOME', 'NPM_CONFIG_USERCONFIG', 'NPM_CONFIG_CACHE', 'GIT_CONFIG_GLOBAL', 'TMPDIR', 'TMP', 'TEMP', ...(process.platform === 'win32' ? ['APPDATA', 'LOCALAPPDATA'] : [])];
const GIT_KEYS = new Set(['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', 'GIT_TERMINAL_PROMPT', 'GIT_CEILING_DIRECTORIES']);

/** Every command needs each of these folders, and each one must be inside the fleet. */
export function assertSafeEnvironment(root, env) {
  for (const key of HOME_KEYS) assertInside(root, env?.[key] ?? '', key);
  for (const key of Object.keys(env)) {
    if (/^npm_config_/i.test(key) && !HOME_KEYS.includes(key)) throw new Error(`${key} hides which copy npm changes.`);
    if (/^GIT_/i.test(key) && !GIT_KEYS.has(key)) throw new Error(`${key} can point Git at another repository.`);
  }
}

/** Git follows a link at each level, for example in `refs/heads`. So no level can have one. */
function assertNoLinks(folder) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const place = path.join(folder, item.name);
    if (item.isSymbolicLink()) throw new Error(`The real Git folder has a link: ${place}`);
    if (item.isDirectory()) assertNoLinks(place);
  }
}

/**
 * The real Git folders of a checkout. `ask` runs one read-only Git command in the folder. A
 * `.git` file, a config value, or a link can send a Git write to another repository.
 */
export function assertGitFolders(root, folder, ask, { bare = false } = {}) {
  const place = assertFolder(root, folder, 'Git folder');
  if (!bare) {
    assertInside(root, path.join(place, '.git'), 'Git folder');
    if (!entry(path.join(place, '.git'))) throw new Error(`Not the root of a Git checkout: ${place}`);
  }
  const answer = (...args) => ask(args).split(/\r?\n/).filter(Boolean);
  const folders = answer('rev-parse', '--path-format=absolute', '--absolute-git-dir', '--git-common-dir');
  if (folders.length !== 2) throw new Error(`Git did not name its folders: ${place}`);
  for (const name of new Set(folders)) {
    const real = assertFolder(root, path.resolve(name), 'real Git folder');
    assertNoLinks(real);
  }
  if (!bare) {
    const [top] = answer('rev-parse', '--path-format=absolute', '--show-toplevel');
    if (path.resolve(top ?? '') !== place) throw new Error(`Git writes the files of another folder, outside the fleet or the project: ${top}`);
  }
  return place;
}

export function removeFleetRoot(requested) {
  if (typeof requested !== 'string' || !path.isAbsolute(requested) || requested.split(/[\\/]/).includes('..')) throw new Error(`A fleet needs an absolute folder path. Wrong folder: ${requested}`);
  if (entry(requested)?.isSymbolicLink()) throw new Error(`The fleet folder is a link: ${requested}`);
  const root = realPlace(requested);
  assertOwnRoot(root);
  // A state can hold a folder with no write access. Open it first, and never follow a link.
  const open = folder => {
    if (folder !== root && (lstatSync(folder).mode & 0o700) !== 0o700) setMode(root, folder, 0o755);
    for (const item of readdirSync(folder, { withFileTypes: true })) if (item.isDirectory()) open(path.join(folder, item.name));
  };
  open(root);
  // The marker goes last, so a removal that stops can run again.
  for (const name of readdirSync(root)) if (name !== FLEET_MARKER) rmSync(assertInside(root, path.join(root, name), 'folder', { link: true }), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assertOwnRoot(root);
  rmSync(root, { recursive: true, force: true });
}
