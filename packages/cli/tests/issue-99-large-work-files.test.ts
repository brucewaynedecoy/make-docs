import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { executeStoreCheckpoint9Migration } from "../src/migration";
import { workExport } from "../src/operations/work/work-queue/queue";
import { syncWorkFiles } from "../src/operations/work/work-store/sync";
import { parseWorkFile } from "../src/operations/work/work-store/work-file";
import { classifyStoreCheckpoint9State, inspectStoreWriteGuard, migrateStoreDatabaseAtCheckpoint9, registerStoreWriteGuard, storeWriteGuardStatements } from "../src/store/database";
import { getInstallationCheckoutId } from "../src/store/installation-state";
import { listWorkUnits, readWorkStore } from "../src/store/work-store";
import { WORK_STORE_V8_STATEMENTS } from "../src/store/work-store-schema";

let temp: string, root: string, store: string;
const projectId = "large-work-fixture";
const now = new Date("2042-06-01T00:00:00Z");
const active = "docs/work/2042-01-01-w2-r0-active";
const archive = ".make-docs/archive/work/2042-01-01-w1-r0-history";
const first = `${active}/01-first.md`;

function write(file: string, text: string) {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, text);
}

beforeEach(() => {
  temp = mkdtempSync(path.join(tmpdir(), "large-work-"));
  root = path.join(temp, "project");
  store = path.join(temp, "store");
  vi.stubEnv("MAKE_DOCS_HOME", store);
  write(".make-docs/config.yaml", `projectId: ${projectId}\nprojectName: fixture\n`);
  getInstallationCheckoutId(root, store);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(temp, { recursive: true, force: true });
});

function phase(file: string, units: number, length: number, history = "Approved.") {
  const archived = file.startsWith(archive);
  const wave = archived ? 1 : 2;
  const number = Number(path.basename(file).slice(0, 2));
  const status = archived ? "closed" : "active";
  const coordinate = `W${wave} R0`;
  write(`${path.dirname(file)}/00-index.md`, `---\ntitle: "Fixture"\nstatus: "${status}"\ncoordinate: "${coordinate}"\n---\n\n# Fixture\n`);
  const tasks = Array.from({ length: units - 2 }, (_, i) => `- [${i || archived ? "x" : " "}] T${i + 1}: Task ${i + 1}.`).join("\n");
  const source = `---
title: "Phase ${number}"
status: "${status}"
coordinate: "${coordinate} P${number}"
---

# Phase ${number}

## Stage 1 - Build

### Tasks

${tasks}

## Decisions

${history}

## Evidence

`;
  const text = source.padEnd(length - 1, "a") + "\n";
  expect(text.length).toBe(length);
  write(file, text);
  return text;
}

const sync = () => syncWorkFiles(root, { storeRoot: store, now });
const units = () => readWorkStore(root, db => listWorkUnits(db, projectId), { storeRoot: store });
function verifyCopies(files: Map<string, string>) {
  const to = path.join(temp, "export");
  workExport(root, { storeRoot: store, now }, { to, quick: null, paths: [] });
  const records = units();
  for (const [file, text] of files) {
    expect(records.find(u => u.kind === "phase" && u.sourcePath === file)?.body === text).toBe(true);
    for (const base of [root, to]) expect(readFileSync(path.join(base, file)).equals(Buffer.from(text))).toBe(true);
  }
}

it.each([65535, 65536, 65537])("round trips %i ASCII characters and non-BMP history", length => {
  const text = phase(first, 4, length);
  expect(parseWorkFile(first, Buffer.from(text)).ok).toBe(true);
  sync();
  expect(units().find(u => u.kind === "phase")?.body === text).toBe(true);
  const grown = phase(first, 4, 73803, "Approved. 🧪".repeat(6000));
  sync();
  verifyCopies(new Map([[first, grown]]));
});

it("keeps large dependency and blocker arrays alongside other valid phases", () => {
  phase(first, 4, 500);
  const second = `${active}/02-large.md`;
  const bullets = Array.from({ length: 320 }, (_, i) => `- Owner ${i} approves ${"x".repeat(220)}.`).join("\n");
  const missing = Array.from({ length: 800 }, (_, i) => `- W9 R0 P${i + 1} is complete.`).join("\n");
  const status = "Awaiting review ".repeat(20).trim();
  write(second, phase(second, 3, 500).replace('status: "active"', `status: "${status}"`).replace("### Tasks", `### Dependencies

${bullets}
${missing}

### Blockers

${bullets}

### Tasks`));
  sync();
  const records = units();
  expect(records.filter(u => u.sourcePath === first)).toHaveLength(4);
  const stage = records.find(u => u.coordinate === "W2 R0 P2 S1")!;
  expect(records.find(u => u.coordinate === "W2 R0 P2")?.recordedStatus).toBe(status);
  expect(stage.gates).toHaveLength(320);
  expect(stage.blockers).toHaveLength(320);
  expect(stage.unresolvedDependencies).toHaveLength(800);
  for (const values of [stage.gates, stage.blockers, stage.unresolvedDependencies]) {
    expect(JSON.stringify(values).length).toBeGreaterThan(65536);
  }
});

