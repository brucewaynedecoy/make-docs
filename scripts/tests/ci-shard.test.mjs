import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';
import { computeShards, discoverFullSuiteFiles, isDirectExecution, loadShardConfig, selectShard } from '../ci-shard.mjs';

const cwd = path.resolve(import.meta.dirname, '../..');
const cliRoot = path.join(cwd, 'packages/cli');
const config = loadShardConfig();
const full = globSync('tests/**/*.test.ts', { cwd: cliRoot }).map(file => file.split(path.sep).join('/')).sort();
const safety = config.platformSafetyFiles;

test('only direct and symlinked shard entrypoints execute the CLI', t => {
  const scripts = path.join(cwd, 'scripts');
  const temp = mkdtempSync(path.join(tmpdir(), 'ci-shard-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const alias = path.join(temp, 'alias');
  symlinkSync(scripts, alias, process.platform === 'win32' ? 'junction' : 'dir');

  assert.equal(isDirectExecution(path.join(scripts, 'ci-shard.mjs')), true);
  assert.equal(isDirectExecution(path.join(alias, 'ci-shard.mjs')), true);
  assert.equal(isDirectExecution(process.argv[1]), false);
  assert.equal(isDirectExecution(), false);
  assert.equal(isDirectExecution(path.join(temp, 'missing.mjs')), false);
});

test('full discovery includes every CLI test in POSIX order', () => {
  assert.deepEqual(discoverFullSuiteFiles(), full);
});

test('all 39 distinct safety files are discovered in the Linux full suite', () => {
  const discovered = new Set(discoverFullSuiteFiles());
  assert.equal(safety.length, 39);
  assert.ok(safety.includes("tests/shell-command-argv.test.ts"));
  assert.equal(new Set(safety).size, safety.length);
  for (const file of safety) assert.ok(discovered.has(file), file);
});

test('every projection and hook split stays in the weighted safety matrix', () => {
  const families = ['p4-projection-lifecycle', 'w35-r0-p5-hook-wait-limit', 'w35-r0-p5-hook-background'];
  for (const family of families) {
    const parts = full.filter(file => file.startsWith(`tests/${family}`));
    assert.ok(parts.length >= 2, family);
    for (const file of parts) {
      assert.ok(safety.includes(file), file);
      for (const platform of ['linux', 'macos', 'windows']) {
        assert.ok(config.weights[platform][file] > 0, `${platform} ${file}`);
      }
    }
  }
});

test('both workflows run all four Linux shards with three workers', () => {
  for (const [name, job] of [['platform-safety', 'full-suite'], ['publish-npm', 'test-cli']]) {
    const workflow = parse(readFileSync(path.join(cwd, `.github/workflows/${name}.yml`), 'utf8'));
    const suite = workflow.jobs[job];
    assert.equal(suite['runs-on'], 'ubuntu-latest');
    assert.deepEqual(suite.strategy.matrix.shard, [1, 2, 3, 4]);
    const step = suite.steps.find(step => step.run?.includes('scripts/ci-shard.mjs'));
    assert.equal(step.run, 'node scripts/ci-shard.mjs --suite full --platform linux ' +
      '--shard ${{ matrix.shard }} --total 4 --run -- --testTimeout=120000 --maxWorkers=3');
  }
});

test('only comparison certifies the source matrix after source and installed jobs succeed', () => {
  const { jobs } = parse(readFileSync(path.join(cwd, '.github/workflows/platform-safety.yml'), 'utf8'));
  const verify = jobs['installed-package'].steps.find(step => step.run?.includes('w22-p6-package-proof.mjs verify'));
  assert.match(verify.run, /--source-matrix deferred/);
  const comparison = jobs['compare-installed-package'];
  assert.deepEqual(comparison.needs, ['platform-contract', 'full-suite', 'installed-package']);
  const [gate, ...steps] = comparison.steps;
  for (const result of ['PLATFORM_RESULT', 'FULL_SUITE_RESULT', 'INSTALLED_RESULT']) {
    assert.ok(gate.run.includes('test "${' + result + '}" = success'));
  }
  const compare = steps.find(step => step.run?.includes('w22-p6-package-proof.mjs compare'));
  assert.match(compare.run, /--source-matrix passed/);
});

test('dispatch runs Track A in the macOS installed job and separately on Ubuntu and Windows', () => {
  const { jobs } = parse(readFileSync(path.join(cwd, '.github/workflows/platform-safety.yml'), 'utf8'));
  const installed = jobs['installed-package'];
  const track = jobs['w36-track-a-installed'];
  const ubuntu = { os: 'ubuntu-latest', platform: 'ubuntu-latest' };
  const macos = { os: 'macos-latest', platform: 'macos-latest' };
  const windows = { os: 'windows-latest', platform: 'windows-latest' };
  assert.deepEqual(installed.strategy.matrix.include, [ubuntu, macos, windows]);
  assert.deepEqual(track.strategy.matrix.include, [ubuntu, windows]);
  assert.equal(track.if, "github.event_name == 'workflow_dispatch' && needs.changes.outputs.package == 'true'");

  const macDispatch = "github.event_name == 'workflow_dispatch' && matrix.platform == 'macos-latest'";
  for (const job of [installed, track]) {
    const proof = job.steps.find(step => step.run?.includes('scripts/w36-track-a-installed.mjs'));
    const upload = job.steps.find(step => step.with?.name === 'w36-track-a-evidence-${{ matrix.platform }}');
    assert.equal(proof.if, job === installed ? macDispatch : undefined);
    assert.equal(upload.if, job === installed ? 'always() && ' + macDispatch : 'always()');
    assert.equal(upload.with['if-no-files-found'], 'error');
    assert.equal(proof.env.MAKE_DOCS_PROOF_NPM_CACHE, '${{ steps.proof-cache.outputs.path }}');
  }
});

test('platform-contract runs every macOS and Windows safety shard', () => {
  const workflow = parse(readFileSync(path.join(cwd, '.github/workflows/platform-safety.yml'), 'utf8'));
  const contract = workflow.jobs['platform-contract'];
  const { include } = contract.strategy.matrix;
  assert.equal(include.length, 5);
  for (const [platform, total] of [['macos', 1], ['windows', 4]]) {
    const rows = include.filter(row => row.platform === platform);
    assert.deepEqual(rows.map(row => row.shard).sort(), Array.from({ length: total }, (_, i) => i + 1));
    for (const row of rows) {
      assert.equal(row.os, platform + '-latest');
      assert.equal(row.total, total);
      assert.equal(row.test_args, platform === 'windows' ? '--maxWorkers=2' : '--maxWorkers=3');
    }
  }
  const step = contract.steps.find(step => step.run?.includes('scripts/ci-shard.mjs'));
  assert.equal(step.run, 'node scripts/ci-shard.mjs --suite platform-safety --platform ${{ matrix.platform }} ' +
    '--shard ${{ matrix.shard }} --total ${{ matrix.total }} --run -- --testTimeout=120000 ${{ matrix.test_args }}');
});

for (const [suite, files] of [['full', full], ['platform-safety', safety]]) {
  for (const platform of ['linux', 'macos', 'windows']) {
    for (const total of [1, 2, 4, 6]) {
      test(`${suite} on ${platform} forms ${total} deterministic, disjoint shards`, () => {
        const shards = Array.from({ length: total }, (_, index) =>
          selectShard({ suite, platform, total, shard: index + 1 }, config));
        assert.deepEqual(shards, computeShards([...files].reverse(), platform, total, config));
        const assigned = shards.flatMap(shard => shard.files);
        assert.equal(new Set(assigned).size, assigned.length);
        assert.deepEqual(assigned.sort(), [...files].sort());
      });
    }
  }
}

test('LPT uses platform weights, fallback, alphabetical ties and lowest shard index', () => {
  const hints = { defaultWeightSec: 5, weights: { linux: { z: 10, zero: 0, tiny: 1 } } };
  assert.deepEqual(computeShards(['zero', 'b', 'tiny', 'z', 'a'], 'linux', 2, hints), [
    { files: ['z', 'tiny'], estimatedMs: 11000 },
    { files: ['a', 'b', 'zero'], estimatedMs: 10000 },
  ]);
});

test('zero-weight files seed empty shards in alphabetical order', () => {
  const hints = { defaultWeightSec: 0, weights: { linux: { z: 1 } } };
  const shards = computeShards(['b', 'z', 'a', 'c'], 'linux', 4, hints);
  assert.deepEqual(shards.map(shard => shard.files), [['z'], ['a'], ['b'], ['c']]);
  assert.deepEqual(computeShards(['b', 'a', 'c'], 'linux', 2, hints).map(shard => shard.files), [['a', 'c'], ['b']]);
});

test('one shard per full-suite file leaves no empty shard', () => {
  const shards = computeShards(full, 'linux', full.length, config);
  assert.equal(shards.length, full.length);
  for (const shard of shards) assert.equal(shard.files.length, 1);
  assert.deepEqual(shards.flatMap(shard => shard.files).sort(), full);
});

test('stale and duplicate safety files fail before selecting any shard', () => {
  const options = { suite: 'platform-safety', platform: 'linux', shard: 1, total: 6 };
  const withFile = file => selectShard(options, { ...config, platformSafetyFiles: [...safety, file] });
  assert.throws(() => withFile('tests/missing.test.ts'), /Missing.*missing\.test\.ts/);
  assert.throws(() => withFile(safety[0]), /Duplicate/);
});

function printShard(shard, total, platform = 'linux') {
  return execFileSync(process.execPath, [
    'scripts/ci-shard.mjs', '--suite', 'platform-safety', '--platform', platform,
    '--shard', shard, '--total', total, '--print',
  ], { cwd, encoding: 'utf8', stdio: 'pipe' });
}

test('--print emits only the selected paths, one per line', () => {
  const { files } = selectShard({ suite: 'platform-safety', platform: 'linux', shard: 2, total: 6 });
  assert.equal(printShard('2', '6'), files.join('\n') + '\n');
});

test('CLI rejects invalid shard numbers, totals, and platforms', () => {
  for (const shard of ['0', '3', '1.5', 'abc']) assert.throws(() => printShard(shard, '2'), /--shard/);
  for (const total of ['0', String(safety.length + 1), '1.5', 'abc']) assert.throws(() => printShard('1', total), /--total/);
  assert.throws(() => printShard('1', '2', 'other'), /--platform/);
});
