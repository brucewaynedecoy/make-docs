---
title: Managing Installations with the Make Docs CLI
kind: guide
path: cli/lifecycle
persona: user
status: draft
order: 10
tags:
  - cli
  - lifecycle
  - backup
  - uninstall
  - recovery
applies-to:
  - cli
related:
  - "getting-started-installing-make-docs.md"
  - "cli-setting-up-projects-and-harness-access.md"
  - "cli-upgrade-upgrading-make-docs.md"
  - "cli-managing-projects-and-resources.md"
  - "cli-using-mcp-with-agents.md"
  - "skills-installing-and-managing-skills.md"
---

# Managing Installations with the Make Docs CLI

## Overview

Use this guide after the first install. It shows how to keep a project current, change its choices, back it up, remove Make Docs from it, and update or remove the tool on your computer.

For the first install, see [Installing Make Docs](getting-started-installing-make-docs.md).

Two words appear in this guide:

- **Managed files**: the files that Make Docs installs in your project, such as the instruction files for agents. Your own documents are not managed files.
- **Store**: the folder on your computer where Make Docs keeps its records. It is outside your projects.

## Choose a command

| You want to | Command | Changes |
| --- | --- | --- |
| See the install status of this folder | `make-docs` | Nothing |
| Bring the managed files up to date | `make-docs setup` | This project |
| Change the saved choices | `make-docs setup reconfigure` | This project |
| Add or remove Skills | `make-docs setup skills` | This project or this computer |
| Copy the managed files to a backup | `make-docs setup backup` | Adds a backup folder |
| Remove Make Docs from this project | `make-docs setup remove` | This project |
| Update the tool, the Store, and all safe projects | `make-docs update` | This computer and its projects |
| Remove the tool from this computer | `make-docs uninstall` | This computer |
| Check or clean the Store | `make-docs setup store check` and `make-docs setup store clean` | The Store |
| Review unfinished installations | `make-docs setup store check --installations` | Nothing |

`make-docs` with no command never changes an installed project. In a folder with no install, it starts the guided setup in a terminal.

Add `--help` to a command to see its options. Add `--target <dir>` to `setup`, `setup reconfigure`, `setup backup`, or `setup remove` when the project is not the current folder.

## Bring a project up to date

