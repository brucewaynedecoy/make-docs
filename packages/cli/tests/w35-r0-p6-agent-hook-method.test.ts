import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import {
  CLAUDE_CODE_HARNESS_ADAPTER,
  CODEX_HARNESS_ADAPTER,
  GITHUB_COPILOT_HARNESS_ADAPTER,
  HARNESS_HOOK_METHOD,
  HARNESS_HOOK_RUN_ENV,
  sha256,
  verifyMakeDocsExecutable,
  type HarnessAccessReceipt,
  type HarnessAdapter,
} from "../src/harness-access/index.js";
import { applyHookEntry, inspectHookEntry, removeHookEntry } from "../src/harness-access/hook-json.js";
import { spawnSync } from "node:child_process";
import { HARNESS_HOOK_SHELL, readHarnessHookNodePath, readHarnessHookPrograms, renderHarnessHookCommand } from "../src/harness-access/native.js";
import { NAME_CATALOG } from "../src/operations/name-catalog";
import { AGENT_HOOK_RUN_ENV } from "../src/store/agent-hook-runs";
import { CHECKPOINT_EVENTS } from "../src/operations/work/work-queue/checkpoint";

/**
 * W35 R0 P6 (T5, T7; A66): the hook method of each adapter that has one. Each test works only in one temporary
 * folder, which stands for the home folder or the project folder of the person. No test reads or writes the real
 * settings of an agent tool, and no test starts an agent tool.
 */

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/index.js");

/** The built command file is absent: each suite that needs it is skipped, and its name says why. */
const BUILT = existsSync(CLI);
const NOT_BUILT = " [SKIPPED: packages/cli/dist/index.js is absent. Run `npm run prepack -w packages/cli` first.]";
function needsBuild(name: string): string { return BUILT ? name : `${name}${NOT_BUILT}`; }
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p6-method-")));
  roots.push(root);
  return { root, executable: verifyMakeDocsExecutable({ executablePath: CLI }) };
}

const ADAPTERS: Array<{ name: string; adapter: HarnessAdapter; file: string }> = [
  { name: "Codex", adapter: CODEX_HARNESS_ADAPTER, file: ".codex/hooks.json" },
  { name: "Claude Code", adapter: CLAUDE_CODE_HARNESS_ADAPTER, file: ".claude/settings.json" },
];

/** A hook group of another owner, as a person or another tool writes one. */
const OTHER_GROUP = { hooks: [{ type: "command", command: "python3 ~/hooks/other.py", timeout: 5 }] };

/** Files of the person before setup. `null` is no file. Each one must come back byte for byte after removal. */
const BEFORE_FILES: Array<{ name: string; text: string | null }> = [
  { name: "no file", text: null },
  { name: "an empty object", text: "{}" },
  { name: "an empty object with a line break", text: "{\n}\n" },
  { name: "other keys only", text: `{\n  "model": "sonnet",\n  "permissions": {\n    "allow": ["Bash(ls:*)"]\n  }\n}\n` },
  { name: "an empty hooks object", text: `{\n  "model": "sonnet",\n  "hooks": {}\n}\n` },
  { name: "an empty array for one of the events", text: `{\n  "hooks": {\n    "Stop": []\n  }\n}\n` },
  { name: "hooks of another owner for other events", text: `{\n  "hooks": {\n    "PreToolUse": [\n      ${JSON.stringify(OTHER_GROUP)}\n    ]\n  }\n}\n` },
  { name: "hooks of another owner for the same events", text: `${JSON.stringify({ description: "mine", hooks: { SessionStart: [OTHER_GROUP], Stop: [OTHER_GROUP, OTHER_GROUP] } }, null, 2)}\n` },
  { name: "four spaces of indentation", text: `${JSON.stringify({ hooks: { Stop: [OTHER_GROUP] }, other: [1, 2, { a: null }] }, null, 4)}\n` },
  { name: "tabs", text: `${JSON.stringify({ hooks: { SessionStart: [OTHER_GROUP] }, z: "é ☃" }, null, "\t")}\n` },
  { name: "one line with no line break", text: JSON.stringify({ a: 1, hooks: { Stop: [OTHER_GROUP] } }) },
  { name: "one line with hooks last and empty", text: `{"a":1,"hooks":{}}` },
  { name: "Windows line ends", text: `{\r\n  "hooks": {\r\n    "Stop": [\r\n      ${JSON.stringify(OTHER_GROUP)}\r\n    ]\r\n  },\r\n  "last": true\r\n}\r\n` },
  { name: "odd white space and no last line break", text: `{ "hooks" : { "Stop" : [ ${JSON.stringify(OTHER_GROUP)} ] ,"SessionStart":[   ] } ,  "x" :  1 }` },
];

function write(root: string, relative: string, text: string | null): void {
  if (text === null) return;
  mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
  writeFileSync(path.join(root, relative), text);
}

