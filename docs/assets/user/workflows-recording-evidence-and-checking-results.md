---
title: Recording Evidence and Checking Results
kind: guide
path: workflows
persona: user
status: draft
order: 40
tags:
  - evidence
  - findings
  - checks
  - user-testing
  - work
applies-to:
  - cli
  - skills
  - work
related:
  - "cli-reference-work-and-backlog.md"
  - "cli-reference-factory-and-checks.md"
  - "cli-reference-setup-projects-and-mcp.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "workflows-running-the-factory.md"
  - "skills-installing-and-managing-skills.md"
---

# Recording Evidence and Checking Results

## Overview

Use this guide to keep proof with your work and to check results before you accept them. It covers four tasks:

- Record evidence for a phase, such as a test run or a review.
- Track review findings until each one is resolved.
- Move evidence to a different computer.
- Run the `check` commands and a user test.

Evidence lives in the Store, which is the folder where Make Docs keeps its records. It isn't in Git. Your agent records most evidence for you while it works. You mostly read it.

The evidence history, checkpoints, findings, export, and import need Make Docs 2.2.0 or later.

## Before you begin

You need:

- Make Docs set up in the project, with a usable Store. See [Installing Make Docs](getting-started-installing-make-docs.md).
- A backlog in the work store. See [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md).

The examples use the phase `"W1 R0 P1"` of a small project. You can also name a phase by the path of its file.

## Record one piece of evidence

Use this for proof that has its own shape, such as the result of a test run.

1. Put the proof in a JSON file. For example, `test-run.json` holds:

   ```json
   {"command":"npm test","result":"passed","tests":12}
   ```

2. Record it. `--kind` is a short name that you choose for the kind of proof.

   ```bash
   make-docs work evidence record "W1 R0 P1" --kind test-run --payload-json test-run.json
   ```

   You see a result with `"status": "recorded"`, the phase file, the kind, and the time.

3. Read it back:

   ```bash
   make-docs work evidence read "W1 R0 P1"
   ```

   You see the newest record of each kind for that phase.

## Save a checkpoint of a phase

A checkpoint saves the state of a phase in one step: its tests, its review, its findings, and its notes. Either all of it is saved, or none of it.

1. Choose a checkpoint ID, such as `p1-review-1`. Each ID is used one time in the project, so put the phase in the name. If the command fails part way, run it again with the same ID and the same values. Make Docs then saves nothing twice.

2. Save the checkpoint:

   ```bash
   make-docs work evidence checkpoint "W1 R0 P1" --checkpoint-id p1-review-1 --validation-status passed --validation-command "npm test" --review-status passed --note "Checked on a phone."
   ```

   You see:

   ```json
   {
     "status": "recorded",
     "result": [
       "p1-review-1:validation",
       "p1-review-1:review",
       "p1-review-1:note:1"
     ],
     "checkpointId": "p1-review-1",
     "retrySafe": true
   }
   ```

The status values are `passed`, `failed`, `defects-found`, `waived`, `pending`, `not-run`, `skipped`, `blocked`, `committed`, `pushed`, and `not-required`. Use the ones that fit the option. For all the options, run `make-docs work evidence checkpoint --help`.

This command is not `make-docs project checkpoint`. That command keeps the work files and the work store the same.

## Track a finding until it is resolved

A finding is a defect that a review found. A finding stays open until you resolve it. A later review that passes doesn't close it.

1. Put the finding in a JSON file. Each finding has an ID, a severity, and a summary. For example, `findings.json` holds:

   ```json
   [{"findingId":"F1","severity":"minor","summary":"The schedule shows no time zone."}]
   ```

2. Record it with the review:

   ```bash
   make-docs work evidence checkpoint "W1 R0 P1" --checkpoint-id p1-review-2 --review-status passed --findings-json findings.json
   ```

3. Read the evidence. The review shows the open finding, and its status isn't a clean pass:

   ```json
   {
     "effectiveStatus": "passed-with-open-findings",
     "openFindings": [
       {"findingId": "F1", "severity": "minor", "summary": "The schedule shows no time zone."}
     ],
     "status": "passed"
   }
   ```

