---
title: Factory and Checks Reference
kind: guide
path: cli/reference
persona: user
status: draft
order: 83
tags:
  - reference
  - factory
  - check
  - cli
applies-to:
  - cli
  - skills
related:
  - "skills-installing-and-managing-skills.md"
  - "cli-reference-setup-projects-and-mcp.md"
  - "cli-reference-work-and-backlog.md"
  - "cli-reference-lifecycle-and-decisions.md"
---

# Factory and Checks Reference

## Overview

This page lists the commands of two groups: `factory` and `check`. Use it to find a command. For the full options of a command, add `--help` to it.

| Group | You need it when |
| --- | --- |
| `factory` | You want agents to do approved backlog work for you: worker agents build, and a different agent reviews. You mostly use the commands that read. Your agent runs the commands that write, through the `factory-setup` and `factory` Skills. |
| `check` | You want to check your PRDs, the result of a codebase decomposition, performance evidence, or user test records. These commands change nothing. |

In the tables, **Changes** shows if a command can change files or Store records. The Store is the folder where Make Docs keeps its records.

## Factory commands

Words in this section:

- **Workflow**: the factory plan of one project. It says which role does which job and which agent tool does each role.
- **Tool**: an agent tool on this computer, such as Codex or Claude Code.
- **Test task**: a small trial that proves the plan works before real work starts.
- **Assignment**: one job that the factory gave to one tool.
- **Grant**: a permission that you give ahead of time for one named action.
- **Saved workflow** (`factory pattern`): the part of a workflow that you can save and use again in other projects. It holds the shared settings of the workflow (from the `factory:` block in `.make-docs/config.yaml`), and the text of its workflow type and of the references that it uses. An export file holds these texts too.

