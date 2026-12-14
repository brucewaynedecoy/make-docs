---
title: Setting Up Projects and Harness Access
kind: guide
path: cli/setup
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
  - "cli-lifecycle-managing-installations.md"
  - "skills-installing-and-managing-skills.md"
  - "../maintainer/cli-maintaining-setup-and-harness-access.md"
  - "../../designs/2026-09-12-unified-setup-and-harness-access.md"
  - "../../work/2026-09-12-w19-r6-unified-setup-and-harness-access/00-index.md"
---

# Setting Up Projects and Harness Access

## Overview

Make Docs setup can change two scopes.

- **This computer** covers Make Docs intent and native harness files in your home directory.
- **This project** covers project routers, Skills, project config, resource copies, and document folders.

The final review shows both groups together when both groups have planned changes. Each group has its own approval. Project approval never approves a computer change.

Make Docs applies and verifies the computer plan first. It then applies the project plan. If project setup fails, a valid computer setup stays in place.

## Setup Commands

Use the command that matches your goal.

| Command | Use |
| --- | --- |
| `make-docs setup` | Set up a project and review any needed computer support in one flow. |
| `make-docs setup system` | Review computer support only. It does not set up project files. |
| `make-docs setup reconfigure` | Review the current project choices. Use this path to approve an expansion of a partial project. |
| `make-docs setup skills` | Change optional Skills through the focused Skill flow. |

`make-docs setup backup` and `make-docs setup remove` stay separate. They are not wizard steps.

Use `--target <project-root>` when the target is not the current directory.

## Fresh and Existing Projects

A fresh project gets the full Make Docs surface. This surface includes Designs, Plans, PRD, and Work. Setup does not ask you to select document types.

A partial project stays partial during a normal repeat of `make-docs setup`. Make Docs shows the current surface. It does not add missing document areas without review.

Use `make-docs setup reconfigure` when you want to review an expansion to the full surface. The project review must list the new paths before you approve them.

### Adopt a Project on Another Computer

If a clone has `.make-docs/config.yaml` with a project ID but this computer's configured Store has no record for it, run:

```bash
make-docs project state status --json
make-docs setup --adopt --dry-run
make-docs setup --adopt --yes
```

The status command reports `portable-unregistered` and points to `setup --adopt`. Adoption keeps the project ID. It uses saved harness choices and local resource copies when the config has no resource selection. It registers the checkout in this computer's Store. It keeps changed routers and resource copies as project-owned by default. Files that match the installed package stay managed.

If this computer has no Store yet, configure Make Docs first. The `portable-unregistered` result applies after the Store exists.

Starting with 2.0.7, plain `make-docs setup` stops before it writes to this checkout or Store. In an interactive terminal, choose **Adopt this checkout**, **Continue with normal setup**, or **Cancel**. Setup shows the plan for the chosen path. `make-docs setup --yes` stops and points to `make-docs setup --adopt --yes`. A dry run offers the same choice or stop without writing.

Use `--conflicts keep` to keep changed managed files in any non-interactive setup plan. Use `--conflicts overwrite` only after you review the planned replacements. Adoption blocks batch overwrite when this Store has no prior managed ownership proof. A dry run reports unresolved conflicts as blocked. An interactive dry run opens the same conflict review as a normal run.

If this Store already has a checkout for the same project ID, review checkout move or separate checkout registration before setup.

## Harness Choices

Harness detection is a useful hint. It is not proof that a harness can use Make Docs. Setup can show a harness as detected, configured, drifted, blocked, or unsupported.

The Codex static adapter declares MCP and narrow command rules. The Claude Code static adapter declares MCP. It keeps permission rules blocked because Claude did not keep the exact allowed command in a live test. The GitHub Copilot adapter declares one CLI MCP method. You can always select `none`.

The Copilot method reviews one `mcpServers.make-docs` entry in the CLI user file `~/.copilot/mcp-config.json`. The entry starts the verified Make Docs executable with `mcp`. The preview hides the connection key. Make Docs keeps other server entries and unknown JSON fields. It does not manage entries added in the Copilot app.

GitHub says the app can use CLI MCP settings. Make Docs reports app support only after a real app session proves the entry in use. A custom `COPILOT_HOME`, a same-name project entry in `.mcp.json` or `.github/mcp.json`, or an unreadable project MCP file blocks the static setup method. Review that source or use the generic MCP setup path.

Copilot can list an MCP entry but still block the server under account or organization policy. If Copilot reports a policy block, ask the policy owner to review that server. Do not treat the listed entry as a working connection.

Choosing `none` makes no native harness change. You can still use project routers, optional Skills, and Store-free resource commands.

Pi is not supported. Make Docs does not show a Pi method until a first-party extension and exact real Pi evidence exist.

## Resources and Store Access

These commands do not need Store access:

```bash
make-docs resource list
make-docs resource read <resource-uri>
```

You do not need MCP, command rules, permission rules, or an extension to run these read commands.

