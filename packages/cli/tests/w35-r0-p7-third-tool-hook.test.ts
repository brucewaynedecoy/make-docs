import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HARNESS_CALLER_IDENTITY_ENV, HARNESS_HOOK_METHOD, fingerprintEntry, sha256, verifyMakeDocsExecutable } from "../src/harness-access/index.js";
import { renderHarnessHookCommand } from "../src/harness-access/native.js";
import { GITHUB_COPILOT_HARNESS_ADAPTER, GITHUB_COPILOT_HOOK_FILE } from "../src/harness-access/registry.js";
import { COPILOT_CHECK_TOOL_NAMES } from "../src/store/copilot-post-tool-use.js";
import type { WorkCheckpointResult } from "../src/operations/work/work-queue/checkpoint";
import { platform } from "../src/platform";
import { HARNESS_HOOK_FLAGS, prepareSystemSetupCommand, runSystemSetupCommand, type RunSystemSetupOptions } from "../src/setup-system.js";
import { AGENT_HOOK_QUIET_HARNESSES, AGENT_HOOK_RUN_ENV, renderAgentHookOutput } from "../src/store/agent-hook-runs";
import { readCurrentHarnessIntegrationReceipt, recordHarnessIntegrationReceipt } from "../src/store/harness-integration-receipts.js";
import { readPendingHarnessSystemOperation } from "../src/store/harness-system-operations.js";
import { getInstallationCheckoutId } from "../src/store/installation-state";
import { getStoreDatabasePath } from "../src/store/paths.js";

/**
 * W35 R0 P7 Stage 7 (P6 T1, T2, T5 to T8 for the third agent tool; register entry R-048): the hook method of
 * GitHub Copilot CLI. The real run of 2026-11-30 proved the file form, the two events, and their input, with a
 * hook file of a project. A second real run of that day proved the place of the machine file.
 *
 * Each test gives setup a temporary folder as the home folder of the person, and a temporary Store in the same
 * folder. No test reads or writes the real settings of an agent tool, and no test starts one.
 */

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/index.js");
const BUILT = existsSync(CLI);
const NOT_BUILT = " [SKIPPED: packages/cli/dist/index.js is absent. Run `npm run prepack -w packages/cli` first.]";
function needsBuild(name: string): string { return BUILT ? name : `${name}${NOT_BUILT}`; }
const CLI_REAL = existsSync(CLI) ? realpathSync(CLI) : CLI;
const NODE = realpathSync(process.execPath);
const HARNESS = "github-copilot" as const;
const RELATIVE = `.copilot/hooks/${GITHUB_COPILOT_HOOK_FILE}`;

const roots: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  // A custom home folder of the tool in the environment of the person must not reach a test.
  vi.stubEnv("COPILOT_HOME", "");
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p7-third-")));
  roots.push(root);
  const home = path.join(root, "home");
  const project = path.join(root, "project");
  const store = path.join(root, "store");
  mkdirSync(home);
  mkdirSync(project);
  const base: RunSystemSetupOptions = {
    dryRun: false, yes: true, machineRoot: home, targetRoot: project, storeRoot: store,
    executable: verifyMakeDocsExecutable({ executablePath: CLI }),
    // The tests run on each platform. The product refuses the method on Windows, and one test below holds that.
    hostPlatform: "linux",
    harnesses: { codex: false, "claude-code": false, "github-copilot": true },
    methods: { "github-copilot": "none" },
  };
  const install: RunSystemSetupOptions = { ...base, hooks: { [HARNESS]: "checkpoint" } };
  const remove: RunSystemSetupOptions = { ...base, hooks: { [HARNESS]: "none" } };
  return { root, home, project, store, base, install, remove, file: path.join(home, RELATIVE) };
}

type Fixture = ReturnType<typeof fixture>;
const receiptOf = (fixed: Fixture) => existsSync(getStoreDatabasePath(fixed.store)) ? readCurrentHarnessIntegrationReceipt(fixed.project, fixed.store, "machine", HARNESS, HARNESS_HOOK_METHOD) : null;
const pendingOf = (fixed: Fixture) => existsSync(getStoreDatabasePath(fixed.store)) ? readPendingHarnessSystemOperation(fixed.project, fixed.store) : null;

/** Each file and folder below a folder, with the bytes of each file. */
function tree(root: string): Record<string, string> {
  const seen: Record<string, string> = {};
  const walk = (relative: string) => {
    for (const name of readdirSync(path.join(root, relative)).sort()) {
      const child = relative ? `${relative}/${name}` : name;
      if (statSync(path.join(root, child)).isDirectory()) { seen[`${child}/`] = ""; walk(child); }
      else seen[child] = readFileSync(path.join(root, child), "base64");
    }
  };
  walk("");
  return seen;
}

