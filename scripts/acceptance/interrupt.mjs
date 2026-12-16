// Test-only preload in the packed CLI. Keep npm, SQLite and file writes real.
// Never infer progress from a terminal message or a sleep.
import childProcess from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { appendFile, assertFolder, assertInside } from '../fleet/guard.mjs';

const { MD_STOP: stop, MD_TRACE: trace, MAKE_DOCS_UPDATE_SEARCH_LIMIT: root, MAKE_DOCS_UPDATE_SEARCH_ROOT: computer } = process.env;
assertFolder(root, computer);
const store = assertInside(root, path.join(process.env.MAKE_DOCS_HOME, 'store.db'));
const log = event => appendFile(root, trace, JSON.stringify({ pid: process.pid, ...event }) + '\n');
function crash(site, detail) {
  log({ site, detail });
  process.kill(process.pid, 'SIGKILL');
}

// Listen on both sides of the child boundary. A request to the registry alone
// misses a repeated installation from the npm cache.
for (const method of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
  const original = childProcess[method];
  childProcess[method] = function (file, args, ...rest) {
    const install = Array.isArray(args) && args.some(a => ['install', 'i', 'add'].includes(a)) &&
      args.some(a => a.includes('@brucewaynedecoy/make-docs@'));
    if (install) log({ event: 'install', file, args });
    const child = original.call(this, file, args, ...rest);
    if (install) {
      const exited = status => log({ event: 'exit', status });
      if (method.endsWith('Sync')) exited(method === 'spawnSync' ? child.status : 0);
      else child.prependOnceListener('exit', exited);
    }
    return child;
  };
}

const { prepare, exec } = DatabaseSync.prototype;
let intent = 0;
DatabaseSync.prototype.prepare = function (sql, ...args) {
  const statement = prepare.call(this, sql, ...args);
  if (this.location() !== store) return statement;
  const insert = /INSERT\s+INTO\s+tool_operations/i.test(sql);
  const result = /UPDATE\s+tool_operations\s+SET/i.test(sql);
  if (insert || result) {
    const run = statement.run;
    statement.run = function (...params) {
      if (insert && ++intent === 2 && stop === 'copy') crash(stop, 'before second intent');
      if (result && stop === 'npm') crash(stop, 'before saving result');
      return run.apply(this, params);
    };
  }
  return statement;
};
DatabaseSync.prototype.exec = function (sql, ...args) {
  if (stop === 'store' && this.location() === store && this.isTransaction && /PRAGMA\s+user_version\s*=\s*11\b/i.test(sql)) {
    crash(stop, 'inside the schema transaction');
  }
  return exec.call(this, sql, ...args);
};

const write = fs.writeFileSync;
fs.writeFileSync = function (file, ...args) {
  const result = write.call(this, file, ...args);
  if (stop === 'project' && typeof file === 'string' && /^(alpha|beta|gamma|delta)\/(AGENTS|CLAUDE)\.md$/.test(path.relative(path.join(computer, 'work'), file))) {
    crash(stop, file);
  }
  return result;
};
syncBuiltinESMExports();
