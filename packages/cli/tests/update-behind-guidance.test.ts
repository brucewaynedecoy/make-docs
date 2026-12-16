import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, onTestFinished, test } from "vitest";
import { behindGuidance } from "../src/self/update/behind-guidance";

const reviewCommands = [
  "`git status --short --branch --untracked-files=all --ignored=matching`",
  "`git fetch`",
  '`git rev-parse "@{upstream}"`',
  '`git rev-list --left-right --count "HEAD...@{upstream}"`',
  '`git diff --name-only --no-renames "HEAD...@{upstream}" --`',
  '`git rev-parse "@{upstream}"`',
];

describe.each(["person", "agent"] as const)("behind guidance for the %s", (audience) => {
  const text = behindGuidance([{ behind: 1 }], audience).join("\n");

  test("checks the upstream hash again before an owner-controlled fast-forward", () => {
    expect(text.match(/`git [^`]+`/g)).toEqual(
      [...reviewCommands, "`git merge --ff-only --no-autostash --no-overwrite-ignore COMMIT_ID`"]);
    expect(text).toMatch(/If the hash changed, stop and repeat the checks[\s\S]*fast-forward/);
    expect(text).toContain("staged, unstaged, untracked and ignored paths");
    expect(text).toContain("both names of each rename");
    expect(text).toContain("After a fast-forward, rerun status and recheck the planned files and their contents");
    if (audience === "agent") {
      expect(text).toContain("Ask me before running `git fetch`");
      expect(text).toContain("ask me to fast-forward");
      expect(text).toContain("with the recorded hash in place of COMMIT_ID. Wait for me to do it. Never merge or pull.");
      expect(text).toContain("stop and report why");
    } else {
      expect(text).toContain("Replace COMMIT_ID with the recorded hash");
      expect(text).toContain("skip the remaining commands for that folder");
    }
    expect(text).toContain("paths overlap, branches diverge or Git refuses");
  });

  test.each([0, null])("omits the steps when behind is %s", (behind) => {
    expect(behindGuidance([{ behind }], audience)).toEqual([]);
  });
});

const managed = "docs/managed.md";
const added = "docs/new.md";

test.each([
  { scenario: "ignored collision", incoming: added, overlap: [added], ahead: 0, ignored: true },
  { scenario: "managed overlap", incoming: managed, overlap: [managed], ahead: 0 },
  { scenario: "untracked collision", incoming: added, overlap: [added], ahead: 0 },
  { scenario: "disjoint behind", incoming: "other.md", overlap: [], ahead: 0 },
  { scenario: "disjoint divergence", incoming: "other.md", overlap: [], ahead: 1 },
])("rendered checks reveal $scenario after refreshing stale tracking data", ({ incoming, overlap, ahead, ignored }) => {
  const home = mkdtempSync(join(tmpdir(), "behind-guidance-"));
  onTestFinished(() => rmSync(home, { recursive: true, force: true }));
  const remote = join(home, "remote");
  const local = join(home, "local");
  const git = (cwd: string, ...args: string[]) => execFileSync("git", args, {
    cwd, encoding: "utf8", stdio: "pipe",
    env: { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file" },
  }).trimEnd();
  const commit = (cwd: string, message: string) => {
    git(cwd, "add", ".");
    git(cwd, "-c", "user.name=Fixture", "-c", "user.email=test@example.invalid", "commit", "-qm", message);
  };

  git(home, "init", "-qb", "main", remote);
  mkdirSync(join(remote, "docs"));
  for (const file of [managed, "work.md"]) writeFileSync(join(remote, file), "base");
  commit(remote, "base");
  git(home, "clone", "-q", remote, local);
  writeFileSync(join(remote, "first.md"), "first");
  commit(remote, "known upstream change");
  git(local, "fetch", "-q");
  writeFileSync(join(remote, incoming), "incoming");
  commit(remote, "unseen upstream change");
  if (ahead) {
    writeFileSync(join(local, "local.md"), "local");
    commit(local, "local change");
  }

  writeFileSync(join(local, "work.md"), "staged");
  git(local, "add", "work.md");
  writeFileSync(join(local, "work.md"), "unstaged");
  for (const file of [managed, added]) writeFileSync(join(local, file), "Make Docs edit");
  if (ignored) writeFileSync(join(local, ".git/info/exclude"), added);
  const snapshot = () => ({
    head: git(local, "rev-parse", "HEAD"),
    index: git(local, "ls-files", "--stage"),
    files: ["work.md", managed, added].map((file) => readFileSync(join(local, file), "utf8")),
  });
  const before = snapshot();
  const guidance = behindGuidance([{ behind: 1 }], "agent").join("\n");
  const commands = (guidance.match(/`git [^`]+`/g) ?? []).slice(0, reviewCommands.length);
  expect(commands).toEqual(reviewCommands);
  const [status, , reviewed, counts, paths, verified] = commands.map((command) =>
    git(local, ...command.slice(5, -1).replaceAll('"', "").split(" ")),
  );
  expect(status).toContain("behind 1");
  expect(status).toContain("MM work.md");
  expect(status).toContain(` M ${managed}`);
  expect(verified).toBe(reviewed);
  expect(status).toContain(`${ignored ? "!!" : "??"} ${added}`);
  expect(reviewed).toBe(git(remote, "rev-parse", "HEAD"));
  expect(counts).toBe(`${ahead}\t2`);
  const dirty = status.split("\n").slice(1).map((line) => line.slice(3));
  expect(paths.split("\n")).toEqual([incoming, "first.md"].sort());
  expect(paths.split("\n").filter((file) => dirty.includes(file))).toEqual(overlap);
  expect(snapshot()).toEqual(before);
});