/** Bytes and mtimes of every file and folder, including the Store's lease directory when present. */
function treeWithMtimes(root: string): Record<string, string> {
  const seen: Record<string, string> = {};
  const walk = (relative: string) => {
    const file = path.join(root, relative);
    const stat = statSync(file, { bigint: true });
    seen[relative || "."] = `${stat.mode}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}:${stat.isFile() ? readFileSync(file).toString("base64") : ""}`;
    if (stat.isDirectory()) for (const name of readdirSync(file).sort()) walk(relative ? `${relative}/${name}` : name);
  };
  walk("");
  return seen;
}

/** A successful reminder with these permissions shows that no lease or SQLite sidecar is written during the check. The root user can write in spite of these permissions, so this is no proof in a root container. */
function makeReadOnly(root: string): () => void {
  const modes: Array<[string, number]> = [];
  const walk = (file: string) => {
    const stat = statSync(file);
    modes.push([file, stat.mode & 0o777]);
    if (stat.isDirectory()) for (const name of readdirSync(file)) walk(path.join(file, name));
    chmodSync(file, stat.isDirectory() ? 0o500 : 0o400);
  };
  walk(root);
  return () => { for (const [file, mode] of modes) chmodSync(file, mode); };
}

describe("W35 R0 P7 the hook contract of the third agent tool, as the adapter states it (P6 T1, T3)", () => {
  const definition = GITHUB_COPILOT_HARNESS_ADAPTER.hookMethods[0]!;

  it("the adapter has one hook method, with the facts of the real run and the facts that no run proved", () => {
    expect(GITHUB_COPILOT_HARNESS_ADAPTER.hookMethods).toHaveLength(1);
    expect(definition).toMatchObject({ id: "checkpoint-hook", nativeFormat: "copilot-hooks-file-json", ownsFile: true, supportStatus: "preview", provenWith: "GitHub Copilot CLI 1.0.117 on macOS", timeoutSeconds: 30, afterSetup: null });
    expect(definition.events.map((event) => [event.event, event.nativeEvent, event.matcher])).toEqual([["session-start", "sessionStart", undefined], ["turn-end", "agentStop", undefined], ["post-tool-use", "postToolUse", undefined]]);
    // Real runs proved both places: the file of a project, and the file of the computer.
    expect([definition.nativeFile("project"), definition.nativeFile("machine")]).toEqual([".github/hooks/make-docs-checkpoint.json", ".copilot/hooks/make-docs-checkpoint.json"]);
    expect(HARNESS_HOOK_FLAGS[HARNESS]).toBe("--github-copilot-hook");
  });

  it("the method says plainly what no run proved, and what the tool does with the output", () => {
    // Run C of 2026-11-30 proved the machine place. The text names the parts that no run proved yet.
    expect(definition.unproven).toContain("No run proved these parts yet: an interactive session");
    expect(definition.unproven).toContain("One real session on macOS ran the built hook");
    expect(definition.unproven).toContain("a file-editing tool call");
    expect(definition.outputNote).toContain("lease-free check gives the model one reminder");
    expect(AGENT_HOOK_QUIET_HARNESSES).toEqual([HARNESS]);
  });

  it("a hook run of this tool prints nothing, and a hook run of each other tool prints as before", () => {
    const due = "Checkpoint: 1 file imported.\n";
    expect(renderAgentHookOutput("session-start", due, HARNESS)).toBe("");
    expect(renderAgentHookOutput("turn-end", due, HARNESS)).toBe("");
    expect(renderAgentHookOutput("session-start", due, "codex")).toBe(due);
    expect(renderAgentHookOutput("turn-end", due, "claude-code")).toBe(`${JSON.stringify({ systemMessage: "Checkpoint: 1 file imported." })}\n`);
    expect(renderAgentHookOutput("session-start", due)).toBe(due);
  });
});

