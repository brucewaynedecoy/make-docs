import { existsSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  GIT_HOOK_FILE_NAMES,
  GIT_HOOK_NAMES,
  GIT_HOOK_NEW_FILE_FIRST_LINE,
  GIT_HOOK_RECORD_OPERATION,
  GIT_HOOK_RETIRED_NAMES,
  GIT_HOOK_STATE_MARKS,
  applyGitHookRemoval,
  listGitHookRecords,
  planGitHooks,
  renderGitHookBlock,
  renderGitHookReview,
  sha256Text,
  type GitHookRecord,
} from "../src/git-hooks";
import { getExistingInstallationCheckoutId, withInstallationDatabase } from "../src/store/installation-state";
import { realPath } from "./git-hook-proof";
import {
  CLI,
  cli,
  createHookFixture,
  editTask,
  hookFile,
  hookRunState,
  hookTexts,
  installHooks,
  project,
  recordHookFact,
  setup,
  setupRemove,
  taskText,
  waitForHookRuns,
  type HookFixture,
} from "./git-hook-setup";

/**
 * W35 R0 P7 Stage 5: Make Docs installs three git hooks and none after a
 * branch change (the owner's answer of 2026-11-30 to P5-4).
 *
 * An earlier build of this Wave wrote a block of version 2 into
 * `post-checkout`. No released version wrote one. These tests make that old
 * state by hand, in a temporary repository with a temporary Store, and prove
 * what the current code does with it.
 */

let fixture: HookFixture;

beforeEach(() => {
  fixture = createHookFixture("make-docs-w35-p7-retired-");
});

afterEach(() => {
  fixture.cleanup();
});

const RETIRED = "post-checkout" as const;

/** The exact block of version 2 that the earlier build wrote into `post-checkout`. */
function oldBranchChangeBlock(command: { nodePath: string; commandFile: string }, folders: readonly string[] = ["."]): string {
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
  return [
    "# >>> make-docs git hook: post-checkout >>>",
    "# Make Docs wrote this block (version 2). It runs `make-docs project checkpoint --event branch-change` after a branch change.",
    "# It starts the checkpoint in the background and prints nothing, so git does not wait. It never fails or blocks git.",
    "# Only when the last background run did not end does it run the checkpoint in the foreground. MAKE_DOCS_HOOK_DEBUG=1 shows the errors of such a run.",
    "# Do not edit it. `make-docs setup remove` takes it out only while it is unchanged.",
    "(",
    "  set +e +u",
    "  [ \"${3:-}\" = 1 ] || exit 0",
    "  md_top=$(git rev-parse --show-toplevel 2>/dev/null)",
    "  [ -n \"$md_top\" ] || exit 0",
    "  md_git=$(git rev-parse --absolute-git-dir 2>/dev/null)",
    `  for md_mark in ${GIT_HOOK_STATE_MARKS.join(" ")}; do`,
    "    if [ -e \"$md_git/$md_mark\" ]; then exit 0; fi",
    "  done",
    "  md_debug=${MAKE_DOCS_HOOK_DEBUG:-}",
    `  md_node=${quote(command.nodePath)}`,
    `  md_file=${quote(command.commandFile)}`,
    "  md_cmd=$(command -v make-docs 2>/dev/null)",
    "  md_node_dir=${md_node%/*}",
    "  if command -v cygpath >/dev/null 2>&1; then md_node_dir=$(cygpath -u \"$md_node_dir\" 2>/dev/null); fi",
    "  if [ -n \"$md_node_dir\" ] && [ -d \"$md_node_dir\" ]; then PATH=$PATH:$md_node_dir; fi",
    "  md_run() {",
    "    if [ -f \"$md_file\" ] && [ -x \"$md_node\" ]; then \"$md_node\" \"$md_file\" \"$@\"",
    "    elif [ -n \"$md_cmd\" ]; then \"$md_cmd\" \"$@\"",
    "    else",
    "      if [ -n \"$md_debug\" ]; then echo 'make-docs git hook: no make-docs command at the recorded path and none on PATH.' >&2; fi",
    "      return 127",
    "    fi",
    "  }",
    "  export MAKE_DOCS_GIT_HOOK_RUN=start",
    `  for md_folder in ${folders.map(quote).join(" ")}; do`,
    "    md_root=$md_top",
    "    [ \"$md_folder\" = . ] || md_root=$md_top/$md_folder",
    "    [ -f \"$md_root/.make-docs/config.yaml\" ] || continue",
    "    if [ -n \"$md_debug\" ]; then",
    "      md_out=$(md_run project checkpoint --event branch-change --target-root \"$md_root\")",
    "    else",
    "      md_out=$(md_run project checkpoint --event branch-change --target-root \"$md_root\" 2>/dev/null)",
    "    fi",
    "    md_status=$?",
    "    if [ \"$md_status\" = 0 ] && [ -n \"$md_out\" ]; then printf '%s\\n' \"$md_out\"; fi",
    "  done",
    "  exit 0",
    ") </dev/null || :",
    "# <<< make-docs git hook: post-checkout <<<",
    "",
  ].join("\n");
}

