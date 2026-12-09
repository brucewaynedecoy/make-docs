import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listBoundedHarnessCommandRules, requireFirstPartyHarnessAdapter, verifyMakeDocsExecutable } from "../src/harness-access/index.js";
import { applyPreparedSystemSetup, prepareSystemSetupCommand, runSystemSetupCommand, SYSTEM_COMMAND_RULE_AUTHORITY, type RunSystemSetupOptions, type SystemSetupResult } from "../src/setup-system.js";
import { hashMcpConnectionKey, REDACTED_MCP_CONNECTION_KEY } from "../src/mcp-connection.js";
import { readNativeMcpConnection } from "../src/harness-access/native.js";
import { loadGlobalConfig } from "../src/store/global-config.js";
import { readCurrentHarnessIntegrationReceipt } from "../src/store/harness-integration-receipts.js";
import { prepareHarnessSystemOperation, readPendingHarnessSystemOperation } from "../src/store/harness-system-operations.js";
import { getStoreDatabasePath } from "../src/store/paths.js";

/**
 * W35 R0 P7 Stage 6 (register entry R-051): the connection methods of machine setup have the rule of the hook
 * method (PRD 07 R-SETUP-CLI-25). A failed apply ends its pending record when the native file did not change. A
 * later run finishes a written change only with the same explicit method, and takes it out otherwise. A run with
 * the method `none` never installs a method.
 *
 * Each test gives setup a temporary folder as the home folder of the person, and a temporary Store in the same
 * folder. No test reads or writes the real settings of an agent tool, and no test starts one.
 */

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/index.js");
const BUILT = existsSync(CLI);
const NOT_BUILT = " [SKIPPED: packages/cli/dist/index.js is absent. Run `npm run prepack -w packages/cli` first.]";
function needsBuild(name: string): string { return BUILT ? name : `${name}${NOT_BUILT}`; }

/** A folder with no write mode stops a write only for a person who is not the system administrator, on a platform with file modes. */
const CAN_LOCK_A_FOLDER = process.platform !== "win32" && process.getuid?.() !== 0;

const roots: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

type Tool = "codex" | "claude-code" | "github-copilot";
type Method = "command-rules" | "mcp";

/** The three connection methods that reach the fault of R-051. The permission rules of one tool are blocked before any pending record. */
const METHODS: Array<{ harness: Tool; label: string; method: Method; other: string; otherMethod: Method | null }> = [
  { harness: "codex", label: "Codex", method: "command-rules", other: "# The rules of another owner.\n", otherMethod: "mcp" },
  { harness: "codex", label: "Codex", method: "mcp", other: "model = \"x\"\n", otherMethod: "command-rules" },
  { harness: "claude-code", label: "Claude Code", method: "mcp", other: "{\n  \"theme\": \"dark\"\n}\n", otherMethod: null },
];

function fixture(harness: Tool, method: Method) {
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p7-connection-")));
  roots.push(root);
  const home = path.join(root, "home");
  const project = path.join(root, "project");
  const store = path.join(root, "store");
  mkdirSync(home);
  mkdirSync(project);
  const executable = verifyMakeDocsExecutable({ executablePath: CLI });
  // A custom home folder of an agent tool in the environment of the person must not reach a test.
  vi.stubEnv("COPILOT_HOME", "");
  const harnesses = { codex: harness === "codex", "claude-code": harness === "claude-code", "github-copilot": harness === "github-copilot" };
  const base: RunSystemSetupOptions = { dryRun: false, yes: true, machineRoot: home, targetRoot: project, storeRoot: store, executable, harnesses, methods: { [harness]: method } };
  const none: RunSystemSetupOptions = { ...base, methods: { [harness]: "none" } };
  const fileOf = (id: Method) => path.join(home, requireFirstPartyHarnessAdapter(harness).methods.find((item) => item.id === id)!.nativeFile("machine"));
  return { root, home, project, store, executable, base, none, file: fileOf(method), fileOf };
}

type Fixture = ReturnType<typeof fixture>;

const pendingOf = (fixed: Fixture) => existsSync(getStoreDatabasePath(fixed.store)) ? readPendingHarnessSystemOperation(fixed.project, fixed.store) : null;
const receiptOf = (fixed: Fixture, harness: Tool, method: Method) => existsSync(getStoreDatabasePath(fixed.store))
  ? readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, method)
  : null;
