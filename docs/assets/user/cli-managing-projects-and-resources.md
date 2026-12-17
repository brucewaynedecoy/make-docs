---
title: Managing Projects and Resources
kind: guide
path: cli
persona: user
status: draft
order: 40
tags:
  - projects
  - checkouts
  - personas
  - resources
  - doctor
applies-to:
  - cli
  - docs
related:
  - "cli-reference-setup-projects-and-mcp.md"
  - "cli-setting-up-projects-and-harness-access.md"
  - "cli-lifecycle-managing-installations.md"
  - "cli-using-mcp-with-agents.md"
---

# Managing Projects and Resources

## Overview

Use this guide after setup, when something about a project folder changes or when you want to change what the project holds:

- You moved or renamed the project folder.
- You made a second copy of the project on the same computer.
- A different project now sits in a folder that Make Docs knows.
- You want a new audience for your guides.
- You want your own copy of a Make Docs rule file.
- You want to find and fix old forms in your work files.

Two words appear in the commands:

- **Store**: the folder on your computer where Make Docs keeps its records.
- **Checkout**: one folder that holds a copy of a project. The Store remembers each checkout by its folder path and gives it an ID.

## Check a project first

Start each task below with this command, in the project folder:

```bash
make-docs project state status
```

When all is well, you see:

```text
Make Docs installation state is ready.
Project ID: <project ID>
Checkout: <checkout ID>
Installed version: 2.2.0
Next: No recovery is required.
```

When something is wrong, the first line says what, and the `Next:` line names the next command. The tasks below explain those commands.

To see every project that the Store knows, with its folders:

```bash
make-docs project list
```

## You moved or renamed a project folder

The Store still has the old path. Give the new folder the checkout of the old folder.

1. In the new folder, run `make-docs project state status`. You see "Installation ownership needs review."

2. See which saved checkout this folder can take over:

   ```bash
   make-docs project move preview
   ```

   ```text
   Checkout move: ready
   Target: <new folder>
   Source: <old folder> (<checkout ID>)
   Available: yes
   Review: <digest>
   ```

   The review digest is a short code for the exact plan that you see. A source that still exists on disk is not available.

   When the Store has more than one checkout of the project, the first line says `blocked`, and the `Next:` line tells you to select one source. Find the source with `Available: yes` that was your old folder. Then run the preview again with its checkout ID:

   ```bash
   make-docs project move preview --source-checkout <checkout ID>
   ```

   Use the digest only from a preview whose first line says `Checkout move: ready`.

3. Apply the move with the three values from the preview:

   ```bash
   make-docs project move apply --source-checkout <checkout ID> --source-root <old folder> --review <digest>
   ```

   You see `Checkout move: completed` and `Project files: unchanged`.

4. Run `make-docs project state status` again. It says that the state is ready.

The move changes only the record in the Store. It changes no file of the project.

## You made a second copy of a project

A second clone or a Git worktree on the same computer is a new checkout of the same project. Register it.

1. In the new folder, see the plan:

   ```bash
   make-docs project checkout preview
   ```

   The first line can say `blocked`. That word is about a move: the first folder still exists, so this folder can't take over its checkout. The `Review:` line gives the digest for a separate checkout.

2. Register the folder:

   ```bash
   make-docs project checkout apply --review <digest>
   ```

   You see `Checkout registration: registered` and a new checkout ID.

3. Finish the install in this folder:

   ```bash
   make-docs setup --adopt --yes
   ```

   In a script, also give one method flag for each agent tool, such as `--codex-method none`. See [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md).

4. Run `make-docs project state status`. It says that the state is ready.