To bring all projects on this computer up to date, use [`make-docs update`](#update-this-computer). Run setup again for one project, or when a managed file is missing.

1. See the plan:

   ```bash
   make-docs setup --dry-run
   ```

2. Apply it:

   ```bash
   make-docs setup
   ```

A script must add `--yes`. For a new project, it must also give one method flag for Codex and for Claude Code. See [Set up a project](cli-setting-up-projects-and-harness-access.md#set-up-a-project).

The plan puts each file in one group:

| Label | Meaning |
| --- | --- |
| `generate` | Make a managed file that doesn't exist yet. |
| `update` | Replace a managed file with the new text. |
| `skip` | Leave the file as it is. |
| `remove` | Delete a managed file that you no longer selected. |

If the plan changes nothing, setup says so.

### When you changed a managed file

Setup replaces a managed file only when the file still has the text that Make Docs wrote. When you changed the file, setup stops and shows the difference. You choose for all files at once, or for each file:

- **Overwrite**: take the new text from Make Docs.
- **Skip**: keep your file.

Nothing changes until you confirm the last question. If you cancel, setup writes nothing.

A script can't answer this review. Add `--conflicts keep` to keep your files, or `--conflicts overwrite` to take the new text. With neither, setup stops as `blocked` and changes nothing.

## Change the saved choices

Use `setup reconfigure` to change what the project has. Use `setup` to apply the choices that you already saved.

```bash
make-docs setup reconfigure
```

In a terminal, it opens the choices that you saved. You can change:

- the document areas (designs, plans, PRD, and work)
- how each agent tool connects
- which types of rule files the project holds as copies
- the Git hooks

A script must add `--yes` and one or more choices:

```bash
make-docs setup reconfigure --yes --no-codex --project-resources none
```

Add `--dry-run` to see the plan first. If the command asks for a method flag, add the flag that the message names.

To change Skills, use `make-docs setup skills`. See [Installing and Managing Skills](skills-installing-and-managing-skills.md).

## Make a backup

```bash
make-docs setup backup
```

The command shows which managed files it found and asks before it copies. It writes the copies to `.make-docs/backup/<date>/` in the project. The source files stay. When no file needs a backup, it says so and makes no folder.

`setup backup` has no `--dry-run`. To see the scope and change nothing, run it in a terminal and answer "no" at the question.

Make a backup before you remove Make Docs from a project, and before a `reconfigure` that takes away a document area.

## Remove Make Docs from a project

```bash
make-docs setup remove --backup
```

`--backup` makes a backup first. The command then shows three lists and asks before it deletes:

- **Files to remove**: the managed files that still have the text that Make Docs wrote.
- **Preserved paths**: files that you changed, your project choices in `.make-docs/config.yaml`, and folders that hold your own documents.
- **Skipped paths**: the backup folders.

Your documents below `docs/` stay. The records of the project stay in the Store, and so do the records of all other projects.

To get the project back, run `make-docs setup` in it again. If you want a file from before the removal, copy it from the newest folder below `.make-docs/backup/`, then run `make-docs setup`.

## Update this computer

```bash
make-docs update
```

The first time, from a version before 2.2.2, run `npx -y "@brucewaynedecoy/make-docs@latest" update`.

The command shows one plan and asks one question. Then it updates each copy of the tool, the Store, and each project that is safe to update. It lists the projects that need you. It doesn't change your project choices or your Skill files, and it never commits. It doesn't change your agent settings, with one exception: it can [repair the Codex command rules](cli-upgrade-upgrading-make-docs.md#copies-of-the-tool-that-need-you) that Make Docs wrote when they start a file that isn't there. The plan shows that repair before you answer. To see the plan only, add `--dry-run`.

A new version can change the format of the Store. After that, an older version can't open the Store. Read [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md) before you update a computer that shares its Store. If you stay on version 2.1.2 on purpose, don't run `make-docs update`.

## Remove the tool

```bash
make-docs uninstall
```

The command removes the `make-docs` tool from this computer. It asks first. It never changes project files. To remove Make Docs from a project, use `make-docs setup remove` before you remove the tool.

It keeps the Store unless you add `--remove-store`. Even then, the backups that a Store clean made stay, and the command tells you how to delete them.

## Check and clean the Store

Use these commands to see every project that the Store knows and to remove old records that are safe to remove. You seldom need them. Run them in a terminal, from any folder.

1. List the projects:

   ```bash
   make-docs project list
   ```

   ```text
   The Store knows 2 projects with 2 checkouts.

   garden
     Project ID: <project ID>
     Last seen: 2026-12-14T15:33:23.959Z
     Checkout:
       <project folder>
   ```

2. Check the Store:

   ```bash
   make-docs setup store check
   ```

   ```text
   Store check: Clean would remove nothing. 3 rows wait for the 30-day window; the first can go on 2027-01-13. Nothing needs your decision. No crash leftover blocks this computer. Nothing was changed.
   Store: <Store folder>/store.db (schema 11, 1.7 MB).
   ```

   The first line says what a clean would remove, what needs your choice, and if something blocks this computer. Below it, the report lists each rule and what that rule would remove.

3. See what a clean would do, then clean:

   ```bash
   make-docs setup store clean --dry-run
   make-docs setup store clean
   ```

   A clean first saves a backup in the `backup/` folder of the Store. It keeps the three newest backups. Then it removes only the records that its fixed rules prove safe.

A new Store has nothing to clean.

Only Make Docs writes the Store. Don't edit `store.db` with a different program, and don't delete Store files by hand. To restore a backup, follow the steps in `make-docs setup store clean --help`.

## Review unfinished installations

An installation change that stopped halfway leaves a record in the Store. Sometimes the project folder of that record is missing. The project can be moved, its drive can be disconnected, or the folder can be a test project that someone deleted. A missing folder alone doesn't show which one is true. This review shows what Make Docs can prove. It is newer than version 2.2.2.

**The review only reports.** It never removes, repairs, or rolls back a record. A record that it calls `abandoned-fixture` stays in the Store as history, and it still blocks `make-docs uninstall` and Store removal. Make Docs has no command that clears such a record today.

Don't roll back a change into a missing folder. A rollback can create the deleted files again.

1. Get the report:

   ```bash
   make-docs setup store check --installations
   ```

   The output is always JSON, with or without `--json`. Each unfinished change is one entry in `operations`. Without confirmations, each entry has the decision `keep`.

2. Read `reason` and `lockStatus` in each entry:

   | The reason says | What to do |
   | --- | --- |
   | "Checkout path exists" | Verify that the path still points to this checkout before running `make-docs project state status` there. |
   | "Writer lock present" | A setup may still run. Let it finish, or find out who owns it. |
   | "Another checkout exists for this project" | Look for a moved project. |
   | "Storage or parent unavailable" or "Storage or ownership unverifiable" | Connect the drive, or check your access rights. Then run the review again. |
   | "Check for a move or disconnected drive" | Look for the project first. Go to step 3 only if you can prove that it was a test project. |
   | "Unbound checkout" or "Preserve the unfinished legacy recovery" | Leave the record as it is. |

3. For a deleted test project only, write a confirmations file. You need evidence from outside the Store, such as the cleanup log of the test run, that names this exact test project. A folder name that looks temporary is not evidence. This example uses invented values:

   ```json
   [
     {
       "project_id": "example-project",
       "checkout_id": "example-checkout",
       "operation_id": "example-operation",
       "created_at": "2026-01-01T00:00:00.000Z",
       "disposedFixture": true,
       "evidence": "Example test run 1: the cleanup log names this project and its deleted folder.",
       "disposedRoot": "<temp-dir>/example-run"
     }
   ]
   ```

   Copy the first four values from the report, with no change. They must all match one record. `evidence` is your own text. Make Docs shows it but can't check if it is true.

   Use `disposedRoot` only when the cleanup also deleted folders above the project folder. Give the full path of the highest folder that the cleanup deleted. It must be the project folder or a folder above it, and it must be gone. The folder that held it must still exist. If it doesn't, the record stays `keep`, because a drive can be disconnected. Leave `disposedRoot` out when only the project folder was deleted.

4. Run the review with the file:

   ```bash
   make-docs setup store check --installations --confirmations confirmations.json
   ```

   An entry that passes each check has the decision `abandoned-fixture`, and its `reason` is your evidence.

5. Read `unusedConfirmations`. It lists each confirmation that did not lead to `abandoned-fixture`. Either no record matches its four values, or the record has a reason to stay `keep`. Read that reason. Don't change the evidence only to get a different result.

An agent can run the same review with the MCP tool `setup_store_check`. It gives the confirmations as a list in the call, not as a file:

```json
{
  "installations": true,
  "confirmations": [
    {
      "project_id": "example-project",
      "checkout_id": "example-checkout",
      "operation_id": "example-operation",
      "created_at": "2026-01-01T00:00:00.000Z",
      "disposedFixture": true,
      "evidence": "Example test run 1: the cleanup log names this project and its deleted folder."
    }
  ]
}
```

The tool needs read access only. An agent must not invent evidence. It asks you when it has none.

The read-only review accepts Store schemas 9, 10, and 11. For any other schema, it stops without making changes. You can run this review without converting the Store. It does not change which commands can write to the Store. Before you convert a shared Store, read [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md).

## If a change went wrong

1. Check the state:

   ```bash
   make-docs project state status
   ```

   If an operation did not finish, the `Next:` line gives the exact command. Run it before any other change. If the project folder is missing, see [Review unfinished installations](#review-unfinished-installations) first.

2. If you selected the wrong choices, run `make-docs setup reconfigure` again. Use `--dry-run` first.

3. If you need a file back, look in the newest folder below `.make-docs/backup/`. Copy only the files that you want, then run `make-docs setup`.

A project can also have a `.backup/` folder at its top, from an old version of Make Docs. Keep it until you know that you don't need its files.

## If it fails

| Message or sign | Meaning | What to do |
| --- | --- | --- |
| `make-docs` shows the status and changes nothing | That is correct. The command with no name only reports. | Run `make-docs setup` to update the project. |
| "Setup stopped. No later step ran." | You pressed Ctrl+C or Escape. The text says what changed on this computer, in the Store, and in this project. | Run the command that the last line names when you want to continue. |
| Setup is `blocked` and names files | You changed managed files, and a script can't answer the review. | Run setup in a terminal, or add `--conflicts keep`. |
| "Codex is included but has no explicit method." | A run that asks no questions had no method flag for an agent tool. Such a run is a script, a run with `--yes`, or `make-docs setup system --dry-run`. | Add the method flag of the tool that the message names. With `make-docs setup system`, `--no-codex` or `--no-claude-code` leaves that tool as it is. |
| `upgrade-required` | The project files differ from this version. | Run `make-docs update`, or the command for this one project that the message prints. See [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md). |
| "This checkout has no registered installation." | Make Docs was removed from this project. | Run `make-docs setup` to install it again. |
| "The Store is absent." | This computer has no Store yet. | Run `make-docs setup` in a project. A checkout move or checkout registration command names plain setup and the project folder: see the row below. |
| "This checkout does not need adoption." | You ran `make-docs setup --adopt` in a project that this computer already knows at this path. No project files changed. | Run `make-docs setup` without `--adopt`. |
| "There is no Make Docs Store on this computer, so it has no saved checkout." (`store-unavailable`) | You ran `make-docs project move preview`, `make-docs project move apply`, `make-docs project checkout preview`, or `make-docs project checkout apply` on a computer with no Store. Nothing changed. | Go to the project folder and run `make-docs setup` there. It makes the Store, and the project ID stays. The message gives the folder path after the command, as text. |
| An install from before version 2 | `setup` finds it and asks how to move it. It never upgrades it without your answer. `update` lists it and doesn't change it. | Run `make-docs setup`, and choose the backup and upgrade, or cancel. See [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md). |

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
- [Upgrading Make Docs](cli-upgrade-upgrading-make-docs.md)
- [Managing Projects and Resources](cli-managing-projects-and-resources.md)
- [Using MCP with Agents](cli-using-mcp-with-agents.md)
- [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md)