describe.skipIf(!BUILT)(needsBuild("W35 R0 P7 the hook method of the third agent tool in the machine step (P6 T5 to T7; A66, A67)"), () => {
  it("a run with no hook input plans and installs no hook, and the review says that the hook is off and what is not proven", async () => {
    const fixed = fixture();
    const prepared = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true, gitHooksPreference: true });
    expect(prepared.hookPlans).toEqual([]);
    expect(prepared.review).toContain(`GitHub Copilot CLI checkpoint-hook: off. \`make-docs setup system --github-copilot-hook checkpoint\` installs it in ${fixed.file}. Support status: preview in the agent tool.`);
    expect(prepared.review).toContain("a probe proved that postToolUse additionalContext reaches the model");
    for (const options of [fixed.base, { ...fixed.base, gitHooksPreference: true }, { ...fixed.base, methods: { [HARNESS]: "mcp" as const } }]) {
      const result = await runSystemSetupCommand(options);
      expect(result.hooks).toBeUndefined();
      expect(existsSync(path.join(fixed.home, ".copilot", "hooks"))).toBe(false);
    }
  });

  it("a dry run shows the three events, the exact commands, and the limits without writing", async () => {
    const fixed = fixture();
    const prepared = await prepareSystemSetupCommand({ ...fixed.install, dryRun: true });
    expect(prepared.hookPlans).toHaveLength(1);
    expect(prepared.hookPlans![0]).toMatchObject({ harness: HARNESS, method: "checkpoint-hook", selection: "checkpoint", state: "incomplete", changed: true, file: fixed.file, timeoutSeconds: 30, supportStatus: "preview" });
    for (const line of [
      "GitHub Copilot CLI hook — checkpoint-hook",
      `- Native file: ${fixed.file}`,
      "- Owned native entry: hooks.make-docs-checkpoint (the whole file, which Make Docs owns alone, with one hook for each event: sessionStart, agentStop, postToolUse)",
      `- Runs \`make-docs project checkpoint --event session-start\` when a session starts. The entry command: \`${renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "session-start")}\``,
      `- Runs \`make-docs project checkpoint --event turn-end\` when a turn ends. The entry command: \`${renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "turn-end")}\``,
      `- Runs \`make-docs project checkpoint --post-tool-use (read-only check)\` after a file-changing or shell tool call. The entry command: \`${renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "post-tool-use")}\``,
      "After a covered tool call, a lease-free check gives the model one reminder when work files wait for sync.",
      "It uses direct CLI authority without a separate project harness Store grant and has a two-second internal deadline.",
      "At the end of a turn it does nothing when no work file changed. To see what waits, run `make-docs work status`.",
      "One real session on macOS ran the built hook: the reminder reached the model after a shell tool call, and the importing hooks used the Store. No run proved these parts yet: an interactive session, an exit code other than 0, the time limit, what the tool does with output at the end of a turn, whether a background process survives, Windows, a custom home folder of the tool, and a file-editing tool call.",
      "- Removal: `make-docs setup system --github-copilot-hook none` takes out only this file.",
    ]) expect(prepared.review, line).toContain(line);
    expect(readdirSync(fixed.home)).toEqual([]);
  });

  it("an install writes one file that Make Docs owns alone, in the proven form, with a receipt, and a second run changes nothing", async () => {
    const fixed = fixture();
    const result = await runSystemSetupCommand(fixed.install);
    expect([result.status, result.hooks!.map((item) => item.status)]).toEqual(["configured", ["installed"]]);
    // Review finding S4: the result does not read as "the agent tool runs it". It says what real runs proved and what no run proved.
    expect(result.hooks![0]!.detail).toContain("a probe proved that postToolUse additionalContext reaches the model");
    const text = readFileSync(fixed.file, "utf8");
    // The form of the real run: `version`, `hooks`, the two event names, and one entry with `type`, `bash`, and `timeoutSec`.
    expect(JSON.parse(text)).toEqual({ version: 1, hooks: {
      sessionStart: [{ type: "command", bash: renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "session-start"), timeoutSec: 30 }],
      agentStop: [{ type: "command", bash: renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "turn-end"), timeoutSec: 30 }],
      postToolUse: [{ type: "command", bash: renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "post-tool-use"), timeoutSec: 30 }],
    } });
    expect(text.endsWith("}\n")).toBe(true);
    expect(text).toContain(`${AGENT_HOOK_RUN_ENV}=github-copilot`);
    expect(text).not.toContain("powershell");
    expect(COPILOT_CHECK_TOOL_NAMES.has("bash")).toBe(true);
    expect(COPILOT_CHECK_TOOL_NAMES.has("unknown_tool")).toBe(false);
    expect(Object.keys(tree(fixed.home))).toEqual([".copilot/", ".copilot/hooks/", RELATIVE]);
    const receipt = receiptOf(fixed)!;
    expect(receipt).toMatchObject({ harnessId: HARNESS, connectionMethod: "checkpoint-hook", verificationResult: "passed" });
    expect(receipt.entries[0]).toMatchObject({ path: RELATIVE, entryId: "hooks.make-docs-checkpoint", value: text, beforeFileFingerprint: null, createdFolders: [".copilot", ".copilot/hooks"] });
    expect(pendingOf(fixed)).toBeNull();
    // The hook method is no connection method: the saved selection of the tool stays `none`.
    expect(result.selections[HARNESS]).toBe("none");
    const again = await runSystemSetupCommand(fixed.install);
    expect(again.hooks![0]).toMatchObject({ status: "unchanged" });
    expect(readFileSync(fixed.file, "utf8")).toBe(text);
    // A later run with no hook input reports the hook and changes nothing.
    const plain = await prepareSystemSetupCommand({ ...fixed.base, dryRun: true });
    expect(plain.review).toContain(`GitHub Copilot CLI checkpoint-hook: installed in ${fixed.file}.`);
  });

  it("upgrades a receipt-proven older two-entry file and removes the upgraded file with none", async () => {
    const fixed = fixture();
    await runSystemSetupCommand(fixed.install);
    const receipt = receiptOf(fixed)!;
    const older = JSON.parse(readFileSync(fixed.file, "utf8")) as { version: number; hooks: Record<string, unknown> };
    delete older.hooks.postToolUse;
    const oldText = `${JSON.stringify(older, null, 2)}\n`;
    writeFileSync(fixed.file, oldText);
    recordHarnessIntegrationReceipt(fixed.project, fixed.store, {
      ...receipt, result: "verified", verificationResult: "passed", driftState: "current", recoveryStatus: "complete",
      entries: [{ ...receipt.entries[0]!, value: oldText, entryFingerprint: fingerprintEntry(oldText), fileFingerprint: sha256(oldText) }],
    });
    const upgraded = await runSystemSetupCommand(fixed.install);
    expect(upgraded.hooks![0]!.status).toBe("installed");
    expect(Object.keys((JSON.parse(readFileSync(fixed.file, "utf8")) as { hooks: object }).hooks)).toEqual(["sessionStart", "agentStop", "postToolUse"]);
    expect((await runSystemSetupCommand(fixed.remove)).hooks![0]!.status).toBe("removed");
    expect(tree(fixed.home)).toEqual({});
  });

  const BEFORE: Array<{ name: string; make(home: string): void; left: string[] }> = [
    { name: "no folder of the tool", make() {}, left: [] },
    { name: "the folder of the tool with a file of the person", make(home) { mkdirSync(path.join(home, ".copilot")); writeFileSync(path.join(home, ".copilot", "config.json"), "{\n  \"model\": \"x\"\n}\n"); }, left: [".copilot/", ".copilot/config.json"] },
    { name: "the hook folder with a hook file of the person", make(home) { mkdirSync(path.join(home, ".copilot", "hooks"), { recursive: true }); writeFileSync(path.join(home, ".copilot", "hooks", "mine.json"), "{\"version\": 1, \"hooks\": {}}"); }, left: [".copilot/", ".copilot/hooks/", ".copilot/hooks/mine.json"] },
    { name: "an empty hook folder of the person", make(home) { mkdirSync(path.join(home, ".copilot", "hooks"), { recursive: true }); }, left: [".copilot/", ".copilot/hooks/"] },
  ];

  it.each(BEFORE)("the removal gives back the state from before the install, byte for byte: $name", async ({ make, left }) => {
    const fixed = fixture();
    make(fixed.home);
    const before = tree(fixed.home);
    expect(Object.keys(before)).toEqual(left);
    expect((await runSystemSetupCommand(fixed.install)).hooks![0]!.status).toBe("installed");
    expect(existsSync(fixed.file)).toBe(true);
    const removed = await runSystemSetupCommand(fixed.remove);
    expect(removed.hooks![0]).toMatchObject({ status: "removed", detail: "The Make Docs hook file is removed." });
    // The file is gone. A folder goes only when setup made it and it is empty.
    expect(tree(fixed.home)).toEqual(before);
    // A second removal has nothing to do.
    expect((await runSystemSetupCommand(fixed.remove)).hooks![0]!.status).toBe("unchanged");
    expect(tree(fixed.home)).toEqual(before);
  });

  it("a folder that setup made stays when the person put a file into it", async () => {
    const fixed = fixture();
    await runSystemSetupCommand(fixed.install);
    const mine = path.join(fixed.home, ".copilot", "hooks", "mine.json");
    writeFileSync(mine, "{}");
    expect((await runSystemSetupCommand(fixed.remove)).hooks![0]!.status).toBe("removed");
    expect(Object.keys(tree(fixed.home))).toEqual([".copilot/", ".copilot/hooks/", ".copilot/hooks/mine.json"]);
    expect(readFileSync(mine, "utf8")).toBe("{}");
  });

  it.each([
    { name: "a hook file of another owner", text: "{\"version\": 1, \"hooks\": {\"sessionStart\": []}}\n" },
    { name: "an empty file", text: "" },
  ])("setup never writes over $name at the path of its file, and removes nothing there", async ({ text }) => {
    const fixed = fixture();
    mkdirSync(path.dirname(fixed.file), { recursive: true });
    writeFileSync(fixed.file, text);
    const install = await runSystemSetupCommand(fixed.install);
    expect(install.hooks![0]!.status).toBe("blocked");
    expect(install.hooks![0]!.detail).toContain("The matching native entry has no exact Make Docs ownership receipt.");
    expect(install.hooks![0]!.detail).toContain(`To remove a Make Docs hook file by hand, open ${fixed.file}, check that each command in it holds \`${AGENT_HOOK_RUN_ENV}=\`, and then delete the file.`);
    const remove = await runSystemSetupCommand(fixed.remove);
    expect(remove.hooks![0]!.status).toBe("unchanged");
    expect(readFileSync(fixed.file, "utf8")).toBe(text);
    expect(receiptOf(fixed)).toBeNull();
  });

  it("a file that the person changed after the install is kept: setup neither repairs nor removes it", async () => {
    const fixed = fixture();
    await runSystemSetupCommand(fixed.install);
    const changed = readFileSync(fixed.file, "utf8").replace("\"timeoutSec\": 30", "\"timeoutSec\": 5");
    writeFileSync(fixed.file, changed);
    for (const options of [fixed.install, fixed.remove]) {
      const result = await runSystemSetupCommand(options);
      expect(result.hooks![0]!.status).toBe("blocked");
      expect(readFileSync(fixed.file, "utf8")).toBe(changed);
    }
  });

  it("after the file was deleted by hand, the hook input installs it again, and the removal still takes out the folders that setup made", async () => {
    const fixed = fixture();
    await runSystemSetupCommand(fixed.install);
    const text = readFileSync(fixed.file, "utf8");
    rmSync(fixed.file);
    const again = await runSystemSetupCommand(fixed.install);
    expect(again.hooks![0]!.status).toBe("installed");
    expect(readFileSync(fixed.file, "utf8")).toBe(text);
    expect((await runSystemSetupCommand(fixed.remove)).hooks![0]!.status).toBe("removed");
    expect(tree(fixed.home)).toEqual({});
  });

  it("a change that was written with no complete record: a later run with no hook input removes the file and its folders, and the same input finishes it", async () => {
    for (const next of ["none", "same"] as const) {
      const fixed = fixture();
      const failed = await runSystemSetupCommand({ ...fixed.install, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
      expect(failed.hooks![0]).toMatchObject({ status: "failed" });
      expect(existsSync(fixed.file)).toBe(true);
      expect(pendingOf(fixed)).not.toBeNull();
      expect(receiptOf(fixed)).toBeNull();
      if (next === "none") {
        const plain = await runSystemSetupCommand(fixed.base);
        expect(plain.notices).toHaveLength(1);
        expect(plain.notices![0]).toContain(`Setup removed the Make Docs hook file of that change, ${fixed.file}.`);
        expect(tree(fixed.home)).toEqual({});
        expect(receiptOf(fixed)).toBeNull();
      } else {
        const same = await runSystemSetupCommand(fixed.install);
        expect(same.notices![0]).toContain("This run has the same hook input, so setup finished the change and saved its receipt.");
        expect(existsSync(fixed.file)).toBe(true);
        expect(receiptOf(fixed)).toMatchObject({ verificationResult: "passed" });
      }
      expect(pendingOf(fixed)).toBeNull();
    }
  });

  it("a run with another home folder keeps the record of an unfinished hook change and changes no file, and the next run with the right home folder settles it (A79t)", async () => {
    const fixed = fixture();
    const failed = await runSystemSetupCommand({ ...fixed.install, afterNativeApplyForTests: () => { throw new Error("The process stopped after the write."); } });
    expect(failed.hooks![0]).toMatchObject({ status: "failed" });
    const written = readFileSync(fixed.file, "utf8");
    const otherHome = path.join(fixed.root, "other-home");
    mkdirSync(otherHome);
    const wrong = await runSystemSetupCommand({ ...fixed.base, machineRoot: otherHome });
    expect(wrong.status).toBe("recovery");
    expect(wrong.blocked[0]!.reason).toContain(`That run used the home folder ${fixed.home}, and this run uses ${otherHome}. So this run cannot read the file of that change. Setup kept that record, read no file, and changed no file.`);
    expect(readFileSync(fixed.file, "utf8")).toBe(written);
    expect(readdirSync(otherHome)).toEqual([]);
    expect(pendingOf(fixed)).not.toBeNull();
    const right = await runSystemSetupCommand(fixed.base);
    expect(right.notices).toHaveLength(1);
    expect(right.notices![0]).toContain(`Setup removed the Make Docs hook file of that change, ${fixed.file}.`);
    expect(tree(fixed.home)).toEqual({});
    expect(pendingOf(fixed)).toBeNull();
  });

  it("on Windows setup refuses the install, writes no file, and still removes a file that a receipt proves", async () => {
    const fixed = fixture();
    const refused = await runSystemSetupCommand({ ...fixed.install, hostPlatform: "win32" });
    expect(refused.hooks![0]).toMatchObject({ status: "blocked" });
    expect(refused.hooks![0]!.detail).toContain("GitHub Copilot CLI checkpoint-hook has no proof on Windows.");
    expect(readdirSync(fixed.home)).toEqual([]);
    // A file with a receipt of this Store, for example from a home folder that two systems share.
    await runSystemSetupCommand(fixed.install);
    expect((await runSystemSetupCommand({ ...fixed.install, hostPlatform: "win32" })).hooks![0]!.status).toBe("blocked");
    expect(existsSync(fixed.file)).toBe(true);
    expect((await runSystemSetupCommand({ ...fixed.remove, hostPlatform: "win32" })).hooks![0]!.status).toBe("removed");
    expect(tree(fixed.home)).toEqual({});
  });

  it("with a custom home folder of the tool, setup refuses the install, because the tool would not read the file", async () => {
    const fixed = fixture();
    vi.stubEnv("COPILOT_HOME", path.join(fixed.root, "other-copilot-home"));
    const refused = await runSystemSetupCommand(fixed.install);
    expect(refused.hooks![0]).toMatchObject({ status: "blocked" });
    expect(refused.hooks![0]!.detail).toContain("COPILOT_HOME points to a different directory, so the agent tool does not read the hook folder that setup would write.");
    // Review finding N5: the name of the tool and the method stands one time in the line.
    expect(refused.hooks![0]!.detail.split("GitHub Copilot CLI checkpoint-hook").length - 1).toBe(1);
    expect(JSON.stringify(refused).split("GitHub Copilot CLI checkpoint-hook cannot be installed here").length - 1).toBeLessThanOrEqual(3);
    expect(readdirSync(fixed.home)).toEqual([]);
    expect(existsSync(path.join(fixed.root, "other-copilot-home"))).toBe(false);
  });
});