function read(root: string, relative: string): string | null {
  const file = path.join(root, relative);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

function install(adapter: HarnessAdapter, root: string, executable: ReturnType<typeof fixture>["executable"], receipt?: HarnessAccessReceipt, hookNodePath?: string) {
  const plan = adapter.plan({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, ...(receipt ? { receipt } : {}), ...(hookNodePath ? { hookNodePath } : {}) });
  return { plan, apply: () => adapter.apply({ plan, approved: true, operationId: "w35-p6-test", appliedVersion: "test" }) };
}

describe.skipIf(!BUILT).each(ADAPTERS)(needsBuild("W35 R0 P6 the hook method of $name (T5, T7; A66)"), ({ adapter, file }) => {
  it("is a hook method beside the connection methods, with the contract of the real run", () => {
    expect(adapter.methods.map((method) => method.id)).not.toContain(HARNESS_HOOK_METHOD);
    expect(adapter.hookMethods).toHaveLength(1);
    const method = adapter.hookMethods[0]!;
    expect(method.id).toBe("checkpoint-hook");
    expect(method.nativeFile("machine")).toBe(file);
    expect(method.ownedEntries).toEqual(["hooks.make-docs-checkpoint"]);
    expect(method.events.map((event) => [event.event, event.nativeEvent, event.matcher ?? null])).toEqual([
      ["session-start", "SessionStart", "startup|resume"],
      ["turn-end", "Stop", null],
    ]);
    expect(method.timeoutSeconds).toBe(30);
    expect(method.supportStatus).toBe("stable");
    expect(method.provenWith).toMatch(/ on macOS$/);
  });

  it("plans, applies, and verifies one owned entry in a new file, with a receipt", () => {
    const { root, executable } = fixture();
    const { plan, apply } = install(adapter, root, executable);
    expect(plan.state).toBe("missing");
    expect(plan.connectionMethod).toBe("checkpoint-hook");
    expect(plan.changes).toHaveLength(1);
    expect(plan.changes[0]).toMatchObject({ path: file, entryId: "hooks.make-docs-checkpoint", action: "create", ownership: "missing", beforeFileFingerprint: null });
    // The plan wrote nothing.
    expect(read(root, file)).toBeNull();
    expect(() => adapter.apply({ plan, approved: false, operationId: "x", appliedVersion: "test" })).toThrow(/explicit approval/);
    expect(read(root, file)).toBeNull();

    const applied = apply();
    expect(applied.changedPaths).toEqual([file]);
    expect(applied.verification.state).toBe("current");
    expect(applied.receipt).toMatchObject({ schemaVersion: 2, connectionMethod: "checkpoint-hook", scope: "machine", harnessId: adapter.harnessId, result: "verified" });
    expect(applied.receipt.entries).toHaveLength(1);
    expect(applied.receipt.entries[0]).toMatchObject({ path: file, entryId: "hooks.make-docs-checkpoint", ownership: "make-docs", beforeFileFingerprint: null, beforeValue: null });

    const text = read(root, file)!;
    expect(applied.receipt.entries[0]!.fileFingerprint).toBe(sha256(text));
    const parsed = JSON.parse(text) as { hooks: Record<string, Array<{ matcher?: string; hooks: Array<{ type: string; command: string; timeout: number }> }>> };
    expect(Object.keys(parsed)).toEqual(["hooks"]);
    expect(Object.keys(parsed.hooks)).toEqual(["SessionStart", "Stop"]);
    expect(parsed.hooks.SessionStart).toHaveLength(1);
    expect(parsed.hooks.SessionStart![0]!.matcher).toBe("startup|resume");
    expect(parsed.hooks.Stop![0]!.matcher).toBeUndefined();
    for (const [nativeEvent, event] of [["SessionStart", "session-start"], ["Stop", "turn-end"]] as const) {
      const handler = parsed.hooks[nativeEvent]![0]!.hooks[0]!;
      expect(handler.type).toBe("command");
      expect(handler.timeout).toBe(30);
      expect(handler.command).toContain(`${HARNESS_HOOK_RUN_ENV}=${adapter.harnessId} `);
      expect(handler.command).toContain(` project checkpoint --event ${event} `);
      expect(handler.command).toContain(executable.path);
      // The command always ends with the exit code that the agent tool takes as "go on".
      expect(handler.command).toContain("; fi; exit 0' make-docs-hook ");
      expect(handler.command).not.toMatch(/\n/);
    }

    const verified = adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(verified.state).toBe("current");
    // A second plan with the receipt changes nothing.
    const again = install(adapter, root, executable, applied.receipt).plan;
    expect(again.state).toBe("current");
    expect(again.changes[0]!.action).toBe("none");
  });

  it.each(BEFORE_FILES)("keeps each byte of another owner, and removal gives the file back byte for byte: $name", ({ text }) => {
    const { root, executable } = fixture();
    write(root, file, text);
    const { plan, apply } = install(adapter, root, executable);
    expect(plan.state).toBe("missing");
    const applied = apply();
    const after = read(root, file)!;
    expect(applied.verification.state).toBe("current");

    if (text !== null) {
      // Each value that the person had is still there, with the same data.
      const before = JSON.parse(text) as Record<string, unknown>;
      const now = JSON.parse(after) as Record<string, unknown>;
      for (const [key, value] of Object.entries(before)) if (key !== "hooks") expect(now[key]).toEqual(value);
      const beforeHooks = (before.hooks ?? {}) as Record<string, unknown[]>;
      const nowHooks = now.hooks as Record<string, unknown[]>;
      for (const [event, groups] of Object.entries(beforeHooks)) expect(nowHooks[event]!.slice(0, groups.length)).toEqual(groups);
      // Each line of the person is still a line of the file, with its own indentation and line end.
      if (text.includes("\n")) {
        for (const line of text.split("\n").slice(0, -1)) {
          if (line.trim() !== "" && !/^[\s\]}]*,?\r?$/.test(line) && !/(\{\}|\[\]),?\r?$/.test(line)) expect(after).toContain(line.replace(/,?\r?$/, ""));
        }
      }
      expect(after.includes("\r\n")).toBe(text.includes("\r\n"));
      expect(after.endsWith("\n")).toBe(text.endsWith("\n"));
    }

    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(removal.state).toBe("current");
    expect(removal.changes[0]).toMatchObject({ action: "remove", ownership: "make-docs-owned", afterEntryValue: null });
    // The removal plan wrote nothing.
    expect(read(root, file)).toBe(after);
    const removed = adapter.applyRemoval({ plan: removal, approved: true });
    expect(removed.verification.state).toBe("missing");
    expect(read(root, file)).toBe(text);
    // A second removal has nothing to do.
    const second = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(second.state).toBe("missing");
    expect(second.changes[0]!.action).toBe("none");
  });

  it("removes only its own groups when the person changed the file after setup", () => {
    const { root, executable } = fixture();
    write(root, file, `{\n  "hooks": {\n    "Stop": [\n      ${JSON.stringify(OTHER_GROUP)}\n    ]\n  }\n}\n`);
    const applied = install(adapter, root, executable).apply();
    // The person adds a group after the Make Docs group, and a new key.
    const edited = JSON.parse(read(root, file)!) as { hooks: Record<string, unknown[]>; added?: boolean };
    const later = { hooks: [{ type: "command", command: "echo later" }] };
    edited.hooks.SessionStart!.push(later);
    edited.added = true;
    const editedText = `${JSON.stringify(edited, null, 2)}\n`;
    writeFileSync(path.join(root, file), editedText);

    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(removal.state).toBe("current");
    adapter.applyRemoval({ plan: removal, approved: true });
    const left = read(root, file)!;
    expect(left).not.toContain(HARNESS_HOOK_RUN_ENV);
    expect(JSON.parse(left)).toEqual({ hooks: { Stop: [OTHER_GROUP], SessionStart: [later] }, added: true });
    // The file is the edited file with only the Make Docs groups taken out.
    expect(left).toBe(`${JSON.stringify({ hooks: { Stop: [OTHER_GROUP], SessionStart: [later] }, added: true }, null, 2)}\n`);
  });

  it("when the person changed the file after setup, removal takes out the groups only, and each list and object of the person stays", () => {
    const { root, executable } = fixture();
    // The person had an empty list and an empty object before setup.
    const before = `{\n  "hooks": {\n    "Stop": [   ],\n    "PreToolUse": []\n  },\n  "env": {   }\n}\n`;
    write(root, file, before);
    const applied = install(adapter, root, executable).apply();
    // The person changes one other value. The file no longer has the form that the receipt can lead back to.
    const edited = read(root, file)!.replace(`"env": {   }`, `"env": {   },\n  "model": "x"`);
    writeFileSync(path.join(root, file), edited);
    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(removal.state).toBe("current");
    adapter.applyRemoval({ plan: removal, approved: true });
    const left = read(root, file)!;
    expect(left).not.toContain(HARNESS_HOOK_RUN_ENV);
    // Each key of the person is there, also the two that were empty before setup. The list that setup made for
    // the session start stays as an empty list: nothing says who made it.
    expect(JSON.parse(left)).toEqual({ hooks: { Stop: [], PreToolUse: [], SessionStart: [] }, env: {}, model: "x" });
    // The three spaces of the person in the empty `Stop` list are still there (second review, MF-3).
    expect(left).toContain(`"Stop": [   ],`);
    expect(left).toContain(`"PreToolUse": []`);
    expect(left).toContain(`"env": {   },\n  "model": "x"`);
  });

  it("when setup made the file and the person added a key, removal takes out each container that setup made", () => {
    const { root, executable } = fixture();
    const applied = install(adapter, root, executable).apply();
    const edited = JSON.parse(read(root, file)!) as Record<string, unknown>;
    edited.model = "x";
    writeFileSync(path.join(root, file), `${JSON.stringify(edited, null, 2)}\n`);
    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    adapter.applyRemoval({ plan: removal, approved: true });
    expect(read(root, file)).toBe(`{\n  "model": "x"\n}\n`);
  });

  it("refuses a file that starts with a byte order mark, at install and at removal, and changes no byte", () => {
    const { root, executable } = fixture();
    const absolute = path.join(root, file);
    const body = `{\n  "model": "x"\n}\n`;
    mkdirSync(path.dirname(absolute), { recursive: true });
    writeFileSync(absolute, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(body)]));
    const bytes = readFileSync(absolute);
    const { plan, apply } = install(adapter, root, executable);
    expect(plan.state).toBe("blocked");
    expect(plan.nextAction).toMatch(/starts with a byte order mark/);
    expect(plan.nextAction).toMatch(/Next: save the file as UTF-8 with no byte order mark/);
    expect(plan.changes[0]!.action).toBe("none");
    expect(() => apply()).toThrow();
    expect(readFileSync(absolute).equals(bytes)).toBe(true);

    // The person adds the mark after a good install: the removal refuses, and the file keeps each byte.
    writeFileSync(absolute, body);
    const applied = install(adapter, root, executable).apply();
    const marked = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), readFileSync(absolute)]);
    writeFileSync(absolute, marked);
    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(removal.state).toBe("blocked");
    expect(removal.nextAction).toMatch(/starts with a byte order mark/);
    expect(() => adapter.applyRemoval({ plan: removal, approved: true })).toThrow();
    expect(readFileSync(absolute).equals(marked)).toBe(true);
    // The mark that arrives between the review and the apply is refused too.
    writeFileSync(absolute, readFileSync(absolute).subarray(3));
    const late = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(late.state).toBe("current");
    writeFileSync(absolute, marked);
    expect(() => adapter.applyRemoval({ plan: late, approved: true })).toThrow(/byte order mark/);
    expect(readFileSync(absolute).equals(marked)).toBe(true);
  });

  it.each([
    { name: "one empty list with three spaces and one with one space, on several lines", text: `{\n  "hooks": {"Stop": [   ], "SessionStart": [ ]}\n}\n` },
    { name: "an empty hooks object with three spaces", text: `{\n  "model": "x",\n  "hooks": {   }\n}\n` },
    { name: "an empty hooks object with a tab and no other key", text: `{\n  "hooks": {\t}\n}\n` },
    { name: "an empty root object with spaces and a line break", text: `{  \n  }\n` },
    { name: "an empty list with a line break and odd indentation", text: `{\n  "hooks": {\n    "Stop": [\n\n   ],\n    "SessionStart": [\t \n]\n  }\n}` },
    { name: "empty lists of both events in one line with Windows line ends around them", text: `{\r\n  "hooks": { "SessionStart": [  ], "Stop": [\t] },\r\n  "a": 1\r\n}\r\n` },
  ])("keeps the spaces of an empty container of the person, and removal gives them back: $name", ({ text }) => {
    const { root, executable } = fixture();
    write(root, file, text);
    const applied = install(adapter, root, executable).apply();
    const after = read(root, file)!;
    expect(JSON.parse(after).hooks.Stop).toHaveLength(1);
    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    adapter.applyRemoval({ plan: removal, approved: true });
    expect(read(root, file)).toBe(text);
  });

  it.skipIf(process.platform === "win32")("keeps the permission bits of a file that exists, at install and at removal, and a new file has the mode 0600", () => {
    for (const mode of [0o640, 0o644, 0o600, 0o664]) {
      const { root, executable } = fixture();
      const absolute = path.join(root, file);
      write(root, file, `{\n  "model": "x"\n}\n`);
      chmodSync(absolute, mode);
      const applied = install(adapter, root, executable).apply();
      expect(statSync(absolute).mode & 0o7777).toBe(mode);
      adapter.applyRemoval({ plan: adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt }), approved: true });
      expect(statSync(absolute).mode & 0o7777).toBe(mode);
      expect(read(root, file)).toBe(`{\n  "model": "x"\n}\n`);
    }
    const { root, executable } = fixture();
    install(adapter, root, executable).apply();
    expect(statSync(path.join(root, file)).mode & 0o7777).toBe(0o600);
  });

  it.skipIf(process.platform === "win32")("refuses a read-only file, at install and at removal, and keeps its bytes and its mode", () => {
    const { root, executable } = fixture();
    const absolute = path.join(root, file);
    const body = `{\n  "model": "x"\n}\n`;
    write(root, file, body);
    chmodSync(absolute, 0o444);
    const { plan, apply } = install(adapter, root, executable);
    expect(plan.state).toBe("blocked");
    expect(plan.nextAction).toMatch(/is read-only\. Make Docs does not make it writable\. Next: make the file writable for its owner/);
    expect(() => apply()).toThrow();
    expect(read(root, file)).toBe(body);
    expect(statSync(absolute).mode & 0o7777).toBe(0o444);

    chmodSync(absolute, 0o644);
    const applied = install(adapter, root, executable).apply();
    const installed = read(root, file);
    chmodSync(absolute, 0o444);
    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(removal.state).toBe("blocked");
    expect(removal.nextAction).toMatch(/is read-only/);
    expect(() => adapter.applyRemoval({ plan: removal, approved: true })).toThrow();
    expect(read(root, file)).toBe(installed);
    expect(statSync(absolute).mode & 0o7777).toBe(0o444);
    // An entry that is current needs no write, so a read-only file does not block the check of it.
    expect(install(adapter, root, executable, applied.receipt).plan.state).toBe("current");
    chmodSync(absolute, 0o644);
  });

  it.skipIf(process.platform === "win32")("refuses a file, and a folder of the file, that is a symbolic link, and names the link", () => {
    const { root, executable } = fixture();
    const absolute = path.join(root, file);
    const real = path.join(root, "dotfiles", path.basename(file));
    mkdirSync(path.dirname(real), { recursive: true });
    writeFileSync(real, "{}\n");
    mkdirSync(path.dirname(absolute), { recursive: true });
    symlinkSync(real, absolute);
    expect(() => install(adapter, root, executable)).toThrow(new RegExp(`symbolic link at ${file.replace(/[.]/g, "\\.")}`));
    expect(readFileSync(real, "utf8")).toBe("{}\n");
    rmSync(absolute);
    rmSync(path.dirname(absolute), { recursive: true });
    symlinkSync(path.dirname(real), path.dirname(absolute));
    expect(() => install(adapter, root, executable)).toThrow(new RegExp(`symbolic link at ${path.dirname(file).replace(/[.]/g, "\\.")}`));
    expect(readFileSync(real, "utf8")).toBe("{}\n");
  });

  it("gives each generated file back byte for byte, with the same mode: 300 files with random spacing, empty containers, key order, line ends, and last line break", () => {
    // A fixed seed, so a failure names a case that runs again.
    let seed = 0x5eed1234;
    const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
    const pick = <T,>(values: readonly T[]): T => values[Math.floor(next() * values.length)]!;
    const space = () => pick(["", "", " ", "  ", "   ", "\t", " \t ", "\n", "\n  ", "\n\n    ", " \n\t"]);
    const group = () => ({ ...(next() < 0.3 ? { matcher: pick(["startup", "Write", "x"]) } : {}), hooks: [{ type: "command", command: pick(["echo mine", "python3 ~/hooks/other.py", "true"]), ...(next() < 0.5 ? { timeout: 5 } : {}) }] });
    const groups = () => Array.from({ length: pick([0, 0, 1, 2]) }, group);
    const failures: string[] = [];
    for (let index = 0; index < 300; index += 1) {
      const hooks: Record<string, unknown> = {};
      for (const event of pick([[], ["Stop"], ["SessionStart"], ["Stop", "SessionStart"], ["SessionStart", "Stop"], ["PreToolUse", "Stop"], ["Stop", "PostToolUse", "SessionStart"], ["PreToolUse"]] as const)) hooks[event] = groups();
      const others: Array<[string, unknown]> = [["model", "sonnet"], ["env", {}], ["list", []], ["permissions", { allow: ["Bash(ls)"], deny: [] }], ["n", 1], ["flag", true], ["nothing", null]];
      const chosen = others.filter(() => next() < 0.4);
      const place = pick(["first", "middle", "last", "absent"] as const);
      const entries: Array<[string, unknown]> = place === "absent" ? chosen
        : place === "first" ? [["hooks", hooks], ...chosen]
        : place === "last" ? [...chosen, ["hooks", hooks]]
        : [...chosen.slice(0, Math.ceil(chosen.length / 2)), ["hooks", hooks], ...chosen.slice(Math.ceil(chosen.length / 2))];
      const value = Object.fromEntries(entries);
      let text: string;
      if (next() < 0.35) {
        // Random white space around each structural character. No string of the data holds one of them.
        text = JSON.stringify(value).replace(/[{}\[\],:]/g, (character) => `${space()}${character}${space()}`);
      } else {
        text = JSON.stringify(value, null, pick([0, 2, 4, "\t", 3] as const));
        // Each empty list and object gets random white space between its brackets.
        text = text.replace(/\[\]/g, () => `[${space()}]`).replace(/\{\}/g, () => `{${space()}}`);
      }
      if (next() < 0.3) text = text.replace(/\r?\n/g, "\r\n");
      text = `${pick(["", "", "\n", " "])}${text}${pick(["", "\n", "\n", "\r\n", "\n\n", " "])}`;
      expect(() => JSON.parse(text)).not.toThrow();
      const mode = pick([0o600, 0o640, 0o644, 0o660, 0o664, 0o755]);

      const { root, executable } = fixture();
      const absolute = path.join(root, file);
      write(root, file, text);
      if (process.platform !== "win32") chmodSync(absolute, mode);
      const applied = install(adapter, root, executable).apply();
      const installed = read(root, file)!;
      const now = JSON.parse(installed) as { hooks: Record<string, unknown[]> };
      // The install kept the data of the person, and added one group to each of the two events.
      const expected = JSON.parse(text) as { hooks?: Record<string, unknown[]> };
      for (const [key, item] of Object.entries(expected)) if (key !== "hooks") expect((now as Record<string, unknown>)[key]).toEqual(item);
      for (const event of ["SessionStart", "Stop"]) expect(now.hooks[event]).toHaveLength((expected.hooks?.[event]?.length ?? 0) + 1);
      adapter.applyRemoval({ plan: adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt }), approved: true });
      const back = readFileSync(absolute, "utf8");
      if (back !== text) failures.push(`case ${index}: before ${JSON.stringify(text)} after ${JSON.stringify(back)}`);
      if (process.platform !== "win32" && (statSync(absolute).mode & 0o7777) !== mode) failures.push(`case ${index}: the mode ${mode.toString(8)} became ${(statSync(absolute).mode & 0o7777).toString(8)}`);
      rmSync(root, { recursive: true, force: true });
    }
    expect(failures).toEqual([]);
  }, 120_000);

  it("reports drift and changes nothing when the owned entry changed after the receipt", () => {
    const { root, executable } = fixture();
    const applied = install(adapter, root, executable).apply();
    const drifted = read(root, file)!.replace("--event turn-end", "--event turn-end --json");
    writeFileSync(path.join(root, file), drifted);

    expect(adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt }).state).toBe("drifted");
    const plan = install(adapter, root, executable, applied.receipt).plan;
    expect(plan.state).toBe("drifted");
    expect(plan.changes[0]).toMatchObject({ action: "none", ownership: "unverified" });
    expect(() => adapter.apply({ plan, approved: true, operationId: "x", appliedVersion: "test" })).toThrow();
    const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: applied.receipt });
    expect(removal.state).toBe("drifted");
    expect(() => adapter.applyRemoval({ plan: removal, approved: true })).toThrow();
    expect(read(root, file)).toBe(drifted);
  });

  it("repairs a missing entry and an entry of an older command, with the receipt", () => {
    const { root, executable } = fixture();
    // An entry that an older install wrote: another `node` program.
    const older = install(adapter, root, executable, undefined, "/opt/old/bin/node").apply();
    expect(readHarnessHookNodePath(older.receipt.entries[0]!.value)).toBe("/opt/old/bin/node");
    // The current intent differs from the verified entry, so the state is drift, and the repair is an update.
    expect(adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: older.receipt }).state).toBe("drifted");
    const repair = adapter.repair({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: older.receipt });
    expect(repair.state).toBe("drifted");
    expect(repair.changes[0]).toMatchObject({ action: "update", ownership: "make-docs-owned" });
    const repaired = adapter.apply({ plan: repair, approved: true, operationId: "repair", appliedVersion: "test" });
    expect(repaired.verification.state).toBe("current");
    expect(readHarnessHookNodePath(repaired.receipt.entries[0]!.value)).not.toBe("/opt/old/bin/node");
    const parsed = JSON.parse(read(root, file)!) as { hooks: Record<string, unknown[]> };
    expect(parsed.hooks.SessionStart).toHaveLength(1);
    expect(parsed.hooks.Stop).toHaveLength(1);

    // The person deletes the file. The entry is missing, and the repair writes it again.
    rmSync(path.join(root, file));
    expect(adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: repaired.receipt }).state).toBe("missing");
    const second = adapter.repair({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: repaired.receipt });
    expect(second.state).toBe("missing");
    expect(adapter.apply({ plan: second, approved: true, operationId: "repair-2", appliedVersion: "test" }).verification.state).toBe("current");
  });

  it("refuses an entry that looks like one of Make Docs and has no receipt", () => {
    const { root, executable } = fixture();
    const applied = install(adapter, root, executable).apply();
    const text = read(root, file)!;
    // The same file with no receipt: nothing proves the ownership.
    const plan = install(adapter, root, executable).plan;
    expect(plan.state).toBe("blocked");
    expect(plan.changes[0]!.blockedReason).toMatch(/no exact Make Docs ownership receipt/);
    expect(adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable }).state).toBe("blocked");
    expect(read(root, file)).toBe(text);
    expect(applied.receipt.entries[0]!.entryFingerprint).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    { name: "text that is not JSON", text: "{ not json" },
    { name: "a root that is an array", text: "[]" },
    { name: "a hooks value that is an array", text: `{"hooks": []}` },
    { name: "an event value that is an object", text: `{"hooks": {"Stop": {}}}` },
    { name: "a key that stands two times", text: `{"hooks": {}, "hooks": {}}` },
  ])("blocks and leaves the file as it is: $name", ({ text }) => {
    const { root, executable } = fixture();
    write(root, file, text);
    const plan = install(adapter, root, executable).plan;
    expect(plan.state).toBe("blocked");
    expect(() => adapter.apply({ plan, approved: true, operationId: "x", appliedVersion: "test" })).toThrow();
    expect(read(root, file)).toBe(text);
  });

  it("refuses to apply when the file changed after the review", () => {
    const { root, executable } = fixture();
    write(root, file, `{"a":1}`);
    const { apply } = install(adapter, root, executable);
    writeFileSync(path.join(root, file), `{"a":2}`);
    expect(apply).toThrow(/changed after review/);
    expect(read(root, file)).toBe(`{"a":2}`);
  });

  it("works at project scope with the same file path, for a project-level configuration", () => {
    const { root, executable } = fixture();
    const plan = adapter.plan({ method: HARNESS_HOOK_METHOD, scope: "project", root, executable });
    const applied = adapter.apply({ plan, approved: true, operationId: "project", appliedVersion: "test" });
    expect(applied.receipt.scope).toBe("project");
    expect(applied.changedPaths).toEqual([file]);
  });
});

