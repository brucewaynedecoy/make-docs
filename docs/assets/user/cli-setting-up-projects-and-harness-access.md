---
title: Setting Up Projects and Harness Access
kind: guide
path: cli
persona: user
status: draft
order: 15
tags:
  - setup
  - harnesses
  - access
  - recovery
  - git-hooks
applies-to:
  - cli
  - docs
  - skills
related:
  - "getting-started-installing-make-docs.md"
  - "cli-using-mcp-with-agents.md"
  - "cli-lifecycle-managing-installations.md"
  - "cli-managing-projects-and-resources.md"
  - "skills-installing-and-managing-skills.md"
---

# Setting Up Projects and Harness Access

## Overview

Use this guide to set up a project, to choose how each agent tool connects to Make Docs, and to turn on the hooks that keep your work records current.

A harness is an agent tool, such as Codex, Claude Code, or GitHub Copilot CLI. This guide calls it an agent tool.

Setup can change two places:

- **This computer**: the settings files of your agent tools, in your home folder.
- **This project**: the instruction files, Skills, choices, and document folders of one project.

Setup shows one plan with both groups. Each group has its own approval. Your approval for the project never approves a change to the computer.

## Setup commands

| Command | Use it to |
| --- | --- |
| `make-docs setup` | Set up a project. It also reviews the support that this computer needs. |
| `make-docs setup system` | Review and change only this computer. It changes no project file. |
| `make-docs setup reconfigure` | Change the saved choices of a project. |
| `make-docs setup skills` | Add or remove the optional Skills. |

Add `--target <dir>` when the project is not the current folder. Add `--dry-run` to see the plan and change nothing.

