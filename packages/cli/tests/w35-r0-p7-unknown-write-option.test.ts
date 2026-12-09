import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { leafHelpEntry } from "../src/operations/leaf-help-table";
import { getOperation, listOperations, operationFullCliPath, type OperationDescriptor } from "../src/operations/registry";
import { adaptRunCliArgv, isOperationGroup, listedOptionNames } from "../src/run/cli";
import { leafValueFlags } from "../src/run/leaf-help";
import { CLI, cli, createHookFixture, project, units, type HookFixture } from "./git-hook-setup";

/**
 * W35 R0 P7 Stage 4 (register entry R-042, PRD 39 R-FLAG-3): a write command refuses an option that its help
 * does not list. Before the fix, `make-docs work add "x" --dry-run` wrote the quick item and ended with exit code
 * 0, and each write command of the shared option parser took an option that it did not know and dropped it.
 *
 * Each run uses a temporary project and a temporary Store at a checked path.
 */

const WRITE_OPERATIONS: OperationDescriptor[] = listOperations().filter((operation) => operation.mutates === "write");
/** The write commands that the shared option parser serves. Each other write command has a parser of its own. */
const SHARED = WRITE_OPERATIONS.filter((operation) => isOperationGroup(operation.cli.root));
const OWN = WRITE_OPERATIONS.filter((operation) => !isOperationGroup(operation.cli.root));
const UNKNOWN = "--w35-not-an-option";

const pathOf = (operation: OperationDescriptor) => operationFullCliPath(operation.id);
const refusalOf = (operation: OperationDescriptor, option: string) =>
  `\`make-docs ${pathOf(operation)}\` does not know the option \`${option}\`. The command changed nothing. Run \`make-docs ${pathOf(operation)} --help\` to see its options.`;

/** A digest of each file below a folder: its path, its kind, and its bytes. */
function treeDigest(root: string): string {
  const hash = createHash("sha256");
  const walk = (folder: string) => {
    for (const name of readdirSync(folder).sort()) {
      const file = path.join(folder, name);
      const stat = lstatSync(file);
      hash.update(`${path.relative(root, file)}\0${stat.isDirectory() ? "d" : stat.isSymbolicLink() ? "l" : "f"}\0`);
      if (stat.isDirectory()) walk(file);
      else if (stat.isFile()) hash.update(readFileSync(file));
    }
  };
  if (existsSync(root)) walk(root);
  return hash.digest("hex");
}

describe("W35 R0 P7 the write commands of the registry (T15; A79b)", () => {
  it("the registry has 44 write commands: 30 use the shared option parser, and 14 have a parser of their own", () => {
    expect([WRITE_OPERATIONS.length, SHARED.length, OWN.length]).toEqual([44, 30, 14]);
    expect(OWN.map(pathOf).sort()).toEqual([
      "project checkout apply", "project checkpoint", "project doctor fix", "project layout apply", "project layout prepare",
      "project layout verify", "project markdown repair", "project move apply", "project paths repair", "project release apply", "project state recover",
      "project surface ensure", "resource ensure", "setup store clean",
    ]);
  });

  it.each(SHARED.map((operation) => [pathOf(operation), operation] as const))("make-docs %s refuses an option that its help does not list, before its adapter runs", (_name, operation) => {
    const listed = listedOptionNames(operation.id);
    const tries = [[UNKNOWN, "x"], [UNKNOWN], ...(listed.has("dry-run") ? [] : [["--dry-run"]]), ["--json", UNKNOWN, "x"]];
    for (const extra of tries) {
      const option = extra.find((arg) => arg !== "--json" && arg.startsWith("--"))!;
      expect(() => adaptRunCliArgv([...pathOf(operation).split(" "), "x", ...extra]), extra.join(" ")).toThrow(refusalOf(operation, option));
    }
  });

  it.each(SHARED.map((operation) => [pathOf(operation), operation] as const))("make-docs %s still takes each option that its help lists", (_name, operation) => {
    const entry = leafHelpEntry(operation.id);
    const takesValue = leafValueFlags(entry);
    const listed = [...listedOptionNames(operation.id)];
    expect(listed.length).toBeGreaterThan(0);
    for (const name of listed) {
      const flag = `--${name}`;
      const argv = [...pathOf(operation).split(" "), "x", flag, ...(takesValue.has(flag) ? [name.endsWith("-json") ? "{}" : "1"] : [])];
      let message = "";
      try { adaptRunCliArgv(argv); } catch (error) { message = error instanceof Error ? error.message : String(error); }
      // Another refusal can follow, such as a required option that this call leaves out. It is never the refusal of the option itself.
      expect(message, argv.join(" ")).not.toContain("does not know the option");
    }
  });

  it.each(SHARED.map((operation) => [pathOf(operation), operation] as const))("the adapter of make-docs %s reads no option that its help does not list", (_name, operation) => {
    // The adapter gets options that record each name that it reads. So the new refusal stops no option that worked before.
    const listed = listedOptionNames(operation.id);
    const read = new Set<string>();
    for (const value of ["1", "{}", "[]", "x", "done"]) {
      const recording = {
        positionals: ["x"],
        values: new Proxy({}, { get: (_target, key) => { if (typeof key === "string") read.add(key); return value; }, has: (_target, key) => { if (typeof key === "string") read.add(key); return true; } }),
        arrays: new Proxy({}, { get: (_target, key) => { if (typeof key === "string") read.add(key); return [value]; } }),
        booleans: { has: (key: string) => { read.add(key); return false; } },
      };
      try { adaptWith(operation.id, recording); } catch { /* A refusal of a value ends the read. Each name before it is recorded. */ }
    }
    expect([...read].filter((name) => !listed.has(name)).sort(), `${pathOf(operation)} reads`).toEqual([]);
  });
});