describe("W35 R0 P6 the hook method: the parts that both adapters share", () => {
  it("the third adapter has one hook method since W35 R0 P7, in a file of its own, and no generic profile has one", () => {
    expect(GITHUB_COPILOT_HARNESS_ADAPTER.hookMethods.map((method) => [method.id, method.nativeFormat])).toEqual([["checkpoint-hook", "copilot-hooks-file-json"]]);
    const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "make-docs-w35-p6-method-")));
    roots.push(root);
    if (!existsSync(CLI)) return;
    const executable = verifyMakeDocsExecutable({ executablePath: CLI });
    expect(GITHUB_COPILOT_HARNESS_ADAPTER.plan({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable }).changes[0]!.path).toBe(".copilot/hooks/make-docs-checkpoint.json");
  });

  it("the command is one line: one fixed shell program with four arguments in single quotes, and it always exits with code 0", () => {
    // The entry and the early start code of the CLI name the same variable.
    expect(HARNESS_HOOK_RUN_ENV).toBe(AGENT_HOOK_RUN_ENV);
    expect(HARNESS_HOOK_SHELL).toBe("/bin/sh");
    const command = renderHarnessHookCommand("codex", "/opt/it's node/bin/node", "/opt/make docs/index.js", "turn-end");
    expect(command).toBe(
      `/bin/sh -c 'if [ -x "$1" ] && [ -f "$2" ]; then MAKE_DOCS_AGENT_HOOK_RUN=codex "$1" "$2" project checkpoint --event turn-end </dev/null 2>/dev/null; fi; exit 0' make-docs-hook '/opt/it'\\''s node/bin/node' '/opt/make docs/index.js'`,
    );
    const value = { Stop: { hooks: [{ type: "command", command, timeout: 30 }] } };
    expect(readHarnessHookNodePath(value)).toBe("/opt/it's node/bin/node");
    expect(readHarnessHookPrograms(value)).toEqual({ nodePath: "/opt/it's node/bin/node", commandFile: "/opt/make docs/index.js" });
    expect(readHarnessHookPrograms({ Stop: { hooks: [{ type: "command", command: "echo mine" }] } })).toBeNull();
    expect(() => renderHarnessHookCommand("codex", "/opt/node\nx", "/opt/index.js", "turn-end")).toThrow(/no line break/);
    // It names no PATH command, so an older command on PATH never runs in place of the recorded one.
    expect(command).not.toMatch(/command -v/);
    // The text that the calling shell reads holds single-quoted words only: no variable, no `if`, no `;`, and no
    // redirection outside the quotes. So it does not need the syntax of one shell.
    const outside = command.replace(/'\\''/g, "").replace(/'[^']*'/g, "Q");
    expect(outside).toBe("/bin/sh -c Q make-docs-hook Q Q");
  });

  it.skipIf(process.platform === "win32")("each shell of this computer runs the command the same way, with paths that hold a space and a quote", () => {
    const { root } = fixture();
    const folder = path.join(root, "it's a folder");
    mkdirSync(folder);
    // A stand-in for the `node` program: it prints the variable and each argument.
    const program = path.join(folder, "node program");
    writeFileSync(program, `#!/bin/sh\nprintf '%s|' "$MAKE_DOCS_AGENT_HOOK_RUN" "$@"\n`, { mode: 0o755 });
    const commandFile = path.join(folder, "index file.js");
    writeFileSync(commandFile, "");
    const command = renderHarnessHookCommand("claude-code", program, commandFile, "session-start");
    const expected = `claude-code|${commandFile}|project|checkpoint|--event|session-start|`;
    const shells = ["sh", "bash", "zsh", "dash", "ksh", "fish", "csh", "tcsh"].filter((shell) => spawnSync("/bin/sh", ["-c", `command -v ${shell}`], { encoding: "utf8" }).status === 0);
    expect(shells).toContain("sh");
    for (const shell of shells) {
      const run = spawnSync(shell, ["-c", command], { encoding: "utf8", input: "{}" });
      expect({ shell, status: run.status, stdout: run.stdout, stderr: run.stderr }).toEqual({ shell, status: 0, stdout: expected, stderr: "" });
      // With one program gone, the command does nothing, prints nothing, and ends with code 0.
      const gone = spawnSync(shell, ["-c", renderHarnessHookCommand("claude-code", path.join(folder, "gone"), commandFile, "session-start")], { encoding: "utf8", input: "{}" });
      expect({ shell, status: gone.status, stdout: gone.stdout, stderr: gone.stderr }).toEqual({ shell, status: 0, stdout: "", stderr: "" });
    }
  });

  it("the command names the current checkpoint command of the name catalog, with an event that the checkpoint knows (PRD 39 R-NAME-6)", () => {
    const entry = NAME_CATALOG.find((candidate) => candidate.id === "project.checkpoint.run")!;
    expect(entry.status).toBe("current");
    for (const adapter of [CODEX_HARNESS_ADAPTER, CLAUDE_CODE_HARNESS_ADAPTER]) {
      for (const event of adapter.hookMethods[0]!.events) {
        expect(CHECKPOINT_EVENTS).toContain(event.event);
        expect(renderHarnessHookCommand(adapter.harnessId, "/n", "/f", event.event)).toContain(`"$1" "$2" ${entry.currentCli} --event ${event.event} `);
      }
    }
  });

  it("the text edit takes out a group in the middle and at the start, with its comma", () => {
    const own = { hooks: [{ type: "command", command: "MAKE_DOCS_AGENT_HOOK_RUN=codex x", timeout: 30 }] };
    for (const groups of [[own, OTHER_GROUP], [OTHER_GROUP, own, OTHER_GROUP], [OTHER_GROUP, own]]) {
      for (const indent of [2, 0]) {
        const text = indent === 0 ? JSON.stringify({ hooks: { Stop: groups } }) : JSON.stringify({ hooks: { Stop: groups } }, null, indent);
        expect(inspectHookEntry(text)).toEqual({ Stop: own });
        const left = removeHookEntry(text, undefined)!;
        expect(JSON.parse(left)).toEqual({ hooks: { Stop: groups.filter((group) => group !== own) } });
      }
    }
    // Two Make Docs groups in one event are one entry value with a list, so the fingerprint differs from a receipt.
    const twice = JSON.stringify({ hooks: { Stop: [own, own] } });
    expect(inspectHookEntry(twice)).toEqual({ Stop: [own, own] });
// With no fingerprint of the file before setup, the removal takes out the groups only. The list and the object stay.
    expect(removeHookEntry(twice, undefined)).toBe(JSON.stringify({ hooks: { Stop: [] } }));
    // With "no file before setup", setup made each container, so each one that the removal left empty goes.
    expect(removeHookEntry(twice, null)).toBeNull();
    expect(removeHookEntry(JSON.stringify({ a: 1, hooks: { Stop: [own] } }), null)).toBe(JSON.stringify({ a: 1 }));
    // A new entry replaces an old one and never adds a second group.
    const replaced = applyHookEntry(JSON.stringify({ hooks: { Stop: [own] } }, null, 2), { Stop: { hooks: [{ type: "command", command: "MAKE_DOCS_AGENT_HOOK_RUN=codex y", timeout: 30 }] } });
    expect((JSON.parse(replaced) as { hooks: { Stop: unknown[] } }).hooks.Stop).toHaveLength(1);
    expect(replaced).toContain("codex y");
  });

  it("reads a file with many thousand keys in linear time, at install and at removal", () => {
    const own = { hooks: [{ type: "command", command: "MAKE_DOCS_AGENT_HOOK_RUN=codex x", timeout: 30 }] };
    const big: Record<string, unknown> = {};
    for (let index = 0; index < 200_000; index += 1) big[`key${index}`] = index;
    const text = JSON.stringify(big, null, 1);
    const started = Date.now();
    const installed = applyHookEntry(text, { Stop: own });
    expect(inspectHookEntry(installed)).toEqual({ Stop: own });
    expect(removeHookEntry(installed, sha256(text))).toBe(text);
    // 200,000 keys did not end with the first form of the test for a key that stands two times. The bound is wide for a slow runner.
    expect(Date.now() - started).toBeLessThan(60_000);
    expect(() => applyHookEntry(`{"a":1,"a":2}`, { Stop: own })).toThrow(/two times/);
  }, 120_000);
});

describe("W35 R0 P6 the built command file", () => {
  it.skipIf(!process.env.CI)("is present in a CI run, so no suite of this file is skipped there for a missing build", () => {
    expect(existsSync(CLI), "packages/cli/dist/index.js is absent. The workflow must build before the tests.").toBe(true);
  });
});
