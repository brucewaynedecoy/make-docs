---
title: Troubleshooting Common Errors
kind: guide
path: troubleshooting
persona: user
status: draft
order: 10
tags:
  - troubleshooting
  - errors
  - cli
applies-to:
  - cli
  - work
  - skills
related:
  - "getting-started-installing-make-docs.md"
  - "cli-upgrade-upgrading-make-docs.md"
  - "cli-using-mcp-with-agents.md"
  - "cli-managing-projects-and-resources.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "workflows-running-the-factory.md"
---

# Troubleshooting Common Errors

## Overview

Find the code or the message that you see in the tables below. Each row tells you what it means, the next command to run, and the guide that has the full steps.

Three things are true for almost all Make Docs errors:

- A command that stops changes nothing, unless the message says a different thing.
- Many messages end with a `Next:` line. Do that step first.
- When you can't tell what is wrong, run `make-docs project state status` in the project folder. It names the next safe step.

## Install and setup

| Code or message | Meaning | Next command | Guide |
| --- | --- | --- | --- |
| "Codex is included but has no explicit method." | Setup asked no questions, and an agent tool has no method flag. The message names the tool. This occurs in a script, with `--yes`, and with `make-docs setup system --dry-run`. | Run setup again with the method flag of that tool, such as `--codex-method mcp`. With `make-docs setup system`, `--no-codex` or `--no-claude-code` leaves that tool as it is. | [Installing Make Docs](getting-started-installing-make-docs.md) |
| "Machine setup was not approved. No system or project files were changed." | You answered **No** to the first question of setup. | `make-docs setup` | [Installing Make Docs](getting-started-installing-make-docs.md) |
| `upgrade-required` | The project files differ from this version of Make Docs. | `make-docs update`, or the command for this one project that the message prints. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md) |
| "The Store uses a newer schema." | This computer runs an older version, and a newer version already upgraded the Store. | `npx -y "@brucewaynedecoy/make-docs@latest" update` | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md) |
| "The Store uses supported legacy schema 9." (or 10) | This computer runs the new version, and the Store isn't upgraded yet. | `make-docs update` | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md) |
| "this file has the new text, but this computer's record is older" | The files came with `git pull` from another computer. Nobody edited them. | `make-docs update` | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md) |
| "Setup stopped. No later step ran." | You pressed Ctrl+C or Escape. The text says what changed. | The command that the last line names | [Installing Make Docs](getting-started-installing-make-docs.md) |
| "`--target` needs a folder after it." | The folder is missing or empty, or another flag is in its place. Nothing changed. | Run the command again with a folder after `--target`. | [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md) |
| Setup is `blocked` and names files | You changed files that Make Docs manages, and a script can't answer the review. | Run `make-docs setup` in a terminal, or add `--conflicts keep`. | [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md) |
| "Installation ownership needs review." | The Store knows this project, but not at this folder. You moved or copied the folder. | Do the `Next:` step that the message prints. | [Managing Projects and Resources](cli-managing-projects-and-resources.md) |

## Update of the whole computer

