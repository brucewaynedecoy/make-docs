---
title: Upgrading Make Docs
kind: guide
path: cli/upgrade
persona: user
status: draft
order: 30
tags:
  - upgrade
  - store
  - versions
  - cli
applies-to:
  - cli
related:
  - "getting-started-installing-make-docs.md"
  - "cli-lifecycle-managing-installations.md"
  - "cli-setting-up-projects-and-harness-access.md"
  - "../project/2026-12-13-v2.1.2-release-notes.md"
  - "../project/2026-12-13-v2.2.0-release-notes.md"
  - "../project/2026-12-15-v2.2.1-release-notes.md"
  - "../project/2026-12-15-v2.2.2-release-notes.md"
---

# Upgrading Make Docs

## Overview

One command upgrades Make Docs on one computer. It updates each installed copy of the tool, the Store, and each project that is safe to update. It shows one plan and asks one question.

**The first time**, from any older version, open a terminal and run:

```bash
npx -y @brucewaynedecoy/make-docs@latest update
```

**After that**, from version 2.2.2 on, run:

```bash
make-docs update
```

The first command is different because an older version can't do this work. The `npx` command gets the newest version and runs it. It's also correct later, and from every starting point: an upgrade that you stopped halfway, a computer with two copies, or a computer where only some projects are done.

The Store is the folder where Make Docs keeps its records. It's the `.make-docs` folder in your home folder, unless you set `MAKE_DOCS_HOME`.

## Before you begin