const savedSelection = (fixed: Fixture, harness: Tool) => loadGlobalConfig(fixed.store).config.settings.harnesses[harness];

/** The marks of a Make Docs entry in a native file of each of the three methods. */
function holdsMakeDocsEntry(file: string): boolean {
  if (!existsSync(file)) return false;
  const text = readFileSync(file, "utf8");
  return text.includes("Managed by Make Docs") || text.includes("make-docs:begin harness-access") || text.includes("\"make-docs\"");
}

/** After a run with the method `none`: no method is installed, no record is pending, and no receipt exists. */
function expectNothingInstalled(fixed: Fixture, harness: Tool, method: Method, result: SystemSetupResult): void {
  expect(result.status).toBe("skipped-none");
  expect(result.selections[harness]).toBe("none");
  expect(result.configured).toEqual([]);
  expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
  expect(pendingOf(fixed)).toBeNull();
  expect(receiptOf(fixed, harness, method)).toBeNull();
  expect(savedSelection(fixed, harness)?.selected ?? false).toBe(false);
}

describe.skipIf(!BUILT).each(METHODS)(needsBuild("W35 R0 P7 the connection method $method of $label after a failed apply (T25, T26; A79n to A79p)"), ({ harness, label, method, other, otherMethod }) => {
  it("case 1: the file changes between the review and the apply, and no later run is locked or installs a method that it did not select", async () => {
    const fixed = fixture(harness, method);
    const prepared = await prepareSystemSetupCommand(fixed.base);
    expect(prepared.plans.map((plan) => [plan.harness, plan.method, plan.changed])).toEqual([[harness, method, true]]);
    // Another owner writes the native file after the review.
    mkdirSync(path.dirname(fixed.file), { recursive: true });
    writeFileSync(fixed.file, other);
    const failed = await applyPreparedSystemSetup(prepared);
    expect(failed.status).toBe("recovery");
    expect(failed.blocked[0]!.reason).toContain("Native configuration changed after review");
    expect(readFileSync(fixed.file, "utf8")).toBe(other);
    // The run with the method `none` ends, installs nothing, and leaves the file of the other owner byte for byte.
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.status).toBe("skipped-none");
    expect(none.selections[harness]).toBe("none");
    expect(readFileSync(fixed.file, "utf8")).toBe(other);
    expect(pendingOf(fixed)).toBeNull();
    expect(receiptOf(fixed, harness, method)).toBeNull();
    // No run is locked: each later run ends with no pending record, with each method.
    for (const options of [fixed.none, fixed.base, fixed.none]) {
      const again = await runSystemSetupCommand(options);
      expect(again.status).not.toBe("recovery");
      expect(pendingOf(fixed)).toBeNull();
    }
  });

  it.skipIf(!CAN_LOCK_A_FOLDER)("case 2: the folder cannot be written at the apply, the record ends at once, and a later run with none installs nothing", async () => {
    const fixed = fixture(harness, method);
    const folder = path.dirname(fixed.file);
    // The home folder of the fixture is the folder of one native file. A folder of its own keeps the test exact.
    const lock = folder === fixed.home ? fixed.home : folder;
    mkdirSync(lock, { recursive: true });
    chmodSync(lock, 0o555);
    let failed: SystemSetupResult;
    try {
      failed = await runSystemSetupCommand(fixed.base);
    } finally {
      chmodSync(lock, 0o755);
    }
    expect(failed.status).toBe("recovery");
    expect(failed.recoveryAction).toContain("Setup did not change the file, and no unfinished change is recorded.");
    expect(existsSync(fixed.file)).toBe(false);
    // The failed apply ended its pending record, because the native file did not change.
    expect(pendingOf(fixed)).toBeNull();
    // The folder can be written now. A run with the explicit method `none` installs no method.
    expectNothingInstalled(fixed, harness, method, await runSystemSetupCommand(fixed.none));
    expect(existsSync(fixed.file)).toBe(false);
    // The same explicit method reviews a new plan and installs it.
    const same = await runSystemSetupCommand(fixed.base);
    expect([same.status, same.configured]).toEqual(["configured", [harness]]);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(true);
    expect(receiptOf(fixed, harness, method)).toMatchObject({ verificationResult: "passed" });
  });

  /** A run that writes the entry and then stops before its record is complete. */
  async function writtenAndUnfinished(fixed: Fixture, before: string | null): Promise<void> {
    if (before !== null) { mkdirSync(path.dirname(fixed.file), { recursive: true }); writeFileSync(fixed.file, before); }
    const failed = await runSystemSetupCommand({ ...fixed.base, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.status).toBe("recovery");
    expect(failed.recoveryAction).toContain(`resume the recorded ${label} machine change`);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(true);
    expect(pendingOf(fixed)).toMatchObject({ harnessId: harness, connectionMethod: method });
    expect(receiptOf(fixed, harness, method)).toBeNull();
  }

  it("a written change with no complete record: a later run with none takes it out again, says so in one line, and installs nothing", async () => {
    const fixed = fixture(harness, method);
    await writtenAndUnfinished(fixed, null);
    // A dry run changes nothing and says what a real run does.
    const dry = await runSystemSetupCommand({ ...fixed.none, dryRun: true });
    expect(dry.status).toBe("recovery");
    expect(dry.blocked[0]!.reason).toContain(`This dry run changes nothing. A run that is not a dry run settles it first: it takes the entry of that change out of ${fixed.file} again`);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(true);
    expect(pendingOf(fixed)).not.toBeNull();
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.notices).toEqual([`${label} ${method}: an earlier run started this machine change and did not finish it. No completed run confirmed that entry, and this run does not select the method \`${method}\` for this tool. Setup took the Make Docs entry of that change out of ${fixed.file} again. Each other entry of the file stayed.`]);
    expectNothingInstalled(fixed, harness, method, none);
    // Setup created the file, and nothing else changed it, so the file is gone again.
    expect(existsSync(fixed.file)).toBe(false);
    // The next run has nothing to settle.
    const again = await runSystemSetupCommand(fixed.none);
    expect(again.notices).toBeUndefined();
    expectNothingInstalled(fixed, harness, method, again);
  });

  it.skipIf(method === "command-rules")("a written change in a file of the person: a later run with none takes out only the Make Docs entry", async () => {
    const fixed = fixture(harness, method);
    await writtenAndUnfinished(fixed, other);
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.notices).toHaveLength(1);
    expectNothingInstalled(fixed, harness, method, none);
    // The lines of the person stay. A JSON file is written again in the standard form of the adapter.
    const text = readFileSync(fixed.file, "utf8");
    if (fixed.file.endsWith(".json")) expect(JSON.parse(text)).toEqual({ ...JSON.parse(other), mcpServers: {} });
    else expect(text).toBe(other);
  });

  it("a written change with no complete record: a later run with the same explicit method finishes it", async () => {
    const fixed = fixture(harness, method);
    await writtenAndUnfinished(fixed, null);
    const written = readFileSync(fixed.file, "utf8");
    const same = await runSystemSetupCommand(fixed.base);
    expect([same.status, same.configured, same.selections[harness]]).toEqual(["configured", [harness], method]);
    // The run wrote no new entry: the file is the file of the first run, byte for byte.
    expect(readFileSync(fixed.file, "utf8")).toBe(written);
    expect(pendingOf(fixed)).toBeNull();
    expect(receiptOf(fixed, harness, method)).toMatchObject({ verificationResult: "passed" });
    expect(savedSelection(fixed, harness)).toMatchObject({ selected: true, maximumMethod: method });
  });

  it.skipIf(otherMethod === null)("a written change with no complete record: a later run with another method takes it out and installs only its own method", async () => {
    const fixed = fixture(harness, method);
    await writtenAndUnfinished(fixed, null);
    const next = await runSystemSetupCommand({ ...fixed.base, methods: { [harness]: otherMethod! } });
    expect(next.notices).toHaveLength(1);
    expect([next.status, next.configured, next.selections[harness]]).toEqual(["configured", [harness], otherMethod]);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
    expect(holdsMakeDocsEntry(fixed.fileOf(otherMethod!))).toBe(true);
    expect(receiptOf(fixed, harness, method)).toBeNull();
    expect(receiptOf(fixed, harness, otherMethod!)).toMatchObject({ verificationResult: "passed" });
    expect(pendingOf(fixed)).toBeNull();
  });

  it("a record with no written change, as after a stop before the write: a run with none writes nothing from the record", async () => {
    const fixed = fixture(harness, method);
    const adapter = requireFirstPartyHarnessAdapter(harness);
    // Make the pending record of a reviewed plan, and write no native file.
    const definition = adapter.methods.find((item) => item.id === method)!;
    const plan = adapter.plan({ method, scope: "machine", root: fixed.home, executable: fixed.executable, ...(definition.requiresCommandRules ? { commandRules: listBoundedHarnessCommandRules(SYSTEM_COMMAND_RULE_AUTHORITY), commandRuleAuthority: SYSTEM_COMMAND_RULE_AUTHORITY } : {}) });
    prepareHarnessSystemOperation({ targetRoot: fixed.project, storeRoot: fixed.store, adapterId: adapter.id, harnessId: harness, plan, appliedVersion: fixed.executable.packageVersion, verifiedAt: new Date().toISOString() });
    expect(pendingOf(fixed)).not.toBeNull();
    const first = await runSystemSetupCommand(fixed.none);
    expect(existsSync(fixed.file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();
    if (method === "mcp") {
      // The reviewed key is lost. The run ends one time with `recovery`, as before this rule, and installs nothing.
      expect(first).toMatchObject({ status: "recovery", recoveryAction: expect.stringContaining("review a new MCP key") });
    } else {
      expect(first.notices).toEqual([`${label} ${method}: an earlier run started this machine change and did not finish it. The entry of that change is not in ${fixed.file}. Setup closed that record and wrote nothing from it. This run uses only its own inputs.`]);
      expectNothingInstalled(fixed, harness, method, first);
    }
    expectNothingInstalled(fixed, harness, method, await runSystemSetupCommand(fixed.none));
  });
});

