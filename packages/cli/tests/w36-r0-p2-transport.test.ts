import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  __setCodexValidationFaultForTests,
  inspectCodex,
} from "../src/harness-access/codex-mcp";
import { fingerprintEntry } from "../src/harness-access/contract";
import { runSystemSetupCommand } from "../src/setup-system";
import { recordHarnessIntegrationReceipt } from "../src/store/harness-integration-receipts";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  appendFileSync,
  cpSync,
  readdirSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterEach, expect, it } from "vitest";
import {
  createMcpConnection,
  hashMcpConnectionKey,
  matchMcpConnection,
} from "../src/mcp-connection";
import {
  requireFirstPartyHarnessAdapter,
  verifyMakeDocsExecutable,
} from "../src/harness-access";
import { readNativeMcpConnection } from "../src/harness-access/native";
import {
  loadGlobalConfig,
  writeGlobalConfig,
} from "../src/store/global-config";
import { readCurrentHarnessIntegrationReceipt } from "../src/store/harness-integration-receipts";
import {
  prepareSystemSetupCommand,
  applyPreparedSystemSetup,
} from "../src/setup-system";
import { getGlobalConfigPath, getStoreDatabasePath } from "../src/store/paths";
import { migrateStoreOnly } from "../src/migration";

const CLI = path.resolve("dist/index.js");
const roots: string[] = [];
afterEach(() => {
  __setCodexValidationFaultForTests(null);
  roots
    .splice(0)
    .forEach((root) => rmSync(root, { recursive: true, force: true }));
});
type Harness = "codex" | "claude-code" | "github-copilot";
function fixture(harness: Harness, cli = CLI) {
  const root = mkdtempSync(path.join(os.tmpdir(), "w36-p1-transport-"));
  roots.push(root);
  const home = path.join(root, "home"),
    store = path.join(root, "store"),
    project = path.join(root, "project");
  mkdirSync(home);
  mkdirSync(project);
  const env: Record<string, string> = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined &&
        [
          "PATH",
          "TMPDIR",
          "TMP",
          "TEMP",
          "SystemRoot",
          "WINDIR",
          "PATHEXT",
          "LANG",
          "LC_ALL",
        ].includes(entry[0]),
    ),
  );
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    MAKE_DOCS_HOME: store,
    CODEX_HOME: path.join(home, ".codex"),
    CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
    COPILOT_HOME: path.join(home, ".copilot"),
    XDG_CONFIG_HOME: path.join(home, ".config"),
    npm_config_prefix: path.join(root, "prefix"),
    NPM_CONFIG_USERCONFIG: path.join(home, ".npmrc"),
  });
  if (!env.MAKE_DOCS_HOME || !path.isAbsolute(env.MAKE_DOCS_HOME))
    throw new Error("Unsafe fixture Store");
  const adapter = requireFirstPartyHarnessAdapter(harness);
  const file = path.join(
    home,
    adapter.methods
      .find((method) => method.id === "mcp")!
      .nativeFile("machine"),
  );
  const methodFlags = [
    ...(harness !== "codex" ? ["--no-codex"] : []),
    ...(harness !== "claude-code" ? ["--no-claude-code"] : []),
    `--${harness}-method`,
    "mcp",
  ];
  function run(
    extra: string[] = [],
    binary = cli,
    initial = false,
    overrides = {},
  ) {
    const child = spawnSync(
      process.execPath,
      [
        binary,
        "setup",
        ...(initial ? [] : ["system"]),
        "--yes",
        "--json",
        "--target",
        project,
        ...methodFlags,
        ...(initial ? ["--no-skills"] : []),
        ...extra,
      ],
      {
        env: { ...env, ...overrides },
        cwd: project,
        encoding: "utf8",
        timeout: 60_000,
      },
    );
    if (child.error) throw child.error;
    // Do not include native entries or credentials in assertion diagnostics.
    if (!child.stdout.trim().startsWith("{"))
      throw new Error(
        `Setup returned no JSON (exit ${child.status}): ${child.stderr.slice(0, 400)}`,
      );
    const result = JSON.parse(child.stdout);
    if (process.env.W36_P1_CAPTURE)
      appendFileSync(
        process.env.W36_P1_CAPTURE,
        JSON.stringify({
          surface: "CLI",
          harness,
          initial,
          extra,
          states: result.machine?.states,
        }) + "\n",
      );
    return result;
  }
  async function mcp(
    name: "setup_status" | "setup_plan",
    rotateMcp = false,
    overrides = {},
    binary = cli,
    inputs: Record<string, unknown> = {},
  ) {
    const client = new Client(
      { name: "w36-p1-proof", version: "1.0.0" },
      { capabilities: {} },
    );
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [binary, "mcp", "--profile", "setup"],
      cwd: project,
      env: { ...env, ...overrides },
      stderr: "pipe",
    });
    await client.connect(transport);
    try {
      const response = await client.callTool({
        name,
        arguments: {
          targetDir: project,
          methods: { [harness]: "mcp" },
          ...(rotateMcp ? { rotateMcp: true } : {}),
          ...inputs,
        },
      });
      if (response.isError) throw new Error(`MCP ${name} failed`);
      const block = (
        response.content as Array<{ type: string; text?: string }>
      ).find((item) => item.type === "text");
      const payload = JSON.parse(block!.text!);
      if (process.env.W36_P1_CAPTURE)
        appendFileSync(
          process.env.W36_P1_CAPTURE,
          JSON.stringify({
            surface: "MCP",
            harness,
            tool: name,
            rotateMcp,
            states: payload.result.machine?.states,
          }) + "\n",
        );
      return payload.result;
    } finally {
      await client.close();
    }
  }
  async function accepts(
    connection: { id: string; key: string },
    overrides = {},
    binary = cli,
  ) {
    const client = new Client(
      { name: "w36-p1-auth-proof", version: "1.0.0" },
      { capabilities: {} },
    );
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [binary, "mcp"],
      cwd: project,
      env: {
        ...env,
        ...overrides,
        MAKE_DOCS_MCP_CONNECTION_ID: connection.id,
        MAKE_DOCS_MCP_CONNECTION_KEY: connection.key,
      },
      stderr: "pipe",
    });
    await client.connect(transport);
    try {
      const response = await client.callTool({
        name: "project_state_status",
        arguments: { targetRoot: project },
      });
      return response.isError !== true;
    } finally {
      await client.close();
    }
  }
  const connection = () => readNativeMcpConnection(adapter, home)!;
  const snapshot = () => ({
    bytes: readFileSync(file),
    mtime: statSync(file).mtimeMs,
  });
  const row = (result: any) =>
    result.machine.states.find((state: any) => state.harness === harness);
  return {
    adapter,
    root,
    home,
    store,
    project,
    env,
    file,
    run,
    mcp,
    accepts,
    connection,
    snapshot,
    row,
    harness,
  };
}