For a clone on a different computer, do not do steps 1 and 2. If that computer already has a Make Docs Store, do step 3. If it has no Store, run plain `make-docs setup` in the clone instead. Both keep the project ID. See [Use a project on another computer](cli-setting-up-projects-and-harness-access.md#use-a-project-on-another-computer).

## A different project is now in a known folder

This task needs Make Docs 2.2.0 or later.

You deleted or moved a project, and later you put a different project at the same path. The Store still connects that path to the first project. Free the path. This is a release.

1. In the folder, run `make-docs project state status`. The `Next:` line says that the Store binds this folder to a different project, and it names the preview command.

2. See the release:

   ```bash
   make-docs project release preview
   ```

   You see `Path claim release: ready`, the two project IDs, and the exact command to apply.

3. Check one thing before you continue. If you changed `projectId` in `.make-docs/config.yaml` by hand, don't release. Change it back.

4. Run the printed command yourself, in a terminal:

   ```bash
   make-docs project release apply --checkout <checkout ID> --review <digest>
   ```

   You see `Path claim release: completed`, a release ID, and `Project files: unchanged`. Write down the release ID. The last line names the next step for the project that is in the folder now.

5. Do that step. For a project that this Store doesn't know, the step is `make-docs setup --adopt`. Setup can stop at the project name, when a different project in the Store has the same name. Then do the `Next:` step that setup prints. If you are not sure, run `make-docs project state status` and do its `Next:` step.

The first project keeps all its records. If its files are in a new folder now, give that folder the old checkout:

1. In the new folder of the first project, run:

   ```bash
   make-docs project move preview
   ```

   The preview names the released checkout and its release ID.

2. If the first line says `Checkout move: ready`, apply the move with the values from the preview:

   ```bash
   make-docs project move apply --source-checkout <checkout ID> --source-release <release ID> --review <digest>
   ```

3. If the first line says `blocked`, read the `Next:` line. When the project has more than one checkout, `Next:` tells you to select a source checkout. Run the preview again with the ID of the released checkout:

   ```bash
   make-docs project move preview --source-checkout <checkout ID>
   ```

   If the first line now says `Checkout move: ready`, do step 2.

4. If the preview for the released checkout still says `blocked`, the checkout can't go to this folder. Register the folder as a separate checkout. See [You made a second copy of a project](#you-made-a-second-copy-of-a-project).

A release changes one path record. It keeps every record and every file of both projects. An agent can run the preview, but only a person in a terminal can apply a release.

## Move an old folder layout

A project from an old version of Make Docs can hold documents in folders that Make Docs doesn't use now.

1. See where each file would move:

   ```bash
   make-docs project layout preview
   ```

   A current project shows `Layout: unchanged`, and you are done.

2. Save the plan that you reviewed. Use `--mode cli` to let Make Docs move the files, or `--mode manual` to move them yourself:

   ```bash
   make-docs project layout prepare --review <digest> --mode cli
   ```

3. Finish with the operation ID from step 2:

   ```bash
   make-docs project layout apply <operation ID>
   ```

   If you moved the files yourself, use `make-docs project layout verify <operation ID>`.

To make one support folder with its instruction files, run `make-docs project surface ensure <archive|artifacts|assets>`. Add `--dry-run` to see the plan first.

## Add a Persona

A Persona is an audience for your guides. Each project has two: `user`, for the people who use what you make, and `maintainer`, for the people who build it. The guides of a Persona are in `docs/assets/<slug>/`.

1. List the Personas:

   ```bash
   make-docs project persona list
   ```

   ```text
   user: User (user) — People or agents that use the project.
   maintainer: Maintainer (maintainer) — People or agents that build, operate, maintain, or extend the project.
   ```

2. To add one, open `.make-docs/config.yaml` and add a `personas` list with one entry:

   ```yaml
   personas:
     [
       { slug: gardener, label: Gardener, description: "People who plant with the app.", primitive: user }
     ]
   ```

   Setup writes this file as one block between `{` and `}`. Put the list inside the block, and put a comma after the entry before it.

3. Run `make-docs project persona list` again. The new line is `gardener: Gardener (user) — People who plant with the app.`

The rules for an entry:

- All four fields are necessary.
- `slug` is lower case, with hyphens between words. The slug `project` is not allowed.
- `primitive` is `user` or `maintainer`. It says which of the two kinds of audience this one is.
- You can't remove `user` or `maintainer`. You can change the label and the description of each.

## Keep your own copy of a rule file

A resource is a rule file or a template that Make Docs gives to agents. There are four types: `contract`, `prompt`, `reference`, and `template`. The resources come with the tool, so a project needs no copy of them. An agent reads a copy in the project first, when one is there.

To list and read the resources:

```bash
make-docs resource list --type reference
make-docs resource read make-docs://system/reference/lifecycle.md
```

`make-docs resource read` prints the copy that came with the tool, also when the project has its own copy. `--origin effective` (the default) and `--origin installed` both print that copy. `--origin local` fails, because the command does not read the files of the project. The error names the file of the project to open. To read the copy of the project, open its file below `.make-docs/system/` directly.

To copy whole types into the project, below `.make-docs/system/`:

```bash
make-docs setup reconfigure --project-resources reference,template
```

Use `all` for all four types, and `none` for no copies. To copy one file:

```bash
make-docs resource ensure make-docs://system/reference/lifecycle.md --allow-write --approve resource-projection-write
```

Add `--dry-run` to see the plan first.

### Change a copy

You can edit a copy. From then on, Make Docs treats the file as yours:

- `make-docs setup` shows the difference and asks if it can replace the file. Choose to keep yours. In a script, add `--conflicts keep`. Without that answer, setup stops as `blocked` and changes nothing.
- Setup then says that the file "is kept unchanged". It doesn't update that file when a new version of Make Docs changes the rule.

To go back to the copy from Make Docs, run this command and review its plan:

```bash
make-docs setup reconfigure --conflict-resolution <path>=overwrite
```

## Check and fix old forms with the project doctor

The project doctor reads your work files and finds known old forms. It shows each exact fix. It changes a file only after you review the fixes.

It finds three problems:

- A task ID with a lower-case `t`, such as `t3`. Make Docs writes `T3`.
- A phase file with no status line, where every task is checked.
- A phase file that says `active` or `open`, below a backlog index that says `completed`.

1. Commit your work, so you can see and undo the changes with Git.

2. Run the check:

   ```bash
   make-docs project doctor check
   ```

   ```text
   Project doctor: Found 2 lower-case task IDs on 2 lines in 1 file: 2 task lines and 0 prose references, and 1 phase file with no status line whose tasks are all checked. Nothing changed.

   docs/work/2026-11-25-w2-r0-old-style/01-tidy.md
     line 11: t1 -> T1 (task line)
       now:   - [x] t1: Sort the seed list.
       fixed: - [x] T1: Sort the seed list.
     line 4: add status: "completed" (status line)

   Review digest: <digest>
   Next: Review each finding. Go to the project folder and run `make-docs project doctor fix --review <digest>` there to apply the fix. Project folder: <project folder>
   ```

3. Read each finding. A "prose reference" is a `t` and a number in a sentence. It can be something that is not a task ID, so look at each one. To leave a file or a folder out, run the check again with `--exclude <path>`.

4. Run the fix line that the check printed:

   ```bash
   make-docs project doctor fix --review <digest>
   ```

   ```text
   Project doctor fix: Changed 2 task IDs and added 1 status line in 1 file. No other text changed.
   Changed: docs/work/2026-11-25-w2-r0-old-style/01-tidy.md (3) backup: .make-docs/backup/operations/<id>/1-before
   ```

   The result also says how to undo the fix. For files that Git tracks, it prints a command that works from any folder:

   ```text
   Undo command: git -C "<project folder>" restore -- "docs/work/2026-11-25-w2-r0-old-style/01-tidy.md"
   ```

   This command also drops any earlier uncommitted edit in those files. If the command shows `PATH_1`, the text above it gives the real path. Put that path in place of `PATH_1`, with quotes around it. [Put a value in a command](workflows-recording-evidence-and-checking-results.md#put-a-value-in-a-command) shows the quotes for each shell.

5. Run `make-docs project doctor check` again. It says "No problems found".

If a file changed after the check, the digest doesn't match and the fix stops. Run the check again and use the new digest. If you used `--exclude` in the check, use the same values in the fix.

The fix edits files below `docs/work/`. When your project uses the work store, run `make-docs project checkpoint` after the fix.

## Check paths and Markdown style

Two more pairs of commands check your documents. Each `validate` command only reads. Each `repair` command shows its changes and writes them only with `--apply`.

```bash
make-docs project paths validate
make-docs project paths repair
make-docs project markdown validate
make-docs project markdown repair
```

The paths check finds links and paths that work only on your computer, such as a path that starts in your home folder.

## If it fails

| Message | Meaning | What to do |
| --- | --- | --- |
| "Installation ownership needs review." | The Store knows this project, but not at this folder. | Do the `Next:` step. It is a move, a separate checkout, or a release. |
| "Blocker: The source path still exists." | The old folder is still there, so this folder can't take over its checkout. | If you want both folders, register a separate checkout. If you moved the folder, delete the copy that is left at the old path, then preview again. |
| `State: portable-unregistered` | The folder has a project ID, but its install on this computer is not finished. | Run `make-docs setup --adopt`. |
| "There is no foreign path claim here." | No different project holds this folder. A release is not necessary. | Run `make-docs project state status` and do its `Next:` step. |
| "Invalid input … review: Invalid string" | The `--review` value is not a digest from a preview or a check. | Run the `preview` or `check` command again and copy its digest. |
| Setup is "blocked" and names a file below `.make-docs/system/` | You changed a copy of a resource. | Run setup again and keep the file, or add `--conflicts keep`. |
| "Invalid make-docs config" with a `personas` line | An entry in `.make-docs/config.yaml` breaks a rule. | Fix the field that the message names. See [Add a Persona](#add-a-persona). |
| "The fix stopped. The review digest does not match the project now." | A file changed after the doctor check, or the `--exclude` values differ. Nothing changed. | Run `make-docs project doctor check` again and use the new digest. |

## Related resources

- [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md)
- [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
- [Using MCP with Agents](cli-using-mcp-with-agents.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