function records(root: string) {
  return withInstallationDatabase(root, (db) => listGitHookRecords(db), { storeRoot: fixture.store, readOnly: true });
}

/** Put the old block into the record of the clone, as the earlier build recorded it. */
function recordOldBlock(root: string, block: string, createdFile: boolean): void {
  withInstallationDatabase(root, (db) => {
    const [entry] = listGitHookRecords(db);
    const record: GitHookRecord = { ...entry!.record, hooks: { ...entry!.record.hooks, [RETIRED]: { block, blockSha256: sha256Text(block), createdFile, addedLineEnd: false } } };
    db.prepare("UPDATE tool_operations SET metadata_json=? WHERE operation_id=? AND operation=?").run(JSON.stringify(record), entry!.key, GIT_HOOK_RECORD_OPERATION);
  }, { storeRoot: fixture.store });
}

/** A project with the three hooks, and with the old block of the earlier build in `post-checkout` and in the record. */
function projectWithOldBlock(options: { fileText?: (block: string) => string; record?: boolean; bySetup?: boolean } = {}): { root: string; file: string; block: string } {
  // `bySetup`: a project that the built CLI set up, for a test that runs `make-docs setup` again.
  const root = options.bySetup ? realPath(fixture.proof.repo("aurora")) : project(fixture);
  if (options.bySetup) expect(setup(fixture, root, ["--yes", "--git-hooks"]).gitHooks!.status).toBe("installed");
  const recorded = records(root)[0]!.record;
  const block = oldBranchChangeBlock({ nodePath: recorded.nodePath, commandFile: recorded.commandFile });
  const file = hookFile(fixture.proof, root, RETIRED);
  const text = options.fileText ? options.fileText(block) : `${GIT_HOOK_NEW_FILE_FIRST_LINE}${block}`;
  fixture.proof.hook(root, RETIRED, text);
  if (options.record !== false) recordOldBlock(root, block, options.fileText === undefined);
  return { root, file, block };
}

function backupFiles(projectRoot: string): string[] {
  const root = path.join(projectRoot, ".make-docs", "backup");
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true }).map(String).filter((entry) => entry.endsWith(".block")).map((entry) => path.join(root, entry));
}

const OTHER_TOOL = "#!/bin/sh\n# A hook of another tool.\necho other-tool >/dev/null\n";