it("MD12-R10/R12/R13/R15/R21/R33: Codex semantic CLI and MCP decisions", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  const original = readFileSync(f.file, "utf8");
  const reformatted =
    original
      .replace(/^# make-docs:begin.*\n/m, "")
      .replace(/command = "([^"\n]*)"/, "command = '$1'") +
    "\n[unrelated]\nvalue = 12\n";
  writeFileSync(f.file, reformatted);
  for (const result of [f.run(["--dry-run"]), await f.mcp("setup_plan")])
    expect(f.row(result)).toMatchObject({
      state: "current",
      keyDecision: "keep",
    });
  const snap = f.snapshot();
  f.run();
  expect(f.snapshot()).toEqual(snap);
  writeFileSync(
    f.file,
    reformatted.replace(/^command = .*$/m, 'command = "/wrapper"'),
  );
  for (const result of [f.run(["--dry-run"]), await f.mcp("setup_plan")])
    expect(f.row(result)).toMatchObject({
      state: "blocked",
      keyDecision: "keep",
    });
  expect(f.run(["--replace-mcp-entry", "codex"]).status).toBe("configured");
  expect(readFileSync(f.file, "utf8")).toContain("[unrelated]\nvalue = 12");
  for (const bad of [
    '[mcp_servers]\nmake_docs = {command="x"}\n',
    original + "\n[mcp_servers.make_docs]\n",
  ]) {
    writeFileSync(f.file, bad);
    const before = f.snapshot();
    for (const result of [f.run(["--dry-run"]), await f.mcp("setup_plan")])
      expect(f.row(result).state).toBe("blocked");
    expect(f.snapshot()).toEqual(before);
  }
}, 90000);
const OLD = process.env.W36_PUBLISHED_CLI;
function convertPublishedStore(f: ReturnType<typeof fixture>) {
  // A full setup would migrate the receipt before these tests exercise setup system.
  const published = receipt(f);
  expect(typeof published.entries[0]!.value).toBe("string");
  expect(migrateStoreOnly(f.store, 9).schemaVersion).toBe(11);
  expect(receipt(f).operationId).toBe(published.operationId);
  expect(typeof receipt(f).entries[0]!.value).toBe("string");
}

