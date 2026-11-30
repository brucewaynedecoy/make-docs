import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { HARNESS_CALLER_IDENTITY_ENV, HARNESS_HOOK_RUN_ENV, verifyMakeDocsExecutable } from "../src/harness-access/index.js";
import { renderHarnessHookCommand } from "../src/harness-access/native.js";
import { applyPreparedSystemSetup, prepareSystemSetupCommand, runSystemSetupCommand, type RunSystemSetupOptions, type SystemSetupResult } from "../src/setup-system.js";
import { loadGlobalConfig, readGitHooksPreference } from "../src/store/global-config.js";
import { listHarnessIntegrationReceiptHistory, readCurrentHarnessIntegrationReceipt } from "../src/store/harness-integration-receipts.js";
import { readPendingHarnessSystemOperation } from "../src/store/harness-system-operations.js";

/**
 * W35 R0 P6 (T6, T7; A66, A67): the hook method of an agent tool in the machine step of setup. Each test gives
 * setup a temporary folder as the home folder of the person, and a temporary Store inside the same folder. No
 * test reads or writes the real settings of an agent tool, and no test starts one.
 */

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/index.js");

/** The built command file is absent: each suite that needs it is skipped, and its name says why. */
const BUILT = existsSync(CLI);
const NOT_BUILT = " [SKIPPED: packages/cli/dist/index.js is absent. Run `npm run prepack -w packages/cli` first.]";
function needsBuild(name: string): string { return BUILT ? name : `${name}${NOT_BUILT}`; }
const CLI_REAL = existsSync(CLI) ? realpathSync(CLI) : CLI;
const NODE = realpathSync(process.execPath);
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p6-setup-")));
  roots.push(root);
  const home = path.join(root, "home");
  const project = path.join(root, "project");
  const store = path.join(root, "store");
  mkdirSync(home);
  mkdirSync(project);
  const executable = verifyMakeDocsExecutable({ executablePath: CLI });
  const base: RunSystemSetupOptions = {
    dryRun: false, yes: true, machineRoot: home, targetRoot: project, storeRoot: store, executable,
    // The tests run on each platform. The product refuses the method on Windows, and one test below holds that.
    hostPlatform: "linux",
    harnesses: { codex: true, "claude-code": true, "github-copilot": false },
    methods: { codex: "none", "claude-code": "none" },
  };
  return { root, home, project, store, base, codexFile: path.join(home, ".codex/hooks.json"), claudeFile: path.join(home, ".claude/settings.json") };
}

/** Paths in settings are JSON strings. Compare the decoded commands. */
function hookCommands(text: string): string {
  const settings = JSON.parse(text) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
  return Object.values(settings.hooks).flatMap(groups => groups.flatMap(group => group.hooks.map(hook => hook.command))).join("\n");
}

const TOOLS = [
  { harness: "codex" as const, label: "Codex", relative: ".codex/hooks.json", flag: "--codex-hook", afterSetup: /review and trust/ },
  { harness: "claude-code" as const, label: "Claude Code", relative: ".claude/settings.json", flag: "--claude-code-hook", afterSetup: null },
];