`make-docs update` gives each reason in one sentence, with one next step. This table has the reasons that are hard to understand. [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#if-the-update-stops) lists all of them.

| Message | Meaning | Next step | Guide |
| --- | --- | --- | --- |
| "Make Docs cannot update this computer now. Nothing changed." or "Make Docs cannot change the Store now. Nothing changed." | Something else works with the Store or with a copy of the tool, or an earlier step did not finish. The lines below the message name it. | Do the step on the screen. Then run the update again. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#stops-before-the-question) |
| "A setup of the agent tools stopped, and it has no saved result." | An earlier setup of this computer ended in the middle. Nothing can change before it is finished. | Run the command on the screen: `make-docs setup system`, or `make-docs setup` in a project folder. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#stops-before-the-question) |
| "A setup of the agent tools runs now." | Setup is open in another terminal. | Let that setup finish. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#stops-before-the-question) |
| "A setup or an update did not finish in this project." | A change of this project ended in the middle. | Run the `make-docs project state recover` command on the screen. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#the-setup-or-the-record-of-the-project) |
| "… has a second name in another place (a hard link)." | One file has two names on this disk. A change here would also change the other one. | Copy the file to a new name, delete the old file, and give the copy the old name. For a file of the Store, close your agent apps first. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#the-files-of-the-project) |
| "… Skill files do not match their record" | A Skill file was changed, or a Skill link or copy leads to another place. | Move your own version away when the screen says so. Then run `make-docs setup skills`. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#the-files-of-the-project) |
| "It has a split Git index." | Git stores its file list in two parts. Make Docs can't read it without a change, so it doesn't read it. | In that folder, run `git config core.splitIndex false`, and then `git update-index --no-split-index`. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#the-git-state-of-the-project) |
| "Make Docs cannot read the Git state of this folder" | Git is missing or too old, or it can't open this repository. | Do the Git step on the screen. In most cases, `git status` shows the reason. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#the-git-state-of-the-project) |
| "Its files say …, and the copy says …" | The package and the program of one copy of the tool have different versions. Make Docs did not touch that copy. | Run the install command on the screen. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#copies-of-the-tool-that-need-you) |
| "The command file of this copy starts another program" | Another program has the name `make-docs` in the folder of that copy. | Move the file that the screen names to another place. | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md#copies-of-the-tool-that-need-you) |

## Old command names

| Code or message | Meaning | Next command | Guide |
| --- | --- | --- | --- |
| A line that says a command "is now" a different command | You used an old command name. The command still ran. The old name stops in 2.3.0. | Use the new name that the line prints. | [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md) |
| `command-renamed` | You used an old command name in 2.3.0 or later. The command did not run. | Run the new command that the message names. | [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md) |
| "… is no longer a command group." | You used the old `run` group. Its commands moved to the `work`, `backlog`, `lifecycle`, and `check` groups. | `make-docs --help` | [Work and Backlog Reference](cli-reference-work-and-backlog.md) |
| "The `skills` command was removed." | Skills are now part of setup. | `make-docs setup skills` | [Installing and Managing Skills](skills-installing-and-managing-skills.md) |

## The Store and agent access

The Store is the folder on your computer where Make Docs keeps its records. A `store-` code stops only the one command. Work that needs no Store, such as writing a document, can continue.

| Code or message | Meaning | Next command | Guide |
| --- | --- | --- | --- |
| `store-unavailable`, "This computer has no Make Docs Store." | Setup did not run on this computer. | `make-docs setup` in the project folder | [Installing Make Docs](getting-started-installing-make-docs.md) |
| `store-unavailable`, "This checkout is not bound to the Store" | The Store exists, but setup did not run in this project folder. | `make-docs setup` in the project folder | [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md) |
| `store-not-configured` | An agent called a Make Docs tool, but the project gives no permission for this connection. | `make-docs setup`, and select the agent tool | [Using MCP with Agents](cli-using-mcp-with-agents.md) |
| `store-denied` | The computer or the project doesn't allow this call, or the entry of the agent tool lost its connection ID and key. | `make-docs setup`, and review the access | [Using MCP with Agents](cli-using-mcp-with-agents.md) |
| `store-unsafe` | Make Docs can't use the Store safely. | `make-docs project state status` | [Using MCP with Agents](cli-using-mcp-with-agents.md) |
| The agent has no Make Docs tools | The agent tool did not read its settings again, or the entry is missing. | Start the agent tool again. Then run `make-docs setup system --codex-method mcp --claude-code-method mcp --dry-run` and read the state of each tool. | [Using MCP with Agents](cli-using-mcp-with-agents.md) |

## Work and evidence

| Code or message | Meaning | Next command | Guide |
| --- | --- | --- | --- |
| `version-conflict`, "The unit changed since you read it." | Your `--expected-version` is old. | For a task: `make-docs work next --level task --json`. For another kind of unit, use its `--level`. Then use the new `"revision"`. | [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md) |
| "Not claimed: … The unit has a live claim." | Another worker holds the unit. | `make-docs work next`, and select other work | [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md) |
| `unit-closed` | The unit is already closed. | `make-docs work next` | [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md) |
| "Work files wait for sync." | A file in `docs/work/` changed, and the work store doesn't have the change yet. | `make-docs project checkpoint` | [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md) |
| `open-findings` | A finding of this phase is still open. | Fix the defect. Then run the `--resolve` command that the message prints. | [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md) |
| `checkpoint-id-conflict` | The checkpoint ID already holds different values. | Run the command again with a new `--checkpoint-id`. | [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md) |
| A `check` command exits with 1 | The check found a problem in your files. The tool didn't fail. | Read each finding, and fix the file that it names. | [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md) |

## Decisions and the factory

| Code or message | Meaning | Next command | Guide |
| --- | --- | --- | --- |
| `not-delegated` | The agent tried to log a kind of choice that you did not give to it. | Answer the question that the agent asks. | [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md) |
| `scope-ended` or `scope-revoked` | The decision scope is closed. | Ask the agent to start a new scope. | [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md) |
| `project-missing` | A factory command that writes had no project. | Add `--target-root .` or `--project <name>`. | [Running the Factory](workflows-running-the-factory.md) |
| `record-not-found`, "… has no saved setup for a workflow named …" | The name is wrong, or the workflow is in the shared settings but has no saved setup on this computer. Other messages with this code print their own next step. | `make-docs factory workflow list` | [Running the Factory](workflows-running-the-factory.md) |
| `grant-missing` | No permission covers the action that the factory needs. | Answer the question that the foreman sends you. | [Running the Factory](workflows-running-the-factory.md) |
| `round-limit-reached` | One issue reached its limit of corrections. Other issues continue. | Tell the foreman what to do with that issue. | [Running the Factory](workflows-running-the-factory.md) |
| A workflow is `drifted` | A tool or a setting changed after setup, so the workflow takes no new work. | `make-docs factory status`, and do its `Next:` step | [Running the Factory](workflows-running-the-factory.md) |

## If your error is not here

1. Read the whole message. Look for a `Next:` line or a command in the text.
2. Run the command again with `--help` to see its options.
3. Run `make-docs project state status` in the project folder.
4. Look in the "If it fails" section of the guide for your task. [Installing Make Docs](getting-started-installing-make-docs.md) lists each guide.

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md)
- [Using MCP with Agents](cli-using-mcp-with-agents.md)
- [Managing Projects and Resources](cli-managing-projects-and-resources.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Running the Factory](workflows-running-the-factory.md)
