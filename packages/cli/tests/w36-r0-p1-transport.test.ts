import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterEach, expect, it } from "vitest";
import { createMcpConnection, hashMcpConnectionKey, matchMcpConnection } from "../src/mcp-connection";
import { requireFirstPartyHarnessAdapter, verifyMakeDocsExecutable } from "../src/harness-access";
import { readNativeMcpConnection } from "../src/harness-access/native";
import { loadGlobalConfig, writeGlobalConfig } from "../src/store/global-config";
import { readCurrentHarnessIntegrationReceipt } from "../src/store/harness-integration-receipts";
import { prepareSystemSetupCommand, applyPreparedSystemSetup } from "../src/setup-system";
import { getGlobalConfigPath, getStoreDatabasePath } from "../src/store/paths";
import { migrateStoreOnly } from "../src/migration";

const CLI = path.resolve("dist/index.js");
const roots: string[] = [];
afterEach(() => roots.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })));
type Harness = "codex" | "claude-code" | "github-copilot";
function fixture(harness: Harness, cli = CLI) {
  const root = mkdtempSync(path.join(os.tmpdir(), "w36-p1-transport-")); roots.push(root);
  const home = path.join(root, "home"), store = path.join(root, "store"), project = path.join(root, "project");
  mkdirSync(home); mkdirSync(project);
  const env: Record<string, string> = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string,string] => entry[1] !== undefined && ["PATH", "TMPDIR", "TMP", "TEMP", "SystemRoot", "WINDIR", "PATHEXT", "LANG", "LC_ALL"].includes(entry[0])));
  Object.assign(env, { HOME: home, USERPROFILE: home, MAKE_DOCS_HOME: store, CODEX_HOME: path.join(home,".codex"), CLAUDE_CONFIG_DIR: path.join(home,".claude"), COPILOT_HOME: path.join(home,".copilot"), XDG_CONFIG_HOME: path.join(home,".config"), npm_config_prefix: path.join(root,"prefix"), NPM_CONFIG_USERCONFIG: path.join(home,".npmrc") });
  if (!env.MAKE_DOCS_HOME || !path.isAbsolute(env.MAKE_DOCS_HOME)) throw new Error("Unsafe fixture Store");
  const adapter = requireFirstPartyHarnessAdapter(harness);
  const file = path.join(home, adapter.methods.find(method => method.id === "mcp")!.nativeFile("machine"));
  const methodFlags = [...(harness !== "codex" ? ["--no-codex"] : []), ...(harness !== "claude-code" ? ["--no-claude-code"] : []), `--${harness}-method`, "mcp"];
  function run(extra: string[] = [], binary = cli, initial = false, overrides = {}) {
    const child = spawnSync(process.execPath, [binary, "setup", ...(initial ? [] : ["system"]), "--yes", "--json", "--target", project, ...methodFlags, ...(initial ? ["--no-skills"] : []), ...extra], { env: { ...env, ...overrides }, cwd: project, encoding: "utf8", timeout: 60_000 });
    if (child.error) throw child.error;
    // Do not include native entries or credentials in assertion diagnostics.
    if (!child.stdout.trim().startsWith("{")) throw new Error(`Setup returned no JSON (exit ${child.status}): ${child.stderr.slice(0,400)}`);
    const result = JSON.parse(child.stdout);
    if (process.env.W36_P1_CAPTURE) appendFileSync(process.env.W36_P1_CAPTURE, JSON.stringify({ surface: "CLI", harness, initial, extra, states: result.machine?.states }) + "\n");
    return result;
  }
  async function mcp(name: "setup_status" | "setup_plan", rotateMcp = false, overrides = {}, binary = cli) {
    const client = new Client({ name: "w36-p1-proof", version: "1.0.0" }, { capabilities: {} });
    const transport = new StdioClientTransport({ command: process.execPath, args: [binary,"mcp","--profile","setup"], cwd: project, env: { ...env, ...overrides }, stderr: "pipe" });
    await client.connect(transport);
    try {
      const response = await client.callTool({ name, arguments: { targetDir: project, methods: { [harness]: "mcp" }, ...(rotateMcp ? { rotateMcp: true } : {}) } });
      if (response.isError) throw new Error(`MCP ${name} failed`);
      const block = (response.content as Array<{type: string; text?: string}>).find(item => item.type === "text");
      const payload = JSON.parse(block!.text!);
      if (process.env.W36_P1_CAPTURE) appendFileSync(process.env.W36_P1_CAPTURE, JSON.stringify({ surface: "MCP", harness, tool: name, rotateMcp, states: payload.result.machine?.states }) + "\n");
      return payload.result;
    } finally { await client.close(); }
  }
  async function accepts(connection: { id: string; key: string }, overrides = {}, binary = cli) {
    const client = new Client({ name: "w36-p1-auth-proof", version: "1.0.0" }, { capabilities: {} });
    const transport = new StdioClientTransport({ command: process.execPath, args: [binary,"mcp"], cwd: project,
      env: { ...env, ...overrides, MAKE_DOCS_MCP_CONNECTION_ID: connection.id, MAKE_DOCS_MCP_CONNECTION_KEY: connection.key }, stderr: "pipe" });
    await client.connect(transport);
    try { const response = await client.callTool({ name: "project_state_status", arguments: { targetRoot: project } }); return response.isError !== true; }
    finally { await client.close(); }
  }
  const connection = () => readNativeMcpConnection(adapter, home)!;
  const snapshot = () => ({ bytes: readFileSync(file), mtime: statSync(file).mtimeMs });
  const row = (result: any) => result.machine.states.find((state: any) => state.harness === harness);
  return { root, home, store, project, env, file, run, mcp, accepts, connection, snapshot, row, harness };
}