describe.skipIf(!BUILT)(needsBuild("W35 R0 P7 a run with the method none never installs a method (T26; A79q)"), () => {
  it.each(METHODS)("$label $method: none installs nothing in a new home folder, and after an installed method was taken out by hand", async ({ harness, method }) => {
    const fixed = fixture(harness, method);
    // A new home folder.
    expectNothingInstalled(fixed, harness, method, await runSystemSetupCommand(fixed.none));
    expect(existsSync(fixed.file)).toBe(false);
    // After an install and a file that was removed by hand: `none` does not write the method again.
    expect((await runSystemSetupCommand(fixed.base)).status).toBe("configured");
    rmSync(fixed.file);
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.selections[harness]).toBe("none");
    expect(existsSync(fixed.file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();
  });
});

const MCP_TOOLS: Array<{ harness: Tool; label: string; flag: string }> = [
  { harness: "codex", label: "Codex", flag: "--codex-method" },
  { harness: "claude-code", label: "Claude Code", flag: "--claude-code-method" },
  { harness: "github-copilot", label: "GitHub Copilot CLI", flag: "--github-copilot-method" },
];

describe.skipIf(!BUILT).each(MCP_TOOLS)(needsBuild("W35 R0 P7 a change of $label mcp that replaced an older entry and did not finish (review finding M1; A79s, A79u)"), ({ harness, label, flag }) => {
  const keyOf = (fixed: Fixture) => readNativeMcpConnection(requireFirstPartyHarnessAdapter(harness), fixed.home);

  /** A complete install, then a key replacement that writes the new entry and stops before its record is complete. */
  async function replacedAndUnfinished(fixed: Fixture): Promise<{ oldKey: string; newKey: string }> {
    expect((await runSystemSetupCommand(fixed.base)).status).toBe("configured");
    const oldKey = keyOf(fixed)!.key;
    const failed = await runSystemSetupCommand({ ...fixed.base, rotateMcp: true, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.status).toBe("recovery");
    const newKey = keyOf(fixed)!.key;
    expect(newKey).not.toBe(oldKey);
    expect(pendingOf(fixed)).toMatchObject({ harnessId: harness, connectionMethod: "mcp" });
    // The pending record holds no key: the value of the older entry has the placeholder in its place.
    expect(JSON.stringify(pendingOf(fixed))).toContain(harness === "codex" ? "codex-mcp-semantic-v1" : REDACTED_MCP_CONNECTION_KEY);
    expect(JSON.stringify(pendingOf(fixed))).not.toContain(oldKey);
    return { oldKey, newKey };
  }

  it("a later run with none takes the Make Docs entry out whole, writes no placeholder key, and says the true state with the next command", async () => {
    const fixed = fixture(harness, "mcp");
    await replacedAndUnfinished(fixed);
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.status).toBe("skipped-none");
    expect(none.notices).toEqual([`${label} mcp: an earlier run started this machine change and did not finish it. That change replaced an older Make Docs entry in ${fixed.file}, and no completed run confirmed the new entry. Setup could not put the older entry back, because its record holds no connection key. So setup took the Make Docs entry out of ${fixed.file}. Each other entry of the file stayed. ${label} has no Make Docs \`mcp\` entry now. Next: to connect ${label} again, run \`make-docs setup system ${flag} mcp\`.`]);
    // No placeholder is in the file, and no Make Docs entry is left.
    const text = existsSync(fixed.file) ? readFileSync(fixed.file, "utf8") : "";
    expect(text).not.toContain(REDACTED_MCP_CONNECTION_KEY);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();
    expect(savedSelection(fixed, harness)?.selected ?? false).toBe(false);
    // The command of the notice installs a new entry with a real key, which the saved selection names.
    const again = await runSystemSetupCommand(fixed.base);
    expect([again.status, again.configured]).toEqual(["configured", [harness]]);
    const connection = keyOf(fixed)!;
    expect(connection.key).not.toBe(REDACTED_MCP_CONNECTION_KEY);
    expect(readFileSync(fixed.file, "utf8")).not.toContain(REDACTED_MCP_CONNECTION_KEY);
    expect(savedSelection(fixed, harness)).toMatchObject({ selected: true, maximumMethod: "mcp", mcpConnection: { id: connection.id, keySha256: hashMcpConnectionKey(connection.key), active: true } });
  });

  it.each([
    { name: "the Make Docs entry was taken out of the file by hand", gone: false },
    { name: "the file was removed by hand", gone: true },
  ])("when $name, the next run says that no entry is there, and it does not ask the person to review one (A79u)", async ({ gone }) => {
    const fixed = fixture(harness, "mcp");
    await replacedAndUnfinished(fixed);
    if (gone) rmSync(fixed.file);
    else writeFileSync(fixed.file, fixed.file.endsWith(".json") ? "{\n  \"theme\": \"dark\"\n}\n" : "model = \"x\"\n");
    const before = gone ? null : readFileSync(fixed.file, "utf8");
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.status).toBe("skipped-none");
    expect(none.notices).toEqual([`${label} mcp: an earlier run started this machine change and did not finish it. ${gone ? `The file ${fixed.file} is not there now` : `No Make Docs entry is in ${fixed.file} now`}: neither the entry of that change nor the older entry that it replaced. Setup closed that record and changed no file. ${label} has no Make Docs \`mcp\` entry. Next: to connect ${label} again, run \`make-docs setup system ${flag} mcp\`.`]);
    expect(none.notices![0]).not.toContain("review the Make Docs entry");
    expect(existsSync(fixed.file) ? readFileSync(fixed.file, "utf8") : null).toBe(before);
    expect(pendingOf(fixed)).toBeNull();
  });

  it("a later run with the same explicit method finishes the change, with the key of the written entry", async () => {
    const fixed = fixture(harness, "mcp");
    const { newKey } = await replacedAndUnfinished(fixed);
    const written = readFileSync(fixed.file, "utf8");
    const same = await runSystemSetupCommand(fixed.base);
    expect([same.status, same.configured]).toEqual(["configured", [harness]]);
    expect(readFileSync(fixed.file, "utf8")).toBe(written);
    expect(written).not.toContain(REDACTED_MCP_CONNECTION_KEY);
    expect(pendingOf(fixed)).toBeNull();
    expect(savedSelection(fixed, harness)).toMatchObject({ selected: true, maximumMethod: "mcp", mcpConnection: { keySha256: hashMcpConnectionKey(newKey), active: true } });
  });
});

