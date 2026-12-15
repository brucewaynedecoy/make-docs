import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadSqliteDriver, registerStoreWriteGuard, STORE_MIGRATIONS, migrateStoreDatabaseAtCheckpoint9, type StoreDatabase } from '../src/store/database';
import { addDecisionEntry, listDecisionEntries, startDecisionScope, type DecisionEntryRequest } from '../src/store/decisions';

// GitHub issues #84, #85, and #86: the real `decision` commands, run through
// `runCli`, on a schema 10 Store in a temporary folder.

let root: string;
let project: string;
let db: StoreDatabase;

beforeEach(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), 'decision-cli-'));
  for (const key of ['HOME', 'MAKE_DOCS_HOME', 'CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'XDG_CONFIG_HOME', 'NPM_CONFIG_PREFIX']) {
    const value = path.join(root, key);
    mkdirSync(value);
    vi.stubEnv(key, value);
  }
  const driver = loadSqliteDriver();
  if (!driver.available) throw Error(driver.reason);
  db = new driver.sqlite.DatabaseSync(path.join(root, 'store.db'));
  registerStoreWriteGuard(db);
  for (const migration of STORE_MIGRATIONS.filter((m) => m.version <= 9)) {
    for (const sql of migration.statements) db.exec(sql);
    db.exec(`PRAGMA user_version=${migration.version}`);
  }
  db.close();
  migrateStoreDatabaseAtCheckpoint9(root, { receiptId: `sha256:${'a'.repeat(64)}`, checkpoint: 9, projectRootDigest: '0'.repeat(64), snapshotId: `sha256:${'b'.repeat(64)}`, committedAt: '2026-12-09T00:00:00Z', receiptJson: '{}' });
  db = new driver.sqlite.DatabaseSync(path.join(root, 'store.db'));
  registerStoreWriteGuard(db);
  vi.stubEnv('MAKE_DOCS_HOME', root);
  project = path.join(root, 'project');
  mkdirSync(path.join(project, '.make-docs'), { recursive: true });
  writeFileSync(path.join(project, '.make-docs/config.yaml'), 'projectId: p\n');
  const harness = await import('../src/operations/harness-policy');
  vi.spyOn(harness, 'assertHarnessOperationAllowed').mockReturnValue({ verified: true, harnesses: [], methods: [], configured: true, access: { store: 'write', project: 'read', hostConfig: 'none' }, reason: 'adapter fixture' });
});

