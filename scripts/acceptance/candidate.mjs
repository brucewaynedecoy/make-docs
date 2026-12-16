// Pack exactly HEAD. The checkout supplies bytes to git archive and is never a build folder.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Fleet } from '../fleet/fleet.mjs';
import { assertFolder, assertInside, makeFolder, setMode, writeFile } from '../fleet/guard.mjs';
import { describeTarball } from '../fleet/packages.mjs';

export function save(root, name, value) {
  writeFile(root, path.join(root, 'evidence', name), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
}

export function pack() {
  const requested = path.join(os.tmpdir(), `make-docs-fleet-acceptance-${Date.now()}-${process.pid}`);
  assert(!existsSync(requested), 'Use a fresh fleet.');
  const build = new Fleet({ root: requested, offline: true });
  const { root } = build;
  console.log('Evidence', path.join(root, 'evidence'));
  const cwd = makeFolder(root, path.join(root, 'source'));
  const env = build.baseEnvironment(path.join(root, 'home'), [path.join(root, 'tools')]);
  const repo = path.resolve(import.meta.dirname, '../..');
  const git = (...args) => execFileSync(build.git, ['-C', repo, ...args], {
    cwd: assertFolder(root, cwd), env, maxBuffer: 128 * 1024 * 1024,
  });
  const commit = git('rev-parse', 'HEAD').toString().trim();
  // Shards and release checks can consume the exact same reviewed bytes.
  if (process.env.MAKE_DOCS_FLEET_CANDIDATE) {
    const candidate = path.resolve(process.env.MAKE_DOCS_FLEET_CANDIDATE);
    const sha256 = createHash('sha256').update(readFileSync(candidate)).digest('hex');
    assert.equal(sha256, process.env.MAKE_DOCS_FLEET_SHA256, 'Set MAKE_DOCS_FLEET_SHA256 to the reviewed SHA-256');
    const { version, integrity } = describeTarball(candidate);
    const metadata = { root, runnerCommit: commit, candidate, sha256, version, integrity, node: process.version, platform: process.platform };
    save(root, 'candidate.json', metadata);
    return metadata;
  }
  assert.notEqual(process.platform, 'win32', 'Use MAKE_DOCS_FLEET_CANDIDATE and MAKE_DOCS_FLEET_SHA256 on Windows');
  const input = git('archive', commit, 'package.json', 'package-lock.json', 'tsconfig.base.json', 'packages', 'scripts');
  build.run('tar', ['-xf', '-'], { cwd, env, input });
  const cli = assertFolder(root, path.join(cwd, 'packages/cli'));
  const manifest = assertInside(root, path.join(cli, 'package.json'));
  const pkg = JSON.parse(readFileSync(manifest));
  const [major, minor, patch] = pkg.version.split('.').map(Number);
  const version = `${major}.${minor}.${patch + 1}`;
  const npm = (...args) => build.run(build.npm.file, [...build.npm.args, ...args], { cwd, env }).stdout;
  // npm run build needs npm itself on PATH.
  const tools = makeFolder(root, path.join(root, 'build-bin'));
  writeFile(root, path.join(tools, 'npm'), '#!/bin/sh\nset -eu\nexec node "$NPM_CLI" "$@"\n');
  setMode(root, path.join(tools, 'npm'), 0o755);
  env.NPM_CLI = build.npm.args[0];
  env.PATH = tools + path.delimiter + env.PATH;
  npm('ci', '--ignore-scripts', '--registry=https://registry.npmjs.org/');
  writeFile(root, manifest, JSON.stringify({ ...pkg, version }, null, 2) + '\n');
  const dest = makeFolder(root, path.join(root, 'evidence'));
  npm('pack', '-w', 'packages/cli', '--pack-destination', dest);
  const [filename] = readdirSync(dest).filter(name => name.endsWith('.tgz'));
  const candidate = assertInside(root, path.join(dest, filename));
  const packed = describeTarball(candidate);
  assert.equal(packed.version, version);
  const sha256 = createHash('sha256').update(readFileSync(candidate)).digest('hex');
  const metadata = { root, commit, version, sha256, candidate, integrity: packed.integrity, node: process.version, platform: process.platform };
  save(root, 'candidate.json', metadata);
  console.log(commit, version, sha256);
  return metadata;
}