describe.skipIf(!BUILT)(needsBuild("W35 R0 P7 the hook input of the third agent tool on the command line (P6 T6; A67)"), () => {
  function cli(args: string[]): { status: number | null; text: string } {
    const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p7-third-cli-")));
    roots.push(root);
    const home = path.join(root, "home");
    const project = path.join(root, "project");
    mkdirSync(home);
    mkdirSync(project);
    const env: NodeJS.ProcessEnv = { ...process.env, HOME: home, USERPROFILE: home, MAKE_DOCS_HOME: path.join(root, "store"), COPILOT_HOME: "", [HARNESS_CALLER_IDENTITY_ENV]: "" };
    expect(String(env.MAKE_DOCS_HOME).startsWith(root)).toBe(true);
    const result = spawnSync(process.execPath, [CLI, ...args], { cwd: project, env, encoding: "utf8" });
    return { status: result.status, text: `${result.stdout}${result.stderr}` };
  }

  it("the input takes none or checkpoint, only with setup system, and not with the skip flag of the tool", () => {
    expect(cli(["setup", "system", "--github-copilot-hook", "always"]).text).toContain("`--github-copilot-hook` must be none or checkpoint.");
    expect(cli(["setup", "--github-copilot-hook", "checkpoint"]).text).toContain("`--codex-hook`, `--claude-code-hook`, and `--github-copilot-hook` are valid only with `make-docs setup system`.");
    expect(cli(["setup", "system", "--github-copilot-hook", "checkpoint", "--no-github-copilot"]).text).toContain("`--github-copilot-hook checkpoint` cannot be combined with `--no-github-copilot`.");
    expect(cli(["setup", "system", "--help"]).text).toContain("--github-copilot-hook <none|checkpoint>");
  });

  it.skipIf(process.platform === "win32")("a dry run of the real command plans the hook in the temporary home folder and writes nothing", () => {
    const run = cli(["setup", "system", "--no-codex", "--no-claude-code", "--github-copilot-method", "none", "--github-copilot-hook", "checkpoint", "--dry-run", "--json"]);
    expect(run.status, run.text).toBe(0);
    const result = JSON.parse(run.text) as { hooks: Array<{ harness: string; status: string; file: string }> };
    expect(result.hooks.map((item) => [item.harness, item.status])).toEqual([[HARNESS, "planned"]]);
    expect(result.hooks[0]!.file.endsWith(path.join(".copilot", "hooks", GITHUB_COPILOT_HOOK_FILE))).toBe(true);
    expect(existsSync(result.hooks[0]!.file)).toBe(false);
  });
});