describe("W35 R0 P7 a write operation refuses an input field that it does not know (review finding S2)", () => {
  it.each(WRITE_OPERATIONS.map((operation) => [operation.id] as const))("%s has a strict input schema", (id) => {
    // An MCP tool call and each other caller of the registry reach this schema. An unknown field must not be dropped.
    const parsed = getOperation(id).inputSchema.safeParse({ w35NotAField: true });
    expect(parsed.success).toBe(false);
    expect(JSON.stringify(parsed.error?.issues ?? [])).toContain("w35NotAField");
  });
});

/** Run the adapter of one operation with given options, through the same table that the CLI uses. */
function adaptWith(operationId: string, options: unknown): void {
  const adapter = RUN_CLI_ADAPTERS_FOR_TESTS[operationId];
  if (!adapter) throw new Error(`No adapter for ${operationId}.`);
  adapter(options as never);
}

import { RUN_CLI_ADAPTERS_FOR_TESTS } from "../src/run/cli";

describe.skipIf(!existsSync(CLI))("W35 R0 P7 an unknown option changes nothing (T16, T17; A79c, A79d)", () => {
  let fixture: HookFixture;
  beforeEach(() => { fixture = createHookFixture("make-docs-w35-p7-option-"); });
  afterEach(() => { fixture.cleanup(); });

  it("make-docs work add \"x\" --dry-run ends with an error that names the option, and the work store holds no new item", () => {
    const root = project(fixture, "aurora", { hooks: false });
    const before = units(fixture, root).length;
    const refused = cli(fixture, root, ["work", "add", "x", "--dry-run", "--target-root", root]);
    expect(refused.status).toBe(1);
    expect(`${refused.stdout}${refused.stderr}`).toContain("`make-docs work add` does not know the option `--dry-run`. The command changed nothing. Run `make-docs work add --help` to see its options.");
    expect(units(fixture, root).length).toBe(before);
    // The same command with no unknown option adds the item, so the check above can fail.
    const added = cli(fixture, root, ["work", "add", "x", "--target-root", root]);
    expect(added.status).toBe(0);
    expect(units(fixture, root).length).toBe(before + 1);
  });

  it("each write command of the registry ends with an error for an unknown option, names it, and changes no Store file and no project file", () => {
    const root = project(fixture, "aurora", { hooks: false });
    const seen: Record<string, string> = {};
    for (const operation of WRITE_OPERATIONS) {
      const name = pathOf(operation);
      const projectBefore = treeDigest(root);
      const storeBefore = treeDigest(fixture.store);
      // `project surface ensure` needs its surface name before it reads an option.
      // A command of the shared parser gets one argument, so that only the option is wrong.
      const args = [...name.split(" "), ...(operation.id === "project.surface.ensure" ? ["archive"] : isOperationGroup(operation.cli.root) ? ["x"] : []), UNKNOWN, "x"];
      const run = spawnSync(process.execPath, [CLI, ...args], { cwd: root, env: fixture.proof.env, encoding: "utf8" });
      const output = `${run.stdout}${run.stderr}`;
      expect(run.status, `${name}: ${output}`).not.toBe(0);
      expect(run.status, `${name}: ${output}`).not.toBeNull();
      expect(output, name).toContain(UNKNOWN);
      expect(treeDigest(root), `${name}: project files`).toBe(projectBefore);
      expect(treeDigest(fixture.store), `${name}: Store files`).toBe(storeBefore);
      seen[name] = `exit ${run.status}`;
    }
    expect(Object.keys(seen)).toHaveLength(44);
  }, 240_000);

  it("each write command with a parser of its own still takes each option that its help lists", () => {
    const root = project(fixture, "aurora", { hooks: false });
    for (const operation of OWN) {
      const entry = leafHelpEntry(operation.id);
      const takesValue = leafValueFlags(entry);
      for (const name of listedOptionNames(operation.id)) {
        const flag = `--${name}`;
        // A dry run where the command has one, so that the run changes as little as it can. The Store and the project are temporary.
        const args = [...pathOf(operation).split(" "), flag, ...(takesValue.has(flag) ? [name === "target-root" || name === "target" ? root : "1"] : [])];
        const run = spawnSync(process.execPath, [CLI, ...args], { cwd: root, env: fixture.proof.env, encoding: "utf8" });
        const output = `${run.stdout}${run.stderr}`;
        const quoted = flag.replace(/[-[\]]/g, "\\$&");
        expect(output, args.join(" ")).not.toMatch(new RegExp(`(Unexpected|Unknown)[^\\n]*${quoted}(?![a-z-])`));
        expect(output, args.join(" ")).not.toContain("does not know the option");
      }
    }
  }, 240_000);
});
