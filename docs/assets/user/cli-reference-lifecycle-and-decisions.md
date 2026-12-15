---
title: Lifecycle and Decisions Reference
kind: guide
path: cli/reference
persona: user
status: draft
order: 82
tags:
  - reference
  - lifecycle
  - decision
  - cli
applies-to:
  - cli
related:
  - "workflows-how-make-docs-stages-fit-together.md"
  - "cli-reference-setup-projects-and-mcp.md"
  - "cli-reference-work-and-backlog.md"
  - "cli-reference-factory-and-checks.md"
---

# Lifecycle and Decisions Reference

## Overview

This page lists the commands of two groups: `lifecycle` and `decision`. Use it to find a command. For the full options of a command, add `--help` to it.

| Group | You need it when |
| --- | --- |
| `lifecycle` | You want to see what a run did, or to pause, resume, or stop a run by hand. You seldom start a run yourself: the factory starts one run for each unit of work that it claims, and agents record the steps. |
| `decision` | You let an agent make some choices for you and want a log of them, or you want to read or overrule a logged choice. The whole group needs 2.2.0 or later. |

Both groups keep their records in the Store, which is the folder where Make Docs keeps its records. They don't change your project files.

In the tables, **Changes** shows if a command can change Store records.

## Lifecycle commands

A lifecycle run is one record of a piece of work in progress. It has a stage (such as `implementation`), a status, named checkpoints, and links to evidence.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs lifecycle list` | Lists the runs of this project. | No |
| `make-docs lifecycle show` | Shows one run and its evidence. | No |
| `make-docs lifecycle start --stage <stage>` | Starts a run. | Yes |
| `make-docs lifecycle checkpoint` | Records one named step in a run. | Yes |
| `make-docs lifecycle attach-evidence` | Links one piece of evidence to a run. | Yes |
| `make-docs lifecycle pause` | Pauses an active run. | Yes |
| `make-docs lifecycle resume` | Resumes a paused run. | Yes |
| `make-docs lifecycle complete` | Marks a run as done. | Yes |
| `make-docs lifecycle fail` | Marks a run as failed. | Yes |
| `make-docs lifecycle abandon` | Stops a run that will not finish. | Yes |

Two rules apply to each command that reads or changes one run:

- Name the run with `--run-id <id>`, or use `--last` for the newest run. The start of an ID is enough when no other run starts the same way.
- A command that changes a run needs `--expected-version <n>`. This is the `"version"` value that `make-docs lifecycle show` prints. If the run changed after that, the command stops.

`make-docs lifecycle checkpoint` is not `make-docs project checkpoint`. The first records one step of one run. The second does all that is due for the work of the project.

## Decision commands

All decision commands need 2.2.0 or later.

A decision scope is a record that says which kinds of choices an agent can make for one piece of work, and when that permission ends. Each scope has a mode:

- `check-in`: the agent asks you about each choice that is yours.
- `decision-log`: the agent makes the choices that you gave to it, and writes each one in the log with its reason.

The stops that your project marks as mandatory go to you in both modes.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs decision scope start` | Starts a scope. | Yes |
| `make-docs decision scope show` | Shows the scopes. Add `--active` to list active scopes, or `--for <work>` to see which scopes apply to and govern that work. | No |
| `make-docs decision scope change <scope>` | Changes the choices, the mode, or the end of a scope. | Yes |
| `make-docs decision scope end <scope>` | Ends a scope. | Yes |
| `make-docs decision scope revoke <scope>` | Takes the permission back at once. | Yes |
| `make-docs decision log add <scope>` | Adds one choice to the log. | Yes |
| `make-docs decision log list <scope>` | Lists the latest 50 choices of a scope. Add `--before <number>` for older ones. | No |
| `make-docs decision overrule <scope> <entry>` | Replaces a logged choice with yours and records the effect on the work. | Yes |

Usually you tell your agent in plain words what it can decide, and the agent runs the commands that write. You read the result with `scope show` and `log list`.

Three rules apply to the commands that write:

- `<scope>` is the scope ID from `make-docs decision scope show`. It starts with `ds-`.
- `--request-id <id>` is a name that you choose for this one write. If you must retry, use the same name, so the write is not recorded twice.
- `--request-json <json>` holds the other fields as one JSON object. Four commands work with no `--request-json`: the two commands that read, `scope show` and `log list`, and `scope end` and `scope revoke` when you give `--expected-version` and `--reason`. The other commands that write need it.

A scope that ended or was revoked never opens again. Start a new scope.

## Examples

### See the runs of a project

```bash
make-docs lifecycle list
make-docs lifecycle show --last
```

The first command lists each run with its stage, status, last checkpoint, and version. The second shows the newest run and its evidence.

### Pause and resume a run by hand

```bash
make-docs lifecycle list
make-docs lifecycle pause --run-id <id> --expected-version 1
make-docs lifecycle resume --run-id <id> --expected-version 2
```

Copy the ID of your run from `make-docs lifecycle list`. `--last` names the newest run of the project, and a different agent can own that run. Each change adds 1 to the version of the run. Read the version from the result, or from `make-docs lifecycle show --run-id <id>`.

### Read the scopes and the decision log

```bash
make-docs decision scope show --active
make-docs decision scope show --for "W1 R0 P1"
make-docs decision log list <scope>
```

The first command lists each active scope with its name, its mode, the kinds of choices it covers, and its version. The second command lists the scopes of the project and adds which of them apply to that work and which one governs it. The log lists the latest 50 entries, each with its number, kind, pick, and reason. For older entries, use `make-docs decision log list <scope> --before <number>` with the smallest entry number shown.

### End a scope

```bash
make-docs decision scope end <scope> --expected-version 1 --reason "The owner ended it." --request-id end-1
```

The result shows the new version and the full log of the scope.

## Common errors

| Message or code | Meaning | What to do |
| --- | --- | --- |
| "This computer has no Make Docs Store." (`store-unavailable`) | Setup did not run on this computer yet. Nothing changed. | Run `make-docs setup` in the project. |
| `lifecycle-version-conflict` | The run is not at the version that you gave. | Run `make-docs lifecycle list`, copy the ID of your run, and run `make-docs lifecycle show --run-id <id>`. Read `"version"` and try again with that value. |
| `lifecycle-run-not-found` | No run of this project has that ID. | Run `make-docs lifecycle list` and copy the ID. |
| `scope-changed` | The scope is not at the version that you gave. | Run `make-docs decision scope show`, check what the scope allows now, and try again with the new version. |
| "The scope does not exist." (`scope-target-mismatch`) | The scope ID is wrong, or the scope does not cover that work. | Run `make-docs decision scope show` and copy the ID. |
| `scope-end-missing` | A new scope has no end that Make Docs can check. | Give the scope an end, such as a time when it expires. |
| `scope-exists` | An active scope already covers the same work. | Change that scope with `make-docs decision scope change`. |
| `scope-ended` or `scope-revoked` | The scope is closed. | Start a new scope. |
| "Invalid input for operation …" | A needed field is missing from the command or from `--request-json`. With `--json`, this error is one JSON line on standard error with `ok`, `code`, and `message`. Standard output stays empty, and the exit code is 1. | Read the field name in the message and add it. |

## Related resources

- [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md)
- [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md)
- [Running the Factory](workflows-running-the-factory.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
- Other references: [setup, projects, and MCP](cli-reference-setup-projects-and-mcp.md), [work and backlog](cli-reference-work-and-backlog.md), [factory and checks](cli-reference-factory-and-checks.md)
