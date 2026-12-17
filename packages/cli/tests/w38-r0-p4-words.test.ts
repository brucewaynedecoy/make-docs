import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runCli, validateMakeDocsCliArgv } from "../src/cli";
import { workAuthority } from "../src/operations/work/work-queue/queue";
import { registerStoreWriteGuard, STORE_MIGRATIONS } from "../src/store/database";
import { assertInstalledAssetsCompatible, classifyInstalledAssets, installedAssetsNextAction } from "../src/operations/installed-assets";
import { makeDocsUpdateCommand } from "../src/self/invocation";
import { newerVersionLine } from "../src/self/version-check";
import { noteSetupChange, runWithSetupStop, stopOnCancel } from "../src/setup-stop";
import { hashText } from "../src/utils";
import { installedAssetHelpers } from "./w36-r0-p4-installed-assets-fixture";

vi.mock("@clack/prompts", async (original) => ({ ...await original<typeof import("@clack/prompts")>(), isCancel: (value: unknown) => typeof value === "symbol" }));

/** W38 R0 P4: the words of an old version, Ctrl+C in setup, the daily check, and the value flags. */
let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "make-docs-w38-p4-"));
  for (const name of ["HOME", "MAKE_DOCS_HOME", "CODEX_HOME", "CLAUDE_CONFIG_DIR", "COPILOT_HOME"]) vi.stubEnv(name, path.join(root, name));
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(root, { recursive: true, force: true }); });
const { fixture } = installedAssetHelpers(() => root);