describe.skipIf(!BUILT)(needsBuild("W35 R0 P6 a hook method needs an explicit input, in every mode (T6; A67)"), () => {
  it("a run with no hook input plans and installs no hook method, also with the machine preference for git hooks on", async () => {
    const fixed = fixture();
    // The machine preference for git hooks is set to Yes in the same run. It installs no hook of an agent tool.
    const prepared = await prepareSystemSetupCommand({ ...fixed.base, gitHooksPreference: true });
    expect(prepared.hookPlans).toEqual([]);
    const result = await applyPreparedSystemSetup(prepared);
    expect(result.gitHooksPreference).toEqual({ value: true, changed: true });
    expect(result.hooks).toBeUndefined();
    expect(readGitHooksPreference(fixed.store)).toBe(true);
    expect(existsSync(fixed.codexFile)).toBe(false);
    expect(existsSync(fixed.claudeFile)).toBe(false);

    // A second run with the preference on and no hook input: still nothing, with `--yes` and in a dry run.
    for (const dryRun of [false, true]) {
      const again = await runSystemSetupCommand({ ...fixed.base, dryRun });
      expect(again.hooks).toBeUndefined();
    }
    // A run that includes each tool with a connection method and no hook input adds no hook method either.
    const connected = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true, methods: { codex: "mcp", "claude-code": "mcp" } });
    expect(connected.hookPlans).toEqual([]);
    expect(connected.plans.map((plan) => plan.method)).toEqual(["mcp", "mcp"]);
    expect(existsSync(fixed.codexFile)).toBe(false);
    expect(existsSync(fixed.claudeFile)).toBe(false);
  });

  it("the review says for each tool that its hook is off, how to select it, where it goes, and its support status", async () => {
    const fixed = fixture();
    const prepared = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true, harnesses: { codex: true, "claude-code": true, "github-copilot": true }, methods: { codex: "none", "claude-code": "none", "github-copilot": "none" } });
    expect(prepared.review).toContain("Hooks of agent tools: each one is off until you give its explicit hook input. No preference installs one.");
    expect(prepared.review).toContain(`Codex checkpoint-hook: off. \`make-docs setup system --codex-hook checkpoint\` installs it in ${fixed.codexFile}. Support status: stable in the agent tool. Proven with codex-cli 0.172.0 on macOS. No proof on Linux or Windows.`);
    expect(prepared.review).toContain(`Claude Code checkpoint-hook: off. \`make-docs setup system --claude-code-hook checkpoint\` installs it in ${fixed.claudeFile}. Support status: stable in the agent tool. Proven with Claude Code 2.1.332 on macOS. No proof on Linux or Windows.`);
    // W35 R0 P7: the third tool has a hook method now, and the review says what no run proved.
    expect(prepared.review).toContain("GitHub Copilot CLI checkpoint-hook: off. `make-docs setup system --github-copilot-hook checkpoint` installs it in");
    expect(prepared.review).toContain("is from the help of the program and from no run.");
    expect(prepared.hookPlans).toEqual([]);
  });
});

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 the hook method of $label in the machine step (T6, T7; A66, A67)"), ({ harness, label, relative, flag, afterSetup }) => {
  it("a dry run shows what the hook runs, when, where, and its support status, and it writes nothing", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const prepared = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true, hooks: { [harness]: "checkpoint" } });
    expect(prepared.changed).toBe(true);
    expect(prepared.hookPlans).toHaveLength(1);
    expect(prepared.hookPlans![0]).toMatchObject({ harness, method: "checkpoint-hook", selection: "checkpoint", state: "incomplete", changed: true, file, ownedEntries: ["hooks.make-docs-checkpoint"], timeoutSeconds: 30, supportStatus: "stable" });
    for (const line of [
      `${label} hook — checkpoint-hook`,
      "- This is a hook of the agent tool. It is not a connection method, and it changes no access.",
      "- Selection: checkpoint (install the Make Docs hook entry)",
      `- Native file: ${file}`,
      "- Owned native entry: hooks.make-docs-checkpoint (one hook group for each event: SessionStart, Stop)",
      // The review shows the real entry command, with both fixed paths, and says what stops the hook.
      `- Runs \`make-docs project checkpoint --event session-start\` when a session starts or resumes. The entry command: \`${renderHarnessHookCommand(harness, NODE, CLI_REAL, "session-start")}\``,
      `- Runs \`make-docs project checkpoint --event turn-end\` when a turn ends. The entry command: \`${renderHarnessHookCommand(harness, NODE, CLI_REAL, "turn-end")}\``,
      `- Programs: the entry command names two fixed paths, the \`node\` program ${NODE} and the Make Docs command file ${CLI_REAL}. It uses no \`make-docs\` command from PATH. When one of the two moves or is removed, for example after a change of the Node version, the hook does nothing and prints nothing, until \`make-docs setup system ${flag} checkpoint\` runs again.`,
      "- Shell: the entry command starts `/bin/sh` with the shell text and the two paths as arguments. It needs no other shell.",
      "it writes no project file",
      "- Time limit: 30 seconds for each run.",
      "- Support status: stable in the agent tool. Proven with ",
      `- Removal: \`make-docs setup system ${flag} none\` takes out only this entry.`,
    ]) expect(prepared.review).toContain(line);
    if (afterSetup) expect(prepared.review).toMatch(afterSetup);

    const result = await runSystemSetupCommand({ ...fixed.base, dryRun: true, hooks: { [harness]: "checkpoint" } });
    expect(result.status).toBe("partial");
    expect(result.nextAction).toContain("make-docs setup system --yes");
    expect(result.hooks).toHaveLength(1);
    expect(result.hooks![0]).toMatchObject({ harness, method: "checkpoint-hook", selection: "checkpoint", status: "planned", file, supportStatus: "stable" });
    expect(result.hooks![0]!.runs).toEqual([
      { event: "session-start", nativeEvent: "SessionStart", command: renderHarnessHookCommand(harness, NODE, CLI_REAL, "session-start"), checkpoint: "make-docs project checkpoint --event session-start", when: "when a session starts or resumes" },
      { event: "turn-end", nativeEvent: "Stop", command: renderHarnessHookCommand(harness, NODE, CLI_REAL, "turn-end"), checkpoint: "make-docs project checkpoint --event turn-end", when: "when a turn ends" },
    ]);
    expect(result.hooks![0]!.programs).toEqual({ nodePath: NODE, commandFile: CLI_REAL });
    expect(existsSync(file)).toBe(false);
    // The hook input changes no selection and no intent of a connection method.
    expect(result.selections[harness]).toBe("none");
  });

  it("the explicit input installs the entry beside entries of another owner, records a receipt, and removal gives the file back byte for byte", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const before = `{\n    "model": "x",\n    "hooks": {\n        "Stop": [\n            {"hooks": [{"type": "command", "command": "echo mine"}]}\n        ]\n    }\n}\n`;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, before);

    const installed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(installed.status).toBe("configured");
    expect(installed.mutationState).toBe("verified");
    expect(installed.hooks).toHaveLength(1);
    expect(installed.hooks![0]).toMatchObject({ harness, status: "installed" });
    if (afterSetup) expect(installed.hooks![0]!.detail).toMatch(afterSetup);
    // A hook method is no connection method: no selection, no configured tool, and no intent changed for it.
    expect(installed.selections[harness]).toBe("none");
    expect(installed.configured).toEqual([]);
    expect(loadGlobalConfig(fixed.store).config.settings.harnesses[harness]?.maximumMethod ?? null).toBeNull();

    const after = readFileSync(file, "utf8");
    expect(after).toContain(`${HARNESS_HOOK_RUN_ENV}=${harness} `);
    expect(after).toContain(`            {"hooks": [{"type": "command", "command": "echo mine"}]}`);
    expect(after.startsWith(`{\n    "model": "x",\n    "hooks": {\n        "Stop": [\n`)).toBe(true);
    const parsed = JSON.parse(after) as { model: string; hooks: Record<string, unknown[]> };
    expect(parsed.model).toBe("x");
    expect(parsed.hooks.Stop).toHaveLength(2);
    expect(parsed.hooks.SessionStart).toHaveLength(1);

    // The Store holds the receipt of the hook method, as for each other method, and no pending machine change.
    const receipt = readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "checkpoint-hook");
    expect(receipt).toMatchObject({ connectionMethod: "checkpoint-hook", harnessId: harness, scope: "machine", result: "verified" });
    expect(receipt!.entries[0]).toMatchObject({ path: relative, entryId: "hooks.make-docs-checkpoint", ownership: "make-docs" });
    expect(readPendingHarnessSystemOperation(fixed.project, fixed.store)).toBeNull();
    expect(readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "mcp")).toBeNull();

    // A second run with the same input changes nothing.
    const again = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(again.hooks![0]).toMatchObject({ status: "unchanged" });
    expect(readFileSync(file, "utf8")).toBe(after);
    // A run with no hook input leaves the installed hook as it is.
    const silent = await runSystemSetupCommand({ ...fixed.base });
    expect(silent.hooks).toBeUndefined();
    expect(readFileSync(file, "utf8")).toBe(after);

    // The explicit `none` removes only the Make Docs entry. The dry run shows it first and writes nothing.
    const preview = await runSystemSetupCommand({ ...fixed.base, dryRun: true, hooks: { [harness]: "none" } });
    expect(preview.hooks![0]).toMatchObject({ selection: "none", status: "planned" });
    expect(readFileSync(file, "utf8")).toBe(after);
    const removed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } });
    expect(removed.hooks![0]).toMatchObject({ selection: "none", status: "removed" });
    expect(readFileSync(file, "utf8")).toBe(before);
    // The receipt history keeps the removal.
    const history = listHarnessIntegrationReceiptHistory(fixed.project, fixed.store, "machine").filter((item) => item.connectionMethod === "checkpoint-hook");
    expect(history.map((item) => item.driftState).sort()).toEqual(["current", "missing"]);
    // A second removal has nothing to do, and a new install works again.
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).hooks![0]).toMatchObject({ status: "unchanged" });
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    expect(readFileSync(file, "utf8")).toBe(after);
  });

  it("installs into no file and removal leaves no file", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    expect(existsSync(file)).toBe(true);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).hooks![0]).toMatchObject({ status: "removed" });
    expect(existsSync(file)).toBe(false);
  });

  it("keeps an entry that the person changed, at install and at removal, and says so", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    const drifted = readFileSync(file, "utf8").replace(`"timeout": 30`, `"timeout": 99`);
    writeFileSync(file, drifted);
    const install = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(install.hooks![0]).toMatchObject({ status: "blocked" });
    expect(install.hooks![0]!.detail).toMatch(/changed after the last verified receipt/);
    const removal = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } });
    expect(removal.hooks![0]).toMatchObject({ status: "blocked" });
    expect(removal.hooks![0]!.detail).toMatch(/changed after the receipt/);
    expect(readFileSync(file, "utf8")).toBe(drifted);
  });

  it("refuses an entry with no receipt and a file that is not JSON, and writes nothing", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    const foreign = JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: `${HARNESS_HOOK_RUN_ENV}=${harness} something` }] }] } });
    writeFileSync(file, foreign);
    const install = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(install.hooks![0]).toMatchObject({ status: "blocked" });
    expect(install.hooks![0]!.detail).toMatch(/no exact Make Docs ownership receipt/);
    const removal = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } });
    expect(removal.hooks![0]).toMatchObject({ status: "unchanged" });
    expect(removal.hooks![0]!.detail).toMatch(/No receipt proves a Make Docs hook entry/);
    expect(readFileSync(file, "utf8")).toBe(foreign);
    writeFileSync(file, "{ not json");
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "blocked" });
    expect(readFileSync(file, "utf8")).toBe("{ not json");
  });

  it("refuses the method on Windows, where no run proves the entry, and writes nothing", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const result = await runSystemSetupCommand({ ...fixed.base, hostPlatform: "win32", hooks: { [harness]: "checkpoint" } });
    expect(result.hooks![0]).toMatchObject({ status: "blocked" });
    expect(result.hooks![0]!.detail).toContain("has no proof on Windows");
    expect(existsSync(file)).toBe(false);
  });

  it("installs beside a connection method of the same tool, and each keeps its own entry and receipt", async () => {
    const fixed = fixture();
    const result = await runSystemSetupCommand({ ...fixed.base, harnesses: { codex: harness === "codex", "claude-code": harness === "claude-code", "github-copilot": false }, methods: { [harness]: "mcp" }, hooks: { [harness]: "checkpoint" } });
    expect(result.status).toBe("configured");
    expect(result.selections[harness]).toBe("mcp");
    expect(result.configured).toEqual([harness]);
    expect(result.hooks![0]).toMatchObject({ status: "installed" });
    expect(readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "mcp")).not.toBeNull();
    expect(readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "checkpoint-hook")).not.toBeNull();
    // The hook method left the intent of the connection method as the connection method set it.
    expect(loadGlobalConfig(fixed.store).config.settings.harnesses[harness]).toMatchObject({ selected: true, maximumMethod: "mcp" });
    expect(loadGlobalConfig(fixed.store).config.settings.harnesses[harness]?.mcpConnection).toMatchObject({ active: true });
  });
});

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 Windows hook inputs of $label preserve settings unless a receipt proves removal"), ({ harness, relative }) => {
  const states = ["absent", "unowned", "owned", "drifted", "pending-absent", "pending-applied", "pending-edited", "pending-repair", "pending-receipted"] as const;
  for (const selection of [undefined, "checkpoint", "none"] as const) {
    it.each(states)(`the input ${selection ?? "omitted"} with %s`, async state => {
      const fixed = fixture();
      const file = path.join(fixed.home, relative);
      const currentReceipt = () => existsSync(path.join(fixed.store, "store.db"))
        ? readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "checkpoint-hook") : null;
      const hooks = { [harness]: "checkpoint" as const };
      const pending = state.startsWith("pending-");
      if (["owned", "drifted", "pending-repair"].includes(state)) {
        expect((await runSystemSetupCommand({ ...fixed.base, hooks })).hooks![0]!.status).toBe("installed");
      }
      if (state === "pending-repair") {
        const receipt = readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "checkpoint-hook")!;
        const { CODEX_HARNESS_ADAPTER, CLAUDE_CODE_HARNESS_ADAPTER } = await import("../src/harness-access/index.js");
        const { prepareHarnessSystemOperation } = await import("../src/store/harness-system-operations.js");
        const adapter = harness === "codex" ? CODEX_HARNESS_ADAPTER : CLAUDE_CODE_HARNESS_ADAPTER;
        const moved = path.join(fixed.root, "another-node");
        writeFileSync(moved, "");
        const plan = adapter.plan({ method: "checkpoint-hook", scope: "machine", root: fixed.home, executable: fixed.base.executable!, hookNodePath: moved, receipt });
        const record = prepareHarnessSystemOperation({ targetRoot: fixed.project, storeRoot: fixed.store, adapterId: adapter.id, harnessId: harness, plan, appliedVersion: "test", verifiedAt: new Date().toISOString() });
        adapter.apply({ plan, approved: true, operationId: record.operationId, appliedVersion: "test" });
      } else if (pending) {
        expect((await runSystemSetupCommand({ ...fixed.base, hooks, afterNativeApplyForTests: () => { throw new Error("Stopped after the write."); } })).hooks![0]!.status).toBe("failed");
        if (state === "pending-absent") rmSync(file);
        if (state === "pending-receipted") {
          // A process can stop after saving the receipt, before completing the pending record.
          const record = readPendingHarnessSystemOperation(fixed.project, fixed.store)!;
          const { CODEX_HARNESS_ADAPTER, CLAUDE_CODE_HARNESS_ADAPTER } = await import("../src/harness-access/index.js");
          const { recordHarnessIntegrationReceipt } = await import("../src/store/harness-integration-receipts.js");
          const adapter = harness === "codex" ? CODEX_HARNESS_ADAPTER : CLAUDE_CODE_HARNESS_ADAPTER;
          const applied = adapter.apply({ plan: record.plan, approved: true, operationId: record.operationId, appliedVersion: "test" });
          recordHarnessIntegrationReceipt(fixed.project, fixed.store, applied.receipt);
        }
      }
      if (state === "unowned") {
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify({ hooks: { Stop: [{ hooks: [{ command: `${HARNESS_HOOK_RUN_ENV}=${harness} x`, type: "command" }] }] } }));
      }
      if (state === "drifted" || state === "pending-edited") writeFileSync(file, readFileSync(file, "utf8").replace('"timeout": 30', '"timeout": 99'));
      const before = existsSync(file) ? readFileSync(file, "utf8") : null;
      const receiptBefore = currentReceipt();
      const removesEntry = selection === "none" && (state === "owned" || state === "pending-receipted");
      const options = { ...fixed.base, hostPlatform: "win32" as const, ...(selection ? { hooks: { [harness]: selection } } : {}) };
      const dry = await runSystemSetupCommand({ ...options, dryRun: true });
      expect(existsSync(file) ? readFileSync(file, "utf8") : null).toBe(before);
      expect(readPendingHarnessSystemOperation(fixed.project, fixed.store) !== null).toBe(pending);
      if (selection === "checkpoint") expect(dry.hooks![0]).toMatchObject({ status: "blocked" });
      const result = await runSystemSetupCommand(options);
      if (selection === "checkpoint") {
        expect(result.hooks![0]).toMatchObject({ status: "blocked" });
        expect(result.hooks![0]!.detail).toContain("has no proof on Windows");
        expect(result.hooks![0]!.detail).toContain("Next: use the router rule and the reminder line");
      } else if (selection === "none") {
        expect(result.hooks![0]!.status).toBe(removesEntry ? "removed" : state === "drifted" || state === "pending-repair" ? "blocked" : "unchanged");
      } else {
        expect(result.hooks).toBeUndefined();
        if (receiptBefore) expect(result.notices!.some(line => line.includes("has no proof on Windows"))).toBe(true);
        const review = await prepareSystemSetupCommand({ ...options, dryRun: true });
        expect(review.review).toContain("has no proof on Windows");
        expect(review.review).not.toContain("It runs the ");
      }
      expect(existsSync(file) ? readFileSync(file, "utf8") : null).toBe(removesEntry ? null : before);
      expect(readPendingHarnessSystemOperation(fixed.project, fixed.store)).toBeNull();
      const receiptAfter = currentReceipt();
      if (!removesEntry) expect(receiptAfter).toEqual(receiptBefore);
      if (pending) {
        expect(result.notices!.some(line => line.includes("Setup closed that record and changed no file."))).toBe(true);
        expect(result.notices!.some(line => line.includes("Next: use the router rule"))).toBe(true);
      }
    });
  }
});

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 a failed hook change of $label never locks machine setup, and no later run installs a hook without its input"), ({ harness, label, relative }) => {
  const pendingOf = (fixed: ReturnType<typeof fixture>) => readPendingHarnessSystemOperation(fixed.project, fixed.store);
  const hookReceipt = (fixed: ReturnType<typeof fixture>) => readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "checkpoint-hook");

  it("a file that changed after the review: the change fails with no pending record, and each later run works", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `{\n  "model": "x"\n}\n`);
    const prepared = await prepareSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    // One byte of the file changes between the review and the apply.
    const changed = `{\n  "model": "y"\n}\n`;
    writeFileSync(file, changed);
    const failed = await applyPreparedSystemSetup(prepared);
    expect(failed.hooks![0]).toMatchObject({ status: "failed" });
    expect(failed.hooks![0]!.detail).toMatch(/Native configuration changed after review/);
    expect(failed.hooks![0]!.detail).toContain("Setup did not change the file, and no unfinished change is recorded. Next: correct the cause, then run `make-docs setup system` again with the same hook input to review a new plan.");
    expect(readFileSync(file, "utf8")).toBe(changed);
    expect(pendingOf(fixed)).toBeNull();
    expect(hookReceipt(fixed)).toBeNull();

    // A run with no hook input, a run with `none`, and a run with a connection method each work, and none installs a hook.
    const plain = await runSystemSetupCommand({ ...fixed.base });
    expect(plain.status).not.toBe("recovery");
    expect(plain.hooks).toBeUndefined();
    expect(plain.notices).toBeUndefined();
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).status).not.toBe("recovery");
    const connected = await runSystemSetupCommand({ ...fixed.base, harnesses: { codex: harness === "codex", "claude-code": harness === "claude-code", "github-copilot": false }, methods: { [harness]: "mcp" } });
    expect(connected.status).toBe("configured");
    expect(connected.configured).toEqual([harness]);
    expect(readFileSync(file, "utf8")).not.toContain(HARNESS_HOOK_RUN_ENV);
    // The message of the failed run is true: the same hook input reviews a new plan, and it installs.
    const again = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(again.hooks![0]).toMatchObject({ status: "installed" });
    expect(pendingOf(fixed)).toBeNull();
  });

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("a folder that cannot be written: the change fails with no pending record, and a later run with no hook input installs nothing", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const folder = path.dirname(file);
    mkdirSync(folder, { recursive: true });
    chmodSync(folder, 0o555);
    let failed: SystemSetupResult;
    try {
      failed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    } finally {
      chmodSync(folder, 0o755);
    }
    expect(failed.hooks![0]).toMatchObject({ status: "failed" });
    expect(failed.hooks![0]!.detail).toContain("no unfinished change is recorded");
    expect(existsSync(file)).toBe(false);
    expect(pendingOf(fixed)).toBeNull();

    // The folder can be written now. A run with no hook input and with `yes` writes no hook entry.
    const plain = await runSystemSetupCommand({ ...fixed.base, yes: true });
    expect(plain.status).toBe("skipped-none");
    expect(plain.hooks).toBeUndefined();
    expect(existsSync(file)).toBe(false);
    expect(hookReceipt(fixed)).toBeNull();
    // A failed hook method does not block a connection method (PRD 07 R-SETUP-CLI-25).
    const connected = await runSystemSetupCommand({ ...fixed.base, harnesses: { codex: harness === "codex", "claude-code": harness === "claude-code", "github-copilot": false }, methods: { [harness]: "mcp" } });
    expect(connected.status).toBe("configured");
    if (existsSync(file)) expect(readFileSync(file, "utf8")).not.toContain(HARNESS_HOOK_RUN_ENV);
  });

  /** A run that writes the entry and then stops before its record is complete. */
  async function writtenAndUnfinished(fixed: ReturnType<typeof fixture>, before: string | null) {
    const file = path.join(fixed.home, relative);
    if (before !== null) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, before); }
    const failed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" }, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.hooks![0]).toMatchObject({ status: "failed" });
    expect(failed.hooks![0]!.detail).toContain("its record is not complete. Next: run `make-docs setup system` again. With the same hook input, setup finishes the change. With no hook input, or with `none`, setup takes the entry out again.");
    expect(readFileSync(file, "utf8")).toContain(HARNESS_HOOK_RUN_ENV);
    expect(pendingOf(fixed)).not.toBeNull();
    expect(hookReceipt(fixed)).toBeNull();
    return file;
  }

  it.each([
    { name: "no hook input", hooks: undefined },
    { name: "the input none", hooks: "none" as const },
  ])("an entry that was written with no complete record: a later run with $name takes it out again, says so in one line, and goes on", async ({ hooks }) => {
    const fixed = fixture();
    const before = `{\n  "model": "x",\n  "hooks": {   }\n}\n`;
    const file = await writtenAndUnfinished(fixed, before);
    // A dry run changes nothing and says what a real run does.
    const dry = await runSystemSetupCommand({ ...fixed.base, dryRun: true, ...(hooks ? { hooks: { [harness]: hooks } } : {}) });
    expect(dry.notices).toHaveLength(1);
    expect(dry.notices![0]).toContain(`This dry run changes nothing. A run that is not a dry run settles it first: it takes the Make Docs hook entry of that change out of ${file} again, because no completed run confirmed it and the run has no \`checkpoint\` hook input for this tool.`);
    // The hook item of a dry run says the same thing as the notice. It does not show a plan from the file of now.
    if (hooks) {
      expect(dry.hooks![0]).toMatchObject({ status: "planned" });
      expect(dry.hooks![0]!.detail).toContain(dry.notices![0]!);
      expect(dry.hooks![0]!.detail).not.toMatch(/ownership receipt/);
    }
    expect(readFileSync(file, "utf8")).toContain(HARNESS_HOOK_RUN_ENV);
    expect(pendingOf(fixed)).not.toBeNull();

    const reviews: string[] = [];
    const next = await runSystemSetupCommand({ ...fixed.base, ...(hooks ? { hooks: { [harness]: hooks } } : {}), harnesses: { codex: harness === "codex", "claude-code": harness === "claude-code", "github-copilot": false }, methods: { [harness]: "mcp" }, onReview: (review) => reviews.push(review) });
    expect(next.notices).toHaveLength(1);
    // The line says exactly what setup removed, from which file, and why.
    expect(next.notices![0]).toBe(`${label} hook: an earlier run started a hook change and did not finish it. No completed run confirmed that entry, and this run has no \`checkpoint\` hook input for this tool. Setup took the Make Docs hook entry of that change (hooks.make-docs-checkpoint: one hook group in \`hooks.SessionStart\` and one in \`hooks.Stop\`) out of ${file} again. Setup changed nothing else in the file.`);
    expect(reviews[0]).toContain(next.notices![0]!);
    // The connection method of the same run was not blocked.
    expect(next.status).toBe("configured");
    expect(next.configured).toEqual([harness]);
    expect(pendingOf(fixed)).toBeNull();
    expect(hookReceipt(fixed)).toBeNull();
    const now = readFileSync(file, "utf8");
    expect(now).not.toContain(HARNESS_HOOK_RUN_ENV);
    // For the settings file that holds only the hook, the file is byte for byte the file from before the change.
    if (harness === "codex") expect(now).toBe(before);
    else expect(JSON.parse(now)).toMatchObject({ model: "x", hooks: {} });
    // The line is said one time.
    expect((await runSystemSetupCommand({ ...fixed.base })).notices).toBeUndefined();
  });

  it("an entry that was written with no complete record: a later run with the same hook input finishes it", async () => {
    const fixed = fixture();
    const file = await writtenAndUnfinished(fixed, null);
    const written = readFileSync(file, "utf8");
    const next = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(next.notices).toHaveLength(1);
    expect(next.notices![0]).toMatch(/This run has the same hook input, so setup finished the change and saved its receipt\.$/);
    expect(next.hooks![0]).toMatchObject({ status: "unchanged" });
    expect(readFileSync(file, "utf8")).toBe(written);
    expect(pendingOf(fixed)).toBeNull();
    expect(hookReceipt(fixed)).toMatchObject({ connectionMethod: "checkpoint-hook", result: "verified" });
    // The removal then gives back the state from before the first run: no file.
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).hooks![0]).toMatchObject({ status: "removed" });
    expect(existsSync(file)).toBe(false);
  });

  it("an entry that the person changed while the record was unfinished: setup closes the record, changes no file, and says how to remove the entry by hand", async () => {
    const fixed = fixture();
    const file = await writtenAndUnfinished(fixed, null);
    const edited = readFileSync(file, "utf8").replace(`"timeout": 30`, `"timeout": 99`);
    writeFileSync(file, edited);
    const next = await runSystemSetupCommand({ ...fixed.base });
    expect(next.status).not.toBe("recovery");
    expect(next.notices![0]).toContain("is not the reviewed one, so setup closed that record and changed no file.");
    expect(next.notices![0]).toContain(`To remove a Make Docs hook entry by hand, open ${file} and delete, in the lists \`hooks.SessionStart\` and \`hooks.Stop\`, each hook group whose command holds \`${HARNESS_HOOK_RUN_ENV}=\`.`);
    expect(readFileSync(file, "utf8")).toBe(edited);
    expect(pendingOf(fixed)).toBeNull();
  });

  it("an unfinished repair: a later run with no hook input puts the older entry back, and its receipt is still good", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    // The first install names another `node` program, as an install under an older Node version does.
    const olderNode = path.join(fixed.root, "older-node");
    writeFileSync(olderNode, "");
    const { CODEX_HARNESS_ADAPTER, CLAUDE_CODE_HARNESS_ADAPTER } = await import("../src/harness-access/index.js");
    const adapter = harness === "codex" ? CODEX_HARNESS_ADAPTER : CLAUDE_CODE_HARNESS_ADAPTER;
    const { recordHarnessIntegrationReceipt } = await import("../src/store/harness-integration-receipts.js");
    await runSystemSetupCommand({ ...fixed.base });
    const olderPlan = adapter.plan({ method: "checkpoint-hook", scope: "machine", root: fixed.home, executable: fixed.base.executable!, hookNodePath: olderNode });
    const older = adapter.apply({ plan: olderPlan, approved: true, operationId: "00000000-0000-4000-8000-000000000001", appliedVersion: "test" });
    recordHarnessIntegrationReceipt(fixed.project, fixed.store, older.receipt);
    const olderText = readFileSync(file, "utf8");
    expect(hookCommands(olderText)).toContain(olderNode);

    // The review of a run with no hook input reports the installed hook. Then the program goes, and the review says so.
    const present = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true });
    expect(present.review).toContain(`checkpoint-hook: installed in ${file}. It runs the \`node\` program ${olderNode} with the Make Docs command file ${CLI_REAL}.`);
    rmSync(olderNode);
    const gone = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true });
    expect(gone.review).toContain(`checkpoint-hook: installed in ${file}. It does not run now: ${olderNode} is gone, so the hook does nothing and prints nothing. Next: \`make-docs setup system `);
    expect(gone.hookPlans).toEqual([]);

    // The repair writes the new entry and stops before its record is complete.
    const failed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" }, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.hooks![0]).toMatchObject({ status: "failed" });
    expect(hookCommands(readFileSync(file, "utf8"))).toContain(NODE);
    const next = await runSystemSetupCommand({ ...fixed.base });
    expect(next.notices![0]).toContain(`Setup put the older Make Docs hook entry back in ${file}, in place of the entry of that change.`);
    expect(pendingOf(fixed)).toBeNull();
    // The older entry is back, and the receipt of the first install still names it. So the same hook input repairs it.
    expect(hookCommands(readFileSync(file, "utf8"))).toContain(olderNode);
    expect(hookCommands(readFileSync(file, "utf8"))).not.toContain(NODE);
    const repaired = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(repaired.hooks![0]).toMatchObject({ status: "installed" });
    expect(hookCommands(readFileSync(file, "utf8"))).toContain(NODE);
    const clean = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true });
    expect(clean.review).toContain(`checkpoint-hook: installed in ${file}. It runs the \`node\` program ${NODE}`);
  });
});

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 the refusals of the hook method of $label in the machine step"), ({ harness, relative }) => {
  it.skipIf(process.platform === "win32")("a symbolic link at the file or at its folder is refused, and the line names the link and the next step", async () => {
    for (const linked of ["file", "folder"] as const) {
      const fixed = fixture();
      const file = path.join(fixed.home, relative);
      const real = path.join(fixed.root, "dotfiles", path.basename(path.dirname(relative)), path.basename(relative));
      mkdirSync(path.dirname(real), { recursive: true });
      writeFileSync(real, "{}\n");
      if (linked === "file") { mkdirSync(path.dirname(file), { recursive: true }); symlinkSync(real, file); }
      else symlinkSync(path.dirname(real), path.dirname(file));
      const result = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
      expect(result.hooks![0]).toMatchObject({ status: "blocked" });
      expect(result.hooks![0]!.detail).toContain(`symbolic link at ${linked === "file" ? relative : path.dirname(relative)}`);
      expect(result.hooks![0]!.detail).toContain(`Setup does not write through a link, because the real file is in another place that setup did not review. Next: put a real file at ${file}, or add the entry to the real file by hand.`);
      expect(readFileSync(real, "utf8")).toBe("{}\n");
      expect(readPendingHarnessSystemOperation(fixed.project, fixed.store)).toBeNull();
    }
  });

  it.skipIf(process.platform === "win32")("a file with a byte order mark and a read-only file are refused with the reason, and the mode of a file stays", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    const marked = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("{}\n")]);
    writeFileSync(file, marked);
    const first = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(first.hooks![0]).toMatchObject({ status: "blocked" });
    expect(first.hooks![0]!.detail).toMatch(/starts with a byte order mark/);
    expect(readFileSync(file).equals(marked)).toBe(true);
    writeFileSync(file, "{}\n");
    chmodSync(file, 0o444);
    const second = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(second.hooks![0]).toMatchObject({ status: "blocked" });
    expect(second.hooks![0]!.detail).toMatch(/is read-only\. Make Docs does not make it writable/);
    expect(statSync(file).mode & 0o7777).toBe(0o444);
    chmodSync(file, 0o640);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    expect(statSync(file).mode & 0o7777).toBe(0o640);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).hooks![0]).toMatchObject({ status: "removed" });
    expect(readFileSync(file, "utf8")).toBe("{}\n");
    expect(statSync(file).mode & 0o7777).toBe(0o640);
  });

  it("with no receipt in the Store, the input none removes nothing and says how to remove the entry by hand", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    const installed = readFileSync(file, "utf8");
    // The Store is lost. A new Store has no receipt.
    rmSync(fixed.store, { recursive: true, force: true });
    const removal = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } });
    expect(removal.hooks![0]).toMatchObject({ status: "unchanged" });
    expect(removal.hooks![0]!.detail).toContain("No receipt proves a Make Docs hook entry in this file, so nothing is removed.");
    expect(removal.hooks![0]!.detail).toContain(`To remove a Make Docs hook entry by hand, open ${file} and delete, in the lists \`hooks.SessionStart\` and \`hooks.Stop\`, each hook group whose command holds \`${HARNESS_HOOK_RUN_ENV}=\`.`);
    expect(readFileSync(file, "utf8")).toBe(installed);
    // The install input is refused too, for the same reason: no receipt.
    const install = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(install.hooks![0]).toMatchObject({ status: "blocked" });
    expect(readFileSync(file, "utf8")).toBe(installed);
  });
});

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 the hook method of $label is an entry of the computer: a run in another folder works (second review, MF-1)"), ({ harness, label, relative }) => {
  const other = harness === "codex" ? "claude-code" as const : "codex" as const;
  /** A run in folder A writes the entry and stops before its record is complete. */
  async function unfinishedInFolderA() {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `{"a":1}`);
    const failed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" }, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.status).toBe("failed");
    expect(readFileSync(file, "utf8")).toContain(HARNESS_HOOK_RUN_ENV);
    const folderB = path.join(fixed.root, "folder-b");
    mkdirSync(folderB);
    return { fixed, file, inB: { ...fixed.base, targetRoot: folderB }, folderB };
  }

  it.each([
    { name: "no hook input", extra: {}, out: true },
    { name: "the hook input none", extra: { hooks: "none" }, out: true },
    { name: "the hook input checkpoint", extra: { hooks: "checkpoint" }, out: false },
    { name: "a connection method of the other tool", extra: { other: true }, out: true },
  ] as const)("a run in folder B with $name settles the unfinished change of folder A and goes on", async ({ extra, out }) => {
    const { fixed, file, inB, folderB } = await unfinishedInFolderA();
    const options = { ...inB,
      ...("hooks" in extra ? { hooks: { [harness]: extra.hooks } } : {}),
      ...("other" in extra ? { methods: { [harness]: "none", [other]: "mcp" } } : {}) } as RunSystemSetupOptions;
    const result = await runSystemSetupCommand(options);
    expect(result.status).not.toBe("recovery");
    expect(result.blocked).toEqual([]);
    expect(result.notices).toHaveLength(1);
    // The line names the folder of the run that did not finish.
    expect(result.notices![0]).toContain(`That run was in ${fixed.project}.`);
    expect(readPendingHarnessSystemOperation(folderB, fixed.store)).toBeNull();
    expect(readPendingHarnessSystemOperation(fixed.project, fixed.store)).toBeNull();
    if (out) {
      expect(readFileSync(file, "utf8")).toBe(`{"a":1}`);
      expect(readCurrentHarnessIntegrationReceipt(folderB, fixed.store, "machine", harness, "checkpoint-hook")).toBeNull();
    } else {
      expect(readFileSync(file, "utf8")).toContain(HARNESS_HOOK_RUN_ENV);
      expect(readCurrentHarnessIntegrationReceipt(folderB, fixed.store, "machine", harness, "checkpoint-hook")).not.toBeNull();
    }
    if ("other" in extra) { expect(result.status).toBe("configured"); expect(result.configured).toEqual([other]); }
  });

  it("a dry run in folder B changes nothing, says what a real run does, and its hook item says the same", async () => {
    const { fixed, file, inB, folderB } = await unfinishedInFolderA();
    const before = readFileSync(file, "utf8");
    for (const hooks of [undefined, "checkpoint", "none"] as const) {
      const dry = await runSystemSetupCommand({ ...inB, dryRun: true, ...(hooks ? { hooks: { [harness]: hooks } } : {}) });
      expect(dry.status).not.toBe("recovery");
      expect(dry.notices).toHaveLength(1);
      expect(dry.notices![0]).toContain("This dry run changes nothing.");
      expect(dry.notices![0]).toContain(hooks === "checkpoint" ? `it finishes the change in ${file}, because the run has the same hook input.` : "it takes the Make Docs hook entry of that change out of");
      if (hooks) {
        // One true thing: the item does not say "blocked: no receipt" while the notice says "finishes".
        expect(dry.hooks![0]).toMatchObject({ status: "planned" });
        expect(dry.hooks![0]!.detail).toBe(`${dry.notices![0]} Then it reviews a new plan for this hook input.`);
      }
      expect(readFileSync(file, "utf8")).toBe(before);
      expect(readPendingHarnessSystemOperation(folderB, fixed.store)).not.toBeNull();
    }
  });

  it("the unfinished change is settled also when folder A is gone", async () => {
    const { fixed, file, inB } = await unfinishedInFolderA();
    rmSync(fixed.project, { recursive: true, force: true });
    const result = await runSystemSetupCommand({ ...inB });
    expect(result.status).not.toBe("recovery");
    expect(result.notices).toHaveLength(1);
    expect(readFileSync(file, "utf8")).toBe(`{"a":1}`);
  });

  it("an install in folder A is seen, repaired, and removed by a run in folder B", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const folderB = path.join(fixed.root, "folder-b");
    mkdirSync(folderB);
    const inB = { ...fixed.base, targetRoot: folderB };
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    const installed = readFileSync(file, "utf8");
    // The same input in folder B changes nothing, and the review there reports the installed hook.
    expect((await runSystemSetupCommand({ ...inB, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "unchanged" });
    expect((await prepareSystemSetupCommand({ ...inB, dryRun: true })).review).toContain(`${label} checkpoint-hook: installed in ${file}.`);
    // The removal in folder B gives the file back, and a new install in folder B works.
    expect((await runSystemSetupCommand({ ...inB, hooks: { [harness]: "none" } })).hooks![0]).toMatchObject({ status: "removed" });
    expect(existsSync(file)).toBe(false);
    expect((await runSystemSetupCommand({ ...inB, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    expect(readFileSync(file, "utf8")).toBe(installed);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).hooks![0]).toMatchObject({ status: "removed" });
  });
});

/** Files of the person before setup, for the repair cases. `null` is no file. */
const REPAIR_START_FILES: Array<{ name: string; text: string | null }> = [
  { name: "no file", text: null },
  { name: "an empty object", text: "{}" },
  { name: "an empty Stop list", text: `{"hooks":{"Stop":[]}}` },
  { name: "a Stop hook of the person", text: `{\n  "hooks": {\n    "Stop": [\n      {"hooks": [{"type": "command", "command": "echo mine"}]}\n    ]\n  }\n}\n` },
  { name: "both events, Stop first", text: `{\n  "hooks": {\n    "Stop": [],\n    "SessionStart": [ ]\n  }\n}\n` },
  { name: "both events, SessionStart first", text: `{\n  "hooks": {\n    "SessionStart": [],\n    "Stop": []\n  }\n}\n` },
  { name: "events of another owner between the two", text: `{\n  "hooks": {\n    "Stop": [{"hooks": [{"type": "command", "command": "echo a"}]}],\n    "PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "echo b"}]}],\n    "SessionStart": [{"hooks": [{"type": "command", "command": "echo c"}]}],\n    "PostToolUse": []\n  },\n  "model": "x"\n}\n` },
  { name: "another event only, in one line", text: `{"model":"x","hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"echo b"}]}]}}` },
];

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 a repair of the hook of $label works for each start file, and a removal after it gives the file back (second review, MF-2)"), ({ harness, relative }) => {
  it.each(REPAIR_START_FILES)("install with one node program, repair with another, repair again, then remove: $name", async ({ text }) => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    if (text !== null) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, text); }
    const { CODEX_HARNESS_ADAPTER, CLAUDE_CODE_HARNESS_ADAPTER } = await import("../src/harness-access/index.js");
    const adapter = harness === "codex" ? CODEX_HARNESS_ADAPTER : CLAUDE_CODE_HARNESS_ADAPTER;
    const { recordHarnessIntegrationReceipt } = await import("../src/store/harness-integration-receipts.js");
    // The first install names another `node` program, as an install under an older Node version does.
    await runSystemSetupCommand({ ...fixed.base });
    const olderNode = path.join(fixed.root, "older-node");
    writeFileSync(olderNode, "");
    const older = adapter.apply({ plan: adapter.plan({ method: "checkpoint-hook", scope: "machine", root: fixed.home, executable: fixed.base.executable!, hookNodePath: olderNode }), approved: true, operationId: "00000000-0000-4000-8000-000000000001", appliedVersion: "test" });
    recordHarnessIntegrationReceipt(fixed.project, fixed.store, older.receipt);
    expect(hookCommands(readFileSync(file, "utf8"))).toContain(olderNode);

    // The repair: the same hook input under the `node` program of this process.
    const repaired = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(repaired.hooks![0]).toMatchObject({ status: "installed" });
    expect(repaired.status).toBe("configured");
    const afterRepair = readFileSync(file, "utf8");
    expect(hookCommands(afterRepair)).toContain(NODE);
    expect(hookCommands(afterRepair)).not.toContain(olderNode);
    expect(readPendingHarnessSystemOperation(fixed.project, fixed.store)).toBeNull();
    // The data of the person is as before, and each event holds exactly one Make Docs group.
    const now = JSON.parse(afterRepair) as { hooks: Record<string, unknown[]> };
    const start = (text === null ? {} : JSON.parse(text)) as { hooks?: Record<string, unknown[]> };
    for (const event of ["SessionStart", "Stop"]) expect(now.hooks[event]).toHaveLength((start.hooks?.[event]?.length ?? 0) + 1);
    // A second run changes nothing. A second repair, back to the older program, works too.
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "unchanged" });
    const current = readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", harness, "checkpoint-hook")!;
    const back = adapter.apply({ plan: adapter.plan({ method: "checkpoint-hook", scope: "machine", root: fixed.home, executable: fixed.base.executable!, hookNodePath: olderNode, receipt: current }), approved: true, operationId: "00000000-0000-4000-8000-000000000002", appliedVersion: "test" });
    recordHarnessIntegrationReceipt(fixed.project, fixed.store, back.receipt);
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
    expect(readFileSync(file, "utf8")).toBe(afterRepair);

    // The removal after three writes of the entry gives the file from before the first install, byte for byte.
    const removed = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } });
    expect(removed.hooks![0]).toMatchObject({ status: "removed" });
    if (text === null) expect(existsSync(file)).toBe(false);
    else expect(readFileSync(file, "utf8")).toBe(text);
  });
});