it.skipIf(!OLD)(
  "MD12-R11/R29/R31/R38: published 2.1.1 durable receipt migrates and old client never overwrites semantic receipt",
  async () => {
    const f = fixture("codex", OLD);
    f.run([], OLD, true);
    const before = f.connection();
    const prior = f.snapshot();
    expect(f.run([], CLI).status).toBe("recovery");
    expect(f.snapshot()).toEqual(prior);
    convertPublishedStore(f);
    for (const result of [
      f.run(["--dry-run"], CLI),
      await f.mcp("setup_plan", false, {}, CLI),
    ])
      expect(f.row(result)).toMatchObject({
        state: "update",
        keyDecision: "keep",
      });
    expect(f.run([], CLI).status).toBe("configured");
    expect(f.connection()).toEqual(before);
    const migrated = receipt(f);
    expect(migrated.entries[0]!.value).toMatchObject({
      format: "codex-mcp-semantic-v1",
    });
    expect(JSON.stringify(migrated).includes(before.key)).toBe(false);
    const other = path.join(f.root, "older-project");
    mkdirSync(other);
    const snap = f.snapshot();
    const globalBefore = readFileSync(getGlobalConfigPath(f.store));
    const assertOlderReadOnly = () => {
      const current = readCurrentHarnessIntegrationReceipt(f.project, f.store, "machine", "codex", "mcp")!;
      expect(current.operationId).toBe(migrated.operationId);
      expect(current.entries[0]!.value).toMatchObject({ format: "codex-mcp-semantic-v1" });
      expect(readFileSync(getGlobalConfigPath(f.store))).toEqual(globalBefore);
    };
    const result = f.run(["--target", other], OLD);
    assertOlderReadOnly();
    expect(f.snapshot()).toEqual(snap);
    // Force a launch difference from the older binary's own path, then request its repair/rotation.
    // Its historical planner wants a different entry, but must still preserve semantic-receipt ownership.
    const changed = readFileSync(f.file, "utf8").replace(
      /^command = .*$/m,
      'command = "/a-different-launch"',
    );
    writeFileSync(f.file, changed);
    const changedSnap = f.snapshot();
    expect(changed.includes(OLD!)).toBe(false);
    const oldDist = path.dirname(OLD!);
    const moduleFile = readdirSync(oldDist).find(
      (name) =>
        name.endsWith(".js") &&
        readFileSync(path.join(oldDist, name), "utf8").includes(
          "function requireFirstPartyHarnessAdapter(",
        ),
    )!;
    const oldApi = await import(
      /* @vite-ignore */ pathToFileURL(path.join(oldDist, moduleFile)).href
    );
    const cleanHome = path.join(f.root, "old-desired-home");
    mkdirSync(cleanHome);
    const oldPlan = oldApi
      .requireFirstPartyHarnessAdapter("codex")
      .plan({
        method: "mcp",
        scope: "machine",
        root: cleanHome,
        executable: oldApi.verifyMakeDocsExecutable({ executablePath: OLD }),
      });
    expect(
      inspectCodex(String(oldPlan.changes[0].afterEntryValue)).table.command ===
        oldApi.verifyMakeDocsExecutable({ executablePath: OLD }).path,
    ).toBe(true);
    expect(inspectCodex(changed).table.command).not.toBe(OLD);
    f.run(["--target", other, "--rotate-mcp"], OLD);
    assertOlderReadOnly();
    expect(f.snapshot()).toEqual(changedSnap);
  },
  90000,
);
function options(f: ReturnType<typeof fixture>, extra = {}) {
  return {
    targetRoot: f.project,
    storeRoot: f.store,
    machineRoot: f.home,
    executable: verifyMakeDocsExecutable({ executablePath: CLI }),
    dryRun: false,
    yes: true,
    harnesses: { codex: true, "claude-code": false, "github-copilot": false },
    methods: { codex: "mcp" as const },
    ...extra,
  };
}
function receipt(f: ReturnType<typeof fixture>) {
  return readCurrentHarnessIntegrationReceipt(
    f.project,
    f.store,
    "machine",
    "codex",
    "mcp",
  )!;
}
function tamperReceipt(
  f: ReturnType<typeof fixture>,
  mutate: (value: any) => void,
) {
  const db = new DatabaseSync(getStoreDatabasePath(f.store));
  db.function("make_docs_write_guard", () => null);
  try {
    const rows = db
      .prepare(
        "SELECT operation_id,metadata_json FROM tool_operations WHERE operation IN ('setup.system.receipt','setup.system.receipt-current')",
      )
      .all() as { operation_id: string; metadata_json: string }[];
    for (const row of rows) {
      const value = JSON.parse(row.metadata_json);
      if (value.harnessId !== "codex") continue;
      mutate(value);
      db.prepare(
        "UPDATE tool_operations SET metadata_json=? WHERE operation_id=?",
      ).run(JSON.stringify(value), row.operation_id);
    }
  } finally {
    db.close();
  }
}
async function both(
  f: ReturnType<typeof fixture>,
  expected: Record<string, unknown>,
  flags: string[] = [],
  inputs: Record<string, unknown> = {},
) {
  for (const result of [
    f.run(["--dry-run", ...flags], CLI),
    await f.mcp("setup_plan", flags.includes("--rotate-mcp"), {}, CLI, inputs),
  ])
    expect(f.row(result)).toMatchObject(expected);
}
for (const binary of [CLI, OLD].filter(Boolean) as string[]) {
  it(`MD12-R8/R11/R29: saved real Codex 0.172 rewrite with ${binary === CLI ? "candidate" : "published"} receipt`, async () => {
    const f = fixture("codex", binary);
    f.run([], binary, true);
    if (binary !== CLI) convertPublishedStore(f);
    const connection = f.connection();
    const old = inspectCodex(readFileSync(f.file, "utf8"));
    let saved = readFileSync(
      path.resolve("tests/fixtures/w36/codex-0.172-rewrite.toml"),
      "utf8",
    );
    saved = saved
      .replace("<fixture-command>", old.table.command.replaceAll("\\", "\\\\"))
      .replace("00000000-0000-0000-0000-000000000001", connection.id)
      .replace("fixture-key-only", connection.key);
    writeFileSync(f.file, saved);
    const snap = f.snapshot();
    await both(f, {
      state: binary === CLI ? "current" : "update",
      keyDecision: "keep",
      ...(binary !== CLI ? { legacyProof: "reconstructed" } : {}),
    });
    const extra = saved.slice(saved.indexOf("[mcp_servers.unrelated]"));
    f.run([], CLI);
    expect(f.connection()).toEqual(connection);
    expect(readFileSync(f.file, "utf8")).toContain(extra);
    if (binary === CLI) expect(f.snapshot()).toEqual(snap);
    expect(receipt(f).entries[0]!.value).toEqual(
      inspectCodex(readFileSync(f.file, "utf8")).value,
    );
  }, 90000);
  for (const broken of [
    "missing",
    "other-harness",
    "wrapper",
    "different-valid-id",
    "tampered-digest",
    "bad-structure",
  ] as const) {
    it(`MD12-R7/R25/R26/R27/R28/R30/R34/R35/R36/R37: ${binary === CLI ? "semantic" : "legacy"} ${broken}`, async () => {
      const f = fixture("codex", binary);
      f.run([], binary, true);
      if (binary !== CLI) convertPublishedStore(f);
      const original = f.connection();
      if (broken === "tampered-digest")
        tamperReceipt(
          f,
          (r) => (r.entries[0].entryFingerprint = "a".repeat(64)),
        );
      if (broken === "bad-structure")
        tamperReceipt(f, (r) => {
          if (typeof r.entries[0].value === "string")
            r.entries[0].value = r.entries[0].value.replace(
              "MAKE_DOCS_MCP_CONNECTION_KEY",
              "REMOVED_KEY",
            );
          else r.adapterVersion = 999;
        });
      let source = readFileSync(f.file, "utf8");
      if (broken === "wrapper")
        source = source
          .replace(/^command = .*$/m, 'command = "/wrapper"')
          .replace(/^MAKE_DOCS_MCP_CONNECTION_KEY.*\n?/m, "");
      if (broken === "missing")
        source = source.replace(/^MAKE_DOCS_MCP_CONNECTION_KEY.*\n?/m, "");
      let other: ReturnType<typeof createMcpConnection> | undefined;
      if (broken === "other-harness" || broken === "different-valid-id") {
        const harness = broken === "other-harness" ? "claude-code" : "codex";
        other = createMcpConnection(harness);
        const config = loadGlobalConfig(f.store).config;
        config.settings.harnesses[harness] = {
          ...config.settings.harnesses[harness],
          selected: true,
          maximumMethod: "mcp",
          mcpConnection: {
            id: other.id,
            keySha256: hashMcpConnectionKey(other.key),
            owner: harness,
            active: true,
            method: "mcp",
          },
        };
        writeGlobalConfig(f.store, config);
        source = source
          .replace(original.id, other.id)
          .replace(original.key, other.key);
      }
      // Equal desired launch is an equal-value adopt, even when it differs from the recorded launch.
      if (broken === "different-valid-id")
        source = source.replace(
          /^command = .*$/m,
          `command = ${JSON.stringify(CLI)}`,
        );
      writeFileSync(f.file, source);
      const snap = f.snapshot();
      if (broken === "wrapper") {
        await both(f, {
          state: "blocked",
          entryState: "owned-user-changed",
          keyReason: "launch-changed",
        });
        expect(f.snapshot()).toEqual(snap);
        return;
      }
      if (broken === "tampered-digest" || broken === "bad-structure") {
        // Source receipt from a different executable makes U1/U2's no-identity protection observable.
        if (binary === CLI) {
          source = source.replace(/^command = .*$/m, 'command = "/wrapper"');
          writeFileSync(f.file, source);
        }
        await both(f, {
          state: "blocked",
          entryState: "owned-user-changed",
          receiptState: "receipt-unreadable",
          keyDecision: "keep",
        });
        const before = f.connection();
        expect(f.run(["--replace-mcp-entry", "codex"], CLI).status).toBe(
          "configured",
        );
        expect(f.connection()).toEqual(before);
        return;
      }
      await both(
        f,
        broken === "different-valid-id"
          ? {
              state: "current",
              keyDecision: "keep",
              ...(binary !== CLI ? { legacyProof: "identity-only" } : {}),
            }
          : {
              state: "pending",
              keyDecision: "rotate",
              keyReason: broken === "missing" ? "unreadable" : "other-harness",
              ...(binary !== CLI ? { legacyProof: "identity-only" } : {}),
            },
      );
      f.run([], CLI);
      if (broken === "different-valid-id") {
        expect(f.connection()).toEqual({ id: other!.id, key: other!.key });
        expect(f.snapshot()).toEqual(snap);
      } else {
        expect(f.connection().key).not.toBe(original.key);
        if (other)
          expect(
            matchMcpConnection(
              loadGlobalConfig(f.store).config.settings.harnesses,
              "claude-code",
              other.id,
              other.key,
            ),
          ).not.toBeNull();
      }
      const durable = receipt(f);
      expect(durable.entries[0]!.entryFingerprint).toBe(
        fingerprintEntry(durable.entries[0]!.value),
      );
      expect(JSON.stringify(durable)).not.toContain(f.connection().key);
    }, 90000);
  }
}
it("MD12-R22: failed post-edit validation leaves native bytes and time unchanged", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  await both(f, { state: "pending" }, ["--rotate-mcp"]);
  const snap = f.snapshot();
  const prepared = await prepareSystemSetupCommand(
    options(f, { rotateMcp: true }),
  );
  __setCodexValidationFaultForTests(
    (candidate) => candidate + "\n[mcp_servers.make_docs]\n",
  );
  const failed = await applyPreparedSystemSetup(prepared);
  expect(failed.configured).toEqual([]);
  expect(failed.failedCondition).toContain("malformed");
  expect(f.snapshot()).toEqual(snap);
});
it("MD12-R23: real removal plan retains unknown settings after CLI/MCP inspection", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  writeFileSync(f.file, readFileSync(f.file, "utf8") + '\nOTHER = "keep"\n');
  await both(f, { state: "current" });
  const adapter = f.adapter,
    executable = verifyMakeDocsExecutable({ executablePath: CLI });
  const plan = adapter.planRemoval({
    method: "mcp",
    scope: "machine",
    root: f.home,
    executable,
    receipt: receipt(f),
  });
  expect(plan.nextAction).toContain("Unowned settings");
  adapter.applyRemoval({ plan, approved: true });
  expect(readFileSync(f.file, "utf8")).toContain('OTHER = "keep"');
  expect(readFileSync(f.file, "utf8")).not.toContain(
    "MAKE_DOCS_MCP_CONNECTION",
  );
});
it("MD12-R34: persistIntent false leaves a linked legacy receipt identity-only with a different valid ID", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  await runSystemSetupCommand(
    options(f, { rotateMcp: true, persistIntent: false }),
  );
  const native = f.connection(),
    config = loadGlobalConfig(f.store).config;
  expect(config.settings.harnesses.codex!.mcpConnection!.id).not.toBe(
    native.id,
  );
  const current = receipt(f);
  expect((current.entries[0]!.value as any).env.id).toBe(native.id);
  const prepared = await prepareSystemSetupCommand(options(f));
  expect(prepared.plans[0]?.keyDecision).toBe("rotate");
});
it("MD12-R21/R14/R6: replace authority is per harness in CLI and MCP; alternate Store needs rotation", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  const original = f.connection();
  writeFileSync(
    f.file,
    readFileSync(f.file, "utf8").replace(
      /^command = .*$/m,
      'command = "/wrapper"',
    ),
  );
  await both(f, { state: "blocked" }, ["--replace-mcp-entry", "claude-code"], {
    replaceMcpEntry: ["claude-code"],
  });
  await both(
    f,
    { state: "update", keyDecision: "keep" },
    ["--replace-mcp-entry", "codex"],
    { replaceMcpEntry: ["codex"] },
  );
  const alternateFixture = fixture("claude-code");
  alternateFixture.run([], CLI, true);
  const alternate = alternateFixture.store;
  const snap = f.snapshot();
  for (const result of [
    f.run(["--dry-run", "--replace-mcp-entry", "codex"], CLI, false, {
      MAKE_DOCS_HOME: alternate,
    }),
    await f.mcp("setup_plan", false, { MAKE_DOCS_HOME: alternate }, CLI, {
      replaceMcpEntry: ["codex"],
    }),
  ])
    expect(f.row(result)).toMatchObject({
      state: "blocked",
      entryState: "untrusted",
      manualMcpEligible: false,
    });
  expect(f.snapshot()).toEqual(snap);
  const result = f.run(
    ["--rotate-mcp", "--replace-mcp-entry", "codex"],
    CLI,
    false,
    { MAKE_DOCS_HOME: alternate },
  );
  if (result.status !== "configured")
    throw new Error(result.failedCondition ?? result.status);
  expect(f.connection().key).not.toBe(original.key);
  expect(
    matchMcpConnection(
      loadGlobalConfig(f.store).config.settings.harnesses,
      "codex",
      original.id,
      original.key,
    ),
  ).not.toBeNull();
}, 60000);
it("MD12-R34: interruption after durable receipt, before intent, leaves the old intent and no guessed key link", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  const original = f.connection();
  const result = await runSystemSetupCommand(
    options(f, {
      rotateMcp: true,
      afterReceiptWriteForTests: () => {
        throw new Error("fixture stop after receipt");
      },
    }),
  );
  expect(result.status).toBe("recovery");
  expect(
    loadGlobalConfig(f.store).config.settings.harnesses.codex!.mcpConnection!
      .id,
  ).toBe(original.id);
  const native = f.connection(),
    stored = receipt(f);
  expect((stored.entries[0]!.value as any).env.id).toBe(native.id);
  expect(native.id).not.toBe(original.id);
  // Turn the verified native block into the historical durable shape through the real redacting writer.
  // This models the same interrupted link for legacy proof, without inventing a missing raw key.
  const block = readFileSync(f.file, "utf8").trimEnd();
  const legacy = {
    ...stored,
    operationId: "w36-interrupted-legacy",
    entries: [
      {
        ...stored.entries[0]!,
        value: block,
        entryFingerprint: fingerprintEntry(block),
      },
    ],
  };
  recordHarnessIntegrationReceipt(f.project, f.store, legacy);
  const prepared = await prepareSystemSetupCommand(options(f));
  expect(prepared.plans[0]).toMatchObject({
    keyDecision: "rotate",
    codexOwnership: { receiptIdentity: true, legacyProof: "identity-only" },
  });
  expect(JSON.stringify(receipt(f))).not.toContain(native.key);
});
it("MD12-R28/R38: equal desired launch adopts a changed receipt without native writes", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  const stored = receipt(f);
  const value = structuredClone(stored.entries[0]!.value) as any;
  value.command = "/recorded-old-launch";
  recordHarnessIntegrationReceipt(f.project, f.store, {
    ...stored,
    operationId: "w36-equal-adopt",
    entries: [
      {
        ...stored.entries[0]!,
        value,
        entryFingerprint: fingerprintEntry(value),
      },
    ],
  });
  const snap = f.snapshot();
  await both(f, {
    state: "current",
    fieldIntegrity: { command: "changed" },
    keyDecision: "keep",
  });
  f.run([], CLI);
  expect(f.snapshot()).toEqual(snap);
  const saved = receipt(f);
  expect((saved.entries[0]!.value as any).command).toBe(CLI);
  expect(saved.entries[0]!.entryFingerprint).toBe(
    fingerprintEntry(saved.entries[0]!.value),
  );
});
it("MA-2/MD12-R30: a caller-identity-only receipt falls back to key proof, without key-block reconstruction", async () => {
  const f = fixture("codex");
  f.run([], CLI, true);
  const stored = receipt(f);
  const block =
    '# make-docs:begin harness-access codex mcp\n[mcp_servers.make_docs]\ncommand = "/old-command"\nargs = ["mcp"]\n[mcp_servers.make_docs.env]\nMAKE_DOCS_HARNESS_CALLER_IDENTITY = "fixture-caller"\n# make-docs:end harness-access codex mcp';
  recordHarnessIntegrationReceipt(f.project, f.store, {
    ...stored,
    operationId: "w36-caller-only",
    entries: [
      {
        ...stored.entries[0]!,
        value: block,
        entryFingerprint: fingerprintEntry(block),
      },
    ],
  });
  await both(f, {
    state: "current",
    receiptIdentity: false,
    receiptState: "receipt-unreadable",
    legacyProof: "unreadable",
    keyDecision: "keep",
  });
});
it('MD12-R9/R12: a path update changes only the command token amid unknown settings and moved markers', async () => {
 const f=fixture('codex');f.run([],CLI,true);const stored=receipt(f);
 let source=readFileSync(f.file,'utf8').replace(/^command = .*$/m,'command  =  "/old/bin" # launch comment').replace('args = ["mcp"]','args = ["mcp"]\nstartup_timeout_sec = 9 # keep').replace('# make-docs:end','EXTRA = "keep" # env\n[unrelated]\nvalue = 1\n# make-docs:end');
 const value=inspectCodex(source).value!;recordHarnessIntegrationReceipt(f.project,f.store,{...stored,operationId:'w36-old-path',entries:[{...stored.entries[0]!,value,entryFingerprint:fingerprintEntry(value)}]});writeFileSync(f.file,source);
 await both(f,{state:'update',keyDecision:'keep',fieldChanges:[{field:'command',before:'/old/bin',after:CLI}]});f.run([],CLI);expect(readFileSync(f.file,'utf8')).toBe(source.replace('"/old/bin"',JSON.stringify(CLI)));
});
// Issue #88 item 2: the review text of an entry that setup writes again with the same key gives the true reason.
it('#88: a real path change says that Make Docs moved', async () => {
 const f=fixture('codex');f.run([],CLI,true);const stored=receipt(f);
 const source=readFileSync(f.file,'utf8').replace(/^command = .*$/m,'command = "/old/bin"');
 const value=inspectCodex(source).value!;recordHarnessIntegrationReceipt(f.project,f.store,{...stored,operationId:'issue-88-old-path',entries:[{...stored.entries[0]!,value,entryFingerprint:fingerprintEntry(value)}]});writeFileSync(f.file,source);
 for(const result of [f.run(['--dry-run'],CLI),await f.mcp('setup_plan',false,{},CLI)]){
  const row=f.row(result);expect(row).toMatchObject({state:'update',keyDecision:'keep',fieldChanges:[{field:'command',before:'/old/bin',after:CLI}]});
  expect(row.detail).toBe(`Make Docs moved to a new path. Setup updates the command in ${f.file}. The key stays the same. Restart Codex to use the new path.`);
 }
});
it('#88: a replacement that the person asked for does not say that Make Docs moved', async () => {
 const f=fixture('codex');f.run([],CLI,true);
 // The person changed the command by hand. Make Docs did not move.
 writeFileSync(f.file,readFileSync(f.file,'utf8').replace(/^command = .*$/m,'command = "/wrapper"'));
 for(const result of [f.run(['--dry-run','--replace-mcp-entry','codex'],CLI),await f.mcp('setup_plan',false,{},CLI,{replaceMcpEntry:['codex']})]){
  const row=f.row(result);expect(row).toMatchObject({state:'update',keyDecision:'keep'});
  expect(row.detail).toBe(`You asked to replace the Make Docs entry in ${f.file}. Setup writes the entry again. The key stays the same. Restart Codex.`);
  expect(row.detail).not.toMatch(/moved|new path/);
 }
});
it('MD12-R15/R33: every unsupported representation and malformed duplicate reports file and line without a paste', async () => {
 const f=fixture('codex');f.run([],CLI,true);
 for(const source of ['[mcp_servers]\nmake_docs.command="x"\n','[[mcp_servers.make_docs]]\ncommand="x"\n','[mcp_servers]\nmake_docs={command="x"}\n','[mcp_servers.make_docs]\ncommand="""multi\nline"""\n','[mcp_servers.make_docs]\ncommand="x"\ncommand="y"\n']) {
  writeFileSync(f.file,source);const before=f.snapshot();
  for(const result of [f.run(['--dry-run'],CLI),await f.mcp('setup_plan',false,{},CLI)]){const row=f.row(result);expect(['malformed','unsupported']).toContain(row.entryState);expect(row.file).toBe(f.file);expect(row.line).toBeGreaterThan(0);expect(row.nextAction??row.detail).toContain('Setup did not change it');expect(row.manualMcpEligible).toBe(false);}
  expect(f.snapshot()).toEqual(before);
 }
},60000);
it.skipIf(!OLD)('MD12-R11 EB3: replacing a published binary at the same path migrates only the receipt', async () => {
 const f=fixture('codex');const oldPrefix=path.resolve(path.dirname(OLD!),'../../../..'),runtime=path.join(f.root,'runtime');cpSync(oldPrefix,runtime,{recursive:true});const samePath=path.join(runtime,path.relative(oldPrefix,OLD!));
 f.run([],samePath,true);const before=f.connection(),snap=f.snapshot();expect(typeof receipt(f).entries[0]!.value).toBe('string');
 convertPublishedStore(f);
 // Replace the package payload together. The new planner reads its bundled
 // templates even when only the receipt needs to change.
 const packageRoot = path.dirname(path.dirname(samePath));
 for (const entry of ["package.json", "dist", "template", "skill-registry.json", "skill-registry.schema.json"]) {
   const dest = path.join(packageRoot, entry);
   rmSync(dest, {recursive:true, force:true});
   cpSync(path.resolve(entry), dest, {recursive:true});
 }
 cpSync(path.resolve('../../node_modules/smol-toml'),path.join(runtime,'node_modules/smol-toml'),{recursive:true});
 for(const result of [f.run(['--dry-run'],samePath),await f.mcp('setup_plan',false,{},samePath)])expect(f.row(result)).toMatchObject({state:'current',keyDecision:'keep',legacyProof:'reconstructed'});
 expect(typeof receipt(f).entries[0]!.value).toBe('string');expect(f.snapshot()).toEqual(snap);
 expect(f.run([],samePath).status).toBe('unchanged');expect(f.connection()).toEqual(before);expect(f.snapshot()).toEqual(snap);expect(receipt(f).entries[0]!.value).toEqual(inspectCodex(readFileSync(f.file,'utf8')).value);
},60000);
for(const invalidKey of [false,true])it(`missing launch settings restore safely with a separate review line; invalid key ${invalidKey}`,async()=>{
 const f=fixture('codex');f.run([],CLI,true);let text=readFileSync(f.file,'utf8').replace(/^(command|args)\s*=.*\n?/gm,'');if(invalidKey)text=text.replace(/^MAKE_DOCS_MCP_CONNECTION_KEY.*\n?/m,'');writeFileSync(f.file,text);
 for(const result of [f.run(['--dry-run'],CLI),await f.mcp('setup_plan',false,{},CLI)]){const row=f.row(result);expect(row).toMatchObject({state:invalidKey?'pending':'update',keyDecision:invalidKey?'rotate':'keep',fieldIntegrity:{command:'missing',args:'missing'}});expect(row.detail).toContain(invalidKey?'Setup also restores the missing command or args':'Setup restores command or args');}
 expect(f.run([],CLI).status).toBe('configured');const native=inspectCodex(readFileSync(f.file,'utf8'));expect(native.table.command).toBe(CLI);expect(native.table.args).toEqual(['mcp']);
},60000);

