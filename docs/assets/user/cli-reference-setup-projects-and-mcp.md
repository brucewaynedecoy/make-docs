---
title: Setup, Projects, and MCP Reference
kind: guide
path: cli/reference
persona: user
status: draft
order: 80
tags:
  - reference
  - setup
  - project
  - resource
  - mcp
  - cli
applies-to:
  - cli
related:
  - "getting-started-installing-make-docs.md"
  - "cli-setting-up-projects-and-harness-access.md"
  - "cli-lifecycle-managing-installations.md"
  - "cli-upgrade-upgrading-make-docs.md"
  - "cli-reference-work-and-backlog.md"
  - "cli-reference-lifecycle-and-decisions.md"
  - "cli-reference-factory-and-checks.md"
---

# Setup, Projects, and MCP Reference

## Overview

This page lists the commands of six groups: `setup`, `update`, `uninstall`, `project`, `resource`, and `mcp`. Use it to find a command. For the full options of a command, add `--help` to it.

| Group | You need it when |
| --- | --- |
| `setup` | You install Make Docs in a project, change its choices, back it up, or remove it. You also use it to check the Store, which is the folder where Make Docs keeps its records. |
| `update` | You want the newest Make Docs on this computer, in the tool, the Store, and your projects. |
| `uninstall` | You want to remove the `make-docs` tool from this computer. |
| `project` | You want to see the state of a project, or you moved, copied, or repaired a project folder. |
| `resource` | You or an agent want to read a Make Docs rule file or template. |
| `mcp` | An agent tool starts this command to use Make Docs. You seldom run it yourself. |

In the tables, **Changes** shows if a command can change files or Store records. A command with "No" only reads.