### See the workflows

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs factory status` | Shows the workflows of one project: each checkout, each run, the claimed units, the tools, and the last checks. | No |
| `make-docs factory workflow list` | Lists the workflows of a project and says if each is ready. | No |
| `make-docs factory workflow show <workflow>` | Shows the plan of one workflow, why it is or is not ready, and its grants. | No |
| `make-docs factory tools list` | Lists the saved agent tools of this computer. | No |
| `make-docs factory assignment list` | Lists the open assignments of a project. Add `--all` for all of them. | No |

### Set up and maintain a workflow

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs factory tools save` | Saves the agent tools of this computer, as the agent reports them. Make Docs contacts no tool. | Yes |
| `make-docs factory workflow save <workflow>` | Saves your setup (this computer's part, in the Store) for one workflow: your choices and the tool for each role. It also writes or revokes grants. | Yes |
| `make-docs factory proof save <workflow>` | Saves the result of the test task. A passed test task makes the plan ready. | Yes |
| `make-docs factory restore` | Writes the `.make-docs/factory/` copies of one checkout again from the Store. | Yes |
| `make-docs factory workflow clean <workflow>` | Shows, then removes, the Store records of one workflow. With no `--review <digest>`, it only shows. | Yes |

When a tool doesn't offer the model or the effort that a plan asks for, Make Docs shows the choices that the tool does offer. It never selects a different model on its own. With your approval, `make-docs factory workflow save` can record a one-use grant for one exact provider, model, and effort. Both need 2.2.0 or later.

### Run work

The agent that leads a factory run uses these commands. You seldom type them.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs factory assignment start <unit>` | Records a new assignment of one job to a tool. | Yes |
| `make-docs factory assignment save <assignment>` | Moves an assignment to its next status, or records a check. | Yes |
| `make-docs factory file-backup save <assignment>` | Backs up files before a worker changes them in a folder with no git. | Yes |
| `make-docs factory grant-use record <unit>` | Records the use of a grant before the action that it permits. | Yes |

Only the holder of the claim on a unit can start or change its assignments. For claims, see the [Work and Backlog Reference](cli-reference-work-and-backlog.md).

### Saved workflows

These commands work with saved workflows (`factory pattern`). All of them need 2.2.0 or later.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs factory pattern list` | Lists the saved workflows. | No |
| `make-docs factory pattern show <selector>` | Shows one saved workflow. | No |
| `make-docs factory pattern save` | Makes a saved workflow from a workflow of a project. | Yes |
| `make-docs factory pattern export <id-or-name>@<revision> --out <new-file>` | Writes one revision of a saved workflow to a new file. | Yes |
| `make-docs factory pattern import <file>` | Reads a saved workflow from a file. | Yes |
| `make-docs factory pattern remove <selector>` | Reviews which saved workflow revisions can be removed. Repeat with `--review <digest>` to remove only revisions that no retained plan uses. | Yes |

A saved workflow holds shared settings and the texts that they use. It never holds your setup, grants, or test results. In each project that uses it, you still connect the tools of that computer, give the grants, and pass the test task.

### How a factory command finds the project

- A command that reads uses the project in the current folder. To name a different one, add `--project <name>` or `--target-root <path>`.
- A command that writes never uses the current folder. Always add `--project <name>` or `--target-root <path>`.
- `factory tools` and `factory pattern` commands are for the whole computer and take no project. The one exception is `factory pattern save`, which needs `--target-root`.

## Check commands

Each check command only reads. `check prd`, `check decomposition`, and `check performance-evidence` exit with 1 when they find a problem, so a script can use them as a gate. A `check uat` command reports the result in its `"valid"` value.

| Command | What it does |
| --- | --- |
| `make-docs check prd` | Checks that the active PRDs describe the product, and not edits to it. |
| `make-docs check decomposition` | Checks the result of the `decompose-codebase` Skill: PRD names and sections, source anchors, work backlogs, task IDs, acceptance criteria, and links. |
| `make-docs check performance-evidence` | Checks the shape and the links of performance evidence records. It runs no benchmark. |
| `make-docs check uat persona` | Finds the Persona for a user test and checks it. |
| `make-docs check uat scenario` | Checks one user test scenario record. |
| `make-docs check uat target` | Checks one user test target record. |
| `make-docs check uat evidence` | Checks one user test evidence link and the digest of its file. |
| `make-docs check uat finding` | Checks one user test finding record. |
| `make-docs check uat result` | Checks one user test result record. |

The first three commands check the project in the current folder. To name a different one, add `--target-root <path>`.

The `check uat` commands take the record as `--payload-json <file-or-json>`. Only `check uat persona` works with no payload: it then checks the `user` Persona, or the one that you name with `--persona <slug>`.

## Examples

### See if a workflow is ready

```bash
make-docs factory status
make-docs factory workflow list
make-docs factory tools list
```

Run these in the project folder. With no workflow yet, the second command says "No factory workflow is in the config or saved yet." With no tool yet, the third says "No tool is saved for this machine yet."

### Look at one workflow

```bash
make-docs factory workflow show main
```

`main` is the name of the workflow. The report shows the plan, a line for each thing that keeps the workflow from being ready, and the grants.

### Get the local factory copies back

```bash
make-docs factory restore --target-root .
```

This is a command that writes, so it must name the project. It writes the files below `.make-docs/factory/` again from the Store. The copies hold no grant.

### Check the PRDs before you plan work

```bash
make-docs check prd
make-docs check decomposition
```

The first report has `"status": "passed"` when the PRDs are good. The second names each finding with its rule and its file.

## Common errors

| Message or code | Meaning | What to do |
| --- | --- | --- |
| "This computer has no Make Docs Store." (`store-unavailable`) | Setup did not run on this computer yet. Nothing changed. | Run `make-docs setup` in the project. |
| "This factory write names no project, so nothing changed." (`project-missing`) | A factory command that writes had no project. | Add `--target-root <path>` or `--project <name>`. |
| "… has no saved setup for a workflow named main." (`record-not-found`) | This computer has no saved setup for that name. The name can be wrong, or the workflow is only in the shared settings. | Run `make-docs factory workflow list` to see the names. If the list shows the workflow, save your setup for it. |
| `pattern-missing` | No saved workflow has that name. | Run `make-docs factory pattern list`, or import it with `make-docs factory pattern import <file>`. |
| A workflow that is not ready in `make-docs factory status` | Something changed after the test task passed, such as a tool version. | Do the `Next:` step that the report prints for that line. |
| "Invalid input for operation `uat.scenario.validate`" | A `check uat` command had no record to check. | Add `--payload-json <file-or-json>`. |
| `check prd`, `check decomposition`, or `check performance-evidence` exits with 1 | The check found a problem. This is not a failure of the tool. | Read each finding and fix the file that it names. |

## Related resources

- [Running the Factory](workflows-running-the-factory.md)
- [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md)
- [Installing and Managing Skills](skills-installing-and-managing-skills.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
- Other references: [setup, projects, and MCP](cli-reference-setup-projects-and-mcp.md), [work and backlog](cli-reference-work-and-backlog.md), [lifecycle and decisions](cli-reference-lifecycle-and-decisions.md)