afterEach(() => {
  db.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

const startScope = (requestId = 'start', coordinate = 'W1 R0 P1'): string =>
  startDecisionScope(db, { projectId: 'p', requestId, name: coordinate, target: { kind: 'coordinate', coordinate }, delegation: ['design'], alsoStop: [], mode: 'decision-log', end: [{ kind: 'target-closed' }], source: { reference: 'owner message', summary: 'settle design', time: '2026-12-09T00:00:00Z' }, ownerLabel: 'owner' }).result.scopeId;

const logEntry = (scopeId: string, requestId = 'entry'): DecisionEntryRequest => ({ scopeId, projectId: 'p', requestId, expectedVersion: 1, basis: 'scope-delegation', kind: 'agent-decision', stopSet: { mandatory: [], levelOne: [] }, subject: 'Pick design', category: 'design', pick: 'best', optionNotPicked: 'other', reason: 'fits', work: { coordinate: 'W1 R0 P1' }, actor: { kind: 'agent', label: 'builder' } });

const OWNER_FIELDS = { actor: { kind: 'owner', label: 'Owner' }, stopSet: { mandatory: [], levelOne: [] } };

async function cli(argv: string[]): Promise<string> {
  const { runCli } = await import('../src/cli');
  let text = '';
  const out = vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => { text += String(chunk); return true; });
  try {
    await runCli([...argv, '--target-root', project, '--store-root', root, '--json']);
  } finally {
    out.mockRestore();
  }
  return text;
}

function overruleArgv(scopeId: string, requestId: string, requestJson: Record<string, unknown>, sources: string[]): string[] {
  return ['decision', 'overrule', scopeId, 'DL-2', '--pick', 'B', '--reason', 'r', '--effect', 'future-only', ...sources.flatMap((source) => ['--source', source]), '--expected-version', '1', '--request-id', requestId, '--request-json', JSON.stringify(requestJson)];
}

const overruleRow = (scopeId: string): Record<string, unknown> | undefined =>
  (listDecisionEntries(db, scopeId) as Array<Record<string, unknown>>).find((row) => row.kind === 'overrule');

it('#84: `decision overrule --source` saves the source in the entry', async () => {
  const scopeId = startScope();
  addDecisionEntry(db, logEntry(scopeId));
  await cli(overruleArgv(scopeId, 'o-flag', OWNER_FIELDS, ['owner chat']));
  expect(overruleRow(scopeId)).toMatchObject({ basis_source: 'owner chat', pick: 'B' });
});

it('#84: `basisSource` in `--request-json` still saves the source', async () => {
  const scopeId = startScope();
  addDecisionEntry(db, logEntry(scopeId));
  await cli(overruleArgv(scopeId, 'o-json', { ...OWNER_FIELDS, basisSource: 'owner mail' }, []));
  expect(overruleRow(scopeId)).toMatchObject({ basis_source: 'owner mail' });
});

it('#84: `--source` wins over `basisSource` in `--request-json`, as the other overrule flags do', async () => {
  const scopeId = startScope();
  addDecisionEntry(db, logEntry(scopeId));
  await cli(overruleArgv(scopeId, 'o-both', { ...OWNER_FIELDS, basisSource: 'from json', pick: 'A' }, ['from flag']));
  expect(overruleRow(scopeId)).toMatchObject({ basis_source: 'from flag', pick: 'B' });
});

it('#84: a second `--source` is refused with a clear message and saves nothing', async () => {
  const scopeId = startScope();
  addDecisionEntry(db, logEntry(scopeId));
  await expect(cli(overruleArgv(scopeId, 'o-two', OWNER_FIELDS, ['one', 'two']))).rejects.toThrow(/`decision overrule` accepts one `--source`.*Nothing was saved\./);
  expect(overruleRow(scopeId)).toBeUndefined();
  expect(listDecisionEntries(db, scopeId)).toHaveLength(2);
});

// Issue #86: `(scope_id, request_id)` is unique across every decision write of one scope.

const storeState = (): string =>
  JSON.stringify(['decision_scopes', 'decision_log_entries', 'store_request_receipts', 'decision_scope_end_conditions'].map((table) => db.prepare(`SELECT * FROM ${table} ORDER BY 1,2,3`).all()));

const REUSED = { code: 'request-id-conflict', message: 'Request ID `same-1` was already used for another decision write in this scope. Use a new request ID and send the request again. Nothing was saved.' };

const changeFields = { reason: 'extra stop', actor: 'owner', alsoStop: ['security'] };
const logFields = (() => { const { projectId, scopeId, requestId, expectedVersion, ...fields } = logEntry('unused'); return fields; })();

it.each([
  ['scope end', (scope: string) => ['decision', 'scope', 'end', scope, '--expected-version', '1', '--reason', 'done', '--request-id', 'same-1']],
  ['scope revoke', (scope: string) => ['decision', 'scope', 'revoke', scope, '--expected-version', '1', '--reason', 'withdraw', '--request-id', 'same-1']],
  ['scope change', (scope: string) => ['decision', 'scope', 'change', scope, '--expected-version', '1', '--request-id', 'same-1', '--request-json', JSON.stringify(changeFields)]],
  ['log add', (scope: string) => ['decision', 'log', 'add', scope, '--expected-version', '1', '--request-id', 'same-1', '--request-json', JSON.stringify(logFields)]],
])('#86: `decision %s` with the request ID of `scope start` gets a plain refusal and changes nothing', async (_name, argv) => {
  const scopeId = startScope('same-1');
  const before = storeState();
  await expect(cli(argv(scopeId))).rejects.toMatchObject(REUSED);
  expect(storeState()).toBe(before);
});

it('#86: `decision overrule` with the request ID of an earlier `log add` gets a plain refusal and changes nothing', async () => {
  const scopeId = startScope();
  addDecisionEntry(db, logEntry(scopeId, 'same-1'));
  const before = storeState();
  await expect(cli(overruleArgv(scopeId, 'same-1', OWNER_FIELDS, ['owner chat']))).rejects.toMatchObject(REUSED);
  expect(storeState()).toBe(before);
});

it('#86: the CLI prints the refusal as JSON with its code and exits 1', async () => {
  const { spawnSync } = await import('node:child_process');
  const scopeId = startScope('same-1');
  const before = storeState();
  db.close();
  const run = spawnSync(process.execPath, ['--import', 'tsx', path.resolve('src/index.ts'), 'decision', 'scope', 'end', scopeId, '--expected-version', '1', '--reason', 'done', '--request-id', 'same-1', '--target-root', project, '--store-root', root, '--json'], { encoding: 'utf8' });
  const driver = loadSqliteDriver();
  if (!driver.available) throw Error(driver.reason);
  db = new driver.sqlite.DatabaseSync(path.join(root, 'store.db'));
  registerStoreWriteGuard(db);
  expect(run.status).toBe(1);
  expect(`${run.stdout}${run.stderr}`).toContain('"code":"request-id-conflict"');
  expect(`${run.stdout}${run.stderr}`).toContain(REUSED.message);
  expect(`${run.stdout}${run.stderr}`).not.toContain('ERR_SQLITE');
  expect(storeState()).toBe(before);
});

it('#86: a true retry of the same command, request ID, and content still returns `already-recorded`', async () => {
  const scopeId = startScope();
  const argv = ['decision', 'scope', 'end', scopeId, '--expected-version', '1', '--reason', 'done', '--request-id', 'end-1'];
  expect(JSON.parse(await cli(argv))).toMatchObject({ status: 'recorded' });
  const after = storeState();
  expect(JSON.parse(await cli(argv))).toMatchObject({ status: 'already-recorded' });
  expect(storeState()).toBe(after);
});

it('#86: a reused request ID with other content in the same command keeps the digest refusal', async () => {
  const scopeId = startScope();
  await cli(['decision', 'scope', 'end', scopeId, '--expected-version', '1', '--reason', 'done', '--request-id', 'end-1']);
  await expect(cli(['decision', 'scope', 'end', scopeId, '--expected-version', '1', '--reason', 'other', '--request-id', 'end-1'])).rejects.toMatchObject({ code: 'request-id-conflict', message: 'The request ID was already recorded with a different digest. Nothing was saved.' });
});

// Issue #85: the shipped guide shows one complete `decision overrule` command.

const GUIDE = '.make-docs/system/references/decision-authority.md';

function guideOverruleCommand(file: string): string {
  const lines = readFileSync(file, 'utf8').split('\n').filter((line) => line.startsWith('make-docs decision overrule '));
  expect(lines).toHaveLength(1);
  return lines[0]!;
}

/** Splits a POSIX shell command line that uses only plain words, single quotes, and double quotes. */
function shellWords(command: string): string[] {
  return [...command.matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2] ?? match[3]!);
}

