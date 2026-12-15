# Harness Capability Matrix

## Purpose

Use this matrix to translate environment signals into safe defaults. The capability probe should help, but the current session still needs explicit confirmation before the skill assumes MCP access or agent-spawning support.

## Matrix

| Harness | Likely signals | Likely config paths | Delegation default | MCP note |
| --- | --- | --- | --- | --- |
| Codex | `CODEX_*` env vars, `CODEX_THREAD_ID`, `CODEX_HOME` | `~/.codex/config.toml`, `~/.codex/config.json` | Parallel agents first, then subagents, then single-agent fallback. Coordinator write scope `none` when delegation works. | Confirm live MCP access in-session even if config lists servers |
| Claude Code | `CLAUDE_CODE_*` env vars, Claude project metadata | `~/.claude/.claude.json` | Parallel agents first, then subagents, then single-agent fallback. Coordinator write scope `none` when delegation works. | Confirm live MCP access in-session and check project-level overrides |
| OpenCode | `OPENCODE_*` env vars, OpenCode config files if present | `~/.config/opencode/*`, `~/.opencode*`, repo-local OpenCode config | Subagents first if explicit agent tools exist, otherwise single-agent fallback. Coordinator write scope `none` when delegation works. | Confirm live MCP access in-session; config shapes may vary |
| Unknown | No clear harness markers | repo-local config only | Single-agent fallback only after delegation support cannot be confirmed | Treat MCP access as unknown until proven in-session |

## Detection Notes

- Environment variables are stronger evidence of the active harness than dormant config files.
- Config files show likely local setup, not guaranteed current-session capabilities.
- When Codex and Claude markers both appear, prefer the active-session evidence over passive config presence.

## Harness Access Without the CLI

Never write or copy an MCP key without the CLI. Never add a `make_docs` table or definition or Make Docs server entry when one exists in any form. Report the entry state and one safe next step in plain words, naming the native file and line when known, then ask the person to run `make-docs setup system`. A normal path update keeps a valid key for this Store and harness. A key change must say why and say to restart the client. Review this guidance whenever the shared CLI/MCP key rules, entry states, or messages change, and review the deterministic rules when this guidance changes.

A person can add one profile to the launch arguments of the Make Docs entry by hand. The arguments are then exactly `mcp --profile <name>`, and `<name>` is a profile that `make-docs mcp --help` lists. The entry is correct only when its command is unchanged and its key is valid for this Store and for this agent tool. Setup then reports it as `current` and keeps the profile each time it writes the entry again. An unchanged key is not proof that the key is valid: the Store can have another key for this agent tool, the key can be turned off, or it can be the key of another agent tool. You cannot check a key without the CLI. So when you do not know that the key is valid, do not call the entry `current`: ask the person to run `make-docs setup --dry-run`, which writes nothing and shows the state of the entry. If an earlier machine change is not finished, the dry run reports that change instead. Tell the person that the next run without `--dry-run` settles that change first, before it asks for approval. When the state is `current`, do not report the profile as a problem, and do not ask the person to remove it. Never add, change, or remove a profile yourself. With a key that is not valid, a profile that setup recorded cannot be removed or changed by hand: setup reports that entry as `blocked` and writes no new key into it. Every other change of the command or of the arguments also stays blocked: report it with its next step. The setup message prints that step as a full command for each agent tool: `make-docs setup system --<tool>-method mcp --replace-mcp-entry <tool>`, with `--rotate-mcp` when the key is not valid, and with `--no-codex` or `--no-claude-code` to leave the other agent tools out of the run. Give the person the command as the message prints it, and do not shorten it: without the method flag, the run does not include GitHub Copilot, and its entry stays blocked. Only the person runs it and approves the change. With no terminal, the person adds `--yes`.

When a clone holds a project ID in `.make-docs/config.yaml` and this computer has no Store, do not ask the person to run `make-docs setup --adopt`. Adoption stops there, because there is no Store to adopt into. Ask the person to run `make-docs setup` in the clone. It makes the Store, and the project ID stays. Never change or remove the project ID. The same step applies to a checkout move or a separate checkout registration on a computer with no Store: there is no saved checkout to move, so ask for `make-docs setup` in the folder. Do not put the folder path into the command: ask the person to go to the folder first, and give the path as text. When this computer already has the checkout at this path, adoption is not needed: ask for `make-docs setup` without `--adopt`.

## Planning Default

Regardless of harness, default to planning mode first unless the user explicitly approves direct execution.

## Execution Default

When execution is approved, use this delegation ladder:

1. parallel agents
2. subagents
3. single-agent fallback

When execution is approved and the harness supports parallel agents:

- split work by subsystem or doc family
- keep scopes disjoint
- keep coordinator write scope at `none`
- require each agent to re-index in its own session if MCP tools are in use

When the harness supports only subagents:

- still delegate before broad single-agent execution
- keep the coordinator focused on workstream management, routing, and status reporting
- keep coordinator write scope at `none`
- require each delegated worker to confirm MCP access in its own session

When the harness does not clearly support delegated workers:

- execute sequentially
- keep the same output contract
- keep the same validation step
