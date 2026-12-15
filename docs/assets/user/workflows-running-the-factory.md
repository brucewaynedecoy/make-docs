---
title: Running the Factory
kind: guide
path: workflows
persona: user
status: draft
order: 60
tags:
  - factory
  - agents
  - review
  - grants
  - saved-workflows
applies-to:
  - cli
  - skills
  - work
related:
  - "cli-reference-factory-and-checks.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "workflows-recording-evidence-and-checking-results.md"
  - "workflows-choosing-check-in-or-decision-log.md"
  - "skills-installing-and-managing-skills.md"
---

# Running the Factory

## Overview

The factory lets your agent tools do approved backlog work for you. One agent builds. A different agent reviews the actual work. Defects go back for correction. You hear only about the things that need you, and you accept the result at the end.

Use this guide to set the factory up, run it, answer its questions, and repair it when something changes.

Two facts to know first:

- The factory is off until you ask for setup.
- Make Docs never starts an agent tool. Your agent tool does the work. Make Docs checks each step and records it.

Words in this guide:

- **Workflow**: the factory plan of one project. It says which agent tool does each role.
- **Foreman**: the agent that leads a run. It gives jobs to the other agents and checks the results.
- **Test task**: a small trial that proves the plan works before real work starts.
- **Grant**: a permission that you give ahead of time for one named action, such as a merge.
- **Human channel**: the way that the factory reaches you, such as the chat of your agent tool.

## Before you begin

You need:

- Make Docs set up in the project, with a usable Store. See [Installing Make Docs](getting-started-installing-make-docs.md).
- A backlog that you approved, in the work store. See [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md).
- An agent tool that can read and write files, run commands, start a helper agent, wait for it, and read its result.
- The project connected to that agent tool. See [Setting Up Projects and Harness Access](cli-setting-up-projects-and-harness-access.md).

The examples use a project named `garden`, a workflow named `main`, and the backlog `W1 R0`.

## Step 1: install the two factory Skills

The `factory-setup` Skill sets a workflow up. The `factory` Skill runs it.

1. Review the change. It changes nothing:

   ```bash
   make-docs setup skills --skill-scope project --selected-skills factory,factory-setup --dry-run
   ```

   `--selected-skills` replaces the whole set of selected Skills. If the project has other Skills that you want to keep, add each one to the list.

2. Run the same command with no `--dry-run`.

You see a plan with the line `Selected skills: factory and factory-setup` and the Skill files. For more about Skills, see [Installing and Managing Skills](skills-installing-and-managing-skills.md).

## Step 2: set up a workflow

1. Say to your agent tool:

   > Use the factory-setup skill to set up a factory workflow for project garden.

   Some agent tools put a sign before the name of a Skill, such as `$factory-setup`. Use the form of your tool.

2. Setup finds your agent tools and learns what each one can do. It doesn't ask you for facts that it can find.

3. Answer the questions. Setup asks one decision at a time and gives its recommendation first. A clear "yes" takes the recommendation.

   | Question | What you choose |
   | --- | --- |
   | Workflow type | `build-then-review`: one builder and a separate reviewer. `lead-and-specialists`: the foreman splits one unit across specialists. `staged-backlog`: the foreman works through the ready units in order. |
   | Human channel | A tool that can send you a message and read your answer, or "wait in session": the factory asks in the chat and waits. |
   | Wake method | What starts the foreman again: an event, a schedule, or you. |
   | Limits | The usual limit is 3 correction rounds for one issue. |
   | Preflight | If the factory settles your choices before each unit. The recommendation is off. |
   | Added events | Other events that must always come to you. The recommendation is none. |
   | Grants | Permissions for actions such as a merge. The recommendation is no grant, so the factory asks you each time. |
   | Working copies | A separate working copy for each worker, or none. |
   | Known losses | Each thing that the workflow runs without, such as "No tool can wake on its own." You accept each one, or select a fix. |

4. Setup proves each capability that the roles need. Then it runs the test task: a fresh builder does one small job, and a separate fresh reviewer checks it.

5. Read the summary. It tells you, in plain words, the roles, the wake method, the human channel, the test task result, the losses that you accepted, the grants, and each manual step. A manual step is something that only you can do, such as a sign-in. Setup never does one for you.

Setup starts no run.

### What you see

Check the result yourself, in the project folder:

```bash
make-docs factory status
```

A workflow that is ready shows a line like this:

```text
  Workflow main: ready: it takes new work. Plan revision 1.
```

A workflow has one of four states:

