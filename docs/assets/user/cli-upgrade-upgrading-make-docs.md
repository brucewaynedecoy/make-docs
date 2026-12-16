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
| Make Docs tool | Each copy on this computer, with its old and new version, its path, and the agent tools that use it. The versions come from the files, because no copy starts before your Yes. "needs you" marks a copy that this command can't update, with the step for you. See [Copies of the tool that need you](#copies-of-the-tool-that-need-you). |
| Your records (the Store) | "Already in the new format" needs no change. For an older Store, the screen shows the old and the new schema. Make Docs makes a backup first. The change is one-way: a version before 2.2.0 can't open the Store after it. |
| Projects to update | Each safe project, with its folder, its open Git branch, and the number of files. In `AGENTS.md` and `CLAUDE.md`, only the Make Docs part changes. Other work that you didn't commit stays. |
| Files that are already new | The project already has the new files, for example after `git pull`. The files don't change. Only the record of this computer changes. |
| Older Make Docs text, cause unknown | A branch change or `git restore` can cause this. The screen shows each file and the new text. |
| Projects already done | Nothing to do. |
| Projects in use now | An agent or a setup works there. This run skips them. |
| Projects that need you | This run doesn't change them. The end screen gives one reason and one next step for each. When nothing else is left to update, there's no end screen. Then `--dry-run` shows the steps. |

Make Docs also counts project folders that are gone, drives that aren't connected, linked Git worktrees, and projects with older Skill files. This command doesn't change Skills. To update them, run `make-docs setup skills` in each project that the line names.

### The question

The question names what changes, such as "Update 2 copies of Make Docs, change the Store, and update 8 projects now?" **Yes** is first. With **No**, Ctrl+C, or a closed input, nothing changes.

Only a person in a terminal can approve. `--yes` doesn't approve this update. A script, an agent, or a run without a terminal gets only the plan. A terminal alone can't prove that a person typed the answer, so don't let an agent answer it for you.

### The end

The end screen says what is done. Then it tells you what to do now:

1. Start your agent apps again.
2. Save the change in Git. Make Docs never commits. The screen gives the `git commit` command and each folder to run it in, and a text that you can paste to your agent. The command names only the files that this run changed. The old files are also in `.make-docs/backup` of each project.
3. Push, and then go to your other computers.

## If the update stops

Do the step on the screen, then run the same command again. It looks at the real state and does only what is left. What is done stays done.

### Stops before the question

The first line is "Make Docs cannot update this computer now. Nothing changed." When the Store must change, it can also be "Make Docs cannot change the Store now. Nothing changed." Make Docs looks again right after your Yes, so you can also see this screen then.

| Reason on the screen | What to do |
| --- | --- |
| "An agent holds work in …" or "A factory agent works in … now" | The Store must change, and an agent uses it. Let the agent finish, or close that session. |
| "Setup runs in …" or "Setup can still run in …" | That setup can use the Store or a copy that this update replaces. Let it finish. |
| "A setup stopped in …, and its record also names files outside that project." | Go to the folder of that project. Run the `project state status` command that the screen gives, and do the step that it shows. |
| "A setup of the agent tools runs now.", or Make Docs can't tell if one still runs | Let that setup finish. |
| "A setup of the agent tools stopped, and it has no saved result." | Finish that setup with the command on the screen. It's `make-docs setup system`, or `make-docs setup` in a project folder. When the tool must be installed or updated first, the screen says so. |
| "… cannot open the new Store, and it is the first copy on PATH", or an agent tool uses it | That copy would stop working after the Store change. Do the step that the screen gives for it. |
| "Another update or removal of Make Docs runs now." or "A package manager still installs or removes Make Docs." | Let it finish. The same is true when Make Docs can't tell if an update or a removal still runs. |
| "An earlier update of Make Docs stopped, and Make Docs cannot read the list of running programs." | Make sure that no npm, pnpm, or Bun command runs. |
| "An update of … stopped", or "An earlier update of … can be half done" | The files don't prove that this copy is whole. Run the install command that the screen gives. |
| "… in the Store folder has a second name in another place (a hard link)." | A change of the Store would also change the other file. Close your agent apps. In the Store folder, copy the file to a new name, delete the old file, and give the copy the old name. |
| "The change of the Store does not work on a test copy" | Your Store didn't change. Keep the output, and report it to the Make Docs maintainers. |
| After your Yes: the Store isn't there any more, is another one, or has another schema | Make sure that the right Store folder is there. |

### Stops and failures after your Yes