describe.skipIf(!existsSync(CLI))("W35 R0 P7 Make Docs installs three git hooks (T20, T22; A79g, A79h)", () => {
  it("the names: three installed hook files, one retired hook file, and no block for the retired one", () => {
    expect([...GIT_HOOK_NAMES]).toEqual(["post-commit", "post-merge", "post-rewrite"]);
    expect([...GIT_HOOK_RETIRED_NAMES]).toEqual(["post-checkout"]);
    expect([...GIT_HOOK_FILE_NAMES]).toEqual(["post-commit", "post-merge", "post-rewrite", "post-checkout"]);
    // The three blocks did not change with the removal: each one is the block of version 2, with the event `commit`.
    for (const name of GIT_HOOK_NAMES) {
      const block = renderGitHookBlock(name, { ...fixture.command, projectFolders: ["."] });
      expect(block).toContain("(version 2)");
      expect(block).toContain("--event commit --target-root");
    }
  });

  it("a fresh install writes three hook files and no file after a branch change, and the review names three", () => {
    const root = project(fixture, "aurora", { hooks: false });
    const plan = planGitHooks({ projectRoot: root, storeRoot: fixture.store, command: fixture.command });
    expect(plan.hooks.map((entry) => `${entry.name}:${entry.action}:${entry.retired}`)).toEqual(["post-commit:create-file:false", "post-merge:create-file:false", "post-rewrite:create-file:false"]);
    const review = renderGitHookReview(plan);
    expect(review).toContain("Make Docs can add one marked block to each of three git hook files of this clone");
    expect(review).not.toContain("post-checkout");
    expect(review).not.toContain("branch-change");
    expect(installHooks(fixture, root).hooks.map((entry) => entry.name)).toEqual(["post-commit", "post-merge", "post-rewrite"]);
    expect(existsSync(hookFile(fixture.proof, root, RETIRED))).toBe(false);
    expect(Object.keys(records(root)[0]!.record.hooks).sort()).toEqual(["post-commit", "post-merge", "post-rewrite"]);
  });

  const otherToolFiles: Array<[string, (root: string) => string]> = [
    ["a script in another language", (root) => fixture.proof.hook(root, RETIRED, "#!/usr/bin/env python3\nprint('other')\n")],
    ["a plain shell script", (root) => fixture.proof.hook(root, RETIRED, OTHER_TOOL)],
    ["a binary file", (root) => { const file = hookFile(fixture.proof, root, RETIRED); writeFileSync(file, Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 1, 2, 3]), { mode: 0o755 }); return file; }],
    ...(process.platform === "win32" ? [] : [["a symbolic link", (root: string) => {
      const target = path.join(fixture.proof.root, "other-tool-post-checkout");
      writeFileSync(target, OTHER_TOOL, { mode: 0o755 });
      const file = hookFile(fixture.proof, root, RETIRED);
      symlinkSync(target, file);
      return file;
    }] as [string, (root: string) => string]]),
  ];

  it.each(otherToolFiles)("a hook after a branch change of another tool never refuses the install, and no byte of it changes: %s", (label, make) => {
    const root = project(fixture, "aurora", { hooks: false });
    const file = make(root);
    const before = readFileSync(file);
    const plan = planGitHooks({ projectRoot: root, storeRoot: fixture.store, command: fixture.command });
    expect([plan.status, plan.hooks.map((entry) => entry.name)], label).toEqual(["ready", ["post-commit", "post-merge", "post-rewrite"]]);
    expect(installHooks(fixture, root).status, label).toBe("installed");
    expect(Buffer.compare(readFileSync(file), before), label).toBe(0);
    applyGitHookRemoval(root, fixture.store, getExistingInstallationCheckoutId(root, fixture.store));
    expect(Buffer.compare(readFileSync(file), before), label).toBe(0);
  });
});