it("imports all 129 units and resolves both archived references while retaining the gate", () => {
  const files = new Map<string, string>();
  for (const [file, count, size] of [[first, 16, 73803], [`${archive}/01-large.md`, 79, 207748], [`${archive}/02-large.md`, 34, 122909]] as const) {
    files.set(file, phase(file, count, size));
  }
  write(`${active}/02-consumer.md`, `---
title: "Consumer"
coordinate: "W2 R0 P2"
status: "active"
---

# Consumer

## Stage 1 - Publish

### Dependencies

- W1 R0 P1 is complete.
- W1 R0 P1 Stage 1 accepted.
- The owner approves this package.
`);
  const report = sync().import;
  expect(report.unresolvedDependencies).toEqual([]);
  expect(report.resolvedDependencies.map(d => d.dependsOn)).toEqual(["W1 R0 P1", "W1 R0 P1 S1"]);
  const imported = units();
  expect(imported.filter(u => files.has(u.sourcePath ?? ""))).toHaveLength(129);
  for (const [file, count] of [[first, 16], [`${archive}/01-large.md`, 79], [`${archive}/02-large.md`, 34]] as const) {
    const stored = imported.filter(u => u.sourcePath === file);
    expect(stored).toHaveLength(count);
    expect(stored.find(u => u.kind === "phase")?.recordedStatus).toBe(file === first ? "active" : "closed");
  }
  const consumer = imported.find(u => u.coordinate === "W2 R0 P2 S1")!;
  expect(consumer.dependencies.map(d => d.dependsOnStoreId)).toEqual(
    ["W1 R0 P1", "W1 R0 P1 S1"].map(coordinate => imported.find(u => u.coordinate === coordinate)!.storeId),
  );
  expect(consumer.gates).toMatchObject([{ met: false }]);
  sync();
  expect(units()).toEqual(imported);
  verifyCopies(files);
});

const rebuiltTables = ["work_units", "work_sync_ledger", "work_sync_conflicts"];
function syncRows() {
  const db = new DatabaseSync(path.join(store, "store.db"), { readOnly: true });
  try {
    return rebuiltTables.slice(1).map(table =>
      db.prepare(`SELECT rowid, * FROM ${table} ORDER BY rowid`).all());
  } finally {
    db.close();
  }
}

// Restore the historical constraints around populated work and sync records.
function schemaTenFixture() {
  const db = new DatabaseSync(path.join(store, "store.db"));
  try {
    registerStoreWriteGuard(db);
    db.exec("PRAGMA foreign_keys=OFF");
    for (const table of rebuiltTables) {
      db.exec(`CREATE TEMP TABLE original AS SELECT * FROM ${table}; DROP TABLE ${table}`);
      for (const sql of WORK_STORE_V8_STATEMENTS) {
        if (sql.startsWith(`CREATE TABLE ${table} (`) || sql.includes(` ON ${table} (`)) db.exec(sql);
      }
      db.exec(`INSERT INTO ${table} SELECT * FROM original; DROP TABLE temp.original`);
    }
    for (const sql of storeWriteGuardStatements(rebuiltTables)) db.exec(sql);
    db.exec("DELETE FROM store_schema_journal WHERE schema_version=11; PRAGMA user_version=10");
    expect(() => db.prepare("UPDATE work_units SET body=? WHERE kind='phase'").run("a".repeat(65537))).toThrow(/CHECK/);
  } finally {
    db.close();
  }
}

const journal = {
  receiptId: `sha256:${"a".repeat(64)}`, checkpoint: 9 as const, projectRootDigest: "0".repeat(64),
  snapshotId: `sha256:${"b".repeat(64)}`, committedAt: now.toISOString(), receiptJson: "{}",
};

