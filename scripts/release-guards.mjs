import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const pattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
function version(value) {
  const match = pattern.exec(value);
  if (!match) throw new Error(`Invalid semantic version: ${value}`);
  return { numbers: match.slice(1, 4).map(BigInt), pre: match[4]?.split('.') };
}
function compare(a, b) {
  const x = version(a), y = version(b);
  for (let i = 0; i < 3; i++) if (x.numbers[i] !== y.numbers[i]) return x.numbers[i] > y.numbers[i] ? 1 : -1;
  if (!x.pre || !y.pre) return x.pre ? -1 : y.pre ? 1 : 0;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i];
    if (p === q) continue;
    if (p === undefined || q === undefined) return p === undefined ? -1 : 1;
    const pn = /^\d+$/.test(p), qn = /^\d+$/.test(q);
    if (pn && qn) return BigInt(p) > BigInt(q) ? 1 : -1;
    if (pn !== qn) return pn ? -1 : 1;
    return p > q ? 1 : -1;
  }
  return 0;
}

export async function guard(env = process.env, { cwd = process.cwd(), fetcher = fetch, gitEnv = process.env } = {}) {
  const git = (...args) => execFileSync('git', args, { cwd, env: gitEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const resolve = ref => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim();
  const head = resolve(env.HEAD_REF || 'HEAD');
  const pkg = JSON.parse(git('show', `${head}:packages/cli/package.json`));
  version(pkg.version);
  if (pkg.name !== '@brucewaynedecoy/make-docs') throw new Error('Unexpected package name');
  const registry = `https://registry.npmjs.org/${encodeURIComponent(pkg.name)}`;
  async function lookup(url, label, validate) {
    try {
      const headers = { Accept: 'application/json' };
      if (new URL(url).origin === 'https://api.github.com' && env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
      const response = await fetcher(url, { signal: AbortSignal.timeout(15000), headers });
      if (response.status === 404) return null;
      if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!validate(data)) throw new Error('unreadable answer');
      return data;
    } catch (error) { throw new Error(`${label} lookup failed: ${error.message}. Rerun the check.`); }
  }
  const publishedCache = new Map();
  async function published(v) {
    if (!publishedCache.has(v)) publishedCache.set(v, (async () => {
      const npm = await lookup(`${registry}/${encodeURIComponent(v)}`, `npm v${v}`, data => data?.version === v);
      if (npm) return true;
      const repository = env.GITHUB_REPOSITORY;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repository || '')) throw new Error('GitHub repository lookup failed: invalid repository. Rerun the check.');
      const release = await lookup(`https://api.github.com/repos/${repository}/releases/tags/v${encodeURIComponent(v)}`, `GitHub Release v${v}`, data => typeof data?.draft === 'boolean' && data.tag_name === `v${v}`);
      return release !== null && !release.draft;
    })());
    return publishedCache.get(v);
  }
  if (env.GUARD_MODE === 'publish') {
    if (version(pkg.version).pre) return { ok: true, compare: false, distTag: 'next' };
    const data = await lookup(registry, 'Current npm latest (no package was staged)', data => data && typeof data === 'object' && data['dist-tags'] && typeof data['dist-tags'] === 'object');
    const latest = data?.['dist-tags']?.latest;
    if (latest !== undefined) {
      if (typeof latest !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(latest)) throw new Error(`Current latest ${JSON.stringify(latest)} is not a stable version. No package was staged.`);
      if (compare(pkg.version, latest) < 0) throw new Error(`v${pkg.version} is lower than the current latest v${latest}. Publishing it with the latest tag would move latest backward. No package was staged.`);
    }
    return { ok: true, compare: false, distTag: 'latest' };
  }
  let shouldCompare = env.EVENT_TYPE === 'workflow_dispatch' && env.CHECK_RELEASE_DIGEST === 'true';
  if (env.EVENT_TYPE === 'pull_request') {
    if (!env.BASE_REF) throw new Error('BASE_REF is required');
    const base = resolve(env.BASE_REF);
    const mergeBase = git('merge-base', base, head).trim();
    const baseVersion = JSON.parse(git('show', `${mergeBase}:packages/cli/package.json`)).version;
    const branch = env.BRANCH_NAME || '';
    const release = branch.startsWith('release/v');
    if (release) {
      const declared = branch.slice('release/v'.length);
      try { version(declared); } catch { throw new Error(`Branch ${branch} does not name a valid version. Use release/v<package version>.`); }
      if (declared !== pkg.version) throw new Error(`Release branch v${declared} differs from package v${pkg.version}.`);
      if (compare(pkg.version, baseVersion) < 0) throw new Error(`Release v${pkg.version} must be greater than or equal to base v${baseVersion}.`);
    } else if (baseVersion !== pkg.version) throw new Error('Only a release pull request changes the package version. Use a branch named release/v<version>.');
    const changes = git('diff', '--name-status', '-z', '--find-renames', `${base}...${head}`, '--', '.github/release-candidates/').split('\0');
    const files = [];
    for (let i = 0; i < changes.length && changes[i];) {
      const status = changes[i++];
      files.push({ path: changes[i++], deleted: status[0] === 'D' || status[0] === 'R' });
      if (status[0] === 'R' || status[0] === 'C') files.push({ path: changes[i++], deleted: false });
    }
    for (const file of files) {
      const match = /^\.github\/release-candidates\/v(.+)\.sha256$/.exec(file.path);
      if (!match) throw new Error(`Invalid digest file: ${file.path}`);
      const v = match[1]; version(v);
      if (await published(v)) throw new Error(`v${v} is published. Its digest file ${file.path} cannot change.`);
      if (!release || v !== pkg.version || file.deleted) throw new Error(`Only the release pull request for v${v} can add or replace digest file ${file.path}. Use release/v${v}.`);
    }
    if (release && await published(pkg.version)) throw new Error(`v${pkg.version} is published. Its digest file .github/release-candidates/v${pkg.version}.sha256 cannot change.`);
    shouldCompare = release;
  }
  let actual;
  if (env.TARBALL) actual = createHash('sha256').update(readFileSync(env.TARBALL)).digest('hex');
  if (shouldCompare && env.GUARD_MODE !== 'decision') {
    const file = `.github/release-candidates/v${pkg.version}.sha256`;
    let expected;
    try { expected = git('show', `${head}:${file}`); } catch { throw new Error(`The reviewed candidate digest ${file} for v${pkg.version} is missing or invalid.`); }
    if (!/^[a-f0-9]{64}\n?$/.test(expected)) throw new Error(`The reviewed candidate digest ${file} for v${pkg.version} is missing or invalid.`);
    if (!actual) throw new Error('TARBALL is required to compare the candidate digest');
    if (actual !== expected.trim()) throw new Error('The package candidate differs from the reviewed digest.');
  }
  return { ok: true, compare: shouldCompare, digest: actual, message: shouldCompare ? (env.GUARD_MODE === 'decision' ? 'Release candidate digest comparison required.' : 'Reviewed candidate digest matches.') : 'This is not a release pull request. The digest is not compared.' };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await guard();
    console.log(JSON.stringify(result));
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `release=${result.compare}\n`);
  } catch (error) { console.log(JSON.stringify({ ok: false, message: error.message })); process.exitCode = 1; }
}
