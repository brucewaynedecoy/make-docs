---
title: Managing Work and Reviewing Backlogs
kind: guide
path: workflows
persona: user
status: draft
order: 30
tags:
  - work
  - backlog
  - work-store
  - claims
  - checkpoint
applies-to:
  - cli
  - skills
  - work
related:
  - "cli-reference-work-and-backlog.md"
  - "workflows-recording-evidence-and-checking-results.md"
  - "workflows-choosing-check-in-or-decision-log.md"
  - "workflows-running-the-factory.md"
  - "concepts-wave-revision-phase-coordinates.md"
  - "getting-started-installing-make-docs.md"
---

# Managing Work and Reviewing Backlogs

## Overview

Use this guide to find the next piece of work, hold it, report on it, close it, and review the whole backlog. You and your agents use the same commands, so each of you gets the same answer.

The guide uses a small example project named `garden`. It has one backlog, `W1 R0`, with two phases. Put your own names in place of the example names.

## What lives in Git and what lives in the Store

Your work is in two places.

| Place | What it holds | Who can see it |
| --- | --- | --- |
| Git, in the `docs/work/` files | Each backlog: its phases, stages, tasks, and the check boxes. | Each person who has the repository. |
| The Store, a folder on your computer | The work store, which is a copy of those files. It also holds the records that the files can't show: claims, progress notes, met gates, quick items, and evidence. | Only this computer, and each computer that uses the same Store folder. |

Three rules follow from this:

