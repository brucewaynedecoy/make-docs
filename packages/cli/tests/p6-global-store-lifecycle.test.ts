import { SCHEMA_TEN_TABLE_NAMES, SCHEMA_TEN_STATEMENTS } from "../src/store/schema-ten";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, realpathSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";
import { callMakeDocsMcpTool, deriveMcpToolName } from "../src/mcp/tools";
import {
  createExecutionContext,
  serializeOperationError,
} from "../src/operations/context";
import { invokeOperation, listOperations } from "../src/operations/registry";
import { OperationError } from "../src/operations/types";
import { listRunCliAdapters, runRunCommand } from "../src/run/cli";
import { runCli } from "../src/cli";
import {
  MIGRATION_CHECKPOINTS,
  executeStoreCheckpoint9Migration,
} from "../src/migration";
import {
  CURRENT_STORE_SCHEMA_VERSION,
  STORE_BUSY_TIMEOUT_MS,
  STORE_MIGRATIONS,
  LifecycleVersionConflictError,
  StoreSchemaNewerError,
  StoreMigrationRequiredError,
  applyStoreMigrations,
  attachLifecycleEvidence,
  createLifecycleRun,
  deleteProjectRows,
  listLifecycleEvidence,
  listLifecycleRuns,
  loadSqliteDriver,
  openStoreDatabase,
  storeWriteGuardStatements,
  readLifecycleRun,
  readUserVersion,
  transitionLifecycleRun,
  withStoreDatabase,
  type StoreDatabase,
  type LifecycleStatus,
} from "../src/store";
import * as installationState from "../src/store/installation-state";
import { readPendingHarnessSystemOperation } from "../src/store/harness-system-operations";
import {
  CODEX_HARNESS_ADAPTER,
  verifyMakeDocsExecutable,
} from "../src/harness-access";
import { readNativeMcpConnection } from "../src/harness-access/native";
import { MCP_CONNECTION_ID_ENV, MCP_CONNECTION_KEY_ENV } from "../src/mcp-connection";
import { runSystemSetupCommand } from "../src/setup-system";
import { cleanupTempDir, createTempDir, writeMinimalManifest } from "./helpers";

const sqliteAvailable = loadSqliteDriver().available;
const roots: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  while (roots.length > 0) cleanupTempDir(roots.pop()!);
});

async function callWithMcpIdentity<T>(
  connection: { id: string; key: string },
  call: () => Promise<T>,
): Promise<T> {
  const previousId = process.env[MCP_CONNECTION_ID_ENV];
  const previousKey = process.env[MCP_CONNECTION_KEY_ENV];
  process.env[MCP_CONNECTION_ID_ENV] = connection.id;
  process.env[MCP_CONNECTION_KEY_ENV] = connection.key;
  try {
    return await call();
  } finally {
    if (previousId === undefined) delete process.env[MCP_CONNECTION_ID_ENV];
    else process.env[MCP_CONNECTION_ID_ENV] = previousId;
    if (previousKey === undefined) delete process.env[MCP_CONNECTION_KEY_ENV];
    else process.env[MCP_CONNECTION_KEY_ENV] = previousKey;
  }
}

function storeRoot(): string {
  const root = createTempDir("make-docs-p6-store-");
  roots.push(root);
  return path.join(root, "store");
}

function projectRoot(projectId = "project-1"): string {
  const root = createTempDir("make-docs-p6-project-");
  roots.push(root);
  writeMinimalManifest(root, projectId);
  writeFileSync(path.join(root, ".make-docs/config.yaml"), `projectId: ${projectId}\n`);
  return root;
}

function operationContext(surface: "test" | "cli" | "mcp" = "test") {
  return createExecutionContext({
    surface,
    writesAllowed: true,
    now: () => "2026-08-30T12:00:00.000Z",
  });
}

function operationForStatus(
  status: Exclude<LifecycleStatus, "active">,
): "lifecycle.pause" | "lifecycle.complete" | "lifecycle.fail" | "lifecycle.abandon" {
  switch (status) {
    case "paused": return "lifecycle.pause";
    case "completed": return "lifecycle.complete";
    case "failed": return "lifecycle.fail";
    case "abandoned": return "lifecycle.abandon";
  }
}

function seedVersionOne(db: StoreDatabase): void {
  for (const statement of STORE_MIGRATIONS[0]!.statements) db.exec(statement);
  db.exec("PRAGMA user_version = 1");
}

function rawDatabase(databasePath: string): StoreDatabase {
  const driver = loadSqliteDriver();
  if (!driver.available) throw new Error(driver.reason);
  mkdirSync(path.dirname(databasePath), { recursive: true });
  return new driver.sqlite.DatabaseSync(databasePath);
}

async function captureError(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error("Expected the operation to fail.");
}

