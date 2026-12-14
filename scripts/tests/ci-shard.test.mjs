import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { computeShards, discoverFullSuiteFiles, loadShardConfig, selectShard } from '../ci-shard.mjs';

const cwd = path.resolve(import.meta.dirname, '../..');
const cliRoot = path.join(cwd, 'packages/cli');
const config = loadShardConfig();
const full = globSync('tests/**/*.test.ts', { cwd: cliRoot }).map(file => file.split(path.sep).join('/')).sort();
const safety = config.platformSafetyFiles;

test('full discovery includes every CLI test in POSIX order', () => {
  assert.deepEqual(discoverFullSuiteFiles(), full);
});

test('the safety list matches all 34 platform-contract files and is covered by full', () => {
  const workflow = readFileSync(path.join(cwd, '.github/workflows/platform-safety.yml'), 'utf8');
  const contract = workflow.split('\n  platform-contract:')[1].split(/\n  \S/)[0];
  const paths = contract.match(/tests\/[^\s]+\.test\.ts/g);
  assert.equal(paths.length, 34);
  assert.deepEqual([...safety].sort(), paths.sort());
  for (const file of safety) assert.ok(full.includes(file), file);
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
  for (const total of ['0', '35', '1.5', 'abc']) assert.throws(() => printShard('1', total), /--total/);
  assert.throws(() => printShard('1', '2', 'other'), /--platform/);
});