describe.skipIf(!BUILT || process.platform === "win32")(needsBuild("W35 R0 P7 what the hook entry of the third agent tool does when it runs (P6 T7; A66)"), () => {
  const RECORD = "docs/work/2042-06-01-w1-r0-aurora";
  const P1 = `${RECORD}/01-first.md`;
  const P1_TEXT = `---\ntitle: "Phase 1: First"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0 P1"\n---\n\n# Phase 1: First\n\n## Stage 1 - Build\n\n### Tasks\n\n- [ ] T1: Build the parser.\n- [ ] T2: Write the writer.\n`;

  function runFixture() {
    const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p7-third-run-")));
    roots.push(root);
    const store = path.join(root, "store");
    const home = path.join(root, "home");
    mkdirSync(home);
    const env: NodeJS.ProcessEnv = { ...process.env, HOME: home, MAKE_DOCS_HOME: store, [HARNESS_CALLER_IDENTITY_ENV]: "" };
    delete env[AGENT_HOOK_RUN_ENV];
    const folder = path.join(root, "aurora");
    const write = (relative: string, text: string) => { mkdirSync(path.dirname(path.join(folder, relative)), { recursive: true }); writeFileSync(path.join(folder, relative), text); };
    write(".make-docs/config.yaml", "projectId: aurora-w35-p7-third\nprojectName: aurora\nharnessIntegrations:\n  - harness: github-copilot\n    mode: disable\n");
    write(`${RECORD}/00-index.md`, `---\ntitle: "W1 R0 Aurora"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0"\n---\n\n# W1 R0 Aurora\n`);
    write(P1, P1_TEXT);
    const project = platform.describePath(folder).canonicalPath;
    getInstallationCheckoutId(project, store);
    const direct = (): WorkCheckpointResult => {
      expect(env.MAKE_DOCS_HOME).toBe(store);
      const result = spawnSync(process.execPath, [CLI, "project", "checkpoint", "--target-root", project, "--json"], { cwd: project, env, encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
      return JSON.parse(result.stdout) as WorkCheckpointResult;
    };
    expect(direct().firstSync).toBe(true);
    /** Run the exact command of the entry with `bash`, in the project folder, with the input of the real run on its input. */
    const hook = (event: "session-start" | "turn-end") => {
      expect(String(env.MAKE_DOCS_HOME).startsWith(root)).toBe(true);
      const input = event === "session-start"
        ? { sessionId: "s", timestamp: 1, cwd: project, source: "new", initialPrompt: "p" }
        : { sessionId: "s", timestamp: 2, cwd: project, transcriptPath: path.join(root, "events.jsonl"), stopReason: "end_turn", stop_hook_active: false };
      const result = spawnSync("bash", ["-c", renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, event)], { cwd: project, env, input: JSON.stringify(input), encoding: "utf8" });
      return `${result.status}:${result.stdout}${result.stderr}`;
    };
    const postTool = (toolName: string, storeRoot = store) => {
      const input = { sessionId: "s", timestamp: 3, cwd: project, toolCallId: "c", toolName, toolArgs: {}, toolResult: { resultType: "success", textResultForLlm: "done" } };
      return spawnSync("bash", ["-c", renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "post-tool-use")], {
        cwd: project, env: { ...env, MAKE_DOCS_HOME: storeRoot }, input: JSON.stringify(input), encoding: "utf8",
      });
    };
    return { root, store, project, direct, hook, postTool, edit: (text: string) => write(P1, P1_TEXT.replace("Build the parser.", text)) };
  }

  it("a session start and a turn end import a changed work file, print nothing, and end with exit code 0", () => {
    const fixed = runFixture();
    fixed.edit("Build the new parser.");
    // The hook syncs. It prints nothing, because the tool gives no output of a session start to the model.
    expect(fixed.hook("session-start")).toBe("0:");
    expect(fixed.direct().nothingDue).toBe(true);
    fixed.edit("Build the newest parser.");
    expect(fixed.hook("turn-end")).toBe("0:");
    expect(fixed.direct().nothingDue).toBe(true);
  });

  it("a turn end with no changed work file starts no checkpoint, and a run with no Store or no project does nothing", () => {
    const fixed = runFixture();
    fixed.edit("Build the new parser.");
    expect(fixed.hook("turn-end")).toBe("0:");
    const marks = path.join(fixed.store, "agent-hook-runs");
    const mark = readdirSync(marks).map((name) => readFileSync(path.join(marks, name), "utf8"));
    expect(mark).toHaveLength(1);
    // No work file changed: the next turn end ends before the checkpoint, and the mark is the same.
    expect(fixed.hook("turn-end")).toBe("0:");
    expect(readdirSync(marks).map((name) => readFileSync(path.join(marks, name), "utf8"))).toEqual(mark);
    // A folder that is no Make Docs project.
    const plain = spawnSync("bash", ["-c", renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "session-start")], { cwd: fixed.root, env: { ...process.env, MAKE_DOCS_HOME: fixed.store }, encoding: "utf8" });
    expect(`${plain.status}:${plain.stdout}${plain.stderr}`).toBe("0:");
    // No Store: nothing happens, and no Store is made.
    const noStore = path.join(fixed.root, "no-store");
    const without = spawnSync("bash", ["-c", renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "session-start")], { cwd: fixed.project, env: { ...process.env, MAKE_DOCS_HOME: noStore }, encoding: "utf8" });
    expect(`${without.status}:${without.stdout}${without.stderr}`).toBe("0:");
    expect(existsSync(noStore)).toBe(false);
  });

  it("postToolUse uses direct CLI authority, prints one JSON line when files wait, and cannot write during the check", () => {
    const fixed = runFixture();
    const before = tree(fixed.root);
    expect(fixed.postTool("bash").stdout).toBe("");
    fixed.edit("Build the new parser.");
    const changed = tree(fixed.root);
    const restoreStore = makeReadOnly(fixed.store);
    const restoreProject = makeReadOnly(fixed.project);
    const expectedLine = `${JSON.stringify({ additionalContext: "Work files wait for sync. Run: make-docs project checkpoint" })}\n`;
    try {
      const protectedTree = treeWithMtimes(fixed.root);
      const due = fixed.postTool("bash");
      expect(due.status).toBe(0);
      expect(due.stdout).toBe(expectedLine);
      // All Store and project directories deny creation, including a lease that might later be removed.
      expect(treeWithMtimes(fixed.root)).toEqual(protectedTree);
    } finally {
      restoreProject();
      restoreStore();
    }
    expect(tree(fixed.root)).toEqual(changed);
    expect(fixed.postTool("edit").stdout).toBe(expectedLine);
    expect(fixed.postTool("unknown_tool").stdout).toBe("");
    const command = renderHarnessHookCommand(HARNESS, NODE, CLI_REAL, "post-tool-use");
    const env = { ...process.env, HOME: path.join(fixed.root, "home"), MAKE_DOCS_HOME: fixed.store };
    expect(spawnSync("bash", ["-c", command], { cwd: fixed.project, env, input: "not JSON", encoding: "utf8" }).stdout).toBe("");
    expect(spawnSync("bash", ["-c", command], { cwd: fixed.project, env, input: JSON.stringify({ toolName: "bash", cwd: fixed.project, toolResult: "x".repeat(1024 * 1024) }), encoding: "utf8" }).stdout).toBe("");
    expect(spawnSync("bash", ["-c", command], { cwd: fixed.project, env: { ...env, [HARNESS_CALLER_IDENTITY_ENV]: "invalid" }, input: JSON.stringify({ toolName: "bash", cwd: fixed.project }), encoding: "utf8" }).stdout).toBe("");
    const noStore = path.join(fixed.root, "no-store");
    expect(fixed.postTool("bash", noStore).stdout).toBe("");
    expect(existsSync(noStore)).toBe(false);
    expect(tree(fixed.root)).toEqual(changed);
    fixed.direct();
    expect(fixed.postTool("bash").stdout).toBe("");
    expect(before).not.toEqual(changed);
  });

  it("a locked or uncheckpointed Store is quiet and exits well before the native hook limit", () => {
    const fixed = runFixture();
    fixed.edit("Build the new parser.");
    const lock = path.join(fixed.store, "removal.lock");
    writeFileSync(lock, "maintenance in progress");
    const lockedTree = treeWithMtimes(fixed.root);
    const started = performance.now();
    const locked = fixed.postTool("bash");
    const elapsed = performance.now() - started;
    expect(`${locked.status}:${locked.stdout}${locked.stderr}`).toBe("0:");
    // The bound is the 30-second limit of the native entry, with room; a slow runner can need seconds to start Node.
    expect(elapsed).toBeLessThan(25000);
    expect(treeWithMtimes(fixed.root)).toEqual(lockedTree);
    rmSync(lock);

    const wal = path.join(fixed.store, "store.db-wal");
    writeFileSync(wal, "uncheckpointed frame");
    const pendingTree = treeWithMtimes(fixed.root);
    const pending = fixed.postTool("bash");
    expect(`${pending.status}:${pending.stdout}${pending.stderr}`).toBe("0:");
    expect(treeWithMtimes(fixed.root)).toEqual(pendingTree);
  });
});
