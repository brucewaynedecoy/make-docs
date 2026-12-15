// Folder safety for the W38 fleet. Every write, command, and Git call goes through this file.
// A fleet works only inside its own folder in the system temporary folder. It never uses the
// real home, the real Store, or a repository of the person.
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const FLEET_MARKER = '.make-docs-fleet.json';
const FLEET_NAME = /^make-docs-fleet(?:-[a-z0-9][a-z0-9-]*)?$/;

/** Resolve a path through its deepest existing parent, so a link cannot hide the real place. */
export function realPlace(target) {
  let existing = path.resolve(target);
  const missing = [];
  while (!lstatSync(existing, { throwIfNoEntry: false })) {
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

function temporaryFolders() {
  const candidates = [os.tmpdir(), ...(process.platform === 'win32' ? [] : ['/tmp', '/private/tmp', '/private/var/folders'])];
  return [...new Set(candidates.filter(folder => existsSync(folder)).map(folder => realpathSync.native(folder)))];
}

/** Open or make a fleet folder. Refuse every folder that a fleet did not make. */
export function openFleetRoot(requested) {
  if (typeof requested !== 'string' || !path.isAbsolute(requested)) throw new Error('A fleet needs an absolute folder path. An empty path stops here.');
  if (!FLEET_NAME.test(path.basename(requested))) throw new Error(`A fleet folder name starts with "make-docs-fleet". Wrong folder: ${requested}`);
  const root = realPlace(requested);
  if (!temporaryFolders().some(folder => isInside(folder, root))) throw new Error(`A fleet works only in the system temporary folder. Wrong folder: ${root}`);
  for (let folder = root; folder !== path.dirname(folder); folder = path.dirname(folder)) {
    if (existsSync(path.join(folder, '.git'))) throw new Error(`A fleet never works inside a Git repository. Wrong folder: ${root}`);
  }
  const marker = path.join(root, FLEET_MARKER);
  if (existsSync(root)) {
    if (!existsSync(marker) && readdirSync(root).length > 0) throw new Error(`This folder has files that no fleet made. Wrong folder: ${root}`);
    if (existsSync(marker) && JSON.parse(readFileSync(marker, 'utf8')).root !== root) throw new Error(`This fleet was made for another folder. Wrong folder: ${root}`);
  }
  mkdirSync(root, { recursive: true });
  writeFileSync(marker, `${JSON.stringify({ schemaVersion: 1, root })}\n`);
  return root;
}

/** Return the real path, or stop when it is not inside the fleet. */
export function assertInside(root, target, label = 'folder') {
  if (typeof target !== 'string' || target === '') throw new Error(`The ${label} is empty. An empty MAKE_DOCS_HOME means the real Store.`);
  const real = realPlace(target);
  if (!existsSync(path.join(root, FLEET_MARKER))) throw new Error(`No fleet marker in ${root}.`);
  if (!isInside(root, real)) throw new Error(`The ${label} is outside the fleet. Wrong folder: ${real}`);
  return real;
}

const HOME_KEYS = ['HOME', 'USERPROFILE', 'MAKE_DOCS_HOME', 'CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'COPILOT_HOME', 'XDG_CONFIG_HOME', 'NPM_CONFIG_USERCONFIG', 'NPM_CONFIG_CACHE', 'GIT_CONFIG_GLOBAL', 'TMPDIR', 'TMP', 'TEMP'];

/** Every command needs each of these folders, and each one must be inside the fleet. */
export function assertSafeEnvironment(root, env) {
  for (const key of HOME_KEYS) assertInside(root, env[key] ?? '', key);
  for (const key of Object.keys(env)) {
    if (/^GIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$/.test(key)) throw new Error(`${key} can point Git at another repository.`);
    if (/^npm_config_prefix$/i.test(key)) throw new Error(`${key} hides which copy npm changes.`);
  }
}

export function removeFleetRoot(requested) {
  const root = realPlace(requested);
  if (!FLEET_NAME.test(path.basename(root)) || !existsSync(path.join(root, FLEET_MARKER))) throw new Error(`Only a fleet folder can be removed. Wrong folder: ${root}`);
  if (JSON.parse(readFileSync(path.join(root, FLEET_MARKER), 'utf8')).root !== root) throw new Error(`This fleet was made for another folder. Wrong folder: ${root}`);
  // A state can hold a folder with no write access. Open it first, and never follow a link.
  const open = folder => {
    chmodSync(folder, 0o755);
    for (const entry of readdirSync(folder, { withFileTypes: true })) if (entry.isDirectory()) open(path.join(folder, entry.name));
  };
  open(root);
  // The marker goes last, so a removal that stops can run again.
  for (const name of readdirSync(root)) if (name !== FLEET_MARKER) rmSync(path.join(root, name), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  rmSync(root, { recursive: true, force: true });
}