1. Make sure that you have Node.js 24 or newer and npm.
2. Close your agent apps, such as Claude Code and Codex. An open session keeps the old version until you start it again.
3. If another computer uses the same Store folder, such as a folder on a shared drive, read [Computers that share one Store](#computers-that-share-one-store) first.
4. If you already updated the same Git projects on another computer, read [More than one computer](#more-than-one-computer) first.

You can look first. This command shows the whole plan, changes nothing, and asks nothing:

```bash
npx -y @brucewaynedecoy/make-docs@latest update --dry-run
```

Don't run the `npx` command inside the Make Docs source folder. npm can then pick the local package. Your home folder is a good place.

## What the screens mean

### The plan

The first screen says "Nothing changes until you say Yes." It shows these parts:

| Part | What it means |
| --- | --- |
| Make Docs tool | Each copy on this computer, with its old and new version, its path, and the agent tools that use it. "needs you" marks a copy that this command can't update, with the step for you. |
| Your records (the Store) | "Already in the new format" needs no change. For an older Store, the screen shows the old and the new schema. Make Docs makes a backup first. The change is one-way: a version before 2.2.0 can't open the Store after it. |
| Projects to update | Each safe project, with its folder, its open Git branch, and the number of files. In `AGENTS.md` and `CLAUDE.md`, only the Make Docs part changes. Other work that you didn't commit stays. |
| Files that are already new | The project already has the new files, for example after `git pull`. The files don't change. Only the record of this computer changes. |
| Older Make Docs text, cause unknown | A branch change or `git restore` can cause this. The screen shows each file and the new text. |
| Projects already done | Nothing to do. |
| Projects in use now | An agent works there. This run skips them. |
| Projects that need you | This run doesn't change them. The end screen gives one reason and one next step for each. |

Make Docs also counts project folders that are gone, drives that aren't connected, linked Git worktrees, and projects with older Skill files. This command doesn't change Skills. To update them, run `make-docs setup skills` in each project that the line names.

### The question

The question names what changes, such as "Update 2 copies of Make Docs, change the Store, and update 8 projects now?" **Yes** is first. With **No** or Ctrl+C, nothing changes.

Only a person in a terminal can approve. `--yes` doesn't approve this update. A script, an agent, or a run without a terminal gets only the plan. A terminal alone can't prove that a person typed the answer, so don't let an agent answer it for you.

### The end

The end screen says what is done. Then it tells you what to do now:

1. Start your agent apps again.
2. Save the change in Git. Make Docs never commits. The screen gives one `git commit` command for each repository, and a text that you can paste to your agent.
3. Push, and then go to your other computers.

## If the update stops

Run the same command again. It looks at the real state and does only what is left. What is done stays done.

| What you see | What to do |
| --- | --- |
| "Make Docs cannot change the Store now. Nothing changed." | An agent holds work, or setup runs. The screen names it. Let it finish, then run the command again. |
| "Not finished. What is done stays done." | One step failed. The screen lists what is done, what failed, and what didn't run. Do the step that it names, then run the command again. |
| "You stopped the run. What is done stays done." | You pressed Ctrl+C. The step that ran then ended first. Run the command again to continue. |
| A copy needs admin rights | The screen gives the npm command and the folder to run it in. |
| "npm did not answer" or "Make Docs found no npm" | Make Docs continues with the version that you started. To get the newest version, repair the network or npm and run the command again. |
| On Windows, a file is in use | Close your agent apps, then run the command again. |

One project that fails doesn't stop the other projects.

## Projects that need you

Some projects need a person, and `update` never guesses. Go to the folder that the screen names and do the step there. Then run the update again.

| Reason on the screen | What to do |
| --- | --- |
| The Make Docs part of a file isn't the text that Make Docs wrote | Someone changed it. Run `make-docs setup reconfigure` and review each file. |
| The remote branch changed the same files | Run `git pull`, then run the update again. |
| A merge isn't finished, or a file has a conflict | Finish the merge in Git. |
| This is a linked Git worktree | Update the main folder and commit it. Merge that branch into the worktree. |
| A setup didn't finish | Run the `make-docs project state recover` command that the screen gives. |
| The folder holds a different project than the Store lists | Run `make-docs project release preview`. |
| The Store has no record of the files, or the project is from before version 2 | Run `make-docs setup`. |
| Skill files don't match their record | Run `make-docs setup skills`. `update` doesn't change Skill files. |
| Make Docs can't read the Git state | Do the Git step that the screen gives. |

Make Docs doesn't search your disk. It knows the projects in its Store and the folder where you are. To add another project, run `make-docs setup` in its folder.

`make-docs project state status` gives the next step for one project.

## More than one computer

Each computer has its own copies of the tool and, in most cases, its own Store. So run the update on each computer.

1. On the first computer, run the update. Commit and push the changed projects.
2. On each other computer, run `git pull` in those projects first.
3. Then run the same update command there. The pulled projects are in the part "Files that are already new", and there's nothing to commit.

If you forget `git pull`, the second computer makes the same change, and `git pull` can refuse. In that project, look at the change with `git diff`. If it holds only the Make Docs change, run `git restore AGENTS.md CLAUDE.md`, then `git pull`, and then the update again. `git restore` removes every change in those files that you didn't commit.

### Computers that share one Store

Two computers share a Store only when both use the same Store folder. A version before 2.2.0 can't open the Store after the change. So update the tool on every computer before the Store changes:

1. On each other computer, run `npm install -g @brucewaynedecoy/make-docs@latest`. Don't run `make-docs setup` there yet.
2. Change each `npx` command that names an old version, such as `npx @brucewaynedecoy/make-docs@2.1.2`, in your scripts and agent tools.
3. On one computer, run the update and answer **Yes**.
4. Run the update on the other computers.

## Git branches

The update changes the branch that is open now. The screen names it. Your other branches get the new files when you merge this branch into them.

After you change to a branch with the old files, Make Docs commands can stop with `upgrade-required`. Merge the updated branch, or run `make-docs update` again.

When a branch is behind its remote, the screen says how many commits, as last known. Run `git pull` before you commit. Make Docs never runs `git pull` or `git fetch`.

## Scripts

`make-docs update --json` prints the plan as one JSON object. It changes nothing and asks nothing. A script can read the exit code:

| Exit code | Meaning |
| --- | --- |
| 0 | No work is left that the update can do, or you used `--dry-run`. |
| 1 | A step failed, the Store can't change now, or a person answered No. |
| 2 | Work is left, and a person must approve it in a terminal. |

Before version 2.2.2, `make-docs update` in a script updated the tool with no question. Now it shows the plan and ends with code 2. To update only the tool in a script, run `npm install -g @brucewaynedecoy/make-docs@<version>`.

To upgrade one project and the Store in a script, use setup with `--yes` and one method flag for each agent tool. `--yes` approves the Store change there. Run the same command with `--dry-run` in place of `--yes` first:

```bash
make-docs setup --yes --codex-method none --claude-code-method none --github-copilot-method none
```

Use the method values that the project uses now. This example connects no agent tool.

## The daily version check

When you run `make-docs` with no command in a terminal, it asks npm at most once in 24 hours for the newest version. When there's a newer one, you see one more line. The request names only the package and holds nothing about your projects. Agents, MCP, scripts, and CI never start the check.

To turn it off, set this environment value:

```bash
export MAKE_DOCS_UPDATE_CHECK=off
```

## Stay on 2.1.2

1. Install the exact version:

   ```bash
   npm install -g @brucewaynedecoy/make-docs@2.1.2
   ```

2. If you use `npx`, put the version in each command:

   ```bash
   npx @brucewaynedecoy/make-docs@2.1.2 setup --dry-run
   ```

3. Don't use `@latest`, a command with no version, or `make-docs update`. Those select the newest version.

4. Check the result. This command must print `2.1.2`:

   ```bash
   make-docs --version
   ```

If you run a newer version by mistake, it doesn't change the Store on its own. In a terminal, `update` and `setup` ask before they change the Store. Answer **No**.

Don't add `--yes` to a newer `make-docs setup` command while you want to stay. With `--yes`, setup changes the Store and asks no question.

Version 2.2.0 changes the Store from schema 9 to schema 10. Staying on 2.1.2 is good when some computer that shares the Store can't upgrade yet.

## About the backup

When the Store changes, the end screen shows the place of the backup. It's one file beside the Store. For a Store at schema 9, its name starts with `store.db.bridge-v9-to-v10-`.

- It holds what was in the Store at the time of the upgrade.
- It can't bring back evidence that was overwritten before the upgrade.
- Keep it in a safe place.

Treat the upgrade as one-way. Make Docs gives no general way to move a Store back to schema 9.

## Messages you can see

| Message | Meaning | What to do |
| --- | --- | --- |
| "The Store uses a newer schema. schema version 10 is newer than supported version 9" | This computer runs 2.1.2 or older, and the Store is already upgraded. The error code is `store-unavailable` or `store-unsafe`. | Run `npx -y @brucewaynedecoy/make-docs@latest update`. If a script or an agent tool uses `npx` with an old version, change that version. |
| "The Store uses supported legacy schema 9." or "The Store uses the older schema 9." | This computer runs the new version, and the Store isn't upgraded yet. | Run `make-docs update`. |
| `upgrade-required` | The project files differ from this version. | Run `make-docs update`, or the command for this one project that the message prints. |
| "this file has the new text, but this computer's record is older" | The files came from another computer with `git pull`. Nobody edited them. | Run `make-docs update`. |
| "This file has older Make Docs text" | The file has the text of an earlier version. A branch change can cause it. | Do the step that the message gives. |
| `private-copy-place-refused` | Make Docs reads a private copy of its records, and your temporary folder isn't a safe place for it. | Set `TMPDIR` (`TEMP` on Windows) to a folder outside your projects. |
| The old `make-docs update` refuses, or updates only the tool | Versions before 2.2.2 can't do the whole upgrade. | Run `npx -y @brucewaynedecoy/make-docs@latest update`. |

If a message isn't in this table, run `make-docs project state status`. It names the next safe step.

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