for(const invalidKey of [false,true])it(`a missing args line comes back with the recorded profile; invalid key ${invalidKey}`,async()=>{
 const f=fixture('codex');f.run([],CLI,true);setNativeArgs(f,['mcp','--profile','backlog']);f.run();
 expect(mcpArgsOf(receipt(f).entries[0]!.value)).toEqual(['mcp','--profile','backlog']);
 let text=readFileSync(f.file,'utf8').replace(/^args\s*=.*\n?/gm,'');if(invalidKey)text=text.replace(/^MAKE_DOCS_MCP_CONNECTION_KEY.*\n?/m,'');writeFileSync(f.file,text);
 for(const result of [f.run(['--dry-run'],CLI),await f.mcp('setup_plan',false,{},CLI)])expect(f.row(result)).toMatchObject({state:invalidKey?'pending':'update',keyDecision:invalidKey?'rotate':'keep',fieldIntegrity:{args:'missing'}});
 expect(f.run([],CLI).status).toBe('configured');
 expect(nativeArgs(f)).toEqual(['mcp','--profile','backlog']);
 expect(mcpArgsOf(receipt(f).entries[0]!.value)).toEqual(['mcp','--profile','backlog']);
},60000);

// A person can add one known profile to the launch arguments by hand. Setup reports that entry as current only
// when the command is the same, the key works with this Store, and the arguments are exactly
// `mcp --profile <known profile>`. Setup keeps the profile when it writes the entry again.
function nativeArgs(f: ReturnType<typeof fixture>): unknown {
  const text = readFileSync(f.file, "utf8");
  return f.harness === "codex"
    ? inspectCodex(text).table.args
    : JSON.parse(text).mcpServers["make-docs"].args;
}
function mcpArgsOf(value: unknown): unknown {
  return (value as { args?: unknown }).args;
}
function setNativeArgs(f: ReturnType<typeof fixture>, args: string[]) {
  const text = readFileSync(f.file, "utf8");
  if (f.harness === "codex") {
    const next = text.replace(/^args = .*$/m, `args = ${JSON.stringify(args)}`);
    if (!/^args = /m.test(text)) throw new Error("The Codex fixture has no args line.");
    writeFileSync(f.file, next);
    return;
  }
  const parsed = JSON.parse(text);
  parsed.mcpServers["make-docs"].args = args;
  writeFileSync(f.file, `${JSON.stringify(parsed, null, 2)}\n`);
}
function setNativeCommand(f: ReturnType<typeof fixture>, command: string) {
  const text = readFileSync(f.file, "utf8");
  if (f.harness === "codex") {
    writeFileSync(f.file, text.replace(/^command = .*$/m, `command = ${JSON.stringify(command)}`));
    return;
  }
  const parsed = JSON.parse(text);
  parsed.mcpServers["make-docs"].command = command;
  writeFileSync(f.file, `${JSON.stringify(parsed, null, 2)}\n`);
}
/**
 * Runs the replace command that a setup message prints, through the built CLI, in the project folder. The
 * arguments are the printed arguments and the printed `--yes`. The test adds no method flag, no target, and
 * no `--json`.
 */
