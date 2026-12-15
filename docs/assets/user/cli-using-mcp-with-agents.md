---
title: Using MCP with Agents
kind: guide
path: cli
persona: user
status: draft
order: 20
tags:
  - mcp
  - agents
  - access
  - profiles
applies-to:
  - cli
  - mcp
related:
  - "cli-setting-up-projects-and-harness-access.md"
  - "cli-reference-setup-projects-and-mcp.md"
  - "cli-managing-projects-and-resources.md"
  - "cli-lifecycle-managing-installations.md"
---

# Using MCP with Agents

## Overview

MCP is the protocol that an agent tool uses to call Make Docs. With an MCP connection, your agent can find work, record evidence, check documents, and do most other Make Docs operations for you.

Use this guide to connect an agent tool, to choose which tools the agent sees, and to fix an agent that can't use Make Docs.

An agent with no MCP connection can still read the rule files of your project and work on your documents. It can't read or write the Store, which is the folder on your computer where Make Docs keeps its records.

## Before you begin

You need:

- Make Docs installed on this computer. See [Installing Make Docs](getting-started-installing-make-docs.md).
- A project where `make-docs setup` ran.
- An agent tool that supports MCP. Make Docs can write the connection for Codex, Claude Code, and GitHub Copilot CLI. For any other tool, you copy the connection yourself.

## Connect Codex, Claude Code, or GitHub Copilot CLI

Setup makes the connection in two steps. The first step is for this computer. The second step is for each project.

1. See what setup would change on this computer:

   ```bash
   make-docs setup system --codex-method mcp --claude-code-method mcp --github-copilot-method mcp --dry-run
   ```

   The plan names each agent tool, the settings file that it would change, and what the connection lets the agent do. Nothing changes.

   A dry run asks no questions, so it needs an answer for each agent tool. For a tool that you don't use, replace its flag: use `--no-codex` for Codex and `--no-claude-code` for Claude Code, and remove the flag of GitHub Copilot CLI.

2. Run the setup for this computer:

   ```bash
   make-docs setup system
   ```

   Setup asks for the method of Codex and of Claude Code. Select `mcp` for each one that you use. Then setup shows the plan again and asks before it writes.

   Setup doesn't ask about GitHub Copilot CLI. To connect Copilot, name it in the command:

   ```bash
   make-docs setup system --github-copilot-method mcp
   ```

   A script can't answer questions. It names each method and adds `--yes`:

   ```bash
   make-docs setup system --codex-method mcp --claude-code-method mcp --github-copilot-method none --yes
   ```

3. In each project that the agent can use, run:

   ```bash
   make-docs setup
   ```

   Select the same method for the project. This step allows the connection for this one project.

   For GitHub Copilot CLI, add `--github-copilot-method mcp` to this command. In a project that is set up already, run this command:

   ```bash
   make-docs setup reconfigure --github-copilot-method mcp
   ```

4. Start the agent tool again, so it reads its new settings.

5. Ask the agent: "Show the Make Docs state of this project." The agent calls the tool `project_state_status` and reports that the installation state is ready.

Setup writes one entry with the name `make-docs` into the settings file of the agent tool. The entry starts the command `make-docs mcp` and holds a connection key. The key is a secret. Setup never prints it in a plan.

For GitHub Copilot CLI, the settings file is `.copilot/mcp-config.json` in your home folder. Your account or your organization can block an MCP server in Copilot. If Copilot lists the entry but reports a policy block, ask the owner of that policy.

## Connect a different MCP client

1. Ask Make Docs for a connection. Give the client a short label of your choice:

   ```bash
   make-docs setup system --generic-mcp-client my-editor
   ```

   Setup also asks for the method of Codex and of Claude Code. Keep the value that is selected. Then Make Docs prints one configuration object. It changes no file of the client.

2. Copy the object into the MCP server settings of the client. The object holds the connection key, so keep it out of Git and out of chat.

3. In each project that the client can use, run:

   ```bash
   make-docs setup --generic-mcp-client my-editor
   ```

4. Start the client again.

To remove the connection later, run `make-docs setup system --generic-mcp-client my-editor --generic-mcp-action remove`, and delete the entry from the settings of the client.

## Choose MCP tools for a task

