---
title: Work and Backlog Reference
kind: guide
path: cli/reference
persona: user
status: draft
order: 81
tags:
  - reference
  - work
  - backlog
  - evidence
  - cli
applies-to:
  - cli
related:
  - "concepts-wave-revision-phase-coordinates.md"
  - "cli-reference-setup-projects-and-mcp.md"
  - "cli-reference-lifecycle-and-decisions.md"
  - "cli-reference-factory-and-checks.md"
---

# Work and Backlog Reference

## Overview

This page lists the commands of two groups: `work` and `backlog`. Use it to find a command. For the full options of a command, add `--help` to it.

| Group | You need it when |
| --- | --- |
| `work` | You or an agent find the next work, claim it, report on it, close it, or record evidence for it. |
| `backlog` | You want one picture of all work records, or an agent reviews the backlog for you. |

Your work lives in the files below `docs/work/`. Make Docs also keeps a copy in the Store, which is the folder where Make Docs keeps its records. That copy is the work store. `make-docs work status` tells you which of the two is in charge.

Words on this page:

- **Unit**: one piece of work. It is a wave, a revision, a phase, a stage, a task, or a quick item.
- **Coordinate**: the short name of a unit, such as `"W1 R0 P1"`. See [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md).
- **Quick item**: a small job with a number, such as `1`. It lives only in the work store.
- **Claim**: a time-limited hold on a unit, so two workers don't do the same work.
- **Evidence**: proof that you keep with a phase, such as the result of a test run.

In the tables, **Changes** shows if a command can change files or Store records.

## Work queue commands

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs work status` | Says if the work store or the `docs/work/` files are in charge, and why. It also names each sync conflict. | No |
| `make-docs work next` | Lists the work that is ready, in order. For each other open unit, it says why the unit waits. | No |
| `make-docs work claim <unit>` | Claims a ready unit for a time limit, or renews your claim. | Yes |
| `make-docs work report <unit>` | Records progress: a status, a short note, an evidence link, or a met gate. | Yes |
| `make-docs work close <unit>` | Closes a unit as done, cancelled, or superseded, and releases its claim. | Yes |
| `make-docs work release <unit>` | Releases a claim and leaves the unit open. | Yes |
| `make-docs work add <title>` | Adds a quick item with the next number. | Yes |
| `make-docs work sync` | Syncs the `docs/work/` files and the work store, or settles one conflict. The other work commands sync first, so you seldom need it. | Yes |
| `make-docs work export` | Writes the backlog files from the work store to a folder that you name, or the quick item list to a file. | Yes |
| `make-docs work item resolve <coordinate-or-path>` | Finds a work item and shows its project, wave folder, and phase file. | No |

Three rules apply to the commands that change a unit:

- `--expected-version <n>` is the version of the unit that you last read. Get it from the `"revision"` value in `make-docs work next --json`. That command lists phases by default, so add the `--level` of your unit, such as `--level task`. If the unit changed after that, the command stops.
- A new claim shows its claim ID one time. Keep it private. `report`, `close`, `release`, and a renewal need it as `--claim-id <id>`.
- A claim lasts 30 minutes unless you set `--ttl <seconds>`. Renew it with `make-docs work claim` and `--claim-id`.

## Work evidence commands

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs work evidence record <coordinate-or-path>` | Saves one piece of evidence for a work item. | Yes |
| `make-docs work evidence read <coordinate-or-path>` | Shows the evidence of a phase or of a whole wave. Add `--history` to see the latest 50 events, newest first. Use `--before <event-id>` with the returned `before` value for the next page (2.2.0 or later). | No |
| `make-docs work evidence checkpoint <unit>` | Saves the state of a phase in one step: its tests, review, commit, findings, and notes. 2.2.0 or later. | Yes |
| `make-docs work evidence export --out <new-file>` | Writes all evidence of the project to a new file. 2.2.0 or later. | Yes |
| `make-docs work evidence import <file>` | Reads an evidence file into the Store. Imported records give no permission. 2.2.0 or later. | Yes |

## Backlog commands

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs backlog snapshot --target-root <project>` | Reads each live and archived work record into one report. It works with no Store. | No |
| `make-docs backlog cache lookup` | Finds saved review notes that still match the current snapshot. | No |
| `make-docs backlog cache write` | Saves review notes, so the next review can use them again. | Yes |
| `make-docs backlog review open` | Opens a checked backlog report in the review app. | No |
| `make-docs backlog review refresh` | Reads the backlog facts again and keeps the report that you reviewed. | No |

An agent with the `backlog-review` Skill runs the `cache` and `review` commands for you. You seldom type them.

## Examples

### Find, claim, report on, and close a quick item

```bash
make-docs work add "Pick a logo color"
make-docs work next --level quick-item --json
make-docs work claim 1 --claimant alex --expected-version 1
make-docs work report 1 --claim-id <claim ID> --status in-progress --note "Two colors left." --expected-version 1
make-docs work close 1 --claim-id <claim ID> --expected-version 3
```

`work add` gives the item its number and its first version, `1`. `work claim` shows the claim ID. Each command that changes the unit shows the new version, so use that value in the next command. In this example, the report moved the unit to version `3`.

### See what is ready

```bash
make-docs work status
make-docs work next
make-docs work next --level task
```

`work next` lists phases and quick items by default. Use `--level` to change the level and `--no-quick-items` to omit quick items. It lists the ready units first. Then it lists the units that wait, with one next action for each reason.

### Record and read evidence for a phase

```bash
make-docs work evidence record "W1 R0 P1" --kind test-run --payload-json test-run.json
make-docs work evidence read "W1 R0 P1"
make-docs work evidence read "W1 R0 P1" --history
```

`test-run.json` is a file with your proof, such as `{"command":"npm test","result":"passed","tests":12}`. The record names the project, the phase file, the kind, and the time. The last line needs 2.2.0 or later.

### Read the whole backlog with no Store

```bash
make-docs backlog snapshot --target-root .
```

This command reads the `docs/work/` files directly. Add `--work-store` to add the readiness facts from the work store.

## Common errors

| Message or code | Meaning | What to do |
| --- | --- | --- |
| "This computer has no Make Docs Store." (`store-unavailable`) | Setup did not run on this computer yet. Nothing changed. | Run `make-docs setup`. Until then, the `docs/work/` files are in charge. You can read them, or run `make-docs backlog snapshot --target-root .`. |
| "The unit changed since you read it." (`version-conflict`) | Your `--expected-version` is old. | Run `make-docs work next --json` again, with the `--level` of your unit, such as `--level task`. Use the new `"revision"`. |
| `unit-closed` | The unit is already closed. | Nothing. Run `make-docs work next` to find other work. |
| "No docs/work wave directory found for W1 R0." | No folder below `docs/work/` has that coordinate. | Check the coordinate against the wave and revision folders under `docs/work/`. Use `make-docs backlog snapshot --target-root .` to include archived work. |
| "`backlog snapshot` requires --target-root." | The command needs the project folder. | Add `--target-root .` in the project folder. |
| `checkpoint-id-conflict` | The checkpoint ID already holds different values. | Run the command again with the first values, or use a new `--checkpoint-id`. |
| A sync conflict in `make-docs work status` | The file and the work store changed in different ways. | Run one of the two `make-docs work sync --settle …` commands that the report prints. |

## Related resources

- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md)
- [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
- Other references: [setup, projects, and MCP](cli-reference-setup-projects-and-mcp.md), [lifecycle and decisions](cli-reference-lifecycle-and-decisions.md), [factory and checks](cli-reference-factory-and-checks.md)