In a terminal, setup asks for the method of Codex and of Claude Code. A run that asks no questions needs that answer as flags. Such a run is `make-docs setup system` with `--dry-run` or `--yes`, or a script that sets up a new project. See [Choose how each agent tool connects](#choose-how-each-agent-tool-connects).

A new project always gets the four document areas: designs, plans, PRD, and work.

## Set up a project

1. In the project folder, see the plan:

   ```bash
   make-docs setup --dry-run
   ```

   In a terminal, the dry run asks for your choices first. Then it shows the plan and changes nothing.

2. Run setup:

   ```bash
   make-docs setup
   ```

3. In the group **This computer**, read each settings file, the method for each agent tool, and what the method lets the agent do. Approve the group or skip it.

4. In the group **This project**, read each file, Skill, and document area. Approve the group or skip it.

5. Setup changes the computer first and checks it. Then it changes the project.

6. Check the result:

   ```bash
   make-docs project state status
   ```

   You see "Make Docs installation state is ready."

If you skip one agent tool, its saved choice stays as it is. A skip doesn't turn the tool off.

A script can't answer questions. It must add `--yes` and one method flag for Codex and for Claude Code. GitHub Copilot CLI is part of a run only when you name it:

```bash
make-docs setup --yes --codex-method none --claude-code-method none --github-copilot-method none
```

## Choose how each agent tool connects

Setup can show an agent tool as found on this computer. That is only a hint. You choose the method for each tool.

| Method | Agent tools | What it does |
| --- | --- | --- |
| `none` | All | Makes no connection. The agent can still read the rule files of the project and use the Skills. |
| `mcp` | Codex, Claude Code, GitHub Copilot CLI | Connects the agent to the Make Docs tools. This is the method for work that reads or writes the Store. |
| `command-rules` | Codex | Lets Codex run a small, fixed set of Make Docs commands without a question. |
| `permission-rules` | Claude Code | Not available now. Setup reports it as blocked. Use `mcp` for Claude Code. |

The flags are `--codex-method`, `--claude-code-method`, and `--github-copilot-method`. To leave one tool out of a run, use `--no-codex`, `--no-claude-code`, or `--no-github-copilot`. The two commands treat these flags differently:

- With `make-docs setup system`, a tool that you leave out keeps its entry on this computer. The value `none` removes that entry.
- With `make-docs setup` in a project, a `--no-` flag also leaves out the instruction files of that tool. To keep the instruction files and make no connection, use the value `none`.

Setup includes Codex and Claude Code in each run. It includes GitHub Copilot CLI only when you give `--github-copilot-method`. In a project that is set up already, turn Copilot on with `make-docs setup reconfigure --github-copilot-method mcp`.

The Store is the folder on your computer where Make Docs keeps its records. The steps to connect each tool, the tool profiles, and the fixes for access problems are in [Using MCP with Agents](cli-using-mcp-with-agents.md).

These commands need no connection and no Store:

```bash
make-docs resource list
make-docs resource read <resource-uri>
```

### Limits of a project

Your choice for this computer sets the most that an agent tool can do. A project can allow the same, allow less, or turn the tool off for that project. A project can never allow more than the computer allows.

## Use a project on another computer

A project that you clone on a second computer has its project ID in `.make-docs/config.yaml`. The Store of that computer has no record of it yet. Adopt it.

1. Check the state:

   ```bash
   make-docs project state status
   ```

   You see `State: portable-unregistered`, and the `Next:` line names `make-docs setup --adopt`.

2. See the plan, then apply it:

   ```bash
   make-docs setup --adopt --dry-run
   make-docs setup --adopt --yes
   ```

Adoption keeps the project ID. It registers this folder in the Store of this computer. It keeps each instruction file and rule file that you changed as yours.

Three more facts:

- If this computer has no Store yet, adoption stops and changes nothing. The message says that there is no Make Docs Store on this computer, and it names the next step: run a plain `make-docs setup` in the clone. That setup makes the Store and keeps the project ID.
- A plain `make-docs setup` in such a folder stops before it writes. In a terminal, it lets you choose between adoption, a normal setup, and cancel.
- Adoption keeps changed files by default. To replace one, review it individually during interactive adoption.

For a second copy on the same computer, or a folder that you moved, see [Managing Projects and Resources](cli-managing-projects-and-resources.md).

## Git hooks

Make Docs can install three Git hooks in one project: `post-commit`, `post-merge`, and `post-rewrite`. After each of these Git actions, the hook runs `make-docs project checkpoint --event commit`. The checkpoint reads the changed files below `docs/work/` into the work store. It writes no project file.

The hooks are off until you select them:

| Way | What it does |
| --- | --- |
| `make-docs setup --git-hooks` | Installs the hooks in this project. |
| `make-docs setup` in a terminal | Shows the hook review and asks, when hooks are available. "No" is selected first. |
| The preference for new projects | Installs the hooks in each new project. It is off until you turn it on. |

Use `--no-git-hooks` to install none in one run.

Before setup writes a hook file, it shows the three hook paths, what it does with each file, and the exact text that it adds. Setup adds one marked block to a hook file and keeps all other text of that file. Setup refuses when a different tool owns the hooks, such as with a `core.hooksPath` setting, and it says why.

A hook runs in the background and prints nothing. It never fails or blocks a Git action. To see what happened, run `make-docs work status`.

Some Git actions run no hook, such as a branch change or `git reset --hard`. When work files wait for the work store, the next Make Docs command prints this line:

```text
Work files wait for sync. Run: make-docs project checkpoint
```

### The preference for new projects

```bash
make-docs setup system --git-hooks-for-new-projects yes
```

Run it in a terminal. Setup first asks for the method of Codex and of Claude Code. Keep the value that is selected. In a script, add `--no-codex --no-claude-code --yes`.

Use `no` to turn it off. The preference installs no hook by itself and removes none. An older project gets the hooks only with `make-docs setup --git-hooks`, or with "Yes" in a setup of that project.

### Change and remove the hooks

Don't edit a Make Docs block. Setup keeps a block that you changed and says so. Only `make-docs setup --git-hooks` replaces such a block. It first saves the old text below `.make-docs/backup/`.

`make-docs setup remove` takes out each block that is unchanged. It deletes a hook file only when Make Docs made the file and the file holds nothing else.

## Hooks of an agent tool

Codex and Claude Code can each run the checkpoint when a session starts and when a turn ends. This keeps the work store current while an agent works. The hook is off until you ask for it:

```bash
make-docs setup system --codex-hook checkpoint
make-docs setup system --claude-code-hook checkpoint
```

GitHub Copilot CLI has a reminder hook. It doesn't run the checkpoint:

```bash
make-docs setup system --github-copilot-hook checkpoint
```

Run each command in a terminal. Setup first asks for the method of Codex and of Claude Code. Keep the value that is selected.

Use the value `none` to remove the hook that Make Docs installed. Setup refuses these hooks on Windows.

The hook of GitHub Copilot CLI is a preview. It works in this way:

- Make Docs writes one file of its own, `.copilot/hooks/make-docs-checkpoint.json`, in your home folder. The value `none` deletes that file.
- After the agent edits a file or runs a shell command, the hook checks if work files wait for sync. If they do, it gives the agent one line that names `make-docs project checkpoint`. The hook doesn't run the checkpoint itself.

## If setup stops before it finishes

Run the same setup command again. Make Docs first settles the change that did not finish, and says in one line what it did.

- If the computer part finished and the project part failed, run `make-docs setup --target <project folder>` again. The computer part stays. Setup continues the project part and doesn't repeat a finished change.
- If `make-docs setup system` stopped, run it again with the same method. A different method, or `none`, takes the unfinished entry out again.
- A dry run settles nothing.

Make Docs changes an entry in a settings file only when its records prove that Make Docs wrote that exact entry. An entry that you or a different program wrote, or an entry that changed, stays blocked. Do the exact action that the result names. Don't replace the file only to clear the block.

## If it fails

| Result or message | Meaning | What to do |
| --- | --- | --- |
| `skipped` or `none` | No connection was selected. | Nothing. The agent can still use the instruction files, the Skills, and `make-docs resource read`. |
| `blocked` | Make Docs can't prove that it may change that entry. | Do the exact action in the result. Keep the file until you know who owns the entry. |
| `drifted` | An entry that Make Docs wrote differs from the reviewed value. | Review the repair. Apply it only if the old and the new values are correct. |
| "Codex is included but has no explicit method." | A run that asks no questions had no method flag for an agent tool. Such a run is a script, a run with `--yes`, or `make-docs setup system --dry-run`. | Add the method flag of the tool that the message names. With `make-docs setup system`, `--no-codex` or `--no-claude-code` leaves that tool as it is. |
| `upgrade-required` | The project files come from an older version. | Run the recovery command that the message prints, and review its plan. See [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md). |
| A file that needs an ownership choice | You changed a file that Make Docs manages. | Review the difference. Keep your file with `--conflicts keep`, unless you want the new text. |
| "Installation ownership needs review." | The Store knows this project at a different folder. | See [Managing Projects and Resources](cli-managing-projects-and-resources.md). |
| A Git hook seems to do nothing | A hook prints nothing. It also does nothing when setup did not run in this folder. | Run `make-docs work status`. Run `make-docs project checkpoint` to sync now. |

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Using MCP with Agents](cli-using-mcp-with-agents.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
- [Managing Projects and Resources](cli-managing-projects-and-resources.md)
- [Installing and Managing Skills](skills-installing-and-managing-skills.md)
- [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md)