| What you see | What to do |
| --- | --- |
| "You stopped the run. What is done stays done." | You pressed Ctrl+C. The step that ran then ended first, and no later step started. Run the command again to continue. |
| "Not finished. What is done stays done." | One step failed. The screen lists what is done, what failed, and what didn't run. Do the step that it names. |
| "The Store did not change." | A copy stayed too old, or the change failed. No project changed. Do the step that the screen gives. |
| A project "changed after the screen" | This run skipped it and asked nothing. Run the command again to see its new plan. |
| "Make Docs put the old files back." | The write of that project failed. Do the step on the screen, such as to give your user the right to write or to make free space on the disk. |
| "The project is half written." | Run the command that the screen gives. |
| "Make Docs cannot use the Store" | No later project ran. Make sure that the Store folder is there and that you can write in it. |

One project that fails doesn't stop the other projects. A copy of the tool that fails doesn't stop the next copy, unless nobody knows its result.

If the terminal or the computer ends in the middle of a project, the next run lists that project with one command that finishes it or undoes it. `update` doesn't repair it on its own.

### When npm doesn't answer

The command looks for a newer version first. With "npm did not answer", "Make Docs found no npm", or "npm could not start Make Docs …", it continues with the version that you started. To get the newest version, repair the network or npm and run the command again.

## Copies of the tool that need you

A computer can have two or more copies, for example from two Node.js versions. The update changes each npm copy with the npm of that copy, in its own folder. It changes a pnpm or Bun copy when it finds that program. After the change, it asks the copy for its version.

Some copies it only names:

| Reason on the screen | What to do |
| --- | --- |
| "You cannot write in the folder of this copy. It needs admin rights." | In a terminal with admin rights, run the command that the screen gives. When it names a folder, run the command there. |
| "This copy belongs to Node.js …" | Make Docs needs Node.js 24 or newer. Use that version, and install Make Docs there. |
| "This copy is a link to a source folder." | Update that source folder and build it, or remove the link. |
| "This copy belongs to one project." | In that project, install the new version with the package manager of the project. |
| "Volta owns this copy." or "A Homebrew formula owns this copy." | Run the `volta` or `brew` command that the screen gives. |
| "Make Docs cannot tell what installed this copy." | Use the tool that installed it. |
| "Make Docs cannot find the npm command for this copy." (or pnpm, or Bun) | Run the install command that the screen gives. |
| "The command file of this copy starts another program, so npm would refuse it." | Move the file that the screen names to another place. Then run the update again. |

These reasons can come after your Yes:

| Reason on the screen | What to do |
| --- | --- |
| "Its files say …, and the copy says …", or "the copy does not answer" | The program and the package of this copy disagree, so Make Docs doesn't touch it. Run the install command that the screen gives. It never names an older version than the copy has. When an earlier update can be half done, no copy, Store, or project changes. |
| "This copy changed after the screen." | Run the update again, or the install command when the screen gives one. |
| npm, pnpm, or Bun "did not finish", or it finished and the copy isn't right | Run the install command that the screen gives. |
| "The package manager was stopped, and this copy does not answer." | Nobody knows the result, so no later step runs. Run the install command that the screen gives. |
| "This copy runs the update, so it cannot replace itself." | Run the install command that the screen gives. |
| On Windows: "Another program uses a file of this copy." | Close your agent apps. Then run the update again. |

A copy that is newer than this version stays as it is.

The screen can also name an agent tool that starts Make Docs from a temporary npx folder, or from a file that isn't there. Run `make-docs setup system` to repair that entry.

There is one entry that the update can repair for you: the Codex command rules that Make Docs wrote, when they start a file that isn't there. This can occur after you remove an old Node.js version. The plan then says "Repair Codex command rules" and shows the settings file, the missing file, and the replacement. The question names the repair too. Nothing changes before your Yes. If you changed the rules, or if Make Docs can't prove that the repair is safe, the rules stay the same and the screen gives the reason and the setup command.

The replacement must be a permanent npm copy that is up to date and that runs the update itself. A run with `npx` doesn't offer the repair, because its copy is temporary. The same is true when `make-docs update` continues with a newer version. A pnpm or Bun copy doesn't offer the repair either.

A second update can offer the repair only when the up-to-date npm copy runs it. So after the npm upgrade succeeds, run `make-docs update` from that copy, not with `npx`. If you use pnpm or Bun, or if you don't know which copy `make-docs` starts, run `make-docs setup system`.

If the end screen says that Codex rules may have changed, run the setup command that it gives.

When an entry has a form that Make Docs doesn't know, look at it in the settings file that the screen names.

## Projects that need you

Some projects need a person, and `update` never guesses. One such file sends the whole project to you, and nothing in that project changes. Go to the folder that the screen names and do the step there. Then run the update again.

### The setup or the record of the project

