import { applyGenericMcpSetup, prepareGenericMcpSetup } from "../src/generic-mcp-setup";
import { verifyMakeDocsExecutable } from "../src/harness-access";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { statSync, mkdirSync, writeFileSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import {
  applyStoreMigrations, CURRENT_STORE_SCHEMA_VERSION, openStoreSqliteConnection,
  readUserVersion, STORE_MIGRATIONS,
} from "../src/store/database";
import { callMakeDocsMcpTool } from "../src/mcp/tools";
import { defaultStoreMaintenanceEnvironment, evaluateStoreRules, findStoreBlockingLeftovers } from "../src/store/maintenance";
import { CLI_STORE_MAINTENANCE_VERSIONS } from "../src/operations/setup/store-ops";
import { reviewInstallations } from "../src/store/installation-review";
import { getStoreDatabasePath } from "../src/store/paths";

it("reviews only independently confirmed fixtures and preserves history across conversion and repeat", async () => {
  const store = mkdtempSync(path.join(os.tmpdir(), "review-"));
  const file = getStoreDatabasePath(store);
  let db = openStoreSqliteConnection(file);
  db.exec("PRAGMA journal_mode=WAL");
  const project = mkdtempSync(path.join(os.tmpdir(), "target-"));
  vi.stubEnv("MAKE_DOCS_HOME", store);
  const cli = fileURLToPath(new URL("../dist/index.js", import.meta.url));
  const plan = prepareGenericMcpSetup({ clientLabel: "review", storeRoot: store, executable: verifyMakeDocsExecutable({ executablePath: cli }) });
  const connection = (plan.configuration as { mcpServers: { "make-docs": { env: Record<string, string> } } }).mcpServers["make-docs"].env;
  applyGenericMcpSetup(plan);
  vi.stubEnv("MAKE_DOCS_MCP_CONNECTION_ID", connection.MAKE_DOCS_MCP_CONNECTION_ID);
  vi.stubEnv("MAKE_DOCS_MCP_CONNECTION_KEY", connection.MAKE_DOCS_MCP_CONNECTION_KEY);
  mkdirSync(path.join(project, ".make-docs"));
  writeFileSync(path.join(project, ".make-docs/config.yaml"), JSON.stringify({
    harnessIntegrations: [{ harness: "generic-mcp-review", mode: "narrow", method: "mcp", accessCeiling: { store: "read", project: "read", hostConfig: "none" } }],
  }));
  const now = new Date().toISOString();
  const root = (id: string) => path.join(store, "projects", id);
  mkdirSync(root("real"), { recursive: true });
  mkdirSync(root("new"));
  mkdirSync(root("second"));
  const confirmations = ["fixture", "nested", "real", "writer", "moved", "offline"].map(id => ({
    project_id: id, checkout_id: id, operation_id: id, created_at: now,
    ...(id === "nested" ? { disposedRoot: root("teardown") } : {}),
    disposedFixture: true as const, evidence: "synthetic test teardown receipt",
  }));
  const snapshot = () => readdirSync(store, { recursive: true, encoding: "utf8" }).sort().map(name => {
    const filename = path.join(store, name);
    const stat = statSync(filename);
    return [name, stat.isFile() ? createHash("sha256").update(readFileSync(filename)).digest("hex") : null];
  });
  const review = async () => {
    const before = snapshot();
    const initial = await reviewInstallations(store);
    expect(initial.operations.every(item => item.decision === "keep")).toBe(true);
    expect(initial.operations.find(item => item.operation_id === "fixture")?.reason)
      .toMatch(/--confirmations FILE.*confirmations array in setup_store_check/);
    const report = await reviewInstallations(store, confirmations);
    expect(report.operations.filter(item => item.decision === "abandoned-fixture").map(item => item.operation_id)).toEqual(["fixture", "nested"]);
    expect(report.unusedConfirmations.map(item => item.operation_id)).toEqual(confirmations.filter(item => !["fixture","nested"].includes(item.operation_id)).map(item => item.operation_id));
    expect(report.operations.find(item => item.operation_id === "offline")?.reason).toMatch(/Storage/);
    expect(report.operations.find(item => item.operation_id === "moved")?.reason).toMatch(/move/);
    expect(report.operations.find(item => item.operation_id === "real")?.reason).toBe("Checkout path exists");
    expect(snapshot()).toEqual(before);
    return report;
  };
  try {
    const refuse = async () => {
      db.close();
      const before = snapshot();
      await expect(reviewInstallations(store)).rejects.toThrow(/Unsupported Store schema/);
      const cliResult = spawnSync(process.execPath, [cli, "setup", "store", "check", "--installations"],
        { cwd: project, timeout: 5000, encoding: "utf8" });
      expect(cliResult.status).toBe(1);
      expect(cliResult.stderr).toContain("Unsupported Store schema");
      await expect(callMakeDocsMcpTool("setup_store_check", { targetRoot: project, installations: true }, { profile: "setup" }))
        .rejects.toThrow(/Unsupported Store schema/);
      expect(snapshot()).toEqual(before);
    };
    const afterEight = STORE_MIGRATIONS.splice(STORE_MIGRATIONS.findIndex(m => m.version > 8));
    try {
      expect(applyStoreMigrations(db, 0)).toBe(8);
    } finally {
      STORE_MIGRATIONS.push(...afterEight);
    }
    await refuse();
    db = openStoreSqliteConnection(file);
    const later = STORE_MIGRATIONS.splice(STORE_MIGRATIONS.findIndex(m => m.version > 9));
    try {
      expect(applyStoreMigrations(db, 8)).toBe(9);
    } finally {
      STORE_MIGRATIONS.push(...later);
    }
    const checkout = db.prepare(`INSERT INTO installation_checkouts
      (checkout_id,project_id,root_path,root_path_key,created_at) VALUES (?,?,?,?,?)`);
    checkout.run("second", "real", root("second"), root("second"), now);
    for (const id of ["fixture","nested","real","moved","new","offline","writer","unknown"]) {
      const folder = root(id === "offline" ? "drive/project" : id === "nested" ? "teardown/deep/project" : id);
      checkout.run(id, id === "new" ? "moved" : id, folder, folder, now);
      if (id !== "new") db.prepare(`INSERT INTO installation_operations
        (operation_id,checkout_id,operation,status,created_at) VALUES (?,?,'setup',?,?)`)
        .run(id, id, id === "fixture" ? "failed" : "pending", now);
    }
    db.prepare("INSERT INTO installation_steps VALUES ('fixture',1,'original','{}','{}',1)").run();
    const diagnostics = async () => {
      db.prepare("INSERT INTO installation_locks VALUES (?,?,?,?,?)").run(root("writer"), "test", process.pid, os.hostname(), now);
      expect((await review()).operations.find(item => item.operation_id === "writer")).toMatchObject({
        root_path: root("writer"), lockStatus: "alive", decision: "keep",
      });
      for (const state of ["alive", "dead", "unknown"] as const) {
        for (const missing of ["proven", "unknown"] as const) {
          const env = { ...defaultStoreMaintenanceEnvironment(CLI_STORE_MAINTENANCE_VERSIONS),
            liveness: () => state, folderMissing: () => missing, processList: () => [] };
          const rows = findStoreBlockingLeftovers(db, env, evaluateStoreRules(db, env, { simulateRule005: false }));
          const writer = rows.filter(row => row.key === "writer" || row.key === root("writer"));
          if (state === "alive") expect(writer).toEqual([]);
          else {
            expect(writer.map(row => row.id)).toEqual(["STORE-LEFTOVER-005","STORE-LEFTOVER-004"]);
            for (const row of writer) {
              expect(row.nextAction).toContain("Do not roll back");
              expect(row.nextAction).not.toContain("state recover");
            }
          }
          const fixture = rows.find(row => row.key === "fixture")!;
          expect(fixture.blocks).toContain("Tool uninstall and Store removal");
          expect(fixture.why).toContain(missing === "proven" ? "was not found" : "could not be checked");
          expect(fixture.nextAction).toContain("disconnected drive");
        }
      }
      if (readUserVersion(db) === 9) {
        expect(() => applyStoreMigrations(db, 9)).toThrow(/quiescence/);
        expect(readUserVersion(db)).toBe(9);
      }
      db.exec("DELETE FROM installation_locks WHERE token='test'");
    };
    await diagnostics();
    const unlocked = confirmations.findIndex(item => item.operation_id === "writer");
    confirmations.splice(unlocked, 1);
    const original = await review();
    expect(() => reviewInstallations(store, [null])).toThrow();
    expect(() => reviewInstallations(store, [{ ...confirmations[0], evidence: 1 }])).toThrow();
    const evidence = path.join(store, "confirmations.json");
    writeFileSync(evidence, JSON.stringify(confirmations));
    const malformed = path.join(project, "malformed.json");
    writeFileSync(malformed, "[");
    const surfaces = async () => {
      const schema = readUserVersion(db);
      db.close();
      expect(readdirSync(store)).not.toContain("store.db-wal");
      const before = snapshot();
      try {
        if (schema === 9) {
          for (const [args, message] of [
            [["--confirmations", evidence], "--confirmations requires --installations"],
            [["--installations", "--confirmations"], "Supply a JSON file"],
            [["--installations", "--confirmations", malformed], "Cannot read the confirmations file as JSON"],
          ] as const) {
            const result = spawnSync(process.execPath, [cli, "setup", "store", "check", ...args],
              { encoding: "utf8", cwd: project, timeout: 5000 });
            expect(result.status).toBe(1);
            expect(result.stderr).toContain(message);
            expect(snapshot()).toEqual(before);
          }
        }
        const preview = execFileSync(process.execPath, [
          cli, "setup", "store", "check", "--installations", "--confirmations", evidence,
        ], { encoding: "utf8", cwd: project, timeout: 5000 });
        expect(JSON.parse(preview)).toEqual(await review());
        expect(snapshot()).toEqual(before);
        const response = await callMakeDocsMcpTool("setup_store_check", { targetRoot: project, installations: true, confirmations }, { profile: "setup" });
        expect(response.result).toEqual(JSON.parse(preview));
        expect(snapshot()).toEqual(before);
      } finally {
        db = openStoreSqliteConnection(file);
      }
    };
    await surfaces();
    const history = () => ["installation_operations","installation_steps"].map(table =>
      db.prepare(`SELECT * FROM ${table} ORDER BY operation_id`).all());
    const rows = history();
    for (let pass = 0; pass < 2; pass++) {
      expect(applyStoreMigrations(db, readUserVersion(db))).toBe(CURRENT_STORE_SCHEMA_VERSION);
      await diagnostics();
      await surfaces();
      expect(await review()).toEqual({ ...original, schema: CURRENT_STORE_SCHEMA_VERSION });
      expect(history()).toEqual(rows);
    }
    db.exec(`PRAGMA user_version = ${CURRENT_STORE_SCHEMA_VERSION + 1}`);
    await refuse();
  } finally {
    vi.unstubAllEnvs();
    if (db.isOpen) db.close();
  }
});