it('#85: the guide names the fields that `decision overrule` requires, in the template and in the installed copy', () => {
  const repo = path.resolve('../..');
  const command = guideOverruleCommand(path.join(repo, 'packages/docs/template', GUIDE));
  expect(guideOverruleCommand(path.join(repo, GUIDE))).toBe(command);
  for (const flag of ['--pick', '--reason', '--effect', '--expected-version', '--request-id', '--request-json']) expect(command).toContain(`${flag} `);
  const fields = JSON.parse(shellWords(command).at(-1)!);
  expect(fields).toMatchObject({ actor: { kind: 'owner' }, stopSet: { mandatory: [], levelOne: [] } });
});

it('#85: the `decision overrule` command of the guide runs as written, with only its placeholders replaced', async () => {
  const scopeId = startScope();
  addDecisionEntry(db, logEntry(scopeId));
  const command = guideOverruleCommand(path.join(path.resolve('../..'), 'packages/docs/template', GUIDE));
  const values: Record<string, string> = { '<scope>': scopeId, '<n>': '2', '<text>': 'A new approach', '<effect>': 'future-only', '<version>': '1', '<id>': 'guide-1', '<owner>': 'Owner' };
  // The values go into the command line before the shell splits it, as a person does it. The text has more than one word.
  const argv = shellWords(command.replace(/<[a-z]+>/g, (name) => { expect(values).toHaveProperty([name]); return values[name]!; })).slice(1);
  expect(argv.join(' ')).not.toMatch(/[<>]/);
  expect(JSON.parse(await cli(argv))).toMatchObject({ status: 'recorded' });
  expect(overruleRow(scopeId)).toMatchObject({ pick: 'A new approach', reason: 'A new approach', overrule_effect: 'future-only', supersedes: expect.stringMatching(/^de-/) });
});
