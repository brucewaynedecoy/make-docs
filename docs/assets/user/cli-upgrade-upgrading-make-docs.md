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
npx -y "@brucewaynedecoy/make-docs@latest" update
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
npx -y "@brucewaynedecoy/make-docs@latest" update --dry-run
```

Don't run the `npx` command inside the Make Docs source folder. npm can then pick the local package. Your home folder is a good place.

## What the screens mean

### The plan

The first screen says "Nothing changes until you say Yes." It shows these parts:

| Part | What it means |
| --- | --- |
| Make Docs tool | Each copy on this computer, with its old and new version, its path, and the agent tools that use it. The versions come from the files, because no copy starts before your Yes. "needs you" marks a copy that this command can't update, with the step for you. See [Copies of the tool that need you](#copies-of-the-tool-that-need-you). |
| Your records (the Store) | "Already in the new format" needs no change. For an older Store, the screen shows the old and the new schema. Make Docs makes a backup first. The change is one-way: a version before 2.2.3 can't open the Store after it. When nothing is left to update, the screen leaves this part out. See [Check the Store](#check-the-store). |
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
| "An agent holds work in …" | The Store must change, and an agent has a claim on work. Let the agent finish and release the claim, or wait until the claim ends. The screen shows the time. |
| "A factory assignment is recorded as running in …" | Let the agent finish. If it stopped and left this record, closing the session or waiting doesn't clear it. See [A factory assignment that still counts as running](#a-factory-assignment-that-still-counts-as-running). |
| "Setup runs in …" or "Setup can still run in …" | That setup can use the Store or a copy that this update replaces. Let it finish. |
| "A setup stopped in …, and its record also names files outside that project." | Go to the folder of that project. Run the `project state status` command that the screen gives, and do the step that it shows. |
| "A setup of the agent tools runs now.", or Make Docs can't tell if one still runs | Let that setup finish. |
| "A setup of the agent tools stopped, and it has no saved result." | Finish that setup with the command on the screen. It's `make-docs setup system`, or `make-docs setup` in a project folder. When the tool must be installed or updated first, the screen says so. Install the exact version that it names, and check it with `make-docs --version` before you finish the setup. If you can't write in the npm folder, use a terminal with admin rights. If the copy belongs to a Node.js version before 24, leave that copy as it is. Install Make Docs in a separate Node.js 24 or newer, and put its `bin` folder first on PATH. |
| "… cannot open the new Store, and it is the first copy on PATH", or an agent tool uses it | That copy would stop working after the Store change. Do the step that the screen gives for it. |
| "Another update or removal of Make Docs runs now." or "A package manager still installs or removes Make Docs." | Let it finish. The same is true when Make Docs can't tell if an update or a removal still runs. |
| "An earlier update of Make Docs stopped, and Make Docs cannot read the list of running programs." | Make sure that no npm, pnpm, or Bun command runs. |
| "An update of … stopped", or "An earlier update of … can be half done" | The files don't prove that this copy is whole. Run the install command that the screen gives. |
| "… in the Store folder has a second name in another place (a hard link)." | A change of the Store would also change the other file. Close your agent apps. In the Store folder, copy the file to a new name, delete the old file, and give the copy the old name. |
| "The change of the Store does not work on a test copy" | Your Store didn't change. Keep the output, and report it to the Make Docs maintainers. |
| After your Yes: the Store isn't there any more, is another one, or has another schema | Make sure that the right Store folder is there. |

### A factory assignment that still counts as running

An agent can stop and leave its assignment as `running`. The Store can't change while that record is there. The end of the claim doesn't change the record, and Make Docs never changes it on its own. The new version can't save to the older Store, so use the older version for these steps. `npx` runs it one time and doesn't install it.

These commands are for a Store at schema 10. The plan shows the number, such as "schema 10 -> 11". For schema 9, use `2.1.2` in place of `2.2.2`, and leave out `--request-id` and its value in step 5.

Before you start:

- Run every command in the project folder that the screen names.
- Replace each word in capital letters with your own value. Keep the double quotes. Inside them, use only letters, digits, spaces, dots, underscores, and hyphens. For another character, stop and get help with the quotes of your shell.
- `work claim`, `work release`, and `work sync` can change your work files. Look at the changes that wait in the project, and get permission from its owner first.
- If a command refuses, that step isn't done. Stop, and read the assignment and the unit again with steps 1 and 3. After a save, read the assignment with the `--all` command in step 5 instead. Never change the Store file by hand.

1. Find the assignment. The first command shows the ID of this project folder in `detail.checkoutId`:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work status --json
   ```

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" factory assignment list --json
   ```

   In `assignments`, find the one with the status `running` and the same `checkoutId`. If you can't tell which one it is, stop. Write down its `assignmentId`, `version`, `unit`, and `taskHandle`. Keep a copy of its `history` too, to compare later.

2. Look for that task in your agent tool. If it still works, or if you can't tell, stop here and let it finish. Don't guess.

3. Find the unit. `LEVEL` is `wave`, `revision`, `phase`, `stage`, `task`, or `quick-item`. A name such as `task 1` can be a quick item:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work next --level LEVEL --json
   ```

   Compare the `unit` from step 1 with each `label` in `ready` and `waiting`, and with each `coordinate` in `doneByFallback`. Stop and ask the project maintainer when the list isn't complete, when `sync` shows waiting changes or conflicts, or when you don't find exactly one match.

   Two cases need [A phase that counts as done](#a-phase-that-counts-as-done) first:

   - The unit is a phase in `doneByFallback`. A claim on it stops with `unit-closed`.
   - The unit is a stage in `waiting`, and its `reasons` show `ancestor-closed`. A claim on it stops with `not-ready`, because its phase counts as done.

   For any other unit with `ancestor-closed`, stop and ask the project maintainer. Settle every other reason in `reasons` before you claim the unit. For an ended claim (`claim-expired`), use step 4.

   Then write down its `coordinate` (`UNIT`) and `revision` (`UNIT_REVISION`), and look at its `claim`:

   - `live` is `true`: only the holder of the claim can save the result. Ask the holder to do steps 5 and 6, or wait until `expiresAt` and start again at step 1.
   - `live` is `false`: the claim ended. Write down its `claimant`. If it has a `taskHandle`, check that task too. It can be a different task from the one in step 1. If it still works, or if you can't tell, stop.
   - There is no claim: go to step 4.

4. Claim the unit. Use this command when an old claim with a `taskHandle` ended:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work claim "UNIT" --claimant "YOUR_NAME" --expected-version UNIT_REVISION --takeover-from "OLD_CLAIMANT" --handle SEEN --json
   ```

   `SEEN` is what you saw for the task of the old claim: `stopped`, `finished`, or `not-found`.

   When the ended claim has no `taskHandle`, Make Docs refuses that command, because it has no task to check. Make sure that nobody works on the unit, and then release the old claim:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work release "UNIT" --expected-version UNIT_REVISION --handle no-handle --json
   ```

   Check that `accepted` is `true`, and do step 3 again to get the new `revision`.

   When the unit has no claim, or after that release, use this command:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work claim "UNIT" --claimant "YOUR_NAME" --expected-version UNIT_REVISION --json
   ```

   For both claim commands, check that `result` is `claimed`. Write down the `claimId` and the `revision`. Keep the claim ID private. The claim lasts 30 minutes.

5. Save what really happened:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" factory assignment save "ASSIGNMENT_ID" --target-root . --expected-version ASSIGNMENT_VERSION --claim-id "CLAIM_ID" --request-id "NEW_ID" --status STATUS --reason REASON --json
   ```

   `ASSIGNMENT_VERSION` is the `version` from step 1. `NEW_ID` is a new name that you make up for this save, such as `recover-1`. Keep `--target-root .` in the command. Without it, the command stops with `project-missing`.

   | What happened | `STATUS` | `REASON` |
   | --- | --- | --- |
   | The agent gave a result | `returned` | `result-returned` |
   | The agent tool failed | `failed` | `tool-failed` |
   | A person stopped the task | `cancelled` | `stopped-by-person` |
   | The agent tool can't find the task | `unknown` | `handle-not-found` |

   `failed` and `cancelled` are final. Don't use them only to get past this stop. Check that `result` is `updated`. Then read the saved assignment:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" factory assignment list --all --json
   ```

   Keep `--all` in the command. Without it, the list leaves out `failed` and `cancelled` assignments. In `assignments`, find the same `assignmentId` as in step 1, and check these things:

   - Its `status` is the `STATUS` that you saved.
   - Its `history` has the entries from step 1 in the same order, and then one new entry with your `STATUS` and `REASON`. Make Docs keeps only the newest 20 entries, so the oldest one can be gone.

   If you don't find exactly one match, or if something differs, stop and ask the project maintainer. Keep a copy of this saved `history` for the next checks.

6. Release your claim. Use the `revision` from step 4:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work release "UNIT" --expected-version UNIT_REVISION --claim-id "CLAIM_ID" --json
   ```

   Check that `accepted` is `true`. If you can't release it, wait until the claim ends, and make sure with step 3 that no live claim is left.

7. After the release, or after you made sure that the claim ended, read the assignment again:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" factory assignment list --all --json
   ```

   The same `assignmentId` must still have the status that you saved, and its `history` must be the same as the copy from step 5. If something differs, stop and ask the project maintainer.

8. Do all the steps for each running assignment. If you opened a phase again, [close it again](#close-the-phase-again). Then run the update again.

#### A phase that counts as done

A phase in `doneByFallback` has no status of its own. Make Docs counts it as done, because every task in it is checked (`doneBy` is `all-tasks-checked`). That also blocks a claim on a stage in that phase. To save the assignment of the phase or the stage, you open the phase again for a short time.

Do this only when all of these are true. If one isn't, or if you can't tell, stop and ask the project maintainer:

- The owner of the project agrees that this repair is needed, and gives you clear permission to open the phase again.
- All agents and all holders of a claim have stopped, and nobody starts new work until you finish.
- The phase is in `doneByFallback` exactly one time, with `doneBy` as `all-tasks-checked`.
- For a stage: the `coordinate` in its `ancestor-closed` reason is the `coordinate` of that phase, and both have the same `sourcePath`. The stage has no other closed parent. To see the phase, do step 3 of the main list with `phase` as the `LEVEL`.
- `work status` in step 1 shows `projection` as `on`. This means that the project keeps its work files as copies in the repo.
- The `sourcePath` of the phase names a file that is there now in this project folder. It's the file of this phase, and it has no `status`. When `sourcePath` is empty or the file isn't there, there's no copy to change. Don't make one.

Then do this:

1. Write down the `storeId`, `coordinate`, and `sourcePath` of the phase. For a stage, write down the same three values of the stage too.
2. In that file, add only the line `status: "active"` at the top level of the YAML block at the start. If the file has no such block, put this at the very start:

   ```yaml
   ---
   status: "active"
   ---
   ```

   Don't change anything else. The checked tasks and the history stay as they are.

3. Import the change:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" work sync --json
   ```

   Check that `sync.imported` names the `sourcePath` of the phase, and that there are no conflicts, file errors, waiting changes, or other changes that you didn't expect.

4. Do step 3 of the main list again, with `phase` as the `LEVEL`. The phase must now be in `ready` or `waiting`, with the same `storeId`, `coordinate`, and `sourcePath`, and with `recordedStatus` as `active`.
5. For a stage, do step 3 again with `stage` as the `LEVEL` too. The stage must have the same three values, and `ancestor-closed` must be gone.
6. Do step 1 of the main list again. The same assignment must still be `running`, with the same `version`, `unit`, and `taskHandle`.
7. Continue in step 3 of the main list with the new `revision` of the unit of the assignment. For a stage, claim the stage and never its phase.

If something differs in steps 3 to 6, stop and ask the project maintainer. Tell the owner that the temporary status is still there.

#### Close the phase again

A saved assignment doesn't prove that the phase is done. So the owner decides, and you check first:

1. Make sure that no assignment of this phase, or of a stage or task in it, is `running`.
2. Run `work next` again for the levels `phase`, `stage`, and `task`. The phase and everything in it must show no claim. If an ended claim is still there, release it with the command in step 4 of the main list that has `--handle no-handle`. If that claim has a `taskHandle`, check the task, and use `--handle SEEN` in place of `--handle no-handle`.
3. Ask the owner to confirm that the phase still counts as done, and that nothing else changed. Without a clear yes, leave the status there, and let the owner decide.
4. Remove only the `status` line that you added. If you also added the two `---` lines, remove them too.
5. Run `work sync` again, and check that `sync.imported` names the same file. Then run `work next` again for `phase`, and for `stage` if the assignment was for a stage. The same phase must be back in `doneByFallback`, and the stage must still have the same `storeId`, `coordinate`, and `sourcePath`.
6. Read each assignment that you saved again:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@2.2.2" factory assignment list --all --json
   ```

   The same `assignmentId` must still have the status that you saved, and its `history` must be the same as the copy from step 5 of the main list.

If a check fails, stop and tell the owner. New work can start again only after the last check.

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
| "Make Docs cannot verify its ownership record for …", "The proposed replacement for … needs your review.", or "Make Docs cannot verify that it can safely change …" | Run `make-docs setup reconfigure` and review the file. |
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

Two computers share a Store only when both use the same Store folder. A version before 2.2.3 can't open the Store after the change. One computer can have more than one copy of the tool, such as one for each Node.js version. So update every copy on every computer before the Store changes:

1. On each computer, list the copies. This command changes nothing:

   ```bash
   npx -y "@brucewaynedecoy/make-docs@latest" update --dry-run
   ```

   The part "Make Docs tool" shows each copy that it finds on that computer, with its version and path.

2. Update each copy that is older than 2.2.3. For an npm copy, change to the Node.js version of that copy and run `npm install -g "@brucewaynedecoy/make-docs@latest"`. Do this again for each Node.js version that has a copy. For another kind of copy, use the tool that installed it. Don't run `make-docs setup` yet, and don't answer **Yes** to an update.
3. Change each `npx` command that names an old version, such as `npx "@brucewaynedecoy/make-docs@2.1.2"`, in your scripts and agent tools.
4. Run the command of step 1 again on each computer. Continue only when every copy shows 2.2.3 or later. If you know a copy that isn't in the list, check it with `--version`.
5. On one computer, run the update and answer **Yes**.
6. Run the update on the other computers.

If step 5 stops because of a running assignment, the new version can't clear it. See [A factory assignment that still counts as running](#a-factory-assignment-that-still-counts-as-running).

## Git branches

The update changes the branch that is open now. The screen names it. Your other branches get the new files when you merge this branch into them.

After you change to a branch with the old files, Make Docs commands can stop with `upgrade-required`. Merge the updated branch, or run `make-docs update` again.

When a branch is behind its remote, the screen says how many commits, as last known. This count can be old. Before you commit, follow the checks on the end screen: fetch, then compare the branch with its remote and with your local work. If a check fails, stop and skip that folder. If every check passes and the branch is still behind, only you can fast-forward it, and only to the commit hash that you checked. Then check the planned files again. An agent asks you before it fetches, and it never merges or pulls. Make Docs never runs `git pull` or `git fetch`.

## Scripts

`make-docs update --json` prints the plan as one JSON object. It changes nothing and asks nothing. A script can read the exit code:

| Exit code | Meaning |
| --- | --- |
| 0 | The work is done, no work is left that the update can do, or `--dry-run` showed the plan. Some projects can still need you. |
| 1 | A step failed, a person answered No, or the command couldn't make a plan. Or something stops the update now, also with `--dry-run`. |
| 2 | Work is left, and a person must approve it in a terminal. |

Before version 2.2.2, `make-docs update` in a script updated the tool with no question. Now it shows the plan and ends with code 2. To update only the tool in a script, run `npm install -g "@brucewaynedecoy/make-docs@<version>"`.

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

These steps keep a schema 9 Store on 2.1.2. If the Store already uses schema 10, use 2.2.2 in every step instead. Neither version can open schema 11.

1. Install the exact version:

   ```bash
   npm install -g "@brucewaynedecoy/make-docs@2.1.2"
   ```

2. If you use `npx`, put the version in each command:

   ```bash
   npx "@brucewaynedecoy/make-docs@2.1.2" setup --dry-run
   ```

3. Don't use `@latest`, a command with no version, or `make-docs update`. Those select the newest version.

4. Check the result. This command must print `2.1.2`:

   ```bash
   make-docs --version
   ```

If you run a newer version by mistake, it doesn't change the Store on its own. In a terminal, `update` and `setup` ask before they change the Store. Answer **No**.

Don't add `--yes` to a newer `make-docs setup` command while you want to stay. With `--yes`, setup changes the Store and asks no question.

Version 2.2.3 changes the Store to schema 11, from schema 9 or schema 10. Wait to convert until every copy of the tool on every computer that shares the Store is 2.2.3 or later.

## About the backup

When the Store changes, the end screen shows the place of the backup. It's one file beside the Store. Make Docs checks it before it changes the Store. For a Store at schema 10, its name starts with `store.db.bridge-v10-to-v11-`. For schema 9, it starts with `store.db.bridge-v9-to-v11-`.

- It holds what was in the Store at the time of the upgrade.
- It can't bring back evidence that was overwritten before the upgrade.
- Keep it in a safe place.

Treat the upgrade as one-way. Make Docs gives no general way to move a Store back to an older schema. If you put the backup back later, you lose every record that was saved after it, and you need an older version or a new upgrade to use it.

### If the Store change fails

An error doesn't tell you which schema the Store has now. An error before the change is saved leaves the Store as it was. An error can also come right after the change is saved. Then the Store is already at schema 11.

So [check the Store](#check-the-store) before you choose a version or think about the backup.

With schema 9 or 10, do the step that the error gave, and run the update again. With schema 11, the change is done. Keep 2.2.3 or later, and don't put the backup back because of the error.

### Check the Store

This command shows which schema the Store has now. It changes nothing:

```bash
npx -y "@brucewaynedecoy/make-docs@latest" update --dry-run --json
```

Keep `--json`. Without it, the screen can say "Everything is up to date." or "Nothing is left that this command can update now." and not name the Store. Those words don't prove that the Store is at schema 11, or that there is a Store.

In the output, find the part `store`. First make sure that `path` is the right Store folder. Then read `from` in that part. The part `tools` also has a `from`, but that one is a version of the tool.

| `from` in `store` | What it means | Versions that can use the Store |
| --- | --- | --- |
| `9` | Schema 9. The Store didn't change. | 2.1.0 to 2.1.2 |
| `10` | Schema 10. The Store didn't change. | 2.2.0 to 2.2.2 |
| `11` | Schema 11. The Store has the new format. | 2.2.3 or later |
| `null`, and `result` is `absent` | There is no Store file in the folder of `path`. | None. See below. |
| No part `store`, but an error with `"ok": false` | Make Docs can't read the Store, so the schema isn't known. | Not known. See below. |

`result` can be `blocked`. Then something stops the update, and `from` still shows the schema. So don't use `result` or the exit code to find the schema.

- **No Store file:** Make sure that `MAKE_DOCS_HOME` has the right value and that the drive is connected. Then run the command again. If you had a Store before, don't run `make-docs setup`, because it can make a new, empty Store.
- **An error:** Keep the whole output, and do the step that it names. With `schema-newer` in `issue`, the message gives the schema of the Store, and you need a newer version of Make Docs. Don't delete the Store, make a new one, or put the backup back only because of this error.

## Messages you can see

| Message | Meaning | What to do |
| --- | --- | --- |
| "The Store uses a newer schema. schema version 10 is newer than supported version 9" | This computer runs 2.1.2 or older, and the Store is already upgraded. The error code is `store-unavailable` or `store-unsafe`. | Run `npx -y "@brucewaynedecoy/make-docs@latest" update`. If a script or an agent tool uses `npx` with an old version, change that version. |
| "The Store uses supported legacy schema 9." or "The Store uses the older schema 9." (also schema 10) | This computer runs the new version, and the Store isn't upgraded yet. | Run `make-docs update`. |
| `upgrade-required` | The project files differ from this version. | Run `make-docs update`, or the command for this one project that the message prints. |
| "this file has the new text, but this computer's record is older" | The files came from another computer with `git pull`. Nobody edited them. | Run `make-docs update`. |
| "This file has older Make Docs text" | The file has the text of an earlier version. A branch change can cause it. | Do the step that the message gives. |
| `private-copy-place-refused` | Make Docs reads a private copy of its records, and your temporary folder isn't a safe place for it. | Set `TMPDIR` (`TEMP` on Windows) to a folder outside your projects. |
| The old `make-docs update` refuses, or updates only the tool | Versions before 2.2.2 can't do the whole upgrade. | Run `npx -y "@brucewaynedecoy/make-docs@latest" update`. |
| "schema version 11 is newer than supported version 10" or "schema version 11 is newer than supported version 9" | This computer runs 2.2.2 or earlier, and the Store is already upgraded. | Run `npx -y "@brucewaynedecoy/make-docs@latest" update`. |
| "The file has … characters, and the work store holds at most 65536 for one file." | Versions before 2.2.3 skip a large work file. Its work is missing from the Store, or the Store shows old progress. The upgrade doesn't import the file on its own. | Upgrade to 2.2.3 or later. Then run `make-docs work sync` in that project. You don't need to change the file. |

If a message isn't in this table, run `make-docs project state status`. It names the next safe step.

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
