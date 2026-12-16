// Keep the published process and its original stdio connection across D1.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { assertInside } from '../fleet/guard.mjs';
import { digest, snapshot } from './bytes.mjs';
import { save } from './candidate.mjs';
import { observe, unchanged } from './check.mjs';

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
    const files = snapshot(root, c.root);
    save(root, 'D1/mcp.json', {
      pid: server.pid, serverInfo, initial: first.storeState, final: last.storeState, reason: last.reason,
      before: digest(before.files), after: digest(files),
    });
    assert.equal(last.storeState, 'unsafe');
    assert.match(last.reason, /newer-unknown.*schema version 10.*supported version 9/);
    assert.equal(digest(files), digest(before.files));
    unchanged(before, observe(c));
  } finally {
    server.stdin.end();
    const timer = setTimeout(() => server.kill('SIGKILL'), 3000);
    try { await closed; } finally { clearTimeout(timer); }
  }
}