describe.skipIf(!BUILT)(needsBuild("W35 R0 P7 an unfinished change of a connection method and the next runs (review findings S1, N1, N6; A79t)"), () => {
  async function writtenAndUnfinished(fixed: Fixture): Promise<void> {
    const failed = await runSystemSetupCommand({ ...fixed.base, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.status).toBe("recovery");
    expect(holdsMakeDocsEntry(fixed.file)).toBe(true);
    expect(pendingOf(fixed)).not.toBeNull();
  }

  it.each(METHODS)("$label $method: a run in another project folder settles the change and names the folder of the first run", async ({ harness, label, method }) => {
    const fixed = fixture(harness, method);
    await writtenAndUnfinished(fixed);
    const other = path.join(fixed.root, "other-project");
    mkdirSync(other);
    const none = await runSystemSetupCommand({ ...fixed.none, targetRoot: other });
    expect(none.status).toBe("skipped-none");
    expect(none.notices).toHaveLength(1);
    expect(none.notices![0]).toContain(`${label} ${method}: an earlier run started this machine change and did not finish it. That run was in ${fixed.project}.`);
    expect(none.notices![0]).toContain(`Setup took the Make Docs entry of that change out of ${fixed.file} again.`);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();
    // The first project is not locked either.
    expect((await runSystemSetupCommand(fixed.none)).status).toBe("skipped-none");
  });

  it("a run with another home folder keeps the record and changes no file, and the next run with the right home folder settles the change (A79t)", async () => {
    const fixed = fixture("codex", "command-rules");
    await writtenAndUnfinished(fixed);
    const written = readFileSync(fixed.file, "utf8");
    const otherHome = path.join(fixed.root, "other-home");
    mkdirSync(otherHome);
    const wrong = await runSystemSetupCommand({ ...fixed.none, machineRoot: otherHome });
    expect(wrong.status).toBe("recovery");
    expect(wrong.blocked[0]!.reason).toBe(`Codex command-rules: an earlier run started this machine change and did not finish it. That run used the home folder ${fixed.home}, and this run uses ${otherHome}. So this run cannot read the file of that change. Setup kept that record, read no file, and changed no file.`);
    expect(wrong.recoveryAction).toContain(`with the home folder ${fixed.home}`);
    expect(readFileSync(fixed.file, "utf8")).toBe(written);
    expect(readdirSync(otherHome)).toEqual([]);
    expect(pendingOf(fixed)).not.toBeNull();
    // The run with the right home folder settles the change and shows its notice.
    const right = await runSystemSetupCommand(fixed.none);
    expect(right.notices).toHaveLength(1);
    expect(right.notices![0]).toContain(`Setup took the Make Docs entry of that change out of ${fixed.file} again.`);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();
  });

  it("a run that ends with an input error settles nothing: the entry and the record stay for the next run", async () => {
    const fixed = fixture("codex", "command-rules");
    await writtenAndUnfinished(fixed);
    const written = readFileSync(fixed.file, "utf8");
    // The tool is included, and the run gives no method for it.
    await expect(runSystemSetupCommand({ ...fixed.base, methods: {} })).rejects.toThrow("Codex is included but has no explicit method.");
    await expect(runSystemSetupCommand({ ...fixed.none, rotateMcp: true })).rejects.toThrow("MCP key rotation needs a selected MCP method.");
    expect(readFileSync(fixed.file, "utf8")).toBe(written);
    expect(pendingOf(fixed)).not.toBeNull();
    // The next run with a sound input settles the change and shows its notice.
    const none = await runSystemSetupCommand(fixed.none);
    expect(none.notices).toHaveLength(1);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
  });

  it.skipIf(process.platform === "win32")("while another process holds the Store, the settle step changes no file, and the next run settles the change", async () => {
    const fixed = fixture("codex", "mcp");
    await writtenAndUnfinished(fixed);
    const written = readFileSync(fixed.file, "utf8");
    const holder = spawn(process.execPath, ["-e", `const { DatabaseSync } = require("node:sqlite"); const db = new DatabaseSync(process.argv[1]); db.exec("BEGIN IMMEDIATE"); process.stdout.write("held\\n"); process.stdin.on("end", () => { db.exec("COMMIT"); db.close(); }); process.stdin.resume();`, getStoreDatabasePath(fixed.store)], { cwd: fixed.root });
    await new Promise<void>((resolve, reject) => { holder.stdout.on("data", (chunk) => { if (String(chunk).includes("held")) resolve(); }); holder.on("error", reject); });
    let held: SystemSetupResult;
    try {
      held = await runSystemSetupCommand(fixed.none);
    } finally {
      await new Promise<void>((resolve) => { holder.on("close", () => resolve()); holder.stdin.end(); });
    }
    // The Store did not take the end of the record. So the file did not change, and the line says so.
    expect(held.status).toBe("recovery");
    expect(held.blocked[0]!.reason).toContain("Setup could not close its record, and it changed no file:");
    expect(readFileSync(fixed.file, "utf8")).toBe(written);
    expect(pendingOf(fixed)).not.toBeNull();
    const next = await runSystemSetupCommand(fixed.none);
    expect(next.notices).toHaveLength(1);
    expect(holdsMakeDocsEntry(fixed.file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();
  }, 120_000);
});
