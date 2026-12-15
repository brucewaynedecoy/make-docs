// The real published Make Docs packages, with the integrity that npm recorded for each one.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { assertInside } from './guard.mjs';

export const PACKAGE_NAME = '@brucewaynedecoy/make-docs';
export const PUBLISHED = {
  '2.0.9': { time: '2026-11-21T22:59:23.284Z', integrity: 'sha512-GBDfC6kCfR3kEP7GHe5SBODLIi7ge93ABxQpOXbKtcK8RATQoN9uwf4cTOy8BySb8THUHG0YvN7dnT+G7N9O1A==' },
  '2.1.1': { time: '2026-12-08T04:26:15.108Z', integrity: 'sha512-EsozNnzaKVDQF0n1XpSi3FMeVZpR7xMgYAmAZpGqxAc3wWCSfLu83UVOncnv32Dz9IGRY86hTs+itaTE/iNhvA==' },
  '2.1.2': { time: '2026-12-14T06:10:17.433Z', integrity: 'sha512-aBD+P2Jqt3LbACVALMKXTkxXAwrHKvzRdIkart5tKCEuyZwvIfW0W4oq5lm6rpedHMAkr9VzX++x70RDR46Jpw==' },
  '2.2.0': { time: '2026-12-15T18:29:18.192Z', integrity: 'sha512-jVhiVxghmPQj7HZ3CeJQEUMZzwQ9TFjtEqooIal72jWd7PFLVEJE5sFai9DsqxJE94BCfPTxQDqwozHI8qFy6g==' },
  '2.2.1': { time: '2026-12-15T19:12:02.657Z', integrity: 'sha512-nZSPaUjlyM9x7rWHRFGNpr/gYlvjmQa9U9UhNt7dl7pUCkffsI7LQ+KgM+4bvPFUp6iddvRdmW9D39T5gLf9pQ==' },
};

const digest = (algorithm, bytes, encoding) => createHash(algorithm).update(bytes).digest(encoding);

/** Read package.json from npm's tar.gz without another tool. */
export function readPackedManifest(bytes) {
  const tar = gunzipSync(bytes);
  for (let offset = 0; offset + 512 <= tar.length;) {
    const name = tar.toString('utf8', offset, offset + 100).replace(/\0.*$/s, '');
    if (!name) break;
    const size = Number.parseInt(tar.toString('utf8', offset + 124, offset + 136).replace(/\0.*$/s, '').trim() || '0', 8);
    if (name === 'package/package.json') return JSON.parse(tar.toString('utf8', offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error('The package has no package.json.');
}

/** Describe one tarball for the local npm server. */
export function describeTarball(file, expectedIntegrity) {
  const bytes = readFileSync(file);
  const integrity = `sha512-${digest('sha512', bytes, 'base64')}`;
  if (expectedIntegrity && integrity !== expectedIntegrity) throw new Error(`The bytes of ${path.basename(file)} are not the published bytes. Expected ${expectedIntegrity}, found ${integrity}.`);
  const manifest = readPackedManifest(bytes);
  if (manifest.name !== PACKAGE_NAME) throw new Error(`Wrong package: ${manifest.name}`);
  return { file, version: manifest.version, manifest, integrity, shasum: digest('sha1', bytes, 'hex') };
}

/** Get each published package once from npm, and check its bytes on each use. */
export function publishedPackages({ root, npm, env, versions = Object.keys(PUBLISHED) }) {
  const folder = assertInside(root, path.join(root, 'packages'));
  mkdirSync(folder, { recursive: true });
  return versions.map(version => {
    const pin = PUBLISHED[version];
    if (!pin) throw new Error(`No pinned integrity for ${version}.`);
    const file = path.join(folder, `make-docs-${version}.tgz`);
    if (!existsSync(file)) {
      const incoming = path.join(folder, `incoming-${version}`);
      rmSync(incoming, { recursive: true, force: true });
      mkdirSync(incoming);
      // Only this step talks to the public registry for Make Docs itself.
      const result = spawnSync(npm.file, [...npm.args, 'pack', `${PACKAGE_NAME}@${version}`, '--ignore-scripts', '--registry=https://registry.npmjs.org/', '--pack-destination', incoming], { cwd: incoming, env, encoding: 'utf8', timeout: 180_000 });
      if (result.status !== 0) throw new Error(`npm could not get ${PACKAGE_NAME}@${version}: ${result.stderr || result.error}`);
      const [name] = readdirSync(incoming).filter(entry => entry.endsWith('.tgz'));
      describeTarball(path.join(incoming, name), pin.integrity);
      renameSync(path.join(incoming, name), file);
      rmSync(incoming, { recursive: true, force: true });
    }
    return { ...describeTarball(file, pin.integrity), time: pin.time };
  });
}
