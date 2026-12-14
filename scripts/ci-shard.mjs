import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const repoRoot = path.resolve(import.meta.dirname, '..');
const cliRoot = path.join(repoRoot, 'packages/cli');

export function discoverFullSuiteFiles(root = cliRoot) {
  return readdirSync(path.join(root, 'tests'), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.test.ts'))
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
}

export function loadShardConfig(file = new URL('./ci-shard-weights.json', import.meta.url)) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function computeShards(files, platform, total, config) {
  if (!['linux', 'macos', 'windows'].includes(platform)) {
    throw new Error('--platform must be linux, macos, or windows');
  }
  if (!Number.isSafeInteger(total) || total < 1 || total > files.length) {
    throw new Error(`--total must be an integer from 1 to ${files.length}`);
  }

  // Use integer milliseconds so equal duration sums tie even with decimal hints.
  const weighted = files.map(file => {
    const seconds = config.weights[platform][file] ?? config.defaultWeightSec;
    if (!Number.isFinite(seconds) || seconds < 0) throw new Error(`Invalid weight for ${file}`);
    return { file, ms: Math.round(seconds * 1000) };
  });
  weighted.sort((a, b) => b.ms - a.ms || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));

  const shards = Array.from({ length: total }, () => ({ files: [], estimatedMs: 0 }));
  for (const [index, { file, ms }] of weighted.entries()) {
    // Seed every shard before balancing. A zero-weight file leaves the load unchanged.
    const shard = shards[index] ?? shards.reduce((best, next) => next.estimatedMs < best.estimatedMs ? next : best);
    shard.files.push(file);
    shard.estimatedMs += ms;
  }
  return shards;
}

export function selectShard({ suite, platform, shard, total }, config = loadShardConfig(), root = cliRoot) {
  if (!['full', 'platform-safety'].includes(suite)) {
    throw new Error('--suite must be full or platform-safety');
  }
  const discovered = discoverFullSuiteFiles(root);
  let files = discovered;
  if (suite === 'platform-safety') {
    files = config.platformSafetyFiles;
    if (new Set(files).size !== files.length) throw new Error('Duplicate platform-safety test');
    const available = new Set(discovered);
    for (const file of files) {
      if (!available.has(file)) throw new Error(`Missing platform-safety test: ${file}`);
    }
  }
  const shards = computeShards(files, platform, total, config);
  if (!Number.isSafeInteger(shard) || shard < 1 || shard > total) {
    throw new Error(`--shard must be an integer from 1 to ${total}`);
  }
  return shards[shard - 1];
}

function main(args) {
  const separator = args.indexOf('--');
  const { values } = parseArgs({
    args: separator === -1 ? args : args.slice(0, separator),
    options: {
      suite: { type: 'string' },
      platform: { type: 'string' },
      shard: { type: 'string' },
      total: { type: 'string' },
      print: { type: 'boolean' },
      run: { type: 'boolean' },
    },
  });
  if (!!values.print === !!values.run) throw new Error('Choose exactly one of --print or --run');
  const { suite, platform } = values;
  const shard = Number(values.shard);
  const total = Number(values.total);
  const { files, estimatedMs } = selectShard({ suite, platform, shard, total });
  console.error(`[ci-shard] suite=${suite} platform=${platform} shard=${shard}/${total} files=${files.length} est=${estimatedMs / 1000}s`);
  if (values.print) {
    for (const file of files) console.log(file);
    return;
  }

  // Vitest without filters would run the entire suite.
  if (!files.length) throw new Error('Refusing to run an empty shard');
  const vitest = path.join(repoRoot, 'node_modules/vitest/vitest.mjs');
  const extra = separator === -1 ? [] : args.slice(separator + 1);
  const result = spawnSync(process.execPath, [vitest, 'run', ...extra, ...files], {
    cwd: cliRoot,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

// Node 24.0 and 24.1 lack import.meta.main.
export function isDirectExecution(argv1) {
  if (!argv1) return false;
  const entry = path.resolve(argv1);
  const script = fileURLToPath(import.meta.url);
  try {
    return realpathSync(entry) === realpathSync(script);
  } catch {
    return entry === script;
  }
}

if (isDirectExecution(process.argv[1])) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`[ci-shard] ${error.message}`);
    process.exitCode = 1;
  }
}