for (const harness of ["codex", "claude-code", "github-copilot"] as const) {
  it(`${harness} MD12-R1/R2/R4/R6: CLI and MCP transport share key decisions`, async () => {
    const f = fixture(harness); f.run([], CLI, true);
    const before = f.connection(), snapshot = f.snapshot();
    const storeSnapshot = () => JSON.stringify([getStoreDatabasePath(f.store),getGlobalConfigPath(f.store)].map(file => [statSync(file).mtimeMs,createHash("sha256").update(readFileSync(file)).digest("hex")]));
    const storeBefore = storeSnapshot();
    expect(f.row(f.run())).toMatchObject({ state: "current", keyDecision: "keep", keyReason: "valid", fieldChanges: [] });
    for (const name of ["setup_plan", "setup_status"] as const) expect(f.row(await f.mcp(name))).toMatchObject({ state: "current", keyDecision: "keep", keyReason: "valid", fieldChanges: [] });
    expect(f.snapshot()).toEqual(snapshot);
    expect(storeSnapshot() === storeBefore).toBe(true);
    expect(await f.accepts(before)).toBe(true);
    const link = path.join(f.root,"make-docs-link"); symlinkSync(CLI,link);
    expect(f.row(f.run([], link))).toMatchObject({ state: "current", keyDecision: "keep" });
    expect(f.row(await f.mcp("setup_plan", false, {}, link))).toMatchObject({ state: "current", keyDecision: "keep" });
    expect(f.snapshot()).toEqual(snapshot);
    const alternate = path.join(f.root,"alternate-store");
    const deniedCli = f.row(f.run(["--dry-run"],CLI,false,{ MAKE_DOCS_HOME: alternate }));
    const deniedMcp = f.row(await f.mcp("setup_plan",false,{ MAKE_DOCS_HOME: alternate }));
    for (const row of [deniedCli,deniedMcp]) expect(row).toMatchObject({ state: "blocked", keyDecision: "none", keyReason: "untrusted" });
    expect(f.snapshot()).toEqual(snapshot);
    expect(await f.accepts(before,{ MAKE_DOCS_HOME: alternate })).toBe(false);
    const planned = f.row(await f.mcp("setup_plan",true));
    expect(planned).toMatchObject({ state: "pending", keyDecision: "rotate", keyReason: "rotate-requested" });
    expect(planned.detail.includes("Restart")).toBe(true);
    const applied = f.run(["--rotate-mcp"]);
    expect(f.row(applied)).toMatchObject({ state: "current", keyDecision: "rotate", keyReason: "rotate-requested" });
    const after = f.connection(), intents = loadGlobalConfig(f.store).config.settings.harnesses;
    expect(before.id === after.id).toBe(false); expect(before.key === after.key).toBe(false);
    expect(Boolean(matchMcpConnection(intents,harness,before.id,before.key))).toBe(false);
    expect(Boolean(matchMcpConnection(intents,harness,after.id,after.key))).toBe(true);
    expect(Boolean(matchMcpConnection(intents,"another-harness",after.id,after.key))).toBe(false);
    expect(await f.accepts(before)).toBe(false);
    expect(await f.accepts(after)).toBe(true);
    for (const key of [before.key,after.key]) {
      expect(JSON.stringify(applied).includes(key)).toBe(false);
      expect(JSON.stringify(planned).includes(key)).toBe(false);
      for (const file of [getStoreDatabasePath(f.store),getGlobalConfigPath(f.store)]) expect(readFileSync(file).includes(Buffer.from(key))).toBe(false);
    }
    const receipt = readCurrentHarnessIntegrationReceipt(f.project,f.store,"machine",harness,"mcp")!;
    expect(JSON.stringify(receipt).includes(after.key)).toBe(false);
    const recorded = JSON.stringify(receipt.entries[0]!.value);
    expect(recorded.includes(after.id)).toBe(true);
    expect(intents[harness]!.mcpConnection!.keySha256 === hashMcpConnectionKey(after.key)).toBe(true);
  }, 90_000);
  it(`${harness} MD12-R20: inactive owned key rotates through the approved run`, async () => {
    const f = fixture(harness); f.run([],CLI,true); const before = f.connection();
    const config = loadGlobalConfig(f.store).config; config.settings.harnesses[harness]!.mcpConnection!.active = false; writeGlobalConfig(f.store,config);
    for (const result of [f.run(["--dry-run"]),await f.mcp("setup_plan")]) {
      expect(f.row(result)).toMatchObject({ state: "pending", keyDecision: "rotate", keyReason: "inactive" });
      expect(f.row(result).detail.includes("it was turned off")).toBe(true);
    }
    f.run(); expect(before.key === f.connection().key).toBe(false);
  }, 60_000);
  it(`${harness} MD12-R14/R16: manual offers require a missing and unwritable entry`, async () => {
    const f = fixture(harness);
    mkdirSync(path.dirname(f.file),{ recursive: true });
    const empty = harness === "codex" ? "# other settings\n" : JSON.stringify({ mcpServers: {} });
    writeFileSync(f.file,empty); chmodSync(f.file,0o444);
    // Full setup supplies the context that permits a manual offer; machine-only setup keeps its recovery boundary.
    const result = f.run(["--dry-run"],CLI,true);
    expect(f.row(result)).toMatchObject({ state: "blocked", keyDecision: "mint", keyReason: "first-install" });
    expect(f.row(await f.mcp("setup_plan"))).toMatchObject({ state: "blocked", keyDecision: "mint", keyReason: "first-install", manualMcpEligible: true });
    chmodSync(f.file,0o644); f.run([],CLI,true);
    const before = f.connection();
    if (harness === "codex") writeFileSync(f.file,'[mcp_servers.make_docs]\ncommand = "/bin/true"\n');
    else writeFileSync(f.file,JSON.stringify({ mcpServers: { "make-docs": { command: "/bin/true" } } }));
    for (const mode of [0o644,0o444]) {
      chmodSync(f.file,mode); const snapshot = f.snapshot();
      for (const output of [f.run(["--dry-run"]),await f.mcp("setup_plan")]) {
        const row = f.row(output); expect(row.state).toBe("blocked"); expect(row.manualMcpEligible ?? false).toBe(false);
      }
      expect(f.snapshot()).toEqual(snapshot);
    }
    chmodSync(f.file,0o644); expect(readFileSync(getStoreDatabasePath(f.store)).includes(Buffer.from(before.key))).toBe(false);
  }, 90_000);
}

