---
title: Installing Make Docs
kind: guide
path: getting-started
persona: user
status: draft
order: 10
tags:
  - installation
  - setup
  - onboarding
  - cli
applies-to:
  - cli
  - docs
related:
  - "cli-upgrade-upgrading-make-docs.md"
  - "cli-setting-up-projects-and-harness-access.md"
  - "cli-lifecycle-managing-installations.md"
  - "skills-installing-and-managing-skills.md"
  - "workflows-how-make-docs-stages-fit-together.md"
  - "concepts-wave-revision-phase-coordinates.md"
---

# Installing Make Docs

## Overview

This is the start page for Make Docs. Use it to install the tool and set up your first project. If you want to do something else, find your task in the list below.

## Find your task

| You want to | Read |
| --- | --- |
| Install Make Docs and set up a project | This page |
| Take one small idea to a finished task | [Your First Project](getting-started-your-first-project.md) |
| Understand designs, plans, PRDs, and backlogs | [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md) |
| Upgrade, or stay on version 2.1.2 | [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md) |
| Connect an agent tool | [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md) and [Using MCP with Agents](cli-using-mcp-with-agents.md) |
| Sync, change, back up, or remove an install | [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md) |
| Move a project folder or add a checkout | [Managing Projects and Resources](cli-managing-projects-and-resources.md) |
| Find, claim, and close work | [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md) |
| Record evidence and check results | [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md) |
| Choose how often an agent asks you | [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md) |
| Run the factory | [Running the Factory](workflows-running-the-factory.md) |
| Use Skills | [Installing and Managing Skills](skills-installing-and-managing-skills.md) |
| Make documents from code that already exists | [Decomposing an Existing Codebase](skills-decomposing-an-existing-codebase.md) |
| Read a coordinate such as `W1 R0 P2` | [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md) |
| Look up a command | The references for [setup, projects, and MCP](cli-reference-setup-projects-and-mcp.md), [work and backlog](cli-reference-work-and-backlog.md), [lifecycle and decisions](cli-reference-lifecycle-and-decisions.md), and [factory and checks](cli-reference-factory-and-checks.md) |
| Fix an error | [Troubleshooting Common Errors](troubleshooting-common-errors.md) |

## Before you begin

You need:

| Requirement | Why |
| --- | --- |
| Node.js 24 or newer | Make Docs runs on it. |
| npm | npm installs the tool. It comes with Node.js. |
| A project folder | Setup writes the project files there. |

If you already use Make Docs, don't install again. Run `npx -y "@brucewaynedecoy/make-docs@latest" update` in a terminal. It upgrades the tool, the Store, and your projects. If another computer uses the same Store, first read [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md). The newest version changes the Store, and versions before 2.2.0 can't open it after that.

## Install the tool

Run:

```bash
npm install -g "@brucewaynedecoy/make-docs"
```

Check that it works. This command prints the version:

```bash
make-docs --version
```

You can also run Make Docs with no install. Put `npx "@brucewaynedecoy/make-docs@latest"` in place of `make-docs` in each command on this page:

```bash
npx "@brucewaynedecoy/make-docs@latest" setup --dry-run
```

## Set up your first project

### Step 1: look at the plan

Go to your project folder and run:

```bash
make-docs setup --dry-run
```

Setup asks the questions in Step 2 and shows its plan. It ends with "Dry run complete." It changes nothing.

### Step 2: run setup

```bash
make-docs setup
```

Setup asks these questions. To take the usual answer, press Enter. To stop at any question, press Ctrl+C. Setup then says what changed and what didn't.

| Question | Usual answer | What it means |
| --- | --- | --- |
| Which agent platforms will you use? | Claude Code and Codex | Setup writes an instruction file for each one: `CLAUDE.md` for Claude Code and `AGENTS.md` for Codex. You can also select GitHub Copilot CLI. |
| Install the Make Docs git hooks automatically in each new project on this computer? | No | A git hook keeps the work records in sync after each commit. You can add the hooks later. |
| Connection method, one question for each platform | None | `mcp` lets the agent tool call Make Docs through MCP. None changes no file of the agent tool. You can connect later. |
| Install optional Skills? | No | A Skill gives an agent the steps for one kind of task. You can add Skills later. |
| Which system resources should also be copied into this project? | None | Agents can read the rules and templates from the installed tool. A copy in the project is optional. |

### Step 3: review and approve

Setup then shows two groups:

- **This computer** shows the changes to your computer, such as the Store and the files of an agent tool.
- **This project** shows each file that setup creates in the project.

Setup asks one question for each group:

1. "Apply the reviewed changes to this computer?" The usual answer here is **No**, so select **Yes** to continue.
2. "Install make-docs with this plan?" Select **Yes**.

Setup changes the computer first and then the project. If you answer **No** to the first question, setup changes nothing.

Last, if Git hooks are available, setup asks "Install these three Make Docs git hooks for this project?" Either answer is fine. Otherwise, setup prints a line that starts with "Git hooks: not offered" and explains why it skipped them. To add the hooks later, run `make-docs setup --git-hooks`.

### What you see

Setup ends with a line like this:

```text
Installed make-docs 2.2.0 into <your project folder>.
```

Your project now has these files:

```text
.make-docs/
  config.yaml          # Project name, ID, and settings
  system/              # Agent instructions
docs/
  designs/             # Design decisions
  plans/               # Plans
  prd/                 # Current product requirements
  work/                # Work backlogs
AGENTS.md              # Instructions for Codex
CLAUDE.md              # Instructions for Claude Code
```

Don't change the `projectId` line in `.make-docs/config.yaml`. Make Docs uses it to find the records of this project.

### Check the install

```bash
make-docs project state status
```

The first line says "Make Docs installation state is ready."

If you run `make-docs` with no command in this project, it shows the install status and changes nothing.

## Set up without questions

A script or an agent can't answer questions. Give setup `--yes` and one method flag for Codex and for Claude Code. GitHub Copilot CLI is part of a run only when you name it. This example connects no agent tool:

```bash
make-docs setup --yes --codex-method none --claude-code-method none --github-copilot-method none
```

To review the plan first, use `--dry-run` in place of `--yes`. In this mode, setup prints its result as JSON.

More examples:

```bash
# Connect Codex through MCP, and leave the other two tools out of the project
make-docs setup --yes --codex-method mcp --no-claude-code --no-github-copilot

# Also install one Skill
make-docs setup --yes --codex-method none --claude-code-method none --selected-skills decompose-codebase

# Also copy all system resources into the project
make-docs setup --yes --codex-method none --claude-code-method none --project-resources all
```

Run `make-docs setup --help` for the full list of flags.

## If something fails

| What you see | What to do |
| --- | --- |
| "Codex is included but has no explicit method." | You ran setup with no terminal. Add a method flag for each agent tool, as in [Set up without questions](#set-up-without-questions). |
| "Machine setup was not approved. No system or project files were changed." | You answered **No** to the first approval question. Run `make-docs setup` again and select **Yes**. |
| A message about a Store schema or a Store migration | Read [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md). |
| Setup stopped partway | Run `make-docs project state status`. It names the next safe step. |
| A file that you edited is in the plan | Setup keeps your edits and asks you what to do. Read [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md). |

## What to do next

- Try the tool on one small idea: [Your First Project](getting-started-your-first-project.md).
- Learn how the documents fit together: [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md).
- Connect your agent tool: [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md).
- Add Skills: [Installing and Managing Skills](skills-installing-and-managing-skills.md).
- Sync or change the install later: [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md).
