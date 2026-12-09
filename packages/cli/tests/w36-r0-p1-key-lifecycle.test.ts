import { mkdtempSync, mkdirSync, rmSync, readFileSync, chmodSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { prepareSystemSetupCommand, runSystemSetupCommand } from '../src/setup-system';
import { requireFirstPartyHarnessAdapter, verifyMakeDocsExecutable } from '../src/harness-access';
import { readNativeMcpConnection } from '../src/harness-access/native';
import { matchMcpConnection } from '../src/mcp-connection';
import { loadGlobalConfig, writeGlobalConfig } from '../src/store/global-config';
const roots: string[] = [];
afterEach(() => { vi.unstubAllEnvs(); roots.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })); });
for (const harness of ['codex', 'claude-code', 'github-copilot'] as const) {
  function fixture() {
    const root = mkdtempSync(path.join(os.tmpdir(), 'w36-p1-')); roots.push(root);
    const home = path.join(root, 'home'); mkdirSync(home);
    const project = path.join(root, 'project'); mkdirSync(project);
    for (const [name, value] of Object.entries({ HOME: home, MAKE_DOCS_HOME: path.join(root,'store'), CODEX_HOME: path.join(home,'.codex'), CLAUDE_CONFIG_DIR: path.join(home,'.claude'), COPILOT_HOME: path.join(home,'.copilot'), npm_config_prefix: path.join(root,'prefix') })) vi.stubEnv(name, value);
    const executable = verifyMakeDocsExecutable({ executablePath: path.resolve('dist/index.js') });
    const options = { dryRun: false, yes: true, machineRoot: home, targetRoot: project, storeRoot: path.join(root,'store'), executable, harnesses: { codex: harness === 'codex', 'claude-code': harness === 'claude-code', 'github-copilot': harness === 'github-copilot' }, methods: { [harness]: 'mcp' as const } };
    return { options, home, adapter: requireFirstPartyHarnessAdapter(harness) };
  }
  it(`${harness}: keeps the same connection on repeat; owner and Store are checked`, async () => {
    const f = fixture(); expect((await runSystemSetupCommand(f.options)).status).toBe('configured');
    const before = readNativeMcpConnection(f.adapter, f.home)!;
    const plan = await prepareSystemSetupCommand(f.options); expect(plan.plans[0]?.keyDecision).toBe('keep');
    expect(plan.review).not.toContain(before.key);
    expect((await runSystemSetupCommand(f.options)).status).toBe('unchanged');
    expect(readNativeMcpConnection(f.adapter, f.home)).toEqual(before);
    const intents = loadGlobalConfig(f.options.storeRoot).config.settings.harnesses;
    expect(matchMcpConnection(intents, harness, before.id, before.key)).not.toBeNull();
    expect(matchMcpConnection(intents, 'another-harness', before.id, before.key)).toBeNull();
    expect(matchMcpConnection({}, harness, before.id, before.key)).toBeNull();
  });
  it(`${harness}: explicit rotation explains the reason and invalidates only the old key`, async () => {
    const f = fixture(); await runSystemSetupCommand(f.options);
    const before = readNativeMcpConnection(f.adapter, f.home)!;
    const options = { ...f.options, rotateMcp: true };
    const plan = await prepareSystemSetupCommand(options);
    expect(plan.plans[0]).toMatchObject({ status: 'pending', keyDecision: 'rotate', keyReason: 'rotate-requested' });
    expect(plan.review).toContain('You asked for a new key'); expect(plan.review).toContain('Restart');
    const applied = await runSystemSetupCommand(options);
    expect(applied.status).toBe('configured');
    expect(applied.machine?.states[0]).toMatchObject({ state: 'current', keyDecision: 'rotate', keyReason: 'rotate-requested' });
    const intents = loadGlobalConfig(f.options.storeRoot).config.settings.harnesses;
    expect(matchMcpConnection(intents, harness, before.id, before.key)).toBeNull();
  });
  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(`${harness}: a missing owned entry in an unwritable file stays mint/first-install`, async () => {
    const f = fixture(); await runSystemSetupCommand(f.options);
    const file = path.join(f.home, f.adapter.methods.find(method => method.id === 'mcp')!.nativeFile('machine'));
    writeFileSync(file, harness === 'codex' ? '# entry removed\n' : JSON.stringify({ mcpServers: {} }));
    chmodSync(file, 0o444);
    try {
      const plan = await prepareSystemSetupCommand({ ...f.options, projectHarnessIntegrations: [], manualMcpOutput: true });
      expect(plan.plans[0]).toMatchObject({ status: 'blocked', keyDecision: 'mint', keyReason: 'first-install', manualMcpEligible: true });
    } finally { chmodSync(file, 0o644); }
  });
  it.skipIf(harness !== 'codex' || process.platform === 'win32' || process.getuid?.() === 0)('Codex writable file in a read-only parent offers manual entry', async () => {
    const f = fixture(); const folder = path.join(f.home, '.codex'); mkdirSync(folder);
    const file = path.join(folder, 'config.toml'); writeFileSync(file, '# no entry\n'); chmodSync(file, 0o644); chmodSync(folder, 0o555);
    try {
      const plan = await prepareSystemSetupCommand({ ...f.options, projectHarnessIntegrations: [], manualMcpOutput: true });
      expect(plan.plans[0]).toMatchObject({ status: 'blocked', manualMcpEligible: true });
      expect(plan.plans[0]?.detail).not.toContain('EACCES');
    } finally { chmodSync(folder, 0o755); }
  });
  it(`${harness}: a malformed owned native file reports malformed rather than launch-changed`, async () => {
    const f = fixture(); await runSystemSetupCommand(f.options);
    const file = path.join(f.home, f.adapter.methods.find(method => method.id === 'mcp')!.nativeFile('machine'));
    const malformed = harness === 'codex' ? '[mcp_servers.make_docs\n' : '{';
    writeFileSync(file, malformed);
    const plan = await prepareSystemSetupCommand(f.options);
    expect(plan.plans[0]).toMatchObject({ status: 'blocked', keyDecision: 'none', keyReason: 'malformed' });
    expect(plan.plans[0]?.detail).toContain(harness === 'codex' ? 'not valid TOML' : 'malformed');
    expect(readFileSync(file, 'utf8')).toBe(malformed);
  });
  it(`${harness}: an invalid key with a changed launch reports launch-changed`, async () => {
    const f = fixture(); await runSystemSetupCommand(f.options);
    const file = path.join(f.home, f.adapter.methods.find(method => method.id === 'mcp')!.nativeFile('machine'));
    let changed = readFileSync(file, 'utf8');
    if (harness === 'codex') changed = changed.replace(/^command\s*=.*$/m, 'command = "/bin/true"').replace(/^MAKE_DOCS_MCP_CONNECTION_KEY\s*=.*\n?/m, '');
    else {
      const json = JSON.parse(changed); json.mcpServers['make-docs'].command = '/bin/true';
      delete json.mcpServers['make-docs'].env.MAKE_DOCS_MCP_CONNECTION_KEY; changed = JSON.stringify(json);
    }
    writeFileSync(file, changed);
    const plan = await prepareSystemSetupCommand(f.options);
    expect(plan.plans[0]).toMatchObject({ status: 'blocked', keyDecision: 'none', keyReason: 'launch-changed' });
    expect(readFileSync(file, 'utf8')).toBe(changed);
  });

}