A profile is a named set of tools. With no profile, the agent gets every ready tool. A smaller set gives the agent less text to read.

| Profile | Tools for |
| --- | --- |
| `core` | The install state, settings, and the common rule files. |
| `setup` | Install plans, repair, compatibility, and layout. |
| `workflow` | Lifecycle runs, project context, and work evidence. |
| `quality` | Checks of requirements, performance evidence, and user tests. |
| `backlog` | Backlog snapshots, the review notes, and the work queue. |
| `factory` | Factory setup, workflows, proofs, assignments, and status. |
| `all` | Every ready tool. This is the default. |

To use a profile, change only the `args` list of the `make-docs` entry in the settings of your agent tool. In a JSON settings file, the new line is:

```json
"args": ["mcp", "--profile", "backlog"]
```

Keep the `command` and the `env` of the entry as they are. The `env` holds `MAKE_DOCS_MCP_CONNECTION_ID` and `MAKE_DOCS_MCP_CONNECTION_KEY`. An entry that lacks them can list the tools, but each tool that needs the Store answers `store-denied`.

Six facts about profiles:

- A profile changes only which tools and resources the agent sees. It gives no access to the Store or to a project.
- A new entry from setup always has all tools. You add a profile by hand.
- After you add a profile, setup continues to report that entry as `current`. Setup keeps your profile, also when it writes the entry again for a new path of Make Docs or for a new key.
- For this, the `args` must be exactly `"mcp"`, `"--profile"`, and one profile name from the table. The `command` must be as setup wrote it, and the connection key must be valid for this Store and for this agent tool. After any other change of the `command` or the `args`, setup reports the entry as `blocked` and leaves it as it is. The message prints the full command that lets setup replace the entry. Run it as printed. For example, for GitHub Copilot: `make-docs setup system --no-codex --no-claude-code --github-copilot-method mcp --replace-mcp-entry github-copilot`. The command names the MCP method of its agent tool, because `setup system` includes GitHub Copilot only with that flag. `--no-codex` and `--no-claude-code` leave the other agent tools out of the run: their files and saved methods stay as they are. The command has `--rotate-mcp` when the key is not valid. In a terminal, setup asks you to approve the change. With no terminal, add `--yes`.
- With a key that is not valid, you cannot remove or change a profile that setup recorded. Setup reports that entry as `blocked` and does not write a new key into it. To replace the entry with the default arguments and a new key, run the command that the message prints and approve the change. It has the form `make-docs setup system --<tool>-method mcp --rotate-mcp --replace-mcp-entry <tool>`, with `--no-codex` or `--no-claude-code` for the other agent tools. `<tool>` is `codex`, `claude-code`, or `github-copilot`. Then add your profile again.
- A smaller set saves text only when your agent tool connects to one profile at a time.

Run `make-docs mcp --help` to see the profiles of your version.

## Find the tools and the resources

Each MCP tool has the name of its command, with underscores. For example, the command `make-docs work item resolve` is the tool `work_item_resolve`. So each command table in the reference pages is also a tool list.

Six tools have no command. They only read:

| Tool | What it shows |
| --- | --- |
| `setup_status` | The install state of the project. |
| `setup_plan` | What setup would change. |
| `setup_manifest_read` | The record of the managed files. |
| `setup_config_read` | The saved choices of the project. |
| `setup_compatibility_check` | If the project fits this version. |
| `mcp_domains_list` | The areas of tools, with each operation and if it writes. |

A resource is a rule file or a template that Make Docs gives to agents. Each one has an address that starts with `make-docs://`. An agent lists the resources with `resource_list` and reads one with `resource_read`. You can do the same in a terminal:

```bash
make-docs resource list
make-docs resource read make-docs://system/reference/lifecycle.md
```

## How a write is approved

A tool changes nothing until the call asks for the change. These things must be true before a tool changes a file or a record:

1. The agent gives the input `allowWrite: true` in the tool call. Without it, a tool that only writes, such as `work_add`, refuses at once and says that it needs write permission. A tool that also reads, such as `project_checkpoint`, does its read steps, changes nothing, and says that the write step did not run.
2. Some tools need one more approval, which the agent gives by name. For example, `resource_ensure` needs `approvals: ["resource-projection-write"]` together with `allowWrite: true`. The refusal names the approval that is missing.
3. The connection is allowed on this computer and in this project. You gave both permissions in setup. A project can allow less than the computer allows, but never more.
4. Your agent tool lets the call through. Many agent tools ask you before each tool call. That question comes from the agent tool, not from Make Docs.