Resource placement stays in the project part of setup. You can use installed Make Docs resources or copy selected resource types into the project. A local copy can reduce CLI use for later reads. It does not grant Store access.

## Review and Apply

Normal project setup gives you one final grouped review. Review all computer and project effects before either scope changes.

1. Review one final plan that shows both **This computer** and **This project**.
2. In **This computer**, check each intent file, native harness file, selected method, and effect.
3. In **This project**, check each project file, Skill, resource copy, and document area.
4. Approve or skip the computer group.
5. Approve or skip the project group.
6. Make Docs applies and verifies approved computer changes first. It then applies approved project changes.

`make-docs setup system` shows only the computer group.

Skipping one harness leaves its saved intent unchanged. Setup does not turn an excluded harness off.

## Git Hooks

Make Docs can install three git hooks for one project: `post-commit`, `post-merge`, and `post-rewrite`. Each one runs `make-docs project checkpoint --event commit` after the git action. The checkpoint imports changed files below `docs/work/` into the work store. It writes no project file.

The hooks are off until you select them. You select them in one of three ways.

| Way | What it does |
| --- | --- |
| `make-docs setup --git-hooks` | Installs the hooks for this project. |
| An interactive `make-docs setup` | Shows the hook review and asks. "No" is selected first, unless the machine preference is on and the project is new. |
| The machine preference | Installs the hooks automatically in a new project only. It is off until you turn it on. |

Use `--no-git-hooks` to install none in one run.

Before setup writes a hook file, it shows the hook review. The review shows each of the three hook paths, what setup does with each file, the exact block, and the limits. Setup adds one marked block to a hook file and keeps every other byte of it. Setup refuses when another tool owns the hooks, such as with a `core.hooksPath` setting, and it says why.

A hook starts the checkpoint in the background, so git does not wait. A hook prints nothing. A hook never fails or blocks a git action. To see what happened, run `make-docs work status`.

Make Docs installs no hook after a branch change. Some other git actions also run no hook: `git reset --hard`, `git am`, and a cherry-pick with no conflict. When work files wait for the work store, the next Make Docs command prints this line:

```text
Work files wait for sync. Run: make-docs project checkpoint
```

### The Machine Preference

The machine preference says whether setup of a new project installs the git hooks with no hook input. Set it in the machine step of an interactive setup, or with this command:

```bash
make-docs setup system --git-hooks-for-new-projects yes
```

Use `no` to turn it off. The preference installs no hook by itself, and it removes none. An older project gets the hooks only with `make-docs setup --git-hooks`, or with "Yes" in an interactive setup of that project.

### Change and Remove the Hooks

Do not edit a Make Docs block. Setup keeps a block that you changed, and a block that has no record on this computer, and it says so in one line. Only `make-docs setup --git-hooks` replaces such a block, and it first keeps the old block text in a backup below `.make-docs/backup/`.

`make-docs setup remove` takes the blocks out. It removes only a block that is unchanged. It removes a hook file only when Make Docs created it and it holds nothing else. When another checkout of the same clone uses the hooks, the blocks stay until the last such checkout is removed.

## Hooks of an Agent Tool

Codex, Claude Code, and GitHub Copilot CLI can each run the checkpoint when a session starts and when a turn ends. This hook is off until you give its explicit input:

```bash
make-docs setup system --codex-hook checkpoint
make-docs setup system --claude-code-hook checkpoint
make-docs setup system --github-copilot-hook checkpoint
```

Use the value `none` to remove what Make Docs installed. No preference installs this hook. Setup refuses it on Windows.

The hook of GitHub Copilot CLI has the support status `preview`, and it differs in three ways.

- Make Docs writes one file of its own, `~/.copilot/hooks/make-docs-checkpoint.json`. The value `none` deletes that file, and each folder that setup made for it when the folder is empty.
- The session-start and turn-end hooks import and print nothing. After a file-editing or shell tool call, a third hook checks whether work files wait for sync. If they do, it gives the agent one line naming `make-docs project checkpoint`. The check opens no Store session or lease, changes no files, and does not run the checkpoint. It uses direct CLI authority, as the two importing hook entries do; it does not require a separate project harness Store grant. A busy or uncertain Store is quiet, and the check ends within two seconds. Run H on 2026-12-08 UTC showed that the built `postToolUse` reminder reached the model after a `bash` call. Run `make-docs work status` to see what waits yourself.
- Real runs on macOS proved the hook file of a project and the hook file for the whole computer. Run H used the built three-entry hook in one non-interactive macOS session. All three entries reported success, the reminder reached the model after `bash`, and the importing hook used a temporary Store. No hook printed text directly to the user. An interactive session, Windows, a Linux real session, time-limit behavior, a nonzero exit code, a custom tool home, another tool name, and a file-edit tool call remain unproven. The tool did not report a numeric exit code for the inner checkpoint. The method remains `preview`.