| State | Meaning | What to do |
| --- | --- | --- |
| `draft` | A role has no proved tool, or the workflow is in the config but not saved. | Ask for the `factory-setup` Skill again. |
| `wired` | The plan is saved and proved, but no test task passed for this plan. | Ask for the `factory-setup` Skill again. It runs the test task. |
| `ready` | The workflow takes new work. | Go to Step 3. |
| `drifted` | Something changed after the last save, so the workflow takes no new work. | See [Repair a workflow that drifted](#repair-a-workflow-that-drifted). |

### If setup stops

Setup checks the tool, the Store, and the project first. It stops at the first missing part, names it, and saves nothing.

| Setup says | Meaning | What to do |
| --- | --- | --- |
| `store-unavailable` | This computer has no usable Store. | Run `make-docs setup` in the project. |
| `store-denied` | The agent has no permission to write to the Store. | Run `make-docs setup` in the project and give the agent tool access. |
| `store-unsafe` | The Store isn't safe to use. | Run `make-docs setup store check` and do the next step that it names. |
| `project-checkout-unclear` | The project has more than one folder, and setup can't tell which one you mean. | Tell the agent the path of the project folder. |

## Step 3: run work

1. Say to your agent tool, with your own workflow and scope:

   > Use the factory skill. Run workflow main of project garden on W1 R0.

2. The foreman checks that the workflow is `ready` and that each tool is still there. Then it works through the ready units: it claims a unit, gives the job to a builder, has a different agent review the result, sends defects back, and closes the unit when the review passes.

3. Do other things. The foreman takes the next ready unit on its own. You don't start the run again after each unit.

   If you chose the wake method `person` at setup, the factory runs only while you keep the session open. Don't close the session before the run ends. To continue later, ask for the factory again in a new session.

### What you hear

The factory tells you about these five events, and about any event that you added at setup:

1. An action that you gave no permission for, such as a merge, a deploy, a publish, or spending money.
2. A change to the outcome, the scope, or the acceptance criteria.
3. A correction that stops, because it fails the same way again or reaches its limit.
4. A missing tool, a missing permission, or a broken connection. A workflow that drifted is this event.
5. Work that is ready for you to accept, at the end of the scope.

You don't hear about routine progress. To look at any time, run `make-docs factory status` in the project folder. It shows each open job, its tool, its correction round, and who holds the claim.

## Answer a request for permission

When the foreman needs an action that no grant covers, Make Docs refuses the action and nothing changes. The foreman then sends you one message. It says what happened, what it needs, what the answer blocks, and what happens after you answer.

1. Read the message. For example, it asks for one merge of phase 2.
2. Answer in plain words, such as "yes, once" or "no".
3. On "yes, once", the foreman saves a grant for one use, uses it, and continues. A grant for one use can't be used again.

To see the grants of a workflow and each use, run:

```bash
make-docs factory workflow show main
```

## When a correction reaches its limit

The reviewer sends each defect back to the builder. You don't need to act. Each issue has its own count of correction rounds.

When one issue reaches the limit, only that issue stops. The foreman tells you once, and other issues continue. You then choose what to do: change the work, accept the limit, or allow one final attempt.

A final attempt is possible only when the workflow names a model and an effort for it. You choose them at setup. Make Docs allows one final attempt for an issue. This needs 2.2.0 or later.

The foreman does these steps in order:

1. It checks that the workflow has a final selection. With none, there is no final attempt.
2. It checks if you already gave permission for this attempt. If you did, it saves that permission as a grant and doesn't ask you again.
3. With no permission, it asks you one time. It names the issue, the rounds so far, and the exact model and effort.
4. If you say yes, it saves a grant for one use. The grant is used when the foreman reserves the attempt, before the tool starts:

   ```text
   Final attempt reserved for F1. The grant was used. No tool has launched yet.
   ```

Make Docs refuses a second final attempt for the same issue.

## Accept the result

A unit that passed review is not yet accepted by you. You accept the whole scope one time, at the end.

1. The foreman sends one request. It lists each unit with its result, its correction rounds, and a link to its evidence.
2. Answer "accept", or say what to change.
3. On "accept", the factory records your answer and ends the run. On a change, it opens the change as new work and tells you the plan.

To read the evidence yourself, see [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md).

## Repair a workflow that drifted

A tool can change after setup. A workflow that drifted takes no new work until you repair it. `make-docs factory status` names the reason and prints a `Next:` step for it.

| Reason | Meaning | The repair |
| --- | --- | --- |
| `config-changed` | The entry of the workflow in `.make-docs/config.yaml` changed by hand. | Undo the edit. The workflow is ready again with no new test task. Or ask for the `factory-setup` Skill again to save the change. |
| `tool-missing` | A tool of the workflow is gone from this computer. | Bring the tool back. When your agent reports it again, the workflow is ready. Or ask for setup again to use a different tool. |
| `tool-version-changed` | A tool has a new version, and its proof is for the old one. | Ask for the `factory-setup` Skill again. It proves the tool and runs a new test task. |
| `binding-changed` | Your saved choices or a proved fact about a tool changed. | Ask for the `factory-setup` Skill again. |

A setup that runs again updates the same workflow and shows you what changed.

## Choose the model and the effort for a role

A workflow can name the provider, the model, and the effort for each role. Tell your agent which ones you want at setup. This needs 2.2.0 or later.

Make Docs accepts only a choice that the tool offers. It never selects a different model for you. If the tool doesn't offer the choice, the save stops and shows what the tool does offer:

```text
Selection for builder is not in the catalog.
Listed: fixture-provider / fixture-model. Efforts: standard, extended.
Next: Read the bound tool's listing and save its catalog.
Reason code: model-not-in-catalog. Nothing changed.
```

An effort that the tool doesn't offer gives `effort-not-supported` with the same list. Select one of the listed choices. A role with no choice uses the usual model of its tool.

<a id="use-a-workflow-plan-in-another-project"></a>

## Use a saved workflow in another project

A saved workflow (`factory pattern`) is the part of a workflow that you can move. It holds the shared settings (the `factory:` block in `.make-docs/config.yaml`) of one workflow: the type and the roles. It holds no part of your setup (this computer's part, in the Store): no tools, no proofs, no grants, and no test results. Each project proves its own tools. Saved workflows need 2.2.0 or later.

1. In the first project, make a saved workflow from a ready workflow.

   ```bash
   make-docs factory pattern save --from-workflow main --name Portable --target-root .
   ```

   The result prints the saved workflow as `<pattern-id>@<revision>`. Copy that text exactly. A new name starts at revision 1. If you save a changed one with a name that exists, the revision goes up, so don't type `@1` from memory.

2. Write that revision to a new file:

   ```bash
   make-docs factory pattern export <pattern-id>@<revision> --out portable.json
   ```

3. Copy `portable.json` to the other computer, and import it there:

   ```bash
   make-docs factory pattern import portable.json
   ```

   You see `Imported.` with the ID of the saved workflow and the revision, and the next command to run. Use that `<pattern-id>@<revision>` in the next steps.

4. In the folder of the other project, review what the saved workflow changes. This saves nothing:

   ```bash
   make-docs factory workflow save main --target-root . --pattern <pattern-id>@<revision>
   ```

   You see each field of the saved workflow with its value before and after, and a review digest.

5. Ask for the `factory-setup` Skill. Give the agent three things: the exact `<pattern-id>@<revision>`, the name of the workflow in this project (`main` here), and the review digest. Setup applies the saved workflow with that digest. The saved workflow brings no tools, so setup finds and proves the tools of this computer and connects them to the roles. Then it runs the test task, as in [Step 2](#step-2-set-up-a-workflow).

To see the saved workflows of this computer, run `make-docs factory pattern list`.

## Get the local factory copies back

Make Docs writes copies of each workflow to `.make-docs/factory/` in the project, for you to read. Make Docs never reads them. If they are lost or edited, write them again from the Store:

```bash
make-docs factory restore --target-root .
```

You see `Wrote the factory copies of project garden … again` and the names of the files. The copies hold no grant.

## Work in a folder with no Git

In a folder with Git, Git is the undo. In a folder with no Git, the foreman saves a backup of each file before a worker changes it. The backups are in `.make-docs/backup/factory/`, and the `README.md` file there says how to get a file back. Make Docs removes them when the work is accepted or closed, or after 30 days.

## Remove a workflow

1. Review the removal. With no `--review`, this command changes nothing:

   ```bash
   make-docs factory workflow clean main --target-root .
   ```

   You see each kind of Store record that the removal deletes, and the command that removes them. A removal can't be undone.

2. Run the command that the review prints. It has `--review <digest>`.

3. Remove the entry of the workflow from `.make-docs/config.yaml`. Make Docs never edits that entry. While it stays, the workflow shows as `draft`.

The removal is refused while a job of the workflow is open. Finish the job first.

## If it fails

| What you see | Meaning | What to do |
| --- | --- | --- |
| "This factory write names no project, so nothing changed." (`project-missing`) | A factory command that writes never uses the current folder. | Add `--target-root .` or `--project <name>`. |
| "… has no saved setup for a workflow named main." (`record-not-found`) | This computer has no saved setup for that name. The name can be wrong, or the workflow is only in the shared settings. | Run `make-docs factory workflow list` to see the names. If the list shows the workflow, save your setup for it. |
| "No factory workflow is in the config or saved yet." | Setup did not run for this project. | Do [Step 2](#step-2-set-up-a-workflow). |
| `grant-missing` | No grant covers the action. Nothing changed. | Answer the question that the foreman sends you. |
| `round-limit-reached` | One issue reached its correction limit. | See [When a correction reaches its limit](#when-a-correction-reaches-its-limit). |
| `review-mismatch` | The workflow changed after you reviewed the removal. | Run the review again. |
| `pattern-missing` | No saved workflow has that name. | Run `make-docs factory pattern list`, or import it. |
| The workflow is `wired`, `draft`, or `drifted` | The workflow isn't ready, so the foreman refuses to start. | Read the state table in [What you see](#what-you-see). |

## Related resources

- [Factory and Checks Reference](cli-reference-factory-and-checks.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md)
- [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md)
- [Installing and Managing Skills](skills-installing-and-managing-skills.md)