4. After the fix, resolve the finding and give the reason:

   ```bash
   make-docs work evidence checkpoint "W1 R0 P1" --checkpoint-id p1-review-3 --resolve F1 --reason "The schedule now shows the time zone."
   ```

5. Read the evidence again. The review has no `openFindings`, and the status is `passed`.

While a finding is open, Make Docs refuses to record the closeout of the phase as passed. The refusal has the code `open-findings`. It names each open finding and prints the command that resolves it.

## Read the history

`make-docs work evidence read` shows the newest record of each kind. To see the earlier records, add `--history`:

```bash
make-docs work evidence read "W1 R0 P1" --history
```

You see the latest 50 records, newest first, each with its ID, its kind, and where it came from: a checkpoint, a single record, or an import. When more records exist, the result has a `before` value. Add `--before <event-id>` with that value to see the next page. A write that was refused isn't in the list. Nothing is overwritten.

## Move evidence to a different computer

Evidence isn't in Git, so a different computer doesn't get it when it pulls. Move it as one file.

1. On the first computer, in the project folder, export. The file must not exist yet.

   ```bash
   make-docs work evidence export --out evidence.json
   ```

   You see `"status": "exported"` and the number of records.

2. Copy `evidence.json` to the other computer. Don't edit it.

3. On the other computer, in the same project, import:

   ```bash
   make-docs work evidence import evidence.json
   ```

   You see `"status": "imported"` and the number of added records. For each phase, the result says if the file continues the record of this Store.