## Machine Trust and Project Limits

Machine intent in `~/.make-docs/config.json` sets the highest approved access for a harness. The live native harness file remains the active harness setting.

Project settings in `.make-docs/config.yaml` can inherit that machine choice. They can also narrow it or disable it for the project. A project cannot grant a method or access level that the machine setting did not approve.

## Receipts and Safe Recovery

The global Make Docs Store records exact receipts for Make Docs-owned native entries. A path or matching name alone does not prove ownership.

Before a native file changes, Make Docs records a pending computer operation in the Store. If the write fails and the native file did not change, Make Docs ends that record in the same run. Correct the reported cause, then run setup again to review a new plan.

If setup stops after the native write, run `make-docs setup system` again. Make Docs settles the unfinished change first and says what it did in one line.

- With the same method for the same harness, Make Docs checks the native entry, writes the exact receipt, and completes the operation.
- With another method, or with `none`, Make Docs takes the entry of the unfinished change out again. A recovery never installs a method that you did not select in that run.
- When the entry in the file is not the reviewed one, Make Docs ends the record, changes no file, and names the file for you to review.

Make Docs can repair drift only when the receipt proves that Make Docs owns the exact entry. A user-owned, unknown, malformed, changed, or symbolic-link entry stays blocked. Follow the exact action in the result. Do not replace the file only to clear the block.

If computer setup succeeds and project setup fails, run:

```bash
make-docs setup --target <project-root>
```

The repeat keeps the valid computer state. It resumes the incomplete project scope. It does not repeat a completed project change.

## Reviewing Keys and Upgrade Recovery

Setup keeps an MCP key that is valid for the selected tool in this Store. A changed executable path can produce `update`: review the launch change, then apply it while keeping the key. A symlink to the same executable does not require a new key. Explicit rotation, an invalid key, or a key from another Store requires a new key and restarting connected clients. The preview reports the key decision and reason without printing the key.

For Codex, formatting, quoting, comments and table order do not alone establish a change of ownership. A malformed or duplicate entry stops setup and identifies the file and line. Preserve that file and follow the printed next action. Use `--replace-mcp-entry codex` only after reviewing the exact replacement; batch conflict choices do not grant the same per-tool permission.

An upgrade refusal distinguishes older intact instructions (`upgrade-required`), a file needing an ownership choice (`managed-asset-conflict`), an unsafe path (`managed-asset-unsafe`), and an installation record that cannot load (`ledger-invalid`). For an offered recovery, run the complete printed command and review its plan. It carries your selected methods, including `none`, and resource choices. Keep user edits unless you explicitly choose a per-path replacement. Unsafe paths or unreadable records may have no automatic recovery command; follow the stated action before retrying.

## Checking a Claimed Path and the Store

If a different project's ID now occupies a path already claimed in this Store, status and checkout previews show both identities. In a version without path-release support, the diagnostic says release is unavailable. Removing files, Store cleanup, or repeatedly adopting does not release that claim. Preserve both projects and follow the reported terminal action. A separately registered checkout still needs the printed `setup --adopt --yes` step to complete installation; current machine setup is reused.

Run `make-docs setup store check` in a terminal to inspect the configured Store from any folder, including your home. An agent without the required grant receives a denial and that direct terminal route. Store inspection does not grant access to a project operation. Run cleanup only after reviewing its own report and backup behavior.

## Troubleshooting

| Result | Meaning | Next action |
| --- | --- | --- |
| `skipped` or `none` | No Store-backed connection was selected. | Continue with project routers, Skills, and Store-free resource reads. |
| `blocked` | Make Docs cannot prove that it may change the exact native entry. | Use the exact recovery action shown by setup. Preserve the file until you know who owns it. |
| `drifted` | A receipt-owned entry differs from the reviewed value. | Review the repair. Apply it only if the shown old and new values are correct. |
| `recovery` | A prior computer or project operation did not finish. | Run the same setup command again. Keep the same target project. A dry run settles nothing. |
| A git hook seems to do nothing | A hook prints nothing. It also does nothing when the checkout is not bound to the Store, or when its shell may not use the Store. | Run `make-docs work status`. Run `make-docs project checkpoint` to sync now. |
| project failure after computer success | The computer state is valid. The project state is incomplete. | Run `make-docs setup --target <project-root>` again. |

## Current Support Limit

This W27 candidate adds GitHub Copilot CLI MCP to Codex MCP, Codex command rules, and Claude Code MCP. Direct Copilot CLI and app proof is still required before a support claim. Claude Code permission rules have a static blocked state. The generated rules are narrow. However, Claude did not use the exact command from a natural request. It also cut a supplied full command before the operation name. Use Claude Code MCP for Store read and write access.

These static states do not block project setup, Skills, or Store-free resource reads.

Use [Maintaining Setup and Harness Access](../maintainer/cli-maintaining-setup-and-harness-access.md) for the evidence and release gates that can change this limit.
