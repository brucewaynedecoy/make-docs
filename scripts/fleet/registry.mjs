// A small npm server for one package. It runs in its own process, because the fleet waits for
// each command. It serves Make Docs from files. It sends a request for any other package on to
// the public registry, so npm gets the real dependencies. It has no npm dependency.
import { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendFile, writeFile } from './guard.mjs';
import { PACKAGE_NAME } from './packages.mjs';

/**
 * The state file is read again for each request, so a test can change `latest` or the mode.
 * Modes: "online"; "no-make-docs" gives an error 503 for Make Docs only.
 */
export function createRegistryServer({ readState, log = () => {} }) {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const name = decodeURIComponent(url.pathname);
    log({ method: request.method, path: name, agent: request.headers['user-agent'] ?? null });
    const json = (status, value) => {
      response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-cache, no-store' });
      response.end(request.method === 'HEAD' ? undefined : JSON.stringify(value));
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { error: 'This server only reads.' });
    const state = readState();
    const own = `/${PACKAGE_NAME}`;
    if (name === `/-/package/${PACKAGE_NAME}/dist-tags` && state.mode !== 'no-make-docs') return json(200, state.tags);
    if (name !== own && !name.startsWith(`${own}/`)) {
      if (name.startsWith('/-/')) return json(404, { error: 'Not served.' });
      response.writeHead(302, { location: `https://registry.npmjs.org${url.pathname}${url.search}`, 'cache-control': 'no-cache' });
      return response.end();
    }
    if (state.mode === 'no-make-docs') return json(503, { error: 'The fleet turned this package off.' });
    const base = `http://127.0.0.1:${server.address().port}`;
    const versions = Object.fromEntries(state.packages.map(entry => [entry.version, {
      ...entry.manifest, _id: `${PACKAGE_NAME}@${entry.version}`,
      ...(entry.deprecated ? { deprecated: entry.deprecated } : {}),
      dist: { integrity: entry.integrity, shasum: entry.shasum, tarball: `${base}${own}/-/make-docs-${entry.version}.tgz` },
    }]));
    if (name === own) return json(200, { _id: PACKAGE_NAME, name: PACKAGE_NAME, 'dist-tags': state.tags, versions, time: Object.fromEntries(state.packages.map(entry => [entry.version, entry.time])) });
    const tarball = new RegExp(`^${own}/-/make-docs-(.+)\\.tgz$`).exec(name)?.[1];
    const packed = state.packages.find(entry => entry.version === tarball);
    if (packed) {
      const bytes = readFileSync(packed.file);
      response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': bytes.length });
      return response.end(request.method === 'HEAD' ? undefined : bytes);
    }
    const wanted = name.slice(own.length + 1);
    const version = versions[state.tags[wanted] ?? wanted];
    return version ? json(200, version) : json(404, { error: 'No such version.' });
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [root, stateFile, portFile, logFile] = process.argv.slice(2);
  const server = createRegistryServer({
    readState: () => JSON.parse(readFileSync(stateFile, 'utf8')),
    log: entry => appendFile(root, logFile, `${JSON.stringify(entry)}\n`),
  });
  server.listen(0, '127.0.0.1', () => writeFile(root, portFile, String(server.address().port)));
  // The fleet holds the other end of stdin. The server ends when the fleet ends.
  process.stdin.resume();
  process.stdin.on('end', () => process.exit(0));
}