- When the Store is usable, the work store is in charge. The `docs/work/` files are its copy in your project. Make Docs keeps the two the same.
- A change that only the Store holds, such as a claim or a note, doesn't go to a teammate through Git. A closed task does, because the check box in the file changes.
- With no Store, the `docs/work/` files are in charge. See [Work with no Store](#work-with-no-store).

To see which side is in charge, run:

```bash
make-docs work status
```

You see:

```text
The work store is the authority, because this checkout is bound to a usable Store. The docs/work/ files are its repo copy.
Repo copies are on: sync keeps the docs/work/ files and the store the same.
10 open units: 5 ready, 5 waiting. 0 quick items. 0 live claims.
Sync check: the files and the store match.
Changes nothing.
```

## Before you begin

You need:

- Make Docs installed, and `make-docs setup` done in the project. See [Installing Make Docs](getting-started-installing-make-docs.md).
- A backlog in `docs/work/`. Your agent writes one when you plan work. See [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md).

Words in this guide:

- **Unit**: one piece of work. It is a wave, a revision, a phase, a stage, a task, or a quick item.
- **Coordinate**: the short name of a unit, such as `"W1 R0 P1 T2"`. See [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md).
- **Version**: a number that goes up each time a unit changes. A command that changes a unit needs the version that you last read, as `--expected-version <n>`.

## Keep the files and the work store the same

One command does all that is due: the checkpoint. Run it when you start work, after you change a file in `docs/work/`, and after you close a phase.

```bash
make-docs project checkpoint
```

The first time, it brings your backlog into the work store and changes no file:

```text
Checkpoint: 3 files imported.
  Imported: docs/work/2026-11-25-w1-r0-first-release/00-index.md
  Imported: docs/work/2026-11-25-w1-r0-first-release/01-build.md
  Imported: docs/work/2026-11-25-w1-r0-first-release/02-ship.md
Ready work (1). Next:
  W1 R0 P1: Phase 1: Build (docs/work/2026-11-25-w1-r0-first-release/01-build.md)
Claim the first one: make-docs work claim W1 R0 P1 --claimant <name> --expected-version 1
```

After that, it moves each change to the other side. A file that you changed goes into the work store. A unit that changed in the work store goes into its file.

You don't need to remember this. When work files wait, the next Make Docs command ends with this line:

```text
Work files wait for sync. Run: make-docs project checkpoint
```

Git hooks can run the checkpoint for you after each commit, merge, or rewrite of commits. To install them for one project, run `make-docs setup --git-hooks` and approve the plan. A branch change runs no hook, so the reminder line shows instead.

## Find the next work

1. List the phases and the quick items that are ready:

   ```bash
   make-docs work next
   ```

   You see the ready units first. Each unit that waits names each reason and one next step:

   ```text
   Ready phases (1), in order. Read each unit's revision with --json, for --expected-version:
     W1 R0 P1: Phase 1: Build (docs/work/2026-11-25-w1-r0-first-release/01-build.md)
   Waiting (1):
     W1 R0 P2: Phase 2: Ship
       - Waits for W1 R0 P1 to close. Next: Finish or close W1 R0 P1.
       - Waits for this condition: "The owner approves the release notes.". Next: When the condition is true, record it as met with `make-docs work report`.
   Sync check: the files and the store match.
   Changes nothing.
   ```

2. To see smaller units, add a level: `stage`, `task`, or `quick-item`. To leave the quick items out, add `--no-quick-items`.

   ```bash
   make-docs work next --level task
   ```

3. To get the version of a unit, add `--json` to the command that lists it, and read its `"revision"` value. For a task, run `make-docs work next --level task --json`.

## Claim, report on, and close a unit

A claim is a time-limited hold on a unit. It stops two workers from doing the same work. A person who works alone can skip the claim and only close the unit.

1. Claim the unit. `--claimant` is your name. `--task-handle` is a short label that another person can check, such as the name of your terminal.

   ```bash
   make-docs work claim "W1 R0 P1 T1" --claimant alex --task-handle terminal-1 --expected-version 1
   ```

   You see:

   ```text
   Claimed W1 R0 P1 T1 for alex until 2026-12-14T15:55:57.028Z.
   Claim ID: wc-<id>. Unit revision: 1.
   Keep the claim ID private, like a key: Make Docs shows it only now. Report, close, release, and renew need it.
   Renew at least every 10 minutes: make-docs work claim W1 R0 P1 T1 --claimant alex --claim-id <claim ID> --expected-version 1
   ```

   Copy the claim ID now. No other command shows it again. A claim lasts 30 minutes unless you renew it.

2. Report progress. Each command that changes the unit prints its new version in the line `Unit revision: <n>`. Use that value in the next command.

   ```bash
   make-docs work report "W1 R0 P1 T1" --claim-id <claim ID> --status in-progress --note "Plant list shows ten plants." --expected-version 1
   ```

   You see:

   ```text
   Reported on W1 R0 P1 T1: status open to in-progress, recorded a note.
   Unit revision: 3.
   Latest note (2026-12-14T15:25:57.485Z): Plant list shows ten plants.
   Store-only edits (the file copy does not show them):
     - The store records W1 R0 P1 T1 as in-progress. The file shows [ ].
   ```

3. Close the unit. This also releases the claim.

   ```bash
   make-docs work close "W1 R0 P1 T1" --claim-id <claim ID> --expected-version 3
   ```

   You see:

   ```text
   Closed W1 R0 P1 T1 as done, and released its claim. Closing every task does not close its phase. The next sync shows it in docs/work/2026-11-25-w1-r0-first-release/01-build.md.
   Unit revision: 4.
   ```

4. Run the checkpoint, and then commit the file. The file now shows `- [x] T1: Add the plant list.`

   ```bash
   make-docs project checkpoint
   git commit -am "T1 done"
   ```

Good to know:

- A stage or a phase doesn't close when its tasks close. Close it with `make-docs work close "W1 R0 P1 S1" --expected-version <n>`. The units that waited for it are then ready.
- To close a unit that will not be done, add `--outcome cancelled` or `--outcome superseded`.
- To let go of a claim and leave the unit open, run `make-docs work release <unit> --claim-id <claim ID> --expected-version <n>`.
- A second person who claims the same unit gets "Not claimed", with the name of the holder and the end time. Nothing changes.

## Edit a work file by hand

You can still tick a box in the file with your editor. The edit goes into the work store at the next checkpoint.

1. Change `- [ ] T2:` to `- [x] T2:` in the phase file.
2. Run `make-docs project checkpoint`. You see `Checkpoint: 1 file imported.`
3. Commit the file.

## Record a gate as met

A gate is a condition that a person confirms, such as "The owner approves the release notes." A unit with an open gate waits. `make-docs work next` shows the gate text.

```bash
make-docs work report "W1 R0 P2" --met-gate "The owner approves the release notes." --expected-version 1
```

Give the text exactly as `make-docs work next` shows it. You see `Reported on W1 R0 P2: recorded 1 gate as met.`

## Add a quick item

A quick item is a small job with a number. It needs no design, plan, or PRD. It lives only in the work store, so it has no file in Git.

```bash
make-docs work add "Pick a logo color"
```

You see:

```text
Added task 1: Pick a logo color. It lives only in the work store. Unit revision: 1.
Read it from any folder: make-docs resource read make-docs://project/garden/tasks/1
```

Use the number as the unit in the other commands, such as `make-docs work claim 1 --claimant alex --expected-version 1`. To list the quick items, run `make-docs work next --level quick-item`.

## Settle a conflict

A conflict happens when a file and the work store changed in different ways. Make Docs doesn't guess. It stops for that one file, and you pick a side. Other files continue.

1. The checkpoint, and also `make-docs work status`, show the conflict and the two commands that fit:

   ```text
   Checkpoint: 1 conflict waits for a person.
   Conflict in docs/work/2026-11-25-w1-r0-first-release/01-build.md (both-changed): The file and the store both changed. A person decides.
     Keep the file. Make Docs imports it and replaces the store's version. Run: make-docs work sync --settle docs/work/2026-11-25-w1-r0-first-release/01-build.md --keep-file
     Keep the store. Make Docs rewrites the file from the store. Run: make-docs work sync --settle docs/work/2026-11-25-w1-r0-first-release/01-build.md --keep-store
   ```

2. Run one of the two commands. For example, to keep the store:

   ```bash
   make-docs work sync --settle docs/work/2026-11-25-w1-r0-first-release/01-build.md --keep-store
   ```

   You see `Settled … with --keep-store` and `Wrote: docs/work/2026-11-25-w1-r0-first-release/01-build.md.`

3. Look at the change with `git diff`, and commit it.

Other kinds of conflict offer other choices. A deleted file offers `--restore` or `--accept-deletion`. A file whose work left the store offers `--reimport` or `--remove-file`. The report always prints the two commands that fit.

## Work with no Store

A teammate can use the same backlog with no Store, or with no Make Docs at all. The `docs/work/` files are then in charge for that person.

With Make Docs and no Store, `make-docs work status` says:

```text
The docs/work/ files are the authority, because this computer has no Make Docs Store.
Next: Run make-docs setup to create the Store. Read and edit the docs/work/ files directly. They are the authority until the Store is usable.
Changes nothing.
```

What works, and what doesn't:

- Read and edit the `docs/work/` files directly, and commit them. When you pull that commit, your next checkpoint brings the change into your work store.
- To read the whole backlog as one report, run `make-docs backlog snapshot --target-root .`. It needs no Store.
- A command that writes to the Store, such as `make-docs work claim`, stops with "This computer has no Make Docs Store." It changes nothing and makes no Store. Only that command stops. Other work can continue.
- There are no claims. Two people can select the same unit, so agree first on who does what.

Only `make-docs setup` creates a Store.

## Review the whole backlog

To get a review in plain words, ask your agent. It needs the `backlog-review` Skill. See [Installing and Managing Skills](skills-installing-and-managing-skills.md).

1. Say to your agent tool:

   > Review the backlog of this project.

2. The agent reads each work record, the open ones and the archived ones. It changes no record.
3. You get a short report: the current focus, what to do next, and what needs your attention. Each item names its wave and links to its file.

To get the same facts yourself, as data, run:

```bash
make-docs backlog snapshot --target-root .
```

Add `--work-store` to add the facts about what is ready from the work store.

## If it fails

| What you see | Meaning | What to do |
| --- | --- | --- |
| "The unit changed since you read it." | Your `--expected-version` is old. | Run `make-docs work next --json` again, with the right `--level`, and use the new `"revision"`. |
| "A live claim holds the unit, and this request does not name its claim ID." | A claimed unit changes only through its holder. | Add `--claim-id <claim ID>`. |
| "Not claimed: … The unit has a live claim." | Another worker holds the unit. | Select other work, or wait until the claim ends. |
| "Not changed: … The unit is closed." | The unit is already closed. | Nothing. Run `make-docs work next` to find other work. |
| "This computer has no Make Docs Store." | Setup did not run on this computer. | Run `make-docs setup`, or see [Work with no Store](#work-with-no-store). |
| "This checkout is not bound to the Store" | The Store exists, but setup did not run in this project folder. | Run `make-docs setup` in the project folder. |
| "… does not know the option `--dry-run`." | A command that writes refuses an option that it doesn't know. It changed nothing. | Run the command with `--help` to see its options. |
| "`backlog snapshot` requires --target-root." | The command needs the project folder. | Add `--target-root .` in the project folder. |
| A line that names a work file and its first failing line | Make Docs can't read that file. It leaves the file alone. | Fix the named line, and run the checkpoint again. |

## Related resources

- [Work and Backlog Reference](cli-reference-work-and-backlog.md)
- [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md)
- [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md)
- [Running the Factory](workflows-running-the-factory.md)
- [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md)
