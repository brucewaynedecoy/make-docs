---
title: Upgrading Make Docs
kind: guide
path: cli/upgrade
persona: user
status: draft
order: 30
tags:
  - upgrade
  - store
  - versions
  - cli
applies-to:
  - cli
related:
  - "getting-started-installing-make-docs.md"
  - "cli-lifecycle-managing-installations.md"
  - "cli-setting-up-projects-and-harness-access.md"
  - "../project/2026-12-13-v2.1.2-release-notes.md"
  - "../project/2026-12-13-v2.2.0-release-notes.md"
  - "../project/2026-12-15-v2.2.1-release-notes.md"
---

# Upgrading Make Docs

## Overview

Use this guide to move from Make Docs 2.1.2 to 2.2.0 or later. Use it also to stay on 2.1.2 on purpose.

Make Docs keeps its records in a Store on your computer. Version 2.2.0 changes the Store from schema 9 to schema 10. Version 2.1.2 and older can't open a schema 10 Store. So you must make one choice for every computer that uses the same Store.

This guide covers one change: a Store at schema 9 that moves to schema 10. If your Store shows a schema older than 9, the messages, the question, and the backup name in this guide don't apply to you. Run `make-docs setup --dry-run` with the new version and follow what that preview says.

## Choose to upgrade or to stay