it("upgrades populated sync tables and keeps every ID for 1,800 tasks and a companion file", () => {
  phase(first, 4, 500);
  const deleted = `${active}/02-deleted.md`;
  phase(deleted, 3, 500);
  sync();
  rmSync(path.join(root, deleted));
  sync();
  schemaTenFixture();
  const legacy = new DatabaseSync(path.join(store, "store.db"));
  try {
    registerStoreWriteGuard(legacy);
    const oversized = JSON.stringify(["x".repeat(65536)]);
    expect(() => legacy.prepare("UPDATE work_sync_ledger SET unit_store_ids_json=?").run(oversized)).toThrow(/CHECK/);
    expect(() => legacy.prepare("UPDATE work_sync_conflicts SET affected_unit_store_ids_json=?").run(oversized)).toThrow(/CHECK/);
  } finally {
    legacy.close();
  }
  const before = syncRows();
  expect(before[0]?.length).toBeGreaterThan(0);
  expect(before[1]?.length).toBeGreaterThan(0);
  expect(migrateStoreDatabaseAtCheckpoint9(store, journal).migrated).toBe(true);
  expect(syncRows()).toEqual(before);
  readWorkStore(root, db => {
    expect(inspectStoreWriteGuard(db)).toEqual([]);
    expect(db.prepare("SELECT name FROM sqlite_schema WHERE type='index' AND name='idx_work_units_parent'").get()).toBeDefined();
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  }, { storeRoot: store });

  const large = `${active}/03-many.md`;
  phase(large, 1802, 80000);
  phase(first, 5, 600);
  sync();
  const imported = units();
  expect(imported.filter(u => u.sourcePath === first)).toHaveLength(5);
  const ids = imported.filter(u => u.sourcePath === large).map(u => u.storeId).sort();
  expect(ids).toHaveLength(1802);
  expect(JSON.stringify(ids).length).toBeGreaterThan(65536);
  const ledger = syncRows()[0]!.find(row => row.target_path === large)!;
  expect(JSON.parse(String(ledger.unit_store_ids_json)).sort()).toEqual(ids);
  sync();
  expect(units()).toEqual(imported);
  rmSync(path.join(root, large));
  sync();
  const conflict = syncRows()[1]!.find(row => row.target_path === large)!;
  expect(JSON.parse(String(conflict.affected_unit_store_ids_json)).sort()).toEqual(ids);
}, 30000);

it("rolls back a late failure, restores the backup separately and keeps identities through growth", () => {
  const original = phase(first, 4, 65536);
  sync();
  const before = units();
  schemaTenFixture();
  const database = path.join(store, "store.db");
  const fault = new DatabaseSync(database);
  fault.exec("CREATE TRIGGER fail_receipt BEFORE INSERT ON store_migration_receipts BEGIN SELECT RAISE(ABORT,'receipt fault'); END");
  fault.close();
  expect(() => migrateStoreDatabaseAtCheckpoint9(store, journal)).toThrow(/receipt fault/);
  expect(classifyStoreCheckpoint9State(store)).toMatchObject({ state: "supported-legacy", schemaVersion: 10 });
  const check = new DatabaseSync(database);
  registerStoreWriteGuard(check);
  expect(() => check.prepare("UPDATE work_units SET body=? WHERE kind='phase'").run("x".repeat(65537))).toThrow(/CHECK/);
  check.exec("DROP TRIGGER fail_receipt");
  check.close();
  const execution = executeStoreCheckpoint9Migration({ projectRoot: root, storeRoot: store });
  if (!("storeOnly" in execution)) throw new Error("Expected a Store-only migration");
  const result = execution.migration;
  expect(result).toMatchObject({ previousSchemaVersion: 10, schemaVersion: 11, migrated: true });
  expect(units()).toEqual(before);
  const restored = path.join(temp, "restored");
  mkdirSync(restored);
  copyFileSync(result.backupPath!, path.join(restored, "store.db"));
  expect(classifyStoreCheckpoint9State(restored)).toMatchObject({ state: "supported-legacy", schemaVersion: 10 });
  const backup = new DatabaseSync(path.join(restored, "store.db"), { readOnly: true });
  expect(backup.prepare("SELECT body FROM work_units WHERE kind='phase'").get()?.body === original).toBe(true);
  backup.close();
  expect(migrateStoreDatabaseAtCheckpoint9(restored, journal).migrated).toBe(true);
  const grown = original + "\nAdditional evidence 🧪\n" + "b".repeat(75000);
  write(first, grown);
  sync();
  const after = units();
  expect(after.map(u => u.storeId)).toEqual(before.map(u => u.storeId));
  sync();
  expect(units()).toEqual(after);
  readWorkStore(root, db => {
    const receipt = db.prepare("SELECT receipt_json FROM store_migration_receipts WHERE source_schema_version=10").get() as {receipt_json: string};
    expect(JSON.parse(receipt.receipt_json)).toMatchObject({ from: 10, to: 11 });
    expect(inspectStoreWriteGuard(db)).toEqual([]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  }, { storeRoot: store });
  verifyCopies(new Map([[first, grown]]));
});