When a tool refuses, read the change that the agent asks for before you tell the agent to try again. Each added input is your approval of that change.

Some tools come in pairs: a `preview` tool and an `apply` tool. The preview gives a review digest, which is a short code for the exact plan that you saw. The apply tool needs that digest, so it can't do a different plan.

## Actions that need a terminal

MCP gives agents most Make Docs operations, but not all. Do these in a terminal yourself:

- All commands that install or remove: `make-docs setup`, `setup system`, `setup reconfigure`, `setup skills`, `setup backup`, `setup remove`, `make-docs update`, and `make-docs uninstall`. An agent can only read the plan, with `setup_plan`.
- `make-docs project release apply`. An agent can preview a release. Only a person can apply it. See [Managing Projects and Resources](cli-managing-projects-and-resources.md).

When an agent needs one of these, it gives you the exact command to run.

## Replace a connection key

Replace a key when you think that a different person or program saw it.

Each connected agent tool has an entry with a key. If one settings file was seen, the others can be seen in the same way. So replace the key of every connected agent tool in one run:

```bash
make-docs setup system --codex-method mcp --claude-code-method mcp --github-copilot-method mcp --rotate-mcp --yes
```

Name only the agent tools that have a connection now. For a tool with no connection, replace its flag: use `--no-codex` for Codex and `--no-claude-code` for Claude Code, and remove the flag of GitHub Copilot CLI. The value `mcp` for a tool with no connection makes a new connection.

To see the plan first, use `--dry-run` in place of `--yes`. The old key of a tool stops when its new entry is in place. Start each agent tool that got a new key again.

For a client that you connected yourself, run `make-docs setup system --generic-mcp-client my-editor --generic-mcp-action rotate`, and copy the new object into the client.

## If it fails

| Message or sign | Meaning | What to do |
| --- | --- | --- |
| `store-not-configured` | The project has no permission for this connection. | Run `make-docs setup` in the project and select the agent tool. For a client that you connected yourself, run `make-docs setup --generic-mcp-client <label>`. |
| `store-denied` | The computer or the project doesn't allow this call. Only that one call stopped. | Run `make-docs setup` in the project and review the access for this computer and for the project. |
| `store-unavailable` | This computer has no Store, or setup did not run in this folder. | Run `make-docs setup` in the project. |
| `store-unsafe` | Make Docs can't use the Store safely. | Run `make-docs project state status` in a terminal and do its `Next:` step. |
| The tool says that it needs write permission, or that the write step did not run | The call had no `allowWrite: true`. | Read the change that the agent asks for. If you agree, tell the agent that it can write, and let it call the tool again. |
| The tool says that it requires an approval, and names it | The tool needs one more approval by name. | Read the change that the agent asks for. If you agree, let the agent call the tool again with that approval. |
| Each tool answers `store-denied` after you changed the entry by hand | The entry lost its `env` values. | Put the connection ID and the key back. See [Choose MCP tools for a task](#choose-mcp-tools-for-a-task). If you don't have them, replace the key. |
| "… was not made by this Make Docs Store." | The settings file holds a Make Docs entry from a different Store. Setup did not change it. | Run the command that the message prints. It replaces the entry with a new key. |
| "Unknown make-docs MCP profile" | The profile name is wrong. | Use one of the names in [Choose MCP tools for a task](#choose-mcp-tools-for-a-task). |
| The agent has no Make Docs tools | The agent tool did not read its settings again, or the entry is missing. | Start the agent tool again. Then run the dry run in step 1 of [Connect Codex, Claude Code, or GitHub Copilot CLI](#connect-codex-claude-code-or-github-copilot-cli) and read the state of that tool. |
| The agent lacks one tool | The entry uses a profile that leaves the tool out. | Use the profile that has the tool, or remove `--profile`. |

An agent that meets one of the four `store-` codes can continue with work that needs no Store, such as writing a document.

## Related resources

- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
- [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md)
- [Managing Projects and Resources](cli-managing-projects-and-resources.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