describe.skipIf(!sqliteAvailable)("W19 R1 P6 global Store lifecycle candidate", () => {
  test("1: fresh Store reaches checkpoint-9 schema with both new relations", () => {
    const root = storeRoot();
    const open = openStoreDatabase(root);
    try {
      expect(open.schemaVersion).toBe(CURRENT_STORE_SCHEMA_VERSION);
      expect(readUserVersion(open.db)).toBe(CURRENT_STORE_SCHEMA_VERSION);
      const tables = open.db.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      ).all() as Array<{ name: string }>;
      expect(tables.map((row) => row.name)).toEqual([
        ...SCHEMA_TEN_TABLE_NAMES,
        "backlog_review_cache",
        // Schema v9 (W30 R0 P2): the factory tables.
        "factory_assignments",
        "factory_backups",
        "factory_capability_proofs",
        "factory_grant_uses",
        "factory_grants",
        "factory_machine_tools",
        "factory_proof_results",
        "factory_workflow_bindings",
        "factory_workflow_plans",
        "installation_checkouts",
        "installation_ledgers",
        "installation_locks",
        "installation_migration_records",
        "installation_operations",
        "installation_steps",
        "installation_transfers",
        "playbook_runs",
        "project_register",
        "projects",
        "run_evidence",
        "runs",
        "store_checkpoint_journal",
        "store_migration_receipts",
        "store_schema_journal",
        "tool_operations",
        "work_claims",
        "work_dependencies",
        "work_evidence",
        "work_links",
        "work_sync_checkouts",
        "work_sync_conflicts",
        "work_sync_ledger",
        "work_units",
      ].sort());
    } finally {
      open.db.close();
    }
  });

  test("2: version-1 migration preserves legacy rows byte-semantically and unrelated rows", () => {
    const root = storeRoot();
    const databasePath = path.join(root, "store.db");
    const db = rawDatabase(databasePath);
    const record = '{  "legacy": true, "meaning": "opaque"  }';
    try {
      seedVersionOne(db);
      db.prepare(
        `INSERT INTO projects
          (project_id, root_path, package_name, package_version, registered_at, last_seen_at)
         VALUES (?, ?, NULL, NULL, ?, ?)`,
      ).run("project-1", "/tmp/project-1", "2026-08-30T00:00:00.000Z", "2026-08-30T00:00:00.000Z");
      db.prepare(
        `INSERT INTO playbook_runs (project_id, run_id, record, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run("project-1", "legacy-1", record, "start", "update");
      db.prepare(
        `INSERT INTO work_evidence
          (project_id, wave_slug, phase_path, evidence_kind, payload, repo_root, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run("project-1", "w1-r1", "docs/work/01.md", "review", '{"passed":true}', "/tmp/project-1", "now");
      db.exec("CREATE TABLE unrelated_state (key TEXT PRIMARY KEY, value BLOB)");
      db.exec("CREATE INDEX unrelated_state_value ON unrelated_state (value)");
      db.prepare("INSERT INTO unrelated_state (key, value) VALUES (?, ?)").run("kept", Buffer.from([0, 1, 2, 255]));
      const schemaBefore = db.prepare(
        "SELECT type, name, tbl_name, sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
      ).all();
      const legacyHexBefore = db.prepare(
        "SELECT hex(record) AS record_hex FROM playbook_runs WHERE run_id = ?",
      ).get("legacy-1");

      expect(applyStoreMigrations(db, 1)).toBe(CURRENT_STORE_SCHEMA_VERSION);
      const migrationObjects = new Set([
        "backlog_review_cache",
        "idx_backlog_review_cache_checkout_updated",
        "runs",
        "idx_runs_project_status",
        "run_evidence",
        "idx_run_evidence_run",
        "store_checkpoint_journal",
        "idx_store_checkpoint_journal_project",
        "store_migration_receipts",
        "idx_store_migration_receipts_project",
        // Schema v7 (W32 R0 P2): the project register and the write guard triggers.
        "project_register",
        // Schema v8 (W29 R0 P2): the work store tables and their indexes.
        "work_units",
        "idx_work_units_parent",
        "work_dependencies",
        "idx_work_dependencies_depends_on",
        "work_links",
        "work_claims",
        "idx_work_claims_project",
        "work_sync_ledger",
        "work_sync_conflicts",
        "work_sync_checkouts",
        // Schema v9 (W30 R0 P2): the factory tables, their indexes, and their two triggers.
        "factory_machine_tools",
        "factory_capability_proofs",
        "factory_workflow_plans",
        "factory_workflow_plans_never_change",
        "factory_workflow_bindings",
        "factory_grants",
        "idx_factory_grants_workflow",
        "factory_grant_uses",
        "idx_factory_grant_uses_workflow",
        "factory_assignments",
        "idx_factory_assignments_open_job",
        "idx_factory_assignments_workflow",
        "factory_assignments_final_status",
        "factory_proof_results",
        "factory_backups",
        "idx_factory_backups_time",
      ]);
      for (const statement of SCHEMA_TEN_STATEMENTS) {
        const name = /^CREATE (?:UNIQUE )?(?:TABLE|INDEX|TRIGGER) (\w+)/.exec(statement)?.[1];
        if (name) migrationObjects.add(name);
      }
      const preservedSchema = (db.prepare(
        "SELECT type, name, tbl_name, sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
      ).all() as Array<{ name: string }>).filter((entry) => !migrationObjects.has(entry.name) && !entry.name.startsWith("make_docs_guard_") && entry.name !== "store_schema_journal" && entry.name !== "tool_operations" && !entry.name.startsWith("installation_") && !entry.name.startsWith("idx_installation_"));
      expect(preservedSchema).toEqual(schemaBefore);
      expect(db.prepare(
        "SELECT hex(record) AS record_hex FROM playbook_runs WHERE run_id = ?",
      ).get("legacy-1")).toEqual(legacyHexBefore);
      expect(db.prepare("SELECT COUNT(*) AS count FROM projects").get()).toEqual({ count: 1 });
      expect(db.prepare("SELECT COUNT(*) AS count FROM work_evidence").get()).toEqual({ count: 1 });
      expect(db.prepare("SELECT hex(value) AS value_hex FROM unrelated_state WHERE key = 'kept'").get())
        .toEqual({ value_hex: "000102FF" });
    } finally {
      db.close();
    }
  });

  test("3: fresh-project and no-op install paths run checkpoint 9 for an existing v1 Store", async () => {
    const root = storeRoot();
    const db = rawDatabase(path.join(root, "store.db"));
    seedVersionOne(db);
    db.close();
    expect(() => openStoreDatabase(root)).toThrow(StoreMigrationRequiredError);
    const freshProject = createTempDir("make-docs-p6-fresh-project-");
    roots.push(freshProject);
    const isolatedHome = createTempDir("make-docs-p6-home-");
    roots.push(isolatedHome);
    vi.spyOn(os, "homedir").mockReturnValue(isolatedHome);
    expect(readPendingHarnessSystemOperation(freshProject, root)).toBeNull();
    const legacyReadback = rawDatabase(path.join(root, "store.db"));
    expect(readUserVersion(legacyReadback)).toBe(1);
    expect(legacyReadback.prepare(
      "SELECT COUNT(*) AS count FROM sqlite_schema WHERE type='table' AND name='tool_operations'",
    ).get()).toEqual({ count: 0 });
    legacyReadback.close();
    const previousEnvironment = {
      HOME: process.env.HOME,
      MAKE_DOCS_HOME: process.env.MAKE_DOCS_HOME,
      CODEX_HOME: process.env.CODEX_HOME,
      CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR,
    };
    process.env.HOME = isolatedHome;
    process.env.CODEX_HOME = path.join(isolatedHome, ".codex");
    process.env.CLAUDE_CONFIG_DIR = path.join(isolatedHome, ".claude");
    process.env.MAKE_DOCS_HOME = root;
    try {
      await runCli(["setup", "--yes", "--codex-method", "none", "--claude-code-method", "none", "--target", freshProject]);
      const freshOpen = openStoreDatabase(root);
      expect(freshOpen.schemaVersion).toBe(CURRENT_STORE_SCHEMA_VERSION);
      freshOpen.db.close();

      const noOpStore = storeRoot();
      const noOpDb = rawDatabase(path.join(noOpStore, "store.db"));
      seedVersionOne(noOpDb);
      noOpDb.close();
      process.env.MAKE_DOCS_HOME = noOpStore;
      await runCli(["setup", "--yes", "--codex-method", "none", "--claude-code-method", "none", "--target", freshProject]);
      const noOpOpen = openStoreDatabase(noOpStore);
      expect(noOpOpen.schemaVersion).toBe(CURRENT_STORE_SCHEMA_VERSION);
      noOpOpen.db.close();
      expect(executeStoreCheckpoint9Migration({
        projectRoot: freshProject,
        storeRoot: noOpStore,
      })).toMatchObject({
        status: "not-required",
        checkpoint: 9,
        setupMayContinue: true,
      });
    } finally {
      for (const [name, value] of Object.entries(previousEnvironment)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  test("4: Store receipt failure stops safely and retry preserves later writes", () => {
    const root = storeRoot(); const project = projectRoot();
    const db = openStoreDatabase(root).db;
    const receipt = {
      schemaVersion:1, receiptId:"sha256:"+"a".repeat(64), checkpoint:9,
      snapshotId:"sha256:"+"b".repeat(64), createdAt:"2026-09-09T00:00:00Z",
      status:"completed", lockTokenDigest:"c".repeat(64),code:null,message:"committed",
      rollback:{attempted:false,completed:false,restoredPaths:[],unrestoredPaths:[]},
      claims:{validated:false,accepted:false,downstreamAuthorized:false,released:false},
    };
    try {
      db.prepare("INSERT INTO store_checkpoint_journal (receipt_id,checkpoint,project_root_digest,snapshot_id,committed_at,receipt_json) VALUES (?,9,?,?,?,?)")
        .run(receipt.receiptId,createHash("sha256").update(realpathSync(project)).digest("hex"),receipt.snapshotId,receipt.createdAt,JSON.stringify(receipt));
    } finally {db.close();}
    const original = installationState.recordMigrationState;
    const spy = vi.spyOn(installationState,"recordMigrationState").mockImplementation((root,kind,id,value,store) => {
      if(kind === "receipt") throw new Error("Store receipt write failed");
      return original(root,kind,id,value,store);
    });
    const stopped = executeStoreCheckpoint9Migration({projectRoot:project,storeRoot:root});
    expect(stopped).toMatchObject({status:"receipt-projection-failed",storeCommitted:true,setupMayContinue:false,projectionAttempts:2});
    expect(existsSync(path.join(project,".make-docs/state"))).toBe(false);
    const later = openStoreDatabase(root).db;
    try {later.exec("CREATE TABLE other_process_write (value TEXT)");for (const statement of storeWriteGuardStatements(["other_process_write"])) later.exec(statement);later.prepare("INSERT INTO other_process_write VALUES (?)").run("preserved");} finally {later.close();}
    spy.mockRestore();
    expect(executeStoreCheckpoint9Migration({projectRoot:project,storeRoot:root})).toMatchObject({status:"completed",receipt:{receiptId:receipt.receiptId},recoveredProjection:true});
    const after = openStoreDatabase(root).db;
    try {expect(after.prepare("SELECT value FROM other_process_write").get()).toEqual({value:"preserved"});} finally {after.close();}
  });

  test("5: corrupt and newer Stores fail closed without quarantine or rewrite", () => {
    const corruptRoot = storeRoot();
    const corruptPath = path.join(corruptRoot, "store.db");
    mkdirSync(corruptRoot, { recursive: true });
    const corruptBytes = Buffer.from("not a sqlite database\0with opaque bytes");
    writeFileSync(corruptPath, corruptBytes);
    const corruptProject = projectRoot("corrupt-project");
    expect(() => executeStoreCheckpoint9Migration({
      projectRoot: corruptProject,
      storeRoot: corruptRoot,
    })).toThrow(/preserved the Store/);
    expect(readFileSync(corruptPath)).toEqual(corruptBytes);
    expect(readdirSync(corruptRoot)).toEqual(["store.db"]);

    const root = storeRoot();
    const first = openStoreDatabase(root);
    first.db.exec("CREATE TABLE future_owned (value TEXT)");
    first.db.exec("PRAGMA user_version = 99");
    first.db.close();
    expect(() => openStoreDatabase(root)).toThrow(StoreSchemaNewerError);
    const db = rawDatabase(path.join(root, "store.db"));
    try {
      expect(readUserVersion(db)).toBe(99);
      expect(db.prepare("SELECT name FROM sqlite_master WHERE name='future_owned'").get()).toEqual({
        name: "future_owned",
      });
    } finally {
      db.close();
    }
  });

  test("6: current listings exclude legacy rows and project pruning keeps legacy Playbook rows", () => {
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      db.prepare(
        `INSERT INTO playbook_runs (project_id, run_id, record, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run("project-1", "legacy-1", "{}", "start", "update");
      createLifecycleRun(db, {
        projectId: "project-1",
        runId: "current-1",
        lifecycleStage: "design",
        committedAt: "2026-08-30T00:00:00.000Z",
      });
      expect(listLifecycleRuns(db, "project-1").map((run) => run.runId)).toEqual(["current-1"]);
      deleteProjectRows(db, "project-1");
      expect(listLifecycleRuns(db, "project-1")).toEqual([]);
      // W32 R0 P3: prune keeps opaque legacy playbook_runs rows (PRD 38 R-LIFE-2, R-PS-6).
      expect(
        db.prepare("SELECT record FROM playbook_runs WHERE project_id = ? AND run_id = ?")
          .get("project-1", "legacy-1"),
      ).toEqual({ record: "{}" });
    });
    expect(MIGRATION_CHECKPOINTS.find((item) => item.checkpoint === 9)?.state).toBe("implemented");
    expect(MIGRATION_CHECKPOINTS.find((item) => item.checkpoint === 10)?.state).toBe("implemented");
  });

  test("7: a successful mutation returns only the exact minimal receipt fields", () => {
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      const result = createLifecycleRun(db, {
        projectId: "project-1",
        runId: "run-1",
        lifecycleStage: "plan",
        committedAt: "2026-08-30T01:02:03.000Z",
      });
      expect(Object.keys(result.receipt)).toEqual([
        "schemaVersion",
        "receiptId",
        "operation",
        "projectId",
        "runId",
        "storeSchemaVersion",
        "resultingVersion",
        "committedAt",
      ]);
      expect(result.receipt).toMatchObject({
        schemaVersion: 1,
        receiptId: expect.stringMatching(/^sha256:[a-f0-9]{64}$/),
        operation: "lifecycle.start",
        projectId: "project-1",
        runId: "run-1",
        storeSchemaVersion: CURRENT_STORE_SCHEMA_VERSION,
        resultingVersion: 1,
        committedAt: "2026-08-30T01:02:03.000Z",
      });
      const receiptSubject = {
        committedAt: "2026-08-30T01:02:03.000Z",
        operation: "lifecycle.start",
        projectId: "project-1",
        resultingVersion: 1,
        runId: "run-1",
        schemaVersion: 1,
        storeSchemaVersion: CURRENT_STORE_SCHEMA_VERSION,
      };
      expect(result.receipt.receiptId).toBe(
        `sha256:${createHash("sha256").update(JSON.stringify(receiptSubject)).digest("hex")}`,
      );
    });
  });

  test("8: optimistic conflict makes no write and emits no success receipt", () => {
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      createLifecycleRun(db, {
        projectId: "project-1",
        runId: "run-1",
        lifecycleStage: "work",
        committedAt: "2026-08-30T00:00:00.000Z",
      });
      // Planned failure point 2: stale expected version.
      expect(() => transitionLifecycleRun(db, {
        operation: "lifecycle.pause",
        projectId: "project-1",
        runId: "run-1",
        expectedVersion: 2,
        nextStatus: "paused",
        committedAt: "2026-08-30T00:01:00.000Z",
      })).toThrow(LifecycleVersionConflictError);
      expect(readLifecycleRun(db, "project-1", "run-1")).toMatchObject({
        status: "active",
        version: 1,
      });
    });
  });

  test("9: evidence insert and run-version change commit atomically", () => {
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      createLifecycleRun(db, {
        projectId: "project-1",
        runId: "run-1",
        lifecycleStage: "implementation",
        committedAt: "2026-08-30T00:00:00.000Z",
      });
      const result = attachLifecycleEvidence(db, {
        projectId: "project-1",
        runId: "run-1",
        expectedVersion: 1,
        evidenceId: "evidence-1",
        evidenceKind: "test-report",
        referenceType: "project-path",
        reference: "docs/assets/test-report.json",
        digest: `sha256:${"a".repeat(64)}`,
        committedAt: "2026-08-30T00:01:00.000Z",
      });
      expect(result.receipt.resultingVersion).toBe(2);
      expect(listLifecycleEvidence(db, "project-1", "run-1")).toEqual([
        expect.objectContaining({ evidenceId: "evidence-1", reference: "docs/assets/test-report.json" }),
      ]);
      expect(readLifecycleRun(db, "project-1", "run-1")?.version).toBe(2);
    });
  });

  test("10: duplicate evidence rolls back without advancing the run version", () => {
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      createLifecycleRun(db, {
        projectId: "project-1",
        runId: "run-1",
        lifecycleStage: "implementation",
        committedAt: "2026-08-30T00:00:00.000Z",
      });
      const base = {
        projectId: "project-1",
        runId: "run-1",
        evidenceId: "evidence-1",
        evidenceKind: "test-report",
        referenceType: "project-path" as const,
        reference: "docs/assets/test-report.json",
      };
      attachLifecycleEvidence(db, {
        ...base,
        expectedVersion: 1,
        committedAt: "2026-08-30T00:01:00.000Z",
      });
      // Planned failure point 3: duplicate stable evidence identity.
      expect(() => attachLifecycleEvidence(db, {
        ...base,
        expectedVersion: 2,
        committedAt: "2026-08-30T00:02:00.000Z",
      })).toThrow(/already exists/);
      expect(readLifecycleRun(db, "project-1", "run-1")?.version).toBe(2);
      expect(listLifecycleEvidence(db, "project-1", "run-1")).toHaveLength(1);
    });
  });

  test("11: database constraints reject unbounded metadata and roll back the run", () => {
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      // Planned failure point 4: metadata exceeds the schema bound.
      expect(() => createLifecycleRun(db, {
        projectId: "project-1",
        runId: "run-1",
        lifecycleStage: "design",
        metadata: { oversized: "x".repeat(5000) },
        committedAt: "2026-08-30T00:00:00.000Z",
      })).toThrow(/CHECK constraint failed/i);
      expect(readLifecycleRun(db, "project-1", "run-1")).toBeNull();
    });
  });

  test("12: cross-process checkpoint writers serialize and bounded busy failure leaves no partial row", async () => {
    const migrationRoot = storeRoot();
    const databasePath = path.join(migrationRoot, "store.db");
    const legacy = rawDatabase(databasePath);
    seedVersionOne(legacy);
    legacy.close();
    const project = projectRoot("serialized-project");
    const child = spawn(
      process.execPath,
      [
        "-e",
        [
          "const { DatabaseSync } = require('node:sqlite');",
          "const db = new DatabaseSync(process.env.CHECKPOINT_DB);",
          "db.exec('PRAGMA journal_mode = WAL');",
          "db.exec('BEGIN IMMEDIATE');",
          "db.exec('CREATE TABLE other_process_checkpoint_write (value TEXT)');",
          "db.prepare('INSERT INTO other_process_checkpoint_write (value) VALUES (?)').run('preserved');",
          "process.stdout.write('locked\\n');",
          "setTimeout(() => { db.exec('COMMIT'); db.close(); }, 150);",
        ].join(" "),
      ],
      {
        env: { ...process.env, CHECKPOINT_DB: databasePath },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    await new Promise<void>((resolve, reject) => {
      child.once("error", reject);
      child.stdout.once("data", () => resolve());
    });
    const serialized = executeStoreCheckpoint9Migration({
      projectRoot: project,
      storeRoot: migrationRoot,
    });
    expect(serialized.status).toBe("not-required");
    if (child.exitCode === null) {
      await new Promise<void>((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`child exited ${code}`)));
      });
    } else {
      expect(child.exitCode).toBe(0);
    }
    const serializedDb = rawDatabase(databasePath);
    try {
      expect(readUserVersion(serializedDb)).toBe(CURRENT_STORE_SCHEMA_VERSION);
      expect(serializedDb.prepare("SELECT value FROM other_process_checkpoint_write").get())
        .toEqual({ value: "preserved" });
    } finally {
      serializedDb.close();
    }

    const root = storeRoot();
    const first = openStoreDatabase(root);
    const second = openStoreDatabase(root);
    try {
      expect(STORE_BUSY_TIMEOUT_MS).toBe(5000);
      first.db.exec("BEGIN IMMEDIATE");
      second.db.exec("PRAGMA busy_timeout = 1");
      // Planned failure point 5: a second writer cannot obtain the transaction lock.
      expect(() => createLifecycleRun(second.db, {
        projectId: "project-1",
        runId: "run-1",
        lifecycleStage: "design",
        committedAt: "2026-08-30T00:00:00.000Z",
      })).toThrow(/busy|locked/i);
      first.db.exec("ROLLBACK");
      expect(readLifecycleRun(second.db, "project-1", "run-1")).toBeNull();
    } finally {
      try { first.db.exec("ROLLBACK"); } catch { /* already rolled back */ }
      first.db.close();
      second.db.close();
    }
  });

  test("13: start creates one active lifecycle run and rejects unknown vocabulary", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    const started = await invokeOperation(
      "lifecycle.start",
      {
        repoRoot,
        storeRoot: root,
        runId: "run-start",
        lifecycleStage: "design",
        checkpoint: "authority accepted",
      },
      operationContext(),
    );
    expect(started.value).toMatchObject({
      status: "captured",
      run: {
        projectId: "project-1",
        runId: "run-start",
        runType: "lifecycle",
        lifecycleStage: "design",
        status: "active",
        version: 1,
      },
    });
    await expect(
      invokeOperation(
        "lifecycle.start",
        { repoRoot, storeRoot: root, runId: "bad-stage", lifecycleStage: "shipping" },
        operationContext(),
      ),
    ).rejects.toThrow();
    withStoreDatabase(root, (db) => {
      expect(listLifecycleRuns(db, "project-1")).toHaveLength(1);
    });
  });

  test("14: show and project-scoped list read active, paused, and every terminal status", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    withStoreDatabase(root, (db) => {
      const statuses = ["active", "paused", "completed", "failed", "abandoned"] as const;
      for (const status of statuses) {
        createLifecycleRun(db, {
          projectId: "project-1",
          runId: `run-${status}`,
          lifecycleStage: "work",
          committedAt: "2026-08-30T10:00:00.000Z",
        });
        if (status !== "active") {
          transitionLifecycleRun(db, {
            operation: operationForStatus(status),
            projectId: "project-1",
            runId: `run-${status}`,
            expectedVersion: 1,
            nextStatus: status,
            committedAt: "2026-08-30T10:01:00.000Z",
          });
        }
      }
    });

    for (const status of ["active", "paused", "completed", "failed", "abandoned"] as const) {
      const shown = await invokeOperation(
        "lifecycle.show",
        { repoRoot, storeRoot: root, runId: `run-${status}` },
        createExecutionContext({ surface: "test" }),
      );
      expect(shown.value).toMatchObject({ status: "found", run: { status } });
      expect(shown.value).not.toHaveProperty("receipt");
    }
    const listed = await invokeOperation(
      "lifecycle.list",
      { repoRoot, storeRoot: root },
      createExecutionContext({ surface: "test" }),
    );
    expect((listed.value as { runs: unknown[] }).runs).toHaveLength(5);
    expect(listed.value).not.toHaveProperty("receipt");
  });

  test("15: checkpoints accept active or paused, permit stage revisit, and reject terminal runs", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    const base = { repoRoot, storeRoot: root, runId: "run-checkpoint" };
    await invokeOperation(
      "lifecycle.start",
      { ...base, lifecycleStage: "release" },
      operationContext(),
    );
    const active = await invokeOperation(
      "lifecycle.checkpoint",
      { ...base, expectedVersion: 1, checkpoint: "revisit design", lifecycleStage: "design" },
      operationContext(),
    );
    expect(active.value).toMatchObject({ run: { lifecycleStage: "design", status: "active", version: 2 } });
    await invokeOperation("lifecycle.pause", { ...base, expectedVersion: 2 }, operationContext());
    const paused = await invokeOperation(
      "lifecycle.checkpoint",
      { ...base, expectedVersion: 3, checkpoint: "paused review", lifecycleStage: "prd" },
      operationContext(),
    );
    expect(paused.value).toMatchObject({ run: { lifecycleStage: "prd", status: "paused", version: 4 } });
    await invokeOperation("lifecycle.resume", { ...base, expectedVersion: 4 }, operationContext());
    await invokeOperation("lifecycle.complete", { ...base, expectedVersion: 5 }, operationContext());
    const terminalCheckpointError = await captureError(() =>
      invokeOperation(
        "lifecycle.checkpoint",
        { ...base, expectedVersion: 6, checkpoint: "too late" },
        operationContext(),
      ),
    );
    expect(serializeOperationError(terminalCheckpointError)).toMatchObject({
      code: "invalid-lifecycle-transition",
      operation: "lifecycle.checkpoint",
      runId: "run-checkpoint",
      currentStatus: "completed",
      allowedStatuses: ["active", "paused"],
    });
  });

  test("16: pause and resume enforce their exact source states", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    const base = { repoRoot, storeRoot: root, runId: "run-pause" };
    await invokeOperation("lifecycle.start", { ...base, lifecycleStage: "plan" }, operationContext());
    expect(serializeOperationError(await captureError(() =>
      invokeOperation("lifecycle.resume", { ...base, expectedVersion: 1 }, operationContext()),
    ))).toMatchObject({
      code: "invalid-lifecycle-transition",
      operation: "lifecycle.resume",
      currentStatus: "active",
      allowedStatuses: ["paused"],
    });
    const paused = await invokeOperation(
      "lifecycle.pause",
      { ...base, expectedVersion: 1 },
      operationContext(),
    );
    expect(paused.value).toMatchObject({ run: { status: "paused", version: 2 } });
    expect(serializeOperationError(await captureError(() =>
      invokeOperation("lifecycle.pause", { ...base, expectedVersion: 2 }, operationContext()),
    ))).toMatchObject({
      code: "invalid-lifecycle-transition",
      operation: "lifecycle.pause",
      currentStatus: "paused",
      allowedStatuses: ["active"],
    });
    const resumed = await invokeOperation(
      "lifecycle.resume",
      { ...base, expectedVersion: 2 },
      operationContext(),
    );
    expect(resumed.value).toMatchObject({ run: { status: "active", version: 3 } });
  });

  test("17: complete, fail, and abandon enforce the accepted terminal matrix", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    const start = async (runId: string) => {
      await invokeOperation(
        "lifecycle.start",
        { repoRoot, storeRoot: root, runId, lifecycleStage: "implementation" },
        operationContext(),
      );
    };

    await start("run-complete");
    const completed = await invokeOperation(
      "lifecycle.complete",
      { repoRoot, storeRoot: root, runId: "run-complete", expectedVersion: 1 },
      operationContext(),
    );
    expect(completed.value).toMatchObject({ run: { status: "completed", version: 2 } });
    expect(serializeOperationError(await captureError(() =>
      invokeOperation(
        "lifecycle.fail",
        { repoRoot, storeRoot: root, runId: "run-complete", expectedVersion: 2 },
        operationContext(),
      ),
    ))).toMatchObject({
      code: "invalid-lifecycle-transition",
      operation: "lifecycle.fail",
      currentStatus: "completed",
      allowedStatuses: ["active", "paused"],
    });

    for (const [runId, operation, status] of [
      ["run-fail", "lifecycle.fail", "failed"],
      ["run-abandon", "lifecycle.abandon", "abandoned"],
    ] as const) {
      await start(runId);
      await invokeOperation(
        "lifecycle.pause",
        { repoRoot, storeRoot: root, runId, expectedVersion: 1 },
        operationContext(),
      );
      if (operation === "lifecycle.abandon") {
        expect(serializeOperationError(await captureError(() =>
          invokeOperation(
            "lifecycle.complete",
            { repoRoot, storeRoot: root, runId, expectedVersion: 2 },
            operationContext(),
          ),
        ))).toMatchObject({
          code: "invalid-lifecycle-transition",
          operation: "lifecycle.complete",
          currentStatus: "paused",
          allowedStatuses: ["active"],
        });
      }
      const terminal = await invokeOperation(
        operation,
        { repoRoot, storeRoot: root, runId, expectedVersion: 2 },
        operationContext(),
      );
      expect(terminal.value).toMatchObject({ run: { status, version: 3 } });
    }
  });

  test("18: bounded evidence accepts every status and rejects unsafe fixed-platform references", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    mkdirSync(path.join(repoRoot, "docs", "evidence"), { recursive: true });
    const statuses = ["active", "paused", "completed", "failed", "abandoned"] as const;
    for (const status of statuses) {
      const runId = `evidence-${status}`;
      await invokeOperation(
        "lifecycle.start",
        { repoRoot, storeRoot: root, runId, lifecycleStage: "implementation" },
        operationContext(),
      );
      if (status !== "active") {
        withStoreDatabase(root, (db) => transitionLifecycleRun(db, {
          operation: operationForStatus(status),
          projectId: "project-1",
          runId,
          expectedVersion: 1,
          nextStatus: status,
          committedAt: "2026-08-30T11:00:00.000Z",
        }));
      }
      const expectedVersion = status === "active" ? 1 : 2;
      const attached = await invokeOperation(
        "lifecycle.attach-evidence",
        {
          repoRoot,
          storeRoot: root,
          runId,
          expectedVersion,
          evidenceId: `ref-${status}`,
          evidenceKind: "test-report",
          projectPath: `docs/evidence/${status}.json`,
        },
        operationContext(),
      );
      expect(attached.value).toMatchObject({
        run: { status, version: expectedVersion + 1 },
        evidence: { referenceType: "project-path" },
      });
    }

    const external = await invokeOperation(
      "lifecycle.attach-evidence",
      {
        repoRoot,
        storeRoot: root,
        runId: "evidence-completed",
        expectedVersion: 3,
        evidenceId: "external-ref",
        evidenceKind: "review",
        externalReference: "https://example.test/report?id=secret#fragment",
      },
      operationContext(),
    );
    expect(external.value).toMatchObject({
      run: { status: "completed", version: 4 },
      evidence: { reference: "https://example.test/report", referenceType: "external" },
    });

    const unsafePaths = [
      "/etc/passwd",
      "../outside.txt",
      "C:/Windows/System32/config",
      "C:\\Windows\\System32\\config",
      "//server/share/file",
      "\\\\server\\share\\file",
      "docs\\evidence\\report.json",
      "docs/evidence/\0secret.json",
    ];
    for (const projectPath of unsafePaths) {
      await expect(
        invokeOperation(
          "lifecycle.attach-evidence",
          {
            repoRoot,
            storeRoot: root,
            runId: "evidence-active",
            expectedVersion: 2,
            evidenceId: `unsafe-${unsafePaths.indexOf(projectPath)}`,
            evidenceKind: "review",
            projectPath,
          },
          operationContext(),
        ),
      ).rejects.toThrow(OperationError);
    }
    const outside = createTempDir("make-docs-p6-outside-");
    roots.push(outside);
    symlinkSync(outside, path.join(repoRoot, "docs", "evidence", "linked"), "dir");
    await expect(
      invokeOperation(
        "lifecycle.attach-evidence",
        {
          repoRoot,
          storeRoot: root,
          runId: "evidence-active",
          expectedVersion: 2,
          evidenceId: "symlink-ref",
          evidenceKind: "review",
          projectPath: "docs/evidence/linked/secret.txt",
        },
        operationContext(),
      ),
    ).rejects.toThrow(/symbolic link/);
    await expect(
      invokeOperation(
        "lifecycle.attach-evidence",
        {
          repoRoot,
          storeRoot: root,
          runId: "evidence-active",
          expectedVersion: 2,
          evidenceId: "body-ref",
          evidenceKind: "review",
          projectPath: "docs/evidence/report.json",
          body: "must never enter the Store",
        },
        operationContext(),
      ),
    ).rejects.toThrow();
  });

  test("19: Store failure returns exact run-capture-unavailable without repository write or receipt", async () => {
    const repoRoot = projectRoot();
    const manifestPath = path.join(repoRoot, ".make-docs", "manifest.json");
    const configPath = path.join(repoRoot, ".make-docs", "config.yaml");
    const configBefore = readFileSync(configPath, "utf8");
    const root = storeRoot();
    const opened = openStoreDatabase(root);
    opened.db.exec("PRAGMA user_version = 99");
    opened.db.close();

    const result = await invokeOperation(
      "lifecycle.start",
      { repoRoot, storeRoot: root, runId: "unavailable", lifecycleStage: "design" },
      operationContext(),
    );
    expect(result.value).toEqual({
      status: "run-capture-unavailable",
      operation: "lifecycle.start",
      projectId: "project-1",
      runId: "unavailable",
      repositoryMutation: false,
      automaticRetry: false,
      blocking: false,
      message: expect.stringContaining("supports up to version"),
    });
    expect(result.value).not.toHaveProperty("receipt");
    expect(existsSync(manifestPath)).toBe(false);
    expect(readFileSync(configPath, "utf8")).toBe(configBefore);
  });

  test("20: CLI and MCP keep exact IDs, canonical results, and one-winner concurrency", async () => {
    const repoRoot = projectRoot();
    const root = storeRoot();
    const machineRoot = createTempDir("make-docs-p6-mcp-home-");
    roots.push(machineRoot);
    vi.stubEnv("MAKE_DOCS_HOME", root);
    const executable = verifyMakeDocsExecutable({
      executablePath: path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "../dist/index.js",
      ),
    });
    const setup = await runSystemSetupCommand({
      dryRun: false,
      yes: true,
      harnesses: { codex: true, "claude-code": false },
      methods: { codex: "mcp" },
      executable,
      machineRoot,
      targetRoot: repoRoot,
      storeRoot: root,
    });
    expect(setup.status).toBe("configured");
    const configPath = path.join(repoRoot, ".make-docs/config.yaml");
    writeFileSync(configPath, `${readFileSync(configPath, "utf8")}harnessIntegrations:\n  - harness: codex\n    mode: narrow\n    method: mcp\n`);
    const mcpCallerIdentity = readNativeMcpConnection(CODEX_HARNESS_ADAPTER, machineRoot)!;
    const lifecycleIds = listOperations()
      .filter((operation) => operation.id.startsWith("lifecycle."))
      .map((operation) => operation.id);
    expect(lifecycleIds).toEqual([
      "lifecycle.start",
      "lifecycle.show",
      "lifecycle.list",
      "lifecycle.checkpoint",
      "lifecycle.pause",
      "lifecycle.resume",
      "lifecycle.attach-evidence",
      "lifecycle.complete",
      "lifecycle.fail",
      "lifecycle.abandon",
    ]);
    expect(listOperations().filter((operation) => lifecycleIds.includes(operation.id)))
      .toEqual(expect.arrayContaining(lifecycleIds.map((id) => expect.objectContaining({ id, status: "active" }))));
    expect(lifecycleIds.map(deriveMcpToolName)).toEqual([
      "lifecycle_start",
      "lifecycle_show",
      "lifecycle_list",
      "lifecycle_checkpoint",
      "lifecycle_pause",
      "lifecycle_resume",
      "lifecycle_attach_evidence",
      "lifecycle_complete",
      "lifecycle_fail",
      "lifecycle_abandon",
    ]);
    expect(listRunCliAdapters()).toEqual(expect.arrayContaining(lifecycleIds));

    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await runRunCommand([
      "lifecycle", "start",
      "--repo-root", repoRoot,
      "--store-root", root,
      "--run-id", "surface-run",
      "--stage", "design",
    ]);
    const cliStart = JSON.parse(String(stdout.mock.calls[0]![0])) as Record<string, unknown>;
    const mcpShow = await callWithMcpIdentity(mcpCallerIdentity, () =>
      callMakeDocsMcpTool("lifecycle_show", {
        repoRoot,
        storeRoot: root,
        runId: "surface-run",
      }),
    );
    expect(mcpShow.result).toMatchObject({ status: "found", run: cliStart.run });

    const contenders = await Promise.allSettled([
      runRunCommand([
        "lifecycle", "pause",
        "--repo-root", repoRoot,
        "--store-root", root,
        "--run-id", "surface-run",
        "--expected-version", "1",
      ]),
      callWithMcpIdentity(mcpCallerIdentity, () =>
        callMakeDocsMcpTool("lifecycle_fail", {
          repoRoot,
          storeRoot: root,
          runId: "surface-run",
          expectedVersion: 1,
          allowWrite: true,
        }),
      ),
    ]);
    expect(contenders.filter((entry) => entry.status === "fulfilled")).toHaveLength(1);
    expect(contenders.filter((entry) => entry.status === "rejected")).toHaveLength(1);
    withStoreDatabase(root, (db) => {
      expect(readLifecycleRun(db, "project-1", "surface-run")).toMatchObject({ version: 2 });
    });

    await invokeOperation(
      "lifecycle.start",
      { repoRoot, storeRoot: root, runId: "parity-run", lifecycleStage: "release" },
      operationContext(),
    );
    await invokeOperation(
      "lifecycle.complete",
      { repoRoot, storeRoot: root, runId: "parity-run", expectedVersion: 1 },
      operationContext(),
    );
    const cliError = serializeOperationError(await captureError(() => runRunCommand([
      "lifecycle", "pause",
      "--repo-root", repoRoot,
      "--store-root", root,
      "--run-id", "parity-run",
      "--expected-version", "2",
    ])));
    const mcpError = serializeOperationError(await captureError(() =>
      callWithMcpIdentity(mcpCallerIdentity, () =>
        callMakeDocsMcpTool("lifecycle_pause", {
          repoRoot,
          storeRoot: root,
          runId: "parity-run",
          expectedVersion: 2,
          allowWrite: true,
        }),
      ),
    ));
    expect(cliError).toEqual(mcpError);
    expect(cliError).toMatchObject({
      code: "invalid-lifecycle-transition",
      operation: "lifecycle.pause",
      runId: "parity-run",
      currentStatus: "completed",
      allowedStatuses: ["active"],
    });
  });
});