for (const harness of ["claude-code", "github-copilot"] as const) {
  for (const scenario of ["missing-key", "other-harness"] as const) {
    it(`${harness} MD12-R25/R26: ${scenario} repairs credentials without changing launch`, async () => {
      const f = fixture(harness); f.run([],CLI,true);
      const native = JSON.parse(readFileSync(f.file,"utf8")); const entry = native.mcpServers["make-docs"];
      const launch = JSON.stringify([entry.command,entry.args]);
      const other = createMcpConnection("codex");
      if (scenario === "missing-key") delete entry.env.MAKE_DOCS_MCP_CONNECTION_KEY;
      else {
        const config = loadGlobalConfig(f.store).config;
        config.settings.harnesses.codex = { ...config.settings.harnesses[harness]!, mcpConnection: other.record }; writeGlobalConfig(f.store,config);
        entry.env.MAKE_DOCS_MCP_CONNECTION_ID = other.id; entry.env.MAKE_DOCS_MCP_CONNECTION_KEY = other.key;
      }
      writeFileSync(f.file,JSON.stringify(native));
      for (const result of [f.run(["--dry-run"]),await f.mcp("setup_plan")]) expect(f.row(result)).toMatchObject({ state: "pending", keyDecision: "rotate", keyReason: scenario === "missing-key" ? "unreadable" : "other-harness" });
      f.run(); const after = JSON.parse(readFileSync(f.file,"utf8")).mcpServers["make-docs"];
      expect(JSON.stringify([after.command,after.args]) === launch).toBe(true);
      if (scenario === "other-harness") expect(Boolean(matchMcpConnection(loadGlobalConfig(f.store).config.settings.harnesses,"codex",other.id,other.key))).toBe(true);
    }, 60_000);
  }
}