describe.skipIf(!existsSync(CLI))("W35 R0 P7 a project with the old block after a branch change (T21, T22; A79i to A79k)", () => {
  it("a setup run with no hook input keeps the old block and says the next step, and the old block still does no harm", () => {
    const { root, file, block } = projectWithOldBlock({ bySetup: true });
    const before = hookTexts(fixture.proof, root);
    const report = setup(fixture, root, ["--yes"]);
    expect(report.gitHooks!.status).toBe("selected");
    expect(report.gitHooks!.hooks.map((entry) => `${entry.name}:${entry.state}:${entry.action}`)).toEqual(["post-commit:current:none", "post-merge:current:none", "post-rewrite:current:none", "post-checkout:outdated:none"]);
    expect(report.gitHooks!.message).toContain("Git hooks: this project has the Make Docs git hooks. This run changes none.");
    expect(report.gitHooks!.message).toContain("post-checkout: an old Make Docs block. Make Docs installs no hook after a branch change. `make-docs setup --git-hooks` takes it out");
    expect(readFileSync(file, "utf8")).toBe(`${GIT_HOOK_NEW_FILE_FIRST_LINE}${block}`);
    expect(hookTexts(fixture.proof, root)).toEqual(before);
    // The old block still runs after a branch change. It prints nothing, and git ends with code 0.
    const branch = fixture.proof.git(root, ["checkout", "-q", "-b", "topic"], { env: fixture.onPath });
    expect(`${branch.status}:${branch.stdout}${branch.stderr}`).toBe("0:");
    waitForHookRuns(fixture.store);
    expect(hookRunState(fixture, root).last).toMatchObject({ event: "branch-change", exitCode: 0 });
    recordHookFact(fixture.proof, "retired-block-kept-without-input", { state: "outdated", changed: false });
  }, 120_000);

  it("the hook input takes the old block out, removes the file that Make Docs created, and leaves the three blocks byte for byte", () => {
    const { root, file } = projectWithOldBlock({ bySetup: true });
    const before = hookTexts(fixture.proof, root);
    const plan = setup(fixture, root, ["--yes", "--dry-run", "--git-hooks"]);
    expect(plan.gitHooks!.hooks.map((entry) => `${entry.name}:${entry.action}`)).toEqual(["post-commit:none", "post-merge:none", "post-rewrite:none", "post-checkout:retire-file"]);
    expect(existsSync(file)).toBe(true);
    const review = renderGitHookReview(planGitHooks({ projectRoot: root, storeRoot: fixture.store, command: plan.gitHooks!.command, explicit: true }));
    expect(review).toContain(`${file}\n- Make Docs installs no hook after a branch change. Make Docs created this file and it holds nothing else, so Make Docs removes the file.`);
    expect(review).not.toContain("The exact block for post-checkout");
    const done = setup(fixture, root, ["--yes", "--git-hooks"]);
    expect(done.gitHooks!.status).toBe("installed");
    expect(done.gitHooks!.hooks.map((entry) => `${entry.name}:${entry.action}`)).toEqual(["post-commit:none", "post-merge:none", "post-rewrite:none", "post-checkout:retire-file"]);
    expect(existsSync(file)).toBe(false);
    expect(hookTexts(fixture.proof, root)).toEqual(before);
    expect(Object.keys(records(root)[0]!.record.hooks).sort()).toEqual(["post-commit", "post-merge", "post-rewrite"]);
    expect(backupFiles(root)).toEqual([]);
    // The next run finds each block current and names no hook after a branch change.
    const again = setup(fixture, root, ["--yes", "--git-hooks"]);
    expect([again.gitHooks!.status, again.gitHooks!.hooks.map((entry) => entry.name)]).toEqual(["selected", ["post-commit", "post-merge", "post-rewrite"]]);
    recordHookFact(fixture.proof, "retired-block-taken-out", { action: "retire-file", backup: false });
  }, 120_000);

  it("in a hook file of another tool, the hook input takes out only the old block and keeps every other byte", () => {
    const { root, file } = projectWithOldBlock({ fileText: (block) => OTHER_TOOL.replace("#!/bin/sh\n", `#!/bin/sh\n${block}`) });
    const applied = installHooks(fixture, root, fixture.command, { explicit: true });
    expect(applied.hooks.map((entry) => `${entry.name}:${entry.action}`)).toEqual(["post-commit:none", "post-merge:none", "post-rewrite:none", "post-checkout:retire-block"]);
    expect(readFileSync(file, "utf8")).toBe(OTHER_TOOL);
    expect(Object.keys(records(root)[0]!.record.hooks)).not.toContain(RETIRED);
  });

  it("an old block that a person changed stays without the hook input, and the hook input takes it out with a backup", () => {
    const { root, file, block } = projectWithOldBlock();
    const changed = block.replace("--event branch-change --target-root \"$md_root\" 2>/dev/null", "--event branch-change --json --target-root \"$md_root\" 2>/dev/null");
    writeFileSync(file, `${GIT_HOOK_NEW_FILE_FIRST_LINE}${changed}`);
    const plain = planGitHooks({ projectRoot: root, storeRoot: fixture.store, command: fixture.command });
    expect(plain.kept).toEqual([expect.objectContaining({ name: RETIRED, state: "drifted" })]);
    expect([plain.changed, plain.hooks.map((entry) => entry.action)]).toEqual([false, ["keep", "keep", "keep", "keep"]]);
    expect(installHooks(fixture, root).status).toBe("refused");
    expect(readFileSync(file, "utf8")).toBe(`${GIT_HOOK_NEW_FILE_FIRST_LINE}${changed}`);
    const explicit = installHooks(fixture, root, fixture.command, { explicit: true });
    const entry = explicit.hooks.find((candidate) => candidate.name === RETIRED)!;
    expect(entry.action).toBe("retire-file");
    expect(readFileSync(entry.backupFile!, "utf8")).toBe(changed);
    expect(existsSync(file)).toBe(false);
  });

  it("an old block that no record covers stays without the hook input, and the hook input takes it out with a backup", () => {
    const { root, file, block } = projectWithOldBlock({ record: false });
    const plain = planGitHooks({ projectRoot: root, storeRoot: fixture.store, command: fixture.command });
    expect(plain.kept).toEqual([expect.objectContaining({ name: RETIRED, state: "unrecorded" })]);
    expect(installHooks(fixture, root).status).toBe("refused");
    const explicit = installHooks(fixture, root, fixture.command, { explicit: true });
    const entry = explicit.hooks.find((candidate) => candidate.name === RETIRED)!;
    // No record says that Make Docs created the file, so the file stays with its first line.
    expect(entry.action).toBe("retire-block");
    expect(readFileSync(entry.backupFile!, "utf8")).toBe(block);
    expect(readFileSync(file, "utf8")).toBe(GIT_HOOK_NEW_FILE_FIRST_LINE);
  });

  it("when the record names the old block and the file is gone, the hook input takes only the record entry out", () => {
    const { root, file } = projectWithOldBlock();
    fixture.proof.hook(root, RETIRED, "#!/usr/bin/env python3\nprint('other')\n");
    const before = readFileSync(file, "utf8");
    const applied = installHooks(fixture, root, fixture.command, { explicit: true });
    expect(applied.hooks.find((entry) => entry.name === RETIRED)!.action).toBe("retire-record");
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(Object.keys(records(root)[0]!.record.hooks)).not.toContain(RETIRED);
  });

  it("setup remove takes the old block out with the three blocks, and the Store holds no hook record", () => {
    const { root, file } = projectWithOldBlock({ bySetup: true });
    const report = setupRemove(fixture, root);
    expect(report).toContain("Git hooks: removed for this clone.");
    expect(existsSync(file)).toBe(false);
    expect(Object.values(hookTexts(fixture.proof, root))).toEqual([null, null, null]);
    expect(records(root)).toEqual([]);
    recordHookFact(fixture.proof, "retired-block-removed-by-setup-remove", { file: "removed", record: "removed" });
  }, 120_000);

  it("the checkpoint command still accepts the event of the old block, and imports nothing for it", () => {
    const root = project(fixture, "aurora", { hooks: false });
    editTask(fixture.proof, root, "Build the new parser.");
    const run = cli(fixture, root, ["project", "checkpoint", "--event", "branch-change", "--target-root", root]);
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("1 file waits");
    expect(taskText(fixture, root)).toBe("Build the parser.");
  });
});