describe.skipIf(!BUILT).each(TOOLS)(needsBuild("W35 R0 P6 the result of machine setup is true to the hook of $label (second review)"), ({ harness, label, relative, flag }) => {
  const other = harness === "codex" ? "claude-code" as const : "codex" as const;

  it("each refusal names the reason and the next step", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    const hand = `To remove a Make Docs hook entry by hand, open ${file} and delete, in the lists \`hooks.SessionStart\` and \`hooks.Stop\`, each hook group whose command holds \`${HARNESS_HOOK_RUN_ENV}=\`.`;
    const detail = async (selection: "checkpoint" | "none") => (await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: selection } })).hooks![0]!;
    // A file that is not strict JSON.
    writeFileSync(file, "{ // a comment\n}");
    const malformed = (await detail("checkpoint")).detail;
    expect(malformed).toMatch(/^The native JSON file is malformed: /);
    expect(malformed).toContain(` Next: correct ${file} so that it is strict JSON, with no comment, with each key one time in an object, with an object as its \`hooks\` value, and with a list for each event. Then run setup again.`);
    writeFileSync(file, `{"a":1,"a":2}`);
    expect((await detail("checkpoint")).detail).toMatch(/two times in one object\. Next: correct /);
    // An entry with no receipt.
    writeFileSync(file, JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: `${HARNESS_HOOK_RUN_ENV}=${harness} x` }] }] } }));
    expect((await detail("checkpoint")).detail).toBe(`The matching native entry has no exact Make Docs ownership receipt. Setup changes no entry that it cannot prove as its own. Next: ${hand} Then \`make-docs setup system ${flag} checkpoint\` installs the hook with a receipt.`);
    expect((await detail("none")).detail).toBe(`No receipt proves a Make Docs hook entry in this file, so nothing is removed. ${hand}`);
    // An entry that changed after its receipt.
    rmSync(file);
    expect((await detail("checkpoint")).status).toBe("installed");
    writeFileSync(file, readFileSync(file, "utf8").replace(`"timeout": 30`, `"timeout": 99`));
    expect((await detail("checkpoint")).detail).toBe(`The native entry changed after the last verified receipt. Preserve it and review the change. Setup neither repairs nor removes an entry that changed. Next: ${hand} Then \`make-docs setup system ${flag} checkpoint\` installs the hook again, or leave it out.`);
    expect((await detail("none")).detail).toBe(`The native entry changed after the receipt. Preserve it and review removal manually. Setup neither repairs nor removes an entry that changed. Next: ${hand} Then \`make-docs setup system ${flag} checkpoint\` installs the hook again, or leave it out.`);
  });

  it("a file that is nested too deep, and a hard link, are refused with the reason and the next step", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `{"deep":${"[".repeat(20_000)}${"]".repeat(20_000)}}`);
    const deep = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(deep.hooks![0]).toMatchObject({ status: "blocked" });
    expect(deep.hooks![0]!.detail).toBe("The native JSON file holds more than 200 lists and objects one inside the other. Make Docs does not change a file that deep. Next: add the hook entry by hand, or make the file less deep, then run setup again.");
    // 200 levels are read.
    writeFileSync(file, `{"deep":${"[".repeat(199)}${"]".repeat(199)}}`);
    expect((await runSystemSetupCommand({ ...fixed.base, dryRun: true, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "planned" });
    if (process.platform === "win32") return;
    writeFileSync(file, "{}\n");
    const second = path.join(fixed.root, "second-name.json");
    linkSync(file, second);
    const linked = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(linked.hooks![0]).toMatchObject({ status: "blocked" });
    expect(linked.hooks![0]!.detail).toBe(`The file ${relative} has 2 names: it is a hard link. Make Docs does not change such a file, because its other name would keep the old content. Next: make the file a file with one name, or add the hook entry by hand, then run setup again.`);
    expect(readFileSync(second, "utf8")).toBe("{}\n");
    expect(statSync(file).nlink).toBe(2);
  });

  it("the top status is true to a hook that is blocked or failed, and a hook problem does not change a connection method", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "{ not json");
    // Blocked, and nothing else in the run: the top status is `blocked`, with the reason and the next step.
    const blocked = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(blocked.hooks![0]).toMatchObject({ status: "blocked" });
    expect(blocked.status).toBe("blocked");
    expect(blocked.mutationState).toBe("none");
    expect(blocked.failedCondition).toContain(`${label} checkpoint-hook: The native JSON file is malformed`);
    expect(blocked.nextAction).toBe(`Read the \`hooks\` item of ${label}: it names the reason and the next step.`);
    // A dry run of a blocked hook is `blocked` too.
    expect((await runSystemSetupCommand({ ...fixed.base, dryRun: true, hooks: { [harness]: "checkpoint" } })).status).toBe("blocked");
    // Blocked, with a connection method of the other tool that is configured: `partial`, and the method is configured.
    const withMethod = await runSystemSetupCommand({ ...fixed.base, methods: { [harness]: "none", [other]: "mcp" } as RunSystemSetupOptions["methods"], hooks: { [harness]: "checkpoint" } });
    expect(withMethod.status).toBe("partial");
    expect(withMethod.configured).toEqual([other]);
    expect(readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", other, "mcp")).not.toBeNull();
    // Failed, and nothing else in the run: `failed`.
    writeFileSync(file, "{}\n");
    const prepared = await prepareSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    writeFileSync(file, `{"x":1}\n`);
    const failed = await applyPreparedSystemSetup(prepared);
    expect(failed.hooks![0]).toMatchObject({ status: "failed" });
    expect(failed.status).toBe("failed");
    expect(failed.failedCondition).toContain("Native configuration changed after review");
    // The good ends keep their status, and a run with no hook input has no hook item and its own status.
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).status).toBe("configured");
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } })).status).not.toMatch(/blocked|failed/);
    expect((await runSystemSetupCommand({ ...fixed.base })).status).toBe("skipped-none");
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).status).toBe("configured");
    expect((await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "none" } })).status).not.toMatch(/blocked|failed/);
  });

  it("a hook whose program is gone is reported in the notices of the result, for a run with no terminal", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const { CODEX_HARNESS_ADAPTER, CLAUDE_CODE_HARNESS_ADAPTER } = await import("../src/harness-access/index.js");
    const adapter = harness === "codex" ? CODEX_HARNESS_ADAPTER : CLAUDE_CODE_HARNESS_ADAPTER;
    const { recordHarnessIntegrationReceipt } = await import("../src/store/harness-integration-receipts.js");
    await runSystemSetupCommand({ ...fixed.base });
    const olderNode = path.join(fixed.root, "older-node");
    writeFileSync(olderNode, "");
    recordHarnessIntegrationReceipt(fixed.project, fixed.store, adapter.apply({ plan: adapter.plan({ method: "checkpoint-hook", scope: "machine", root: fixed.home, executable: fixed.base.executable!, hookNodePath: olderNode }), approved: true, operationId: "00000000-0000-4000-8000-000000000001", appliedVersion: "test" }).receipt);
    expect((await runSystemSetupCommand({ ...fixed.base })).notices).toBeUndefined();
    rmSync(olderNode);
    const line = `${label} checkpoint-hook: installed in ${file}. It does not run now: ${olderNode} is gone, so the hook does nothing and prints nothing. Next: \`make-docs setup system ${flag} checkpoint\` writes the entry again with the programs of this computer, or \`make-docs setup system ${flag} none\` removes it.`;
    for (const dryRun of [true, false]) expect((await runSystemSetupCommand({ ...fixed.base, dryRun })).notices).toEqual([line]);
    // With the hook input, the run repairs it, and no notice is left.
    const repaired = await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" } });
    expect(repaired.hooks![0]).toMatchObject({ status: "installed" });
    expect(repaired.notices).toBeUndefined();
    expect((await runSystemSetupCommand({ ...fixed.base })).notices).toBeUndefined();
  });

  it("a hook input in a run that finds an unfinished change of a connection method gets an item that says it did not run", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    const base = { ...fixed.base, methods: { [harness]: "none", [other]: "mcp" } as RunSystemSetupOptions["methods"] };
    // A connection method of the other tool writes its entry and stops before its record is complete.
    const first = await runSystemSetupCommand({ ...base, hooks: { [harness]: "checkpoint" }, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(first.recoveryAction).not.toBeNull();
    expect(first.hooks![0]).toMatchObject({ status: "blocked" });
    expect(first.hooks![0]!.detail).toMatch(/^This hook change did not run, because a machine change of a connection method did not finish in this run/);
    expect(existsSync(file)).toBe(false);
    // The next run resumes that change. Its hook input did not run, and its item says so.
    const second = await runSystemSetupCommand({ ...base, hooks: { [harness]: "checkpoint" } });
    expect(second.hooks).toHaveLength(1);
    expect(second.hooks![0]).toMatchObject({ harness, selection: "checkpoint", status: "blocked" });
    expect(second.hooks![0]!.detail).toMatch(/^This hook change did not run\. This run finished an unfinished machine change of a connection method and did nothing else\. Next: run `make-docs setup system` again with the same hook input\.$/);
    expect(existsSync(file)).toBe(false);
    expect((await runSystemSetupCommand({ ...base, hooks: { [harness]: "checkpoint" } })).hooks![0]).toMatchObject({ status: "installed" });
  });

  it.skipIf(process.platform === "win32")("while another process holds the Store, the settle step changes no file, and the next run tells the true history", async () => {
    const fixed = fixture();
    const file = path.join(fixed.home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `{"a":1}`);
    await runSystemSetupCommand({ ...fixed.base, hooks: { [harness]: "checkpoint" }, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    const written = readFileSync(file, "utf8");
    const holder = spawn(process.execPath, ["-e", `const { DatabaseSync } = require("node:sqlite"); const db = new DatabaseSync(process.argv[1]); db.exec("BEGIN IMMEDIATE"); process.stdout.write("held\\n"); process.stdin.on("end", () => { db.exec("COMMIT"); db.close(); }); process.stdin.resume();`, path.join(fixed.store, "store.db")], { cwd: fixed.root });
    await new Promise<void>((resolve, reject) => { holder.stdout.on("data", (chunk) => { if (String(chunk).includes("held")) resolve(); }); holder.on("error", reject); });
    let held: SystemSetupResult;
    try {
      held = await runSystemSetupCommand({ ...fixed.base });
    } finally {
      await new Promise<void>((resolve) => { holder.on("close", () => resolve()); holder.stdin.end(); });
    }
    // The Store did not take the end of the record. So the file did not change, and the line says so.
    expect(held.status).toBe("recovery");
    expect(held.blocked[0]!.reason).toContain("Setup could not close its record, and it changed no file:");
    expect(readFileSync(file, "utf8")).toBe(written);
    expect(readPendingHarnessSystemOperation(fixed.project, fixed.store)).not.toBeNull();
    // The next run takes the entry out and says that it did.
    const next = await runSystemSetupCommand({ ...fixed.base });
    expect(next.notices![0]).toContain(`Setup took the Make Docs hook entry of that change`);
    expect(next.notices![0]).not.toContain("is not in");
    expect(readFileSync(file, "utf8")).toBe(`{"a":1}`);
  }, 60_000);
});

describe.skipIf(!BUILT)(needsBuild("W35 R0 P6 the hook inputs of the command line (T6; A67)"), () => {
  function run(args: string[], home: string, store: string, cwd: string) {
    const env = { ...process.env, HOME: home, USERPROFILE: home, MAKE_DOCS_HOME: store, [HARNESS_CALLER_IDENTITY_ENV]: "" };
    expect(store.startsWith(path.dirname(home))).toBe(true);
    return spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8" });
  }

  it("the hook inputs are valid only with the machine step, and each takes none or checkpoint", () => {
    const fixed = fixture();
    const project = run(["setup", "--yes", "--no-skills", "--codex-hook", "checkpoint"], fixed.home, fixed.store, fixed.project);
    expect(project.status).not.toBe(0);
    expect(`${project.stdout}${project.stderr}`).toContain("valid only with `make-docs setup system`");
    const value = run(["setup", "system", "--claude-code-hook", "yes"], fixed.home, fixed.store, fixed.project);
    expect(value.status).not.toBe(0);
    expect(`${value.stdout}${value.stderr}`).toContain("`--claude-code-hook` must be none or checkpoint.");
    const skipped = run(["setup", "system", "--no-codex", "--codex-hook", "checkpoint"], fixed.home, fixed.store, fixed.project);
    expect(skipped.status).not.toBe(0);
    expect(`${skipped.stdout}${skipped.stderr}`).toContain("cannot be combined with `--no-codex`");
    for (const file of [fixed.codexFile, fixed.claudeFile]) expect(existsSync(file)).toBe(false);
    const help = run(["setup", "system", "--help"], fixed.home, fixed.store, fixed.project);
    expect(help.stdout).toContain("--codex-hook <none|checkpoint>");
    expect(help.stdout).toContain("--claude-code-hook <none|checkpoint>");
    // W35 R0 P7: the third tool has its hook input since the real run of 2026-11-30.
    expect(help.stdout).toContain("--github-copilot-hook <none|checkpoint>");
  });

  it("the machine step installs and removes the hook, or refuses it on Windows, in a temporary home folder", () => {
    const fixed = fixture();
    const args = ["setup", "system", "--codex-method", "none", "--no-claude-code", "--json", "--target", fixed.project];
    const dry = run([...args, "--codex-hook", "checkpoint", "--dry-run"], fixed.home, fixed.store, fixed.project);
    if (process.platform === "win32") {
      for (const extra of [["--dry-run"], ["--yes"]]) {
        const refused = run([...args, "--codex-hook", "checkpoint", ...extra], fixed.home, fixed.store, fixed.project);
        expect(refused.status, refused.stderr).toBe(0);
        const hook = (JSON.parse(refused.stdout) as SystemSetupResult).hooks![0]!;
        expect(hook.status).toBe("blocked");
        expect(hook.detail).toContain("has no proof on Windows");
        expect(hook.detail).toContain("Next: use the router rule and the reminder line on this computer.");
      }
      expect(existsSync(fixed.codexFile)).toBe(false);
      return;
    }
    expect(dry.status, dry.stderr).toBe(0);
    expect((JSON.parse(dry.stdout) as SystemSetupResult).hooks![0]).toMatchObject({ harness: "codex", status: "planned", file: fixed.codexFile });
    expect(existsSync(fixed.codexFile)).toBe(false);
    // `--yes` with no hook input installs nothing.
    const plain = run([...args, "--yes"], fixed.home, fixed.store, fixed.project);
    expect(plain.status, plain.stderr).toBe(0);
    expect((JSON.parse(plain.stdout) as SystemSetupResult).hooks).toBeUndefined();
    expect(existsSync(fixed.codexFile)).toBe(false);

    const installed = run([...args, "--codex-hook", "checkpoint", "--yes"], fixed.home, fixed.store, fixed.project);
    expect(installed.status, installed.stderr).toBe(0);
    const result = JSON.parse(installed.stdout) as SystemSetupResult;
    expect(result.status).toBe("configured");
    expect(result.hooks![0]).toMatchObject({ harness: "codex", method: "checkpoint-hook", status: "installed", supportStatus: "stable" });
    const text = readFileSync(fixed.codexFile, "utf8");
    expect(text).toContain(`${HARNESS_HOOK_RUN_ENV}=codex `);
    // The recorded command is this built command file, run by this `node` program.
    expect(hookCommands(text)).toContain(realpathSync(CLI));
    expect(hookCommands(text)).toContain(realpathSync(process.execPath));
    expect(existsSync(fixed.claudeFile)).toBe(false);

    const removed = run([...args, "--codex-hook", "none", "--yes"], fixed.home, fixed.store, fixed.project);
    expect(removed.status, removed.stderr).toBe(0);
    expect((JSON.parse(removed.stdout) as SystemSetupResult).hooks![0]).toMatchObject({ status: "removed" });
    expect(existsSync(fixed.codexFile)).toBe(false);
  });
});

describe("W35 R0 P6 the built command file", () => {
  it.skipIf(!process.env.CI)("is present in a CI run, so no suite of this file is skipped there for a missing build", () => {
    expect(existsSync(CLI), "packages/cli/dist/index.js is absent. The workflow must build before the tests.").toBe(true);
  });
});