function git(folder: string, ...args: string[]): void {
  const result = spawnSync("git", ["-C", folder, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
}

describe("the next step of changed managed files", () => {
  const message = (targetDir: string, manifest: Parameters<typeof assertInstalledAssetsCompatible>[1]): string => {
    try { assertInstalledAssetsCompatible(targetDir, manifest); } catch (error) { return (error as Error).message; }
    return "";
  };
  /** The record of this computer is older than the file, as after `git pull`. */
  const olderRecord = async () => {
    const { targetDir, manifest } = await fixture();
    const older = structuredClone(manifest);
    older.files["AGENTS.md"]!.hash = hashText("older");
    older.routerOwnership!.routers["AGENTS.md"]!.installedHash = hashText("older");
    return { targetDir, older };
  };

  it("never calls a pulled file edited, and names update", async () => {
    const { targetDir, older } = await olderRecord();
    const text = message(targetDir, older);
    expect(text).toContain("AGENTS.md: this file has the new text, but this computer's record is older. Nothing was changed. To update every project on this computer, run `make-docs update`.");
    expect(text).not.toMatch(/edited|=keep/);
    expect(installedAssetsNextAction(targetDir, older, classifyInstalledAssets(targetDir, older))).toContain("run `make-docs update`");
  });

  it("keeps the own step when one file was really edited", async () => {
    const { targetDir, older } = await olderRecord();
    const file = path.join(targetDir, "CLAUDE.md");
    writeFileSync(file, readFileSync(file, "utf8").replace(/(<!-- [^\n]*-->\n)/, "$1my own line\n"));
    const text = message(targetDir, older);
    expect(text).toContain("CLAUDE.md: you edited the Make Docs block");
    expect(text).not.toContain("make-docs update");
    expect(text).toContain("setup reconfigure");
  });

  it("names the Git step first in a linked worktree that needs new files", async () => {
    const { targetDir, manifest } = await fixture();
    git(targetDir, "init", "-q");
    git(targetDir, "add", "-A");
    git(targetDir, "commit", "-qm", "a");
    const tree = path.join(root, "tree");
    git(targetDir, "worktree", "add", "-q", tree);
    const file = path.join(tree, "AGENTS.md");
    writeFileSync(file, readFileSync(file, "utf8").replace(/(<!-- [^\n]*-->\n)/, "$1old line\n"));
    const older = structuredClone(manifest);
    const hash = classifyInstalledAssets(tree, manifest).items.find((item) => item.path === "AGENTS.md")!.currentHash!;
    older.files["AGENTS.md"]!.hash = hash;
    older.routerOwnership!.routers["AGENTS.md"]!.installedHash = hash;
    const text = message(tree, older);
    expect(text).toContain("Merge the updated branch into it, then run `make-docs update`.");
    expect(text).not.toContain("setup reconfigure");
  });

  it("gives a person with no installed copy the npx form", () => {
    expect(makeDocsUpdateCommand({ argv1: "/h/.npm/_npx/ab/node_modules/@brucewaynedecoy/make-docs/dist/index.js", realpath: (file) => file })).toBe('npx -y "@brucewaynedecoy/make-docs@latest" update');
  });
});

describe("Ctrl+C in setup", () => {
  it("ends the run at once and names the work that is done", async () => {
    const written: string[] = [];
    const later = vi.fn();
    await runWithSetupStop(async () => {
      noteSetupChange("store", "It has the new schema 10 now.");
      stopOnCancel("an answer");
      // Setup runs itself again after a recovery. The stop must leave both runs.
      await runWithSetupStop(async () => { stopOnCancel(Symbol("cancel")); later(); }, { write: () => { throw new Error("inner"); }, next: "" });
      later();
    }, { write: (text) => { written.push(text); }, next: "run `make-docs setup` again." });
    expect(later).not.toHaveBeenCalled();
    expect(written.join("")).toContain("- This computer: no change.\n- Store: work was done before you stopped. It has the new schema 10 now.\n- This project: no change.\nNext: when you want to continue, run `make-docs setup` again.");
    expect(() => stopOnCancel(Symbol("cancel"))).not.toThrow();
  });
});

describe("value flags of setup", () => {
  it.each(["--target", "--skill-manifest", "--selected-skills", "--project-resources", "--generic-mcp-client"])("%s refuses a flag, an empty value, and no value", (flag) => {
    for (const rest of [["--dry-run"], ["", "--dry-run"], []]) expect(() => validateMakeDocsCliArgv(["setup", flag, ...rest])).toThrow(/needs .* after it\. Nothing changed\./);
  });
  it("keeps valid command lines", () => {
    expect(() => validateMakeDocsCliArgv(["setup", "--target", "./-odd", "--dry-run", "--project-resources", "none", "--selected-skills", "all"])).not.toThrow();
  });
});

describe("the daily version check", () => {
  const file = () => path.join(process.env.MAKE_DOCS_HOME!, "update-check.json");
  const now = Date.parse("2026-12-15T12:00:00Z");
  const run = (ask: () => Promise<string | null>, more: Partial<Parameters<typeof newerVersionLine>[0]> = {}) =>
    newerVersionLine({ terminal: true, env: {}, storeRoot: process.env.MAKE_DOCS_HOME!, version: "2.2.2", now, ask, ...more });

  it("asks one time in 24 hours and gives one line", async () => {
    await fixture();
    const ask = vi.fn(async () => "2.2.3");
    const line = "Make Docs 2.2.3 is available. This is 2.2.2. To update this computer, run `make-docs update`.";
    expect(await run(ask)).toBe(line);
    expect(await run(ask, { now: now + 23 * 3_600_000 })).toBe(line);
    expect(ask).toHaveBeenCalledTimes(1);
    await run(ask, { now: now + 24 * 3_600_000 });
    expect(ask).toHaveBeenCalledTimes(2);
    expect(Object.keys(JSON.parse(readFileSync(file(), "utf8")))).toEqual(["formatVersion", "lastCheck", "newestVersion"]);
    if (process.platform !== "win32") expect(lstatSync(file()).mode & 0o777).toBe(0o600);
    expect(await run(ask, { version: "2.2.3" })).toBeNull();
  });

  it("never asks for an agent, CI, a script, a person who turned it off, or with no Store", async () => {
    const ask = vi.fn(async () => "9.0.0");
    expect(await run(ask)).toBeNull();
    expect(existsSync(process.env.MAKE_DOCS_HOME!)).toBe(false);
    await fixture();
    for (const env of [{ CI: "true" }, { CLAUDECODE: "1" }, { CODEX_THREAD_ID: "x" }, { MAKE_DOCS_UPDATE_CHECK: "off" }]) expect(await run(ask, { env })).toBeNull();
    expect(await run(ask, { terminal: false })).toBeNull();
    expect(ask).not.toHaveBeenCalled();
    expect(existsSync(file())).toBe(false);
  });

  it("is silent about a failure, and counts it as the check of the day", async () => {
    await fixture();
    const ask = vi.fn(async () => { throw new Error("offline"); });
    expect(await run(ask)).toBeNull();
    expect(await run(ask)).toBeNull();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(await run(async () => "2.3.0\n\u001b[31mtext", { now: now + 86_400_000 })).toBeNull();
    expect(await run(async () => "3.0.0-beta.1", { now: now + 2 * 86_400_000 })).toBeNull();
  });

  it("replaces a broken file and leaves an unsafe one alone", async () => {
    await fixture();
    writeFileSync(file(), "{broken");
    expect(await run(async () => "2.2.3")).toContain("2.2.3");
    if (process.platform === "win32") return;
    rmSync(file());
    const other = path.join(root, "other.json");
    writeFileSync(other, "mine");
    symlinkSync(other, file());
    const ask = vi.fn(async () => "2.2.3");
    expect(await run(ask)).toBeNull();
    expect(ask).not.toHaveBeenCalled();
    expect(readFileSync(other, "utf8")).toBe("mine");
  });
});

describe("an older Store", () => {
  const olderStore = (version: number): string => {
    const store = process.env.MAKE_DOCS_HOME!;
    mkdirSync(store, { recursive: true });
    const db = new DatabaseSync(path.join(store, "store.db"));
    registerStoreWriteGuard(db as never);
    for (const migration of STORE_MIGRATIONS.filter((entry) => entry.version <= version)) for (const sql of migration.statements) db.exec(sql);
    db.exec(`PRAGMA user_version=${version}`);
    db.close();
    return store;
  };

  it("schema 9 has a work store, and the text names update; schema 7 has none", () => {
    const now = workAuthority(root, olderStore(9), null);
    expect(now.reason).toContain("schema 9, and this version of Make Docs can use the work store in it only after the Store has schema 11.");
    expect(now.nextAction).toContain("`make-docs update`");
    rmSync(process.env.MAKE_DOCS_HOME!, { recursive: true });
    expect(workAuthority(root, olderStore(7), null).reason).toContain("schema 7, which has no work store.");
  });

  it("setup --yes migrates schema 10 before project setup", async () => {
    const file = path.join(olderStore(10), "store.db");
    const target = path.join(root, "project");
    mkdirSync(target);
    await runCli(["setup", "--target", target, "--yes", "--no-codex", "--no-claude-code", "--no-github-copilot", "--no-skills", "--project-resources", "none", "--no-git-hooks"]);
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      expect(db.prepare("PRAGMA user_version").get()).toMatchObject({ user_version: 11 });
      expect(db.prepare("SELECT source_schema_version FROM store_migration_receipts WHERE target_schema_version=11").get()).toMatchObject({ source_schema_version: 10 });
    } finally {
      db.close();
    }
  });

  it("setup in a folder that holds the Store refuses before it changes the Store", async () => {
    const file = path.join(olderStore(9), "store.db");
    const before = readFileSync(file);
    await expect(runCli(["setup", "--target", root, "--yes", "--no-codex", "--no-claude-code", "--no-github-copilot", "--no-skills", "--project-resources", "none", "--no-git-hooks"])).rejects.toThrow("Nothing was changed.");
    expect(readFileSync(file)).toEqual(before);
  });
});