Two commands take no group:

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs` | Shows the install status of this folder and the next step. In a folder with no install, it starts the guided setup. In a terminal, it also looks for a newer version, at most once in 24 hours. | No, until you approve the setup. The time of the version check goes into the Store folder. |
| `make-docs --version` | Prints the version of the tool. | No |

## Setup commands

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs setup` | Installs Make Docs in this project. In an installed project, it syncs the project with your saved choices. It shows the plan first. | Yes |
| `make-docs setup system` | Sets up Codex, Claude Code, and GitHub Copilot CLI support on this computer, after your review. | Yes |
| `make-docs setup reconfigure` | Changes the saved choices of an installed project. | Yes |
| `make-docs setup skills` | Syncs, adopts, or removes the managed Skills. | Yes |
| `make-docs setup backup` | Copies the managed files of this project to `.make-docs/backup/<date>`. The source files stay. | Yes |
| `make-docs setup remove` | Removes the managed files of this project. Add `--backup` to make a backup first. | Yes |
| `make-docs setup store check` | Shows the Store file, its schema, and what a clean would remove. | No |
| `make-docs setup store check --installations` | Reports each unfinished installation as JSON, with the reason to keep its record. `--confirmations <file>` adds your evidence for deleted test projects. It removes no record and clears no block. See [Review unfinished installations](cli-lifecycle-managing-installations.md#review-unfinished-installations). | No |
| `make-docs setup store clean` | Backs up the Store, then removes only the records that are safe to remove. | Yes |

Options that you use often with `make-docs setup`:

- `--dry-run` shows the plan and changes nothing.
- `--yes` approves the plan with no question. A script or an agent needs it.
- `--target <dir>` selects a different project folder. Setup and `update` refuse a missing folder, an empty one, and a flag in its place, such as `--target --dry-run`. If the name of the folder starts with `-`, put `./` in front of it. `--skill-manifest`, `--selected-skills`, `--project-resources`, and `--generic-mcp-client` also refuse a flag as their value.
- `--codex-method`, `--claude-code-method`, and `--github-copilot-method` select how each agent tool connects. The value `none` connects no tool.
- Setup includes Codex and Claude Code in each run. It includes GitHub Copilot CLI only when you give `--github-copilot-method`.
- `make-docs setup system` with `--dry-run` or `--yes` asks no questions. It needs a method flag for Codex and for Claude Code, or the flags `--no-codex` and `--no-claude-code` to leave those tools as they are.

## Update and uninstall commands

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs update` | Updates this whole computer: each copy of the tool, the Store, and each safe project. It shows one plan and asks one question. Only a person in a terminal can approve it. | Yes, after your Yes |
| `make-docs update --dry-run` | Shows the plan only: each copy of the tool, the Store, and each project that the Store knows. It gives the next step for each project that needs you. | No |
| `make-docs update --json` | Prints the same plan as one JSON object, for a script. It asks nothing. | No |
| `make-docs uninstall` | Removes the `make-docs` tool from this computer. It asks first. It never changes project files. | Yes |

This is the behavior from version 2.2.2 on. From an older version, run `npx -y "@brucewaynedecoy/make-docs@latest" update`. Each form also checks the current folder, or the folder that you give with `--target <dir>`. It doesn't search your disk for other projects. `--yes` doesn't approve the update. Without a terminal, or when an agent starts it, the command shows only the plan.

A script can read the exit code:

| Exit code | Meaning |
| --- | --- |
| 0 | The update is done, the plan is complete with `--dry-run`, or nothing is left that an update can do. Some projects can still need you. |
| 1 | A step failed, or a person answered No. Or something stops the update now, also with `--dry-run`. Or the command couldn't make the plan. |
| 2 | Work is left, and a person must approve it in a terminal. |

With `--json`, each copy of the tool has its result, its reason, and its next step in `tools`. Each project has its `group`. A project in the group `needs-you` or `busy` also has a `reasonCode`:

| `reasonCode` | Meaning | Next step |
| --- | --- | --- |
| `agent-work` | An agent works in this project now. | Let it finish. |
| `setup-running` | Setup runs in this project, or Make Docs can't tell if it still runs. | Let it finish. |
| `unfinished-operation` | A setup, an update, or another change did not finish. | The `make-docs project state recover` or `make-docs project layout apply` command in `nextAction` |
| `dead-lock` | A setup or an update stopped and left its lock. | `make-docs setup store clean` |
| `foreign-claim` | The folder holds a different project than the Store lists. | `make-docs project release preview` |
| `no-record` | The Store has no full record of this project. | `make-docs setup` |
| `not-in-store` | The current folder has Make Docs files, and the Store doesn't list it. | `make-docs setup` |
| `before-version-2` | The install is from before version 2. | `make-docs setup` |
| `newer-project` | A newer Make Docs updated this project. | Update Make Docs to that version or a newer one. |
| `unreadable` | Make Docs can't read the folder or its record, or can't make a plan. | Check the access rights, or run `make-docs project state status`. |
| `edited` | The Make Docs part of a file isn't the text that Make Docs wrote. | `make-docs setup reconfigure` |
| `older-text-not-committed` | A file has older Make Docs text, and Git doesn't have the same text committed. | `make-docs setup reconfigure` |
| `unverified-record` | Make Docs can't prove who wrote a file. | `make-docs setup reconfigure` |
| `no-file-record` | A file is already there, and Make Docs has no record of it. | `make-docs setup reconfigure` |
| `missing-file` | A managed file is missing. | `make-docs setup reconfigure`. When the project config is missing, restore it from Git. |
| `conflict` | A file needs your choice, or it isn't UTF-8 text. | `make-docs setup reconfigure`, or save the file as UTF-8 text. |
| `resource-choice` | Make Docs doesn't know which local resource files you want. | `make-docs setup reconfigure` |
| `broken-markers` | The Make Docs markers in a file are broken. | Repair the markers, or restore the file from Git. |
| `hard-link` | A file has a second name in another place. | Copy the file, delete the old file, and give the copy the old name. |
| `unsafe-path` | A link or an unexpected file is in the place of a managed file, or the Store is inside the project. | Put a plain file there, or move the Store. |
| `skill-files` | A Skill file, link, or copy doesn't match its record. | `make-docs setup skills` |
| `pull-first` | The remote branch changed the same files, as last known, or Git can't tell. | `git pull` |
| `unfinished-merge` | A Git merge, rebase, cherry-pick, or revert isn't finished. | Finish it or stop it in Git. |
| `file-conflict` | A managed file is in a Git merge conflict. | Finish the merge in Git. |
| `linked-worktree` | The folder is a linked Git worktree. | Update the main folder, commit it, and merge that branch. |
| `git-unreadable` | Make Docs can't read the Git state, for example because of a split Git index. | The Git step in `nextAction` |

`store.blockers` is empty when the update can run. Each entry has a text, a next step, and one of these kinds:

| `kind` | Meaning |
| --- | --- |
| `agent-work` | The Store must change, and an agent holds work. |
| `setup-running` | A setup runs, can still run, or stopped with no result. This is a setup of one project or of the agent tools. |
| `tool-update` | Another update or removal of Make Docs runs, or the result of an earlier one isn't known. |
| `old-copy` | A copy that can't be updated would stop working after the Store change. |
| `hard-link` | A file of the Store has a second name in another place. |
| `change-fails` | The Store change does not work on a test copy. |

[Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#projects-that-need-you) explains each reason with its text on the screen.

`make-docs uninstall` keeps the Store unless you add `--remove-store`. To remove Make Docs from one project, use `make-docs setup remove`.

If you stay on version 2.1.2 on purpose, don't run `make-docs update`. See [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md).

## Project commands

### State and work

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs project state status` | Shows the install state of this project and the next safe step. | No |
| `make-docs project state recover` | Finishes or undoes one unfinished install operation. | Yes |
| `make-docs project list` | Lists each project that the Store knows. | No |
| `make-docs project checkpoint` | Does all that is due for the work of this project: it syncs the work files with the Store and lists the next ready work. | Yes |
| `make-docs project persona list` | Lists the Personas of this project. A Persona is an audience for your guides, such as `user`. | No |

### Folders and checkouts

A checkout is one folder that holds a copy of a project. Each pair below has a `preview` command that only reads, and an `apply` command that needs the review digest from the preview.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs project move preview` | Shows which saved checkout this moved folder can take over. | No |
| `make-docs project move apply` | Gives this folder the saved checkout ID of its old folder. | Yes |
| `make-docs project checkout preview` | Shows the new checkout ID that this folder would get. | No |
| `make-docs project checkout apply` | Saves this folder as a new checkout of its project. | Yes |
| `make-docs project release preview` | Shows if a different project now holds a folder that the Store has on record. 2.2.0 or later. | No |
| `make-docs project release apply` | Frees the folder path. It keeps all records and files. Only a person in a terminal can apply it. 2.2.0 or later. | Yes |

### Layout and support folders

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs project layout preview` | Shows where each file of an old layout would move. | No |
| `make-docs project layout prepare` | Saves a reviewed layout plan before any file moves. | Yes |
| `make-docs project layout apply` | Moves the files of one prepared plan, then checks them. | Yes |
| `make-docs project layout verify` | Checks a plan after you moved the files by hand. | Yes |
| `make-docs project surface ensure` | Makes one support folder (`archive`, `artifacts`, or `assets`) and its instruction files. | Yes |

### Document checks and repairs

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs project paths validate` | Checks the docs for unsafe paths and links. | No |
| `make-docs project paths repair` | Fixes unsafe paths and links. It shows the changes first. Add `--apply` to write them. | Yes |
| `make-docs project markdown validate` | Checks the Markdown style of the docs. | No |
| `make-docs project markdown repair` | Fixes the style findings that it can. Add `--apply` to write them. | Yes |
| `make-docs project relations list` | Lists how designs, plans, work backlogs, history records, and guides link to each other. | No |
| `make-docs project doctor check` | Checks project files for known problems and shows each fix with a review digest. | No |
| `make-docs project doctor fix` | Makes only the fixes that the review digest names. It makes a backup first. | Yes |

## Resource commands

A resource is a rule file or a template that Make Docs gives to agents. Each resource has an address that starts with `make-docs://`.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs resource list` | Lists the contracts, prompts, references, and templates that came with the tool. | No |
| `make-docs resource read <uri>` | Prints the copy of one resource that came with the tool. To read the copy of the project, open its file below `.make-docs/system/`. | No |
| `make-docs resource ensure <uri>` | Copies one resource into this project. | Yes |

## MCP command

MCP is the protocol that an agent tool uses to call Make Docs. Setup writes the command into the configuration of your agent tool, so the tool starts it for you.

| Command | What it does | Changes |
| --- | --- | --- |
| `make-docs mcp` | Serves all ready Make Docs tools to one agent. | Only through the tools that the agent calls |
| `make-docs mcp --profile <name>` | Serves a smaller set of tools. The profiles are `core`, `setup`, `workflow`, `quality`, `backlog`, `factory`, and `all`. | Same as above |

MCP gives agents most Make Docs operations, but not all. Some actions, such as `make-docs project release apply`, require a person in a terminal. Each MCP tool has the name of its command, with underscores. For example, `make-docs work item resolve` is the tool `work_item_resolve`. A tool that writes needs the input `allowWrite: true`. Some tools need one more approval by name, and the refusal names it.

Your agent tool starts `make-docs mcp`. The entry that setup writes also holds a connection ID and a key. A command that starts without them can list the tools, but each tool that needs the Store answers `store-denied`. See [Using MCP with Agents](cli-using-mcp-with-agents.md).

Six tools have no command: `setup_status`, `setup_plan`, `setup_manifest_read`, `setup_config_read`, `setup_compatibility_check`, and `mcp_domains_list`. They only read.

## Examples

### See the plan before setup changes a project

```bash
make-docs setup --dry-run
```

In a terminal, setup asks for your choices, shows the plan, and changes nothing. A script that sets up a new project must also give one method flag for Codex and for Claude Code. GitHub Copilot CLI is part of a run only when you name it:

```bash
make-docs setup --dry-run --codex-method none --claude-code-method none --github-copilot-method none
```

### Check a project and the Store

```bash
make-docs project state status
make-docs setup store check
```

The first command says "Make Docs installation state is ready." when all is well, and ends with a `Next:` line. The second command names the Store file and its schema, such as `schema 11`.

### Check the docs for bad paths and links

```bash
make-docs project paths validate
make-docs project paths repair --dry-run
```

The first command reports each finding. A result with `"valid": true` has no finding. The second command shows the repairs and writes nothing.

### Read a rule file

```bash
make-docs resource list --type template
make-docs resource read make-docs://system/reference/lifecycle.md
```

The first command prints a table of the templates. The second prints the copy of the file that came with the tool.

## Common errors

| Message or code | Meaning | What to do |
| --- | --- | --- |
| "This computer has no Make Docs Store." (`store-unavailable`) | Setup did not run on this computer yet. | Run `make-docs setup` in the project. |
| `store-unavailable`, `store-unsafe`, or `store-denied` with other text | Make Docs can't use the Store safely. Only that one command stopped. | Run `make-docs project state status` and do its `Next:` step. |
| `upgrade-required` | The project files come from an older version. | Run the recovery command that the message prints. See [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md). |
| "Codex is included but has no explicit method." | A run that asks no questions had no method flag for an agent tool. Such a run is a script, a run with `--yes`, or `make-docs setup system --dry-run`. | Add the method flag of the tool that the message names. With `make-docs setup system`, `--no-codex` or `--no-claude-code` leaves that tool as it is. |
| "Unknown make-docs MCP profile" | The profile name is wrong. | Use one of the profiles in the [MCP command](#mcp-command) table. |
| "Invalid input … review: Invalid string" | The `--review` value is not a digest from a preview or a check. | Run the `preview` or `check` command again and copy its review digest. |
| "Operation does not belong to this checkout." | The operation ID for `project state recover` is not from this folder. | Run `make-docs project state status` and use the exact command that it prints. |

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
- [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md)
- [Managing Projects and Resources](cli-managing-projects-and-resources.md)
- [Using MCP with Agents](cli-using-mcp-with-agents.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
- Other references: [work and backlog](cli-reference-work-and-backlog.md), [lifecycle and decisions](cli-reference-lifecycle-and-decisions.md), [factory and checks](cli-reference-factory-and-checks.md)
