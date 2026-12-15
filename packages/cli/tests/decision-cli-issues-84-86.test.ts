import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadSqliteDriver, registerStoreWriteGuard, STORE_MIGRATIONS, migrateStoreDatabaseAtCheckpoint9, type StoreDatabase } from '../src/store/database';
import { addDecisionEntry, listDecisionEntries, startDecisionScope, type DecisionEntryRequest } from '../src/store/decisions';

// GitHub issues #84 and #86: the real `decision` commands, run through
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

async function cli(argv: string[]): Promise<void> {
  const { runCli } = await import('../src/cli');
  const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  try {
    await runCli([...argv, '--target-root', project, '--store-root', root, '--json']);
  } finally {
    out.mockRestore();
  }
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