The result can also have a `command` value for a phase. That command records the imported value again on this computer. The value is JSON text, so `\n` in it means a new line, and `\"` means a double quote. For the words `VALUE_1`, `findings.json`, and `payload.json`, see [Use a printed evidence command](#use-a-printed-evidence-command).

Import checks the whole file first. It adds all of it, or nothing. If you run the import again, it adds `0` records. Imported records are history only. They give no permission to an agent.

## Use a printed evidence command

Some messages print an evidence command for you. The command works in macOS and Linux shells, PowerShell, and Windows Command Prompt. Text after the command tells you what to fill in first:

```text
make-docs work evidence checkpoint VALUE_1 --review-status passed --findings-json findings.json
Replace VALUE_1 with this value as one argument, using your shell's quoting rules:
W1 R0 P1
Before running the command, save this JSON as findings.json in the folder where you run it. If that name is in use, choose another name for the file and change it in the command:
[{"findingId":"F1","severity":"minor","summary":"The schedule shows no time zone."}]
```

1. Put each value in place of its `VALUE_` word. If the value has a space, put double quotes around it, such as `"W1 R0 P1"`. If it has a quote or a special character, see [Put a value in a command](#put-a-value-in-a-command). A value in angle brackets, such as `<reason>` or `<unit>`, is only a name for what is missing. Type your own text there.
2. If the command names `findings.json` or `payload.json`, save the JSON under that name in the folder where you run the command. The name can already be in use there. Then choose a different name, and change it in the command too.
3. If the message says that a value is wrong, correct it. Then run the command.

### Put a value in a command

Use this when a command shows `VALUE_1` or `PATH_1`. Quotes keep the whole value together. The example value is `it's marked "done"`:

| Where you type | What to do | Example |
| --- | --- | --- |
| macOS or Linux | Put single quotes around the value. Write each single quote inside it as `'\''`. | `'it'\''s marked "done"'` |
| PowerShell 7.3 or later | Put single quotes around the value. Write each single quote inside it two times, also a curly one (`’`). | `'it''s marked "done"'` |
| Windows PowerShell 5.1 | Do the same. Also write each double quote inside the value as `\"`. | `'it''s marked \"done\"'` |
| Command Prompt | Put double quotes around the value. Write each double quote inside it as `\"`. | `"it's marked \"done\""` |

Use PowerShell if the value contains `%` or if it combines a double quote with `&`, `|`, `<`, `>` or `^`. Command Prompt can expand part of the value or run it as a separate command.

## Check your documents

The `check` commands read your project and report problems. They change nothing. Run them before you plan work or accept a result.

| Command | Use it to check | When it finds a problem |
| --- | --- | --- |
| `make-docs check prd` | That your PRDs describe the product, and not edits to it. | It exits with 1 and names each finding. |
| `make-docs check decomposition` | The result of the `decompose-codebase` Skill. | It exits with 1 and names each finding with its rule and its file. |
| `make-docs check performance-evidence` | The shape and the links of performance evidence records. It runs no benchmark. | It exits with 1. |

Run them in the project folder:

```bash
make-docs check prd
```

A good result has `"status": "passed"`. An exit with 1 means that the check found a problem in your files. The tool didn't fail. Read each finding and fix the file that it names.

Two `project` commands also read your documents and change nothing:

```bash
make-docs project markdown validate
make-docs project relations list
```

The first command checks the Markdown style of your documents. You see `No style findings.` or a list of findings. The second command lists the links between your documents, such as Markdown links and `related:` entries. For their options, see the [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md).

## Run a user test

A user test answers one question: can a new user reach a goal with no help? A fresh tester gets only the goal. The tester is a person, or an agent that has not seen your project. A facilitator watches and records what happened.

1. Make sure that your agent tool has the `naive-uat` Skill. See [Installing and Managing Skills](skills-installing-and-managing-skills.md).

2. Say to your agent tool, with your own goal:

   > Run a user test for this goal: a new user installs the app and adds a first plant.

3. The agent decides first if a test is needed now. If it is, the agent writes the scenario, selects the Persona, starts a fresh tester, and records the evidence and the result. For the `user` Persona, the test records go below `docs/assets/user/testing/`.

4. Read the result. It is one of `clear`, `friction`, `blocked`, `invalid-run`, or `not-needed-now`. Each finding says what stopped or slowed the tester.

The agent checks each record with a `make-docs check uat` command. To see which Persona a test uses, run:

```bash
make-docs check uat persona
```

You see `"valid": true` and the Persona, which is `user` unless you name a different one with `--persona <slug>`.

## If it fails

| What you see | Meaning | What to do |
| --- | --- | --- |
| `checkpoint-id-conflict` | The checkpoint ID already holds different values. Nothing was saved. | Run the command again with the first values, or use a new `--checkpoint-id`. |
| `open-findings` | A finding of this phase is still open. Nothing was saved. | Fix the defect. Then run the `--resolve` command that the message prints, with your own reason. See [Use a printed evidence command](#use-a-printed-evidence-command). |
| "Invalid … payload. Use the following command with corrected values" | A typed record has a wrong or missing field. Nothing was saved. | Correct the values in the printed command. See [Use a printed evidence command](#use-a-printed-evidence-command). |
| "Invalid finding-resolution payload." | `--resolve` had no reason. | Add `--reason "<reason>"`. |
| `evidence-import-invalid` | The evidence file changed after the export. Nothing was imported. | Export the file again on the first computer. |
| "file already exists" on export | The `--out` file exists. Export writes only a new file. | Give a new file name, or remove the old file. |
| "No docs/work wave directory found for W1 R0." | No folder below `docs/work/` has that coordinate. | Check the coordinate against the wave and revision folders under `docs/work/`. Use `make-docs backlog snapshot --target-root .` to include archived work. |
| "This computer has no Make Docs Store." | Setup did not run on this computer. Nothing changed. | Run `make-docs setup` in the project. |
| "Invalid input for operation …" from `check uat` | The command had no record to check, or a field is missing. | Add `--payload-json <file-or-json>`, and add the field that the message names. |

## Related resources

- [Work and Backlog Reference](cli-reference-work-and-backlog.md)
- [Factory and Checks Reference](cli-reference-factory-and-checks.md)
- [Setup, Projects, and MCP Reference](cli-reference-setup-projects-and-mcp.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Running the Factory](workflows-running-the-factory.md)
- [Installing and Managing Skills](skills-installing-and-managing-skills.md)
