// Keep the published process and its original stdio connection across D1.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { assertInside } from '../fleet/guard.mjs';
import { digest, hash } from './bytes.mjs';
import { save } from './candidate.mjs';
import { observe } from './check.mjs';

// A63: published 2.1.2 opens SQLite before refusing schema 11. Only its
// shared-memory index and an absent or empty WAL are incidental. If SQLite
// rewrites store.db, every table and the schema version must still match.
export function refusedWithoutWrites(before, after, db) {
  function comparable({ files, store, ...rest }) {
    const kept = { ...files };
    for (const suffix of ['-shm', '-wal']) {
      const key = db + suffix;
      if (!(key in kept)) continue;
      assert.match(kept[key], /^[0-7]+:[a-f0-9]{64}$/, key);
      if (suffix === '-wal') assert.equal(kept[key].split(':')[1], hash(''), 'Nonempty WAL');
      delete kept[key];
    }
    assert.match(kept[db], /^[0-7]+:[a-f0-9]{64}$/);
    kept[db] = kept[db].split(':')[0];
    return digest({ ...rest, files: kept, schema: store.schema, rows: store.rows });
  }
  assert.equal(comparable(after), comparable(before), 'Old server changed the computer');
}

export async function withOldServer(c, upgrade) {
  const { root } = c.fleet;
  const cwd = c.project('alpha');
  const settings = JSON.parse(readFileSync(assertInside(root, path.join(c.home, '.claude.json'))));
  const connection = settings.mcpServers['make-docs'].env;
  const env = { ...c.env };
  for (const key of ['MAKE_DOCS_MCP_CONNECTION_ID', 'MAKE_DOCS_MCP_CONNECTION_KEY']) {
    assert(connection[key]);
    env[key] = connection[key];
  }
  c.fleet.assertGitNearby(cwd, env);
  const server = spawn(c.copy().command, ['mcp'], { cwd, env, stdio: ['pipe', 'pipe', 'ignore'] });
  const closed = once(server, 'close');
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  let id = 0;
  const send = request => server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...request }) + '\n');
  async function request(method, params) {
    const timer = setTimeout(() => server.kill('SIGKILL'), 15000);
    try {
      send({ method, params, id: ++id });
      const line = await lines.next();
      assert(!line.done, '2.1.2 MCP stopped before replying to ' + method);
      const reply = JSON.parse(line.value);
      assert.equal(reply.id, id);
      assert(!reply.error && !reply.result.isError, 'MCP request failed: ' + method);
      return reply.result;
    } finally { clearTimeout(timer); }
  }
  async function status() {
    const reply = await request('tools/call', { name: 'work_status', arguments: {} });
    return JSON.parse(reply.content[0].text).result;
  }
  try {
    const { serverInfo } = await request('initialize', {
      protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'fleet', version: '1' },
    });
    assert.equal(serverInfo.version, '2.1.2');
    send({ method: 'notifications/initialized' });
    const first = await status();
    assert.equal(first.storeState, 'usable');
    upgrade();
    const before = observe(c);
    const last = await status();
    const after = observe(c);
    save(root, 'D1/mcp.json', {
      pid: server.pid, serverInfo, initial: first.storeState, final: last.storeState, reason: last.reason,
      before: digest(before.files), after: digest(after.files),
      rowsBefore: digest(before.store.rows), rowsAfter: digest(after.store.rows),
    });
    assert.equal(last.storeState, 'unsafe');
    assert.match(last.reason, /newer-unknown.*schema version 11.*supported version 9/);
    refusedWithoutWrites(before, after, path.relative(c.root, path.join(c.store, 'store.db')));
  } finally {
    server.stdin.end();
    const timer = setTimeout(() => server.kill('SIGKILL'), 3000);
    try { await closed; } finally { clearTimeout(timer); }
  }
}