// Each agent tool has its own key in one Store. The tools share the key rules, not one key.
it("one Store gives each agent tool its own MCP key", async () => {
  const harnesses = ["codex", "claude-code", "github-copilot"] as const;
  const f = fixture("codex");
  const child = spawnSync(process.execPath, [CLI, "setup", "--yes", "--json", "--target", f.project, "--no-skills",
    ...harnesses.flatMap(harness => [`--${harness}-method`, "mcp"])], { env: f.env, cwd: f.project, encoding: "utf8", timeout: 60_000 });
  if (child.error) throw child.error;
  // Do not include native entries or credentials in assertion diagnostics.
  if (!child.stdout.trim().startsWith("{")) throw new Error(`Setup returned no JSON (exit ${child.status}): ${child.stderr.slice(0,400)}`);
  expect(JSON.parse(child.stdout).status).toBe("complete");
  const connections = harnesses.map(harness => readNativeMcpConnection(requireFirstPartyHarnessAdapter(harness), f.home)!);
  expect(connections.every(Boolean)).toBe(true);
  expect(new Set(connections.map(connection => connection.id)).size).toBe(3);
  expect(new Set(connections.map(connection => connection.key)).size).toBe(3);
  const intents = loadGlobalConfig(f.store).config.settings.harnesses;
  expect(new Set(harnesses.map(harness => intents[harness]!.mcpConnection!.keySha256)).size).toBe(3);
  for (const [index, harness] of harnesses.entries()) {
    const own = connections[index]!;
    expect(intents[harness]!.mcpConnection!.keySha256 === hashMcpConnectionKey(own.key)).toBe(true);
    // A key works only for the agent tool that it was made for.
    for (const other of harnesses)
      expect(Boolean(matchMcpConnection(intents, other, own.id, own.key))).toBe(other === harness);
    expect(await f.accepts(own)).toBe(true);
  }
}, 90_000);