| Choice | Good for you when | What to do |
| --- | --- | --- |
| Stay on 2.1.2 | Some computer that shares the Store can't upgrade yet. | [Stay on 2.1.2](#stay-on-212) |
| Upgrade to 2.2.0 or later | Every computer that shares the Store can upgrade now. | [Upgrade to 2.2.0 or later](#upgrade-to-220-or-later) |

Version 2.2.0 adds these features. They aren't in 2.1.2:

- Work evidence with history, checkpoints, export, and import. Findings stay open until you resolve them.
- Saved workflows (`factory pattern`) for the factory, checks of the model and effort that a tool supports, and one-use grants.
- Decision scopes and the decision log.
- `make-docs project release`, for a registered folder that now holds a different project.

Version 2.1.2 already has these fixes:

- Recovery of projects that an older version set up.
- How setup keeps or replaces the MCP key of each agent tool.
- Clearer reports about checkouts and the Store.

## Before you begin

You need:

- Node.js 24 or newer and npm.
- A list of every computer that uses the same Store. Include each install on one computer, such as a global install.
- A list of every place that names a version in an `npx` command, such as a script, a scheduled job, or the configuration of an agent tool.

The Store is the `.make-docs` folder in your home folder, unless you set `MAKE_DOCS_HOME`. Two computers share a Store only when both use the same Store folder, such as a folder on a shared drive.

To see the version on a computer, run:

```bash
make-docs --version
```

To see the Store folder and its schema, run:

```bash
make-docs setup store check
```

The second line of the report names the Store file and shows the schema, such as `schema 9` or `schema 10`. The steps below are for `schema 9`.

## Stay on 2.1.2

1. Install the exact version:

   ```bash
   npm install -g @brucewaynedecoy/make-docs@2.1.2
   ```

2. If you use `npx`, put the version in each command:

   ```bash
   npx @brucewaynedecoy/make-docs@2.1.2 setup --dry-run
   ```

3. Don't use `@latest`, a command with no version, or `make-docs update`. Those select the newest version.

4. Check the result. This command must print `2.1.2`:

   ```bash
   make-docs --version
   ```

If you run a newer version by mistake, it doesn't change the Store on its own. In a terminal, setup asks before it changes the Store. Answer **No**. Setup then says "Store migration was declined. No Store or project files changed."

Don't add `--yes` to a newer `make-docs setup` command while you want to stay. With `--yes`, setup changes the Store and asks no question.

## Upgrade to 2.2.0 or later

### Step 1: upgrade the tool on every computer

On each computer that shares the Store, run:

```bash
npm install -g @brucewaynedecoy/make-docs@latest
make-docs --version
```

The second command must print `2.2.0` or a later version.

Then update every `npx` command that names an old version. A command such as `npx @brucewaynedecoy/make-docs@2.1.2` keeps the old version, also after you upgrade the global install. After the Store changes, that command can't open the Store. Change the version in each place on your list, and check one of them:

```bash
npx @brucewaynedecoy/make-docs@2.2.1 --version
```

This must print `2.2.1`. Do this before you approve the Store change in Step 3.

Don't run `make-docs setup` yet. Until the Store changes, the new version stops each command that needs the Store and tells you to run setup. Nothing changes until you approve.

### Step 2: review the Store change on one computer

Go to a project folder on one computer and run:

```bash
make-docs setup --dry-run
```

You see this message, and nothing changes:

```text
Store schema 9 requires migration to schema 10. A verified Store backup is created before conversion. Records overwritten before this upgrade cannot be recovered. No project files change in this step.
```

### Step 3: approve the Store change

Make sure that Step 1 is complete on every computer, for each global install and each `npx` command. Then run:

```bash
make-docs setup
```

Setup asks "Back up and migrate this Store to schema 10?" Answer **Yes**.

Setup makes a backup of the Store, verifies it, and then changes the Store. It prints the number of records that it converted and the place of the backup:

```text
0 evidence rows converted; 0 legacy correction subjects. Records that were overwritten before this upgrade cannot be recovered.
Backup: <store folder>/store.db.bridge-v9-to-v10-<id>.backup (sha256:<digest>)
```

Your numbers can be different. Setup then continues with its usual questions and review for the project.

### Step 4: update each project

In each other project, run `make-docs setup` and review the plan. This updates the project files that the older version wrote.

A command can stop with `upgrade-required` before you do this. The message prints one recovery command that starts with `make-docs setup reconfigure`, and then the path of the project folder. Go to that folder and run that command there, review the plan, and then run your first command again. The recovery keeps your edits and your tool choices.

### Step 5: check the result

```bash
make-docs project state status
make-docs setup store check
```

The first command says "Make Docs installation state is ready" and shows the installed version. The second shows `schema 10`.

### Upgrade without a terminal

A script or an agent can't answer the question. It adds `--yes` and one method flag for each agent tool. This example connects no agent tool:

```bash
make-docs setup --yes --codex-method none --claude-code-method none --github-copilot-method none
```

`--yes` approves the Store change. Each agent tool that the project includes needs a method, from a flag or from a saved record. When setup can work out which agent tools the project includes, a missing method stops setup before the Store changes, and setup makes no backup. In other cases, setup changes the Store first, as before, and then reports the problem. Use the same method values that the project uses now. Run the same command with `--dry-run` in place of `--yes` first to review the plan.

## About the backup

The backup is one file beside the Store. Its name starts with `store.db.bridge-v9-to-v10-`.

- It holds what was in the Store at the time of the upgrade.
- It can't bring back evidence that was overwritten before the upgrade.
- Keep it in a safe place.

Treat the upgrade as one-way. Make Docs gives no general way to move a Store back to schema 9.

## Messages you can see

| Message | Meaning | What to do |
| --- | --- | --- |
| "The Store uses a newer schema. schema version 10 is newer than supported version 9" | This computer runs 2.1.2 or older, and the Store is already upgraded. The error code is `store-unavailable` or `store-unsafe`. | Upgrade Make Docs on this computer. If the command uses `npx` with an old version, change that version. |
| "The Store uses supported legacy schema 9. … Run make-docs setup to review and apply the Store conversion" | This computer runs the new version, and the Store isn't upgraded yet. | Finish Step 1 on every computer. Then run `make-docs setup`. |
| "This checkout has no registered installation. … Run make-docs setup and review legacy transfer." | Same as the row above, from `make-docs project state status`. | Run `make-docs setup`. |
| `upgrade-required` | The project files come from an older version. | Run the recovery command that the message prints. |
| "Store migration was declined. No Store or project files changed." | You answered **No**. | Nothing. Run `make-docs setup` again when you are ready. |

If a message isn't in this table, run `make-docs project state status`. It names the next safe step.

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