function runAdvertisedReplace(f: ReturnType<typeof fixture>, message: string) {
  const match = / run \S.*? (setup system \S.*? --replace-mcp-entry [a-z-]+) and approve the change\. With no terminal, add (--yes)\.$/.exec(message);
  if (!match) throw new Error(`The message names no replace command: ${message}`);
  const child = spawnSync(process.execPath, [CLI, ...match[1]!.split(" "), match[2]!], {
    env: f.env, cwd: f.project, encoding: "utf8", timeout: 60_000,
  });
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error(`The printed command failed (exit ${child.status}): ${child.stderr.slice(0, 400)}`);
  return JSON.parse(child.stdout);
}
for (const harness of ["codex", "claude-code", "github-copilot"] as const) {
  it(`a hand-added known profile is current for ${harness}, and setup keeps it`, async () => {
    const f = fixture(harness);
    expect(f.run([], CLI, true).status).toBe("complete");
    const original = f.connection();
    expect(nativeArgs(f)).toEqual(["mcp"]);
    setNativeArgs(f, ["mcp", "--profile", "backlog"]);
    await both(f, { state: "current", keyDecision: "keep" });
    // Setup accepts the entry and changes no byte of the settings file.
    const snap = f.snapshot();
    expect(f.row(f.run())).toMatchObject({ state: "current" });
    expect(f.snapshot()).toEqual(snap);
    expect(f.connection()).toEqual(original);
    await both(f, { state: "current", keyDecision: "keep" });
    expect(await f.accepts(original)).toBe(true);
    // A key change is a write of the entry. The profile stays.
    await both(f, { state: "pending", keyDecision: "rotate" }, ["--rotate-mcp"]);
    expect(f.run(["--rotate-mcp"]).status).toBe("configured");
    expect(nativeArgs(f)).toEqual(["mcp", "--profile", "backlog"]);
    expect(f.connection().key).not.toBe(original.key);
    await both(f, { state: "current", keyDecision: "keep" });
    // A new path of Make Docs is a write of the command. The profile stays.
    const stored = readCurrentHarnessIntegrationReceipt(f.project, f.store, "machine", harness, "mcp")!;
    expect(mcpArgsOf(stored.entries[0]!.value)).toEqual(["mcp", "--profile", "backlog"]);
    setNativeCommand(f, "/old/bin");
    const oldText = readFileSync(f.file, "utf8");
    const live = harness === "codex" ? inspectCodex(oldText).value! : JSON.parse(oldText).mcpServers["make-docs"];
    recordHarnessIntegrationReceipt(f.project, f.store, {
      ...stored,
      operationId: "profile-old-path",
      entries: [{
        ...stored.entries[0]!,
        value: harness === "codex" ? live : { ...live, env: (stored.entries[0]!.value as any).env },
        entryFingerprint: fingerprintEntry(live),
      }],
    });
    await both(f, { state: "update", keyDecision: "keep", fieldChanges: [{ field: "command", before: "/old/bin", after: CLI }] });
    f.run();
    expect(nativeArgs(f)).toEqual(["mcp", "--profile", "backlog"]);
    expect(readFileSync(f.file, "utf8")).toContain(JSON.stringify(CLI));
    await both(f, { state: "current", keyDecision: "keep" });
    // A person can change to another known profile.
    setNativeArgs(f, ["mcp", "--profile", "all"]);
    await both(f, { state: "current", keyDecision: "keep" });
    // A person can take the profile away again. Setup then saves a receipt with no profile.
    setNativeArgs(f, ["mcp"]);
    await both(f, { state: "current", keyDecision: "keep" });
    const plain = f.snapshot();
    expect(f.row(f.run())).toMatchObject({ state: "current" });
    expect(f.snapshot()).toEqual(plain);
    expect(mcpArgsOf(readCurrentHarnessIntegrationReceipt(f.project, f.store, "machine", harness, "mcp")!.entries[0]!.value)).toEqual(["mcp"]);
  }, 120000);

  it(`a hand-added profile stays blocked for ${harness} when anything else differs`, async () => {
    const f = fixture(harness);
    expect(f.run([], CLI, true).status).toBe("complete");
    const original = readFileSync(f.file, "utf8");
    for (const args of [
      ["mcp", "--profile", "not-a-profile"],
      ["mcp", "--profile", "backlog", "--extra"],
      ["mcp", "--profile=backlog"],
      ["--profile", "backlog", "mcp"],
      ["mcp", "--profile"],
    ]) {
      writeFileSync(f.file, original);
      setNativeArgs(f, args);
      const snap = f.snapshot();
      await both(f, { state: "blocked" });
      f.run();
      expect(f.snapshot()).toEqual(snap);
    }
    // A changed command stays blocked, with and without a known profile.
    for (const args of [["mcp"], ["mcp", "--profile", "backlog"]]) {
      writeFileSync(f.file, original);
      setNativeArgs(f, args);
      setNativeCommand(f, "/wrapper");
      const snap = f.snapshot();
      await both(f, { state: "blocked" });
      f.run();
      expect(f.snapshot()).toEqual(snap);
    }
    // A key that this Store does not know stays blocked, also with a known profile.
    const other = fixture(harness === "codex" ? "claude-code" : "codex");
    other.run([], CLI, true);
    writeFileSync(f.file, original);
    setNativeArgs(f, ["mcp", "--profile", "backlog"]);
    const snap = f.snapshot();
    expect(f.row(f.run(["--dry-run"], CLI, false, { MAKE_DOCS_HOME: other.store }))).toMatchObject({ state: "blocked" });
    expect(f.snapshot()).toEqual(snap);
  }, 180000);

  // Batch 9 items 2 and 3: the detail of an accepted profile is true, and a blocked entry names its replace command.
  it(`batch 9: ${harness} gives true text for a hand-added profile and names the replace command of a blocked entry`, async () => {
    const f = fixture(harness);
    expect(f.run([], CLI, true).status).toBe("complete");
    const original = readFileSync(f.file, "utf8");
    setNativeArgs(f, ["mcp", "--profile", "backlog"]);
    const accepted = f.row(f.run(["--dry-run"]));
    expect(accepted).toMatchObject({ state: "current" });
    expect(accepted.detail).not.toMatch(/rewrote/);
    expect(accepted.detail).toContain("No change is needed.");
    if (harness === "codex") expect(accepted.detail).toContain("has the launch argument --profile backlog, which a person added. Setup keeps it.");
    // A changed launch with a key that works: the replace command keeps the key, and it does what it says.
    // The test runs the command that the message prints, with no other argument (batch 9 review finding 2).
    const others = ["codex", "claude-code"].filter((other) => other !== harness).map((other) => ` --no-${other}`).join("");
    writeFileSync(f.file, original);
    setNativeArgs(f, ["mcp", "--extra"]);
    const key = f.connection().key;
    const blocked = f.row(f.run(["--dry-run"]));
    expect(blocked).toMatchObject({ state: "blocked" });
    expect(blocked.detail).toContain(` setup system${others} --${harness}-method mcp --replace-mcp-entry ${harness} and approve the change. With no terminal, add --yes.`);
    expect(blocked.detail).not.toContain("--rotate-mcp");
    expect(f.row(runAdvertisedReplace(f, blocked.detail))).toMatchObject({ state: "current", keyDecision: "keep" });
    expect(nativeArgs(f)).toEqual(["mcp"]);
    expect(f.connection().key).toBe(key);
    expect(f.row(f.run(["--dry-run"]))).toMatchObject({ state: "current" });
    // A changed launch with a key that this Store did not make: the replace command also asks for a new key.
    writeFileSync(f.file, readFileSync(f.file, "utf8").replace(key, createMcpConnection(harness).key));
    setNativeArgs(f, ["mcp", "--extra"]);
    const unknownKey = f.row(f.run(["--dry-run"]));
    expect(unknownKey).toMatchObject({ state: "blocked", keyDecision: "none" });
    expect(unknownKey.detail).toContain(` setup system${others} --${harness}-method mcp --rotate-mcp --replace-mcp-entry ${harness} and approve the change. With no terminal, add --yes.`);
    runAdvertisedReplace(f, unknownKey.detail);
    expect(nativeArgs(f)).toEqual(["mcp"]);
    expect(f.connection().key).not.toBe(key);
    expect(f.row(f.run(["--dry-run"]))).toMatchObject({ state: "current" });
  }, 180000);

  it(`a recorded profile cannot be removed or changed for ${harness} with a key that this Store does not know`, async () => {
    const f = fixture(harness);
    expect(f.run([], CLI, true).status).toBe("complete");
    setNativeArgs(f, ["mcp", "--profile", "backlog"]);
    expect(f.row(f.run())).toMatchObject({ state: "current" });
    const receipt = () => readCurrentHarnessIntegrationReceipt(f.project, f.store, "machine", harness, "mcp")!;
    expect(mcpArgsOf(receipt().entries[0]!.value)).toEqual(["mcp", "--profile", "backlog"]);
    const recorded = JSON.stringify(receipt());
    const withProfile = readFileSync(f.file, "utf8");
    const known = f.connection();
    for (const args of [["mcp"], ["mcp", "--profile", "all"]]) {
      // The key has a correct form, but this Store did not make it.
      writeFileSync(f.file, withProfile.replace(known.key, createMcpConnection(harness).key));
      setNativeArgs(f, args);
      expect(f.connection().key).not.toBe(known.key);
      const snap = f.snapshot();
      // Setup makes a new key only for the launch that the receipt records. This launch differs, so setup stops.
      // The CLI and MCP ownership reports give the same answer as the planner: these arguments are not permitted.
      await both(f, {
        state: "blocked",
        keyDecision: "none",
        ...(harness === "codex" ? { fieldIntegrity: { args: "changed" }, fieldPermission: { args: false } } : {}),
      });
      f.run();
      expect(f.snapshot()).toEqual(snap);
      expect(JSON.stringify(receipt())).toBe(recorded);
    }
    // The explicit, reviewed replacement is the way out. It writes the default launch with a new key.
    expect(f.run(["--rotate-mcp", "--replace-mcp-entry", harness]).status).toBe("configured");
    expect(nativeArgs(f)).toEqual(["mcp"]);
    expect(f.connection().key).not.toBe(known.key);
    await both(f, { state: "current", keyDecision: "keep" });
  }, 180000);
}