| Reason on the screen | What to do |
| --- | --- |
| "A setup or an update did not finish in this project." (or another Make Docs change) | Run the command that the screen gives. It finishes the change or undoes it. When files changed after that, the command only shows the files that stop the recovery. |
| "A setup or an update stopped in this project and left its lock." | Run `make-docs setup store clean` to remove the old lock. |
| "This folder holds a different project than the Store lists for it." | Run `make-docs project release preview`. |
| The Store has no record of the files, the project has no project ID, or it also has record files from before version 2 | Run `make-docs setup`. |
| "This project has an install from before version 2." | Run `make-docs setup` to back it up and move it. |
| "This folder has Make Docs files, but the Store on this computer does not list it." | Run `make-docs setup` to add it. |
| "Make Docs … updated this project. That version is newer than this one." | Update Make Docs to that version or a newer one. |
| "Make Docs does not know which local resource files you want in this project." | Run `make-docs setup reconfigure` and choose them. |
| "Make Docs cannot read this folder." | Check the folder and its access rights. |
| "Make Docs cannot read the record of this project." or "cannot plan this project" | Run `make-docs project state status` to see the reason. |

When the update must change the Store first, the screen says so beside some of these steps. Do such a step after the update.

### The files of the project

| Reason on the screen | What to do |
| --- | --- |
| "The Make Docs part of … is not the text that Make Docs wrote." | Someone changed it. Run `make-docs setup reconfigure` and review each file. |
| A file "has older Make Docs text, and Git does not have the same text committed" | Run `make-docs setup reconfigure` and review each file. |
| "Make Docs cannot prove who wrote …", or a file is already there and Make Docs has no record of it | Run `make-docs setup reconfigure` and review each file. |
| "Make Docs cannot change … without your choice." | Run `make-docs setup reconfigure` and review the file. |
| A managed file is missing | Run `make-docs setup reconfigure` to make it again. When `.make-docs/config.yaml` is missing, restore it and the Make Docs files from Git. |
| "The Make Docs markers in … are broken." | Repair the markers, or restore the file from Git. |
| "… has a second name in another place (a hard link)." | A change here would also change the text there. Copy the file to a new name in the same folder, delete the old file, and give the copy the old name. |
| "a link or an unexpected file is in this place" | Put a plain file there. |
| "Make Docs cannot keep every byte of your own text in …" | Save that file as UTF-8 text. |
| "… Skill files do not match their record" | A Skill file was changed, or a Skill link or copy leads to another place. Move your own version to another place when the screen says so. Then run `make-docs setup skills`. |
| "The Make Docs Store is inside this project folder." | Move the Store out of this folder, and set `MAKE_DOCS_HOME` to the new place. |

### The Git state of the project

| Reason on the screen | What to do |
| --- | --- |
| "The remote branch changed the same files (last known).", or Git can't tell if it did | Run `git pull` in this folder first. |
| "A Git merge is not finished here." (or a rebase, cherry-pick, or revert), or a file is in a merge conflict | Finish it in Git. |
| "This is a linked Git work tree. Its files come from its branch." | Update the main folder and commit it. Merge that branch into the branch of this folder. |
| "It has a split Git index." | Git stores its file list in two parts, and Make Docs can't read that without a change. Run `git config core.splitIndex false` in this folder, and then `git update-index --no-split-index`. |
| Another reason after "Make Docs cannot read the Git state of this folder" | Do the Git step that the screen gives. In most cases, `git status` shows the reason. Make Docs needs Git 2.31 or newer. |

"Last known" means what the clone on this computer knows. Make Docs doesn't use the network for Git. So when you didn't fetch, it can't know that the remote branch has new files.

### Projects in use now

When an agent holds work in a project, or setup runs there, this run skips only that project. Let it finish, then run the update again. Before a change of the Store, such work stops the whole run. A setup that runs also stops a run that updates a copy of the tool.

### Projects that aren't in the list

Make Docs doesn't search your disk. It knows the projects in its Store and the folder where you are. To add another project, run `make-docs setup` in its folder.

`make-docs project state status` gives the next step for one project.

## More than one computer

Each computer has its own copies of the tool and, in most cases, its own Store. So run the update on each computer.

1. On the first computer, run the update. Commit and push the changed projects.
2. On each other computer, run `git pull` in those projects first.
3. Then run the same update command there. The pulled projects are in the part "Files that are already new", and there's nothing to commit.

If you forget `git pull`, the second computer makes the same change, and `git pull` can refuse. Then do this in that project:

1. Run `git status` and `git diff`. Find the files that the update changed or added. The `git commit` command on the end screen names them.
2. For each changed file that holds only the Make Docs change, run `git restore <file>`. This removes every change in that file that you didn't commit.
3. Move each new file that the update added to a place outside the project.
4. Run `git pull`, and then the update again.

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
| 0 | The work is done, no work is left that the update can do, or `--dry-run` showed the plan. Some projects can still need you. |
| 1 | A step failed, a person answered No, or the command couldn't make a plan. Or something stops the update now, also with `--dry-run`. |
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