const PUBLISHED_CLI = process.env.W36_PUBLISHED_CLI;
for (const harness of ["codex", "claude-code"] as const) {
  it.skipIf(!PUBLISHED_CLI)(`${harness} EB3 MD12-R1/R2/R3/R5/R6: real published 2.1.0 receipt and candidate`, async () => {
    const f = fixture(harness,PUBLISHED_CLI!); f.run([],PUBLISHED_CLI!,true);
    const before = f.connection(), snapshot = f.snapshot();
    f.run(); expect(f.snapshot()).toEqual(snapshot);
    const link = path.join(f.root,"published-link"); symlinkSync(PUBLISHED_CLI!,link);
    f.run([],link); expect(f.snapshot()).toEqual(snapshot);
    // Read the published package through actual MCP transport too. It predates machine-plan fields.
    const oldStatus = await f.mcp("setup_status",false,{},PUBLISHED_CLI!);
    expect(Boolean(oldStatus.package)).toBe(true);
    const candidatePlan = f.row(f.run(["--dry-run"],CLI));
    expect(candidatePlan).toMatchObject({ state: "update", keyDecision: "keep", keyReason: "valid" });
    expect(f.row(await f.mcp("setup_plan",false,{},CLI))).toMatchObject({ state: "update", keyDecision: "keep", keyReason: "valid" });
    // setup system cannot convert the Store. Exercise the same Store-only step as update
    // so a full setup cannot preempt the receipt and rotation checks below.
    expect(f.run([],CLI).status).toBe("recovery");
    expect(f.snapshot()).toEqual(snapshot);
    expect(migrateStoreOnly(f.store, 9).schemaVersion).toBe(11);
    expect(f.run([],CLI).status).toBe("configured");
    const kept = f.connection();
    expect(before.id === kept.id && before.key === kept.key).toBe(true);
    expect(await f.accepts(kept,{},CLI)).toBe(true);
    expect(Boolean(matchMcpConnection(loadGlobalConfig(f.store).config.settings.harnesses,harness,before.id,before.key))).toBe(true);
    const alternate = path.join(f.root,"alternate");
    expect(f.run(["--dry-run"],PUBLISHED_CLI!,false,{ MAKE_DOCS_HOME: alternate }).status).toBe("blocked");
    await f.mcp("setup_plan",false,{ MAKE_DOCS_HOME: alternate },PUBLISHED_CLI!);
    expect(f.row(f.run(["--dry-run"],CLI,false,{ MAKE_DOCS_HOME: alternate }))).toMatchObject({ state: "blocked", keyReason: "untrusted" });
    expect(f.row(await f.mcp("setup_plan",false,{ MAKE_DOCS_HOME: alternate },CLI))).toMatchObject({ state: "blocked", keyReason: "untrusted" });
    const rotation = fixture(harness,PUBLISHED_CLI!); rotation.run([],PUBLISHED_CLI!,true);
    const old = rotation.connection();
    expect(rotation.row(await rotation.mcp("setup_plan",true,{},CLI))).toMatchObject({ state: "pending", keyDecision: "rotate", keyReason: "rotate-requested" });
    const original = rotation.snapshot();
    expect(rotation.run(["--rotate-mcp"],CLI).status).toBe("recovery");
    expect(rotation.snapshot()).toEqual(original);
    expect(migrateStoreOnly(rotation.store, 9).schemaVersion).toBe(11);
    expect(rotation.run(["--rotate-mcp"],CLI).status).toBe("configured");
    const replaced = rotation.connection();
    expect(old.id === replaced.id || old.key === replaced.key).toBe(false);
    expect(Boolean(matchMcpConnection(loadGlobalConfig(rotation.store).config.settings.harnesses,harness,old.id,old.key))).toBe(false);
    expect(readFileSync(getStoreDatabasePath(rotation.store)).includes(Buffer.from(replaced.key))).toBe(false);
  },120_000);
}

for (const harness of ["codex", "claude-code"] as const) {
  it(`${harness} MD12-R19: fault hook between plan and apply refuses the stale native file`, async () => {
    const f = fixture(harness); f.run([],CLI,true);
    // Review the real CLI and MCP plans, then exercise the exact shared apply with its stale fingerprint.
    f.run(["--dry-run", "--rotate-mcp"]); await f.mcp("setup_plan",true);
    const prepared = await prepareSystemSetupCommand({ targetRoot: f.project, machineRoot: f.home,
      storeRoot: f.store, executable: verifyMakeDocsExecutable({ executablePath: CLI }), dryRun: false,
      yes: true, rotateMcp: true, harnesses: { codex: harness === "codex", "claude-code": harness === "claude-code", "github-copilot": false }, methods: { [harness]: "mcp" } });
    writeFileSync(f.file,readFileSync(f.file,"utf8") + "\n"); const edited = f.snapshot();
    const applied = await applyPreparedSystemSetup(prepared);
    expect(applied.status).toBe("recovery"); expect(f.snapshot()).toEqual(edited);
    expect(f.row(await f.mcp("setup_status"))).toMatchObject({ state: "current", keyDecision: "keep" });
  },60_000);
}
