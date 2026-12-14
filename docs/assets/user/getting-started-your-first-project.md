---
title: Your First Project
kind: guide
path: getting-started
persona: user
status: draft
order: 20
tags:
  - onboarding
  - tutorial
  - design
  - plan
  - work
applies-to:
  - cli
  - docs
  - work
related:
  - "getting-started-installing-make-docs.md"
  - "workflows-how-make-docs-stages-fit-together.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "cli-using-mcp-with-agents.md"
  - "troubleshooting-common-errors.md"
---

# Your First Project

## Overview

This page takes one small idea from the first sentence to one finished task. You talk to your agent. The agent writes the documents and does the work. You read each result and approve it.

The example is a small app named `garden`. Its first release shows a list of your plants. Put your own idea in place of the example.

You get four kinds of documents, in this order:

| Document | It answers | Where it goes |
| --- | --- | --- |
| Design | What do you want, and why? | `docs/designs/` |
| Plan | How will the work be done, and in which steps? | `docs/plans/` |
| PRD | What must the product do? | `docs/prd/` |
| Work backlog | Which tasks are there to do? | `docs/work/` |

## Before you begin

You need:

- Make Docs installed, and `make-docs setup` done in the project folder. See [Installing Make Docs](getting-started-installing-make-docs.md).
- An agent tool, such as Claude Code or Codex, open in the project folder.
- A connection between the agent tool and Make Docs. Setup offers it. See [Using MCP with Agents](cli-using-mcp-with-agents.md).

## Step 1: ask for a design

1. Say to your agent:

   > Write a design for the first release of my garden app. It shows a list of my plants and the date of the last watering. Keep it small.

2. The agent can ask you a few questions. Answer them in plain words.

3. The agent writes one file in `docs/designs/`. Its name starts with the date, such as `2026-11-25-first-release.md`.

4. Read the design. Check that it says what you want and what you don't want.

**You approve:** the design. Say "approved", or say what to change.

## Step 2: ask for a plan

1. Say:

   > Write a plan for this design.

2. The agent shows you the plan in the chat first. Check the goal, what is in scope, and the phases. A phase is one step of the plan. The example has two phases: Build and Ship.

3. Say "approved", or say what to change. After you approve, the agent saves the plan as a folder in `docs/plans/`, such as `2026-11-25-w1-r0-first-release/`. The folder holds `00-overview.md` and one file for each phase.

   The text `w1-r0` is the coordinate of the work. It means wave 1, revision 0. Your first piece of work is wave 1. See [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md).

**You approve:** the plan. Your approval saves the plan only. The agent writes nothing more until you ask for it in Step 3.

## Step 3: ask for the PRDs and the work backlog

1. Say:

   > Execute the approved plan. Write the PRDs and the work backlog.

2. The agent writes the PRDs in `docs/prd/`. `00-index.md` lists them. A PRD says what the product must do.

3. The agent writes the work backlog as a folder in `docs/work/`, with the same name as the plan folder. It holds `00-index.md` and one file for each phase. Each phase file has tasks with check boxes:

   ```text
   - [ ] T1: Add the plant list.
   - [ ] T2: Show the date of the last watering.
   ```

4. Read the requirements and the tasks. You must be able to check each requirement later. Each task must be small and clear.

**You approve:** the requirements and the tasks. Say what to change, if anything.

## Step 4: see the work

1. In the project folder, run:

   ```bash
   make-docs project checkpoint
   ```

   The first time, Make Docs reads the backlog and tells you what is ready:

   ```text
   Checkpoint: 3 files imported.
     Imported: docs/work/2026-11-25-w1-r0-first-release/00-index.md
     Imported: docs/work/2026-11-25-w1-r0-first-release/01-build.md
     Imported: docs/work/2026-11-25-w1-r0-first-release/02-ship.md
   Ready work (1). Next:
     W1 R0 P1: Phase 1: Build (docs/work/2026-11-25-w1-r0-first-release/01-build.md)
   Claim the first one: make-docs work claim W1 R0 P1 --claimant <name> --expected-version 1
   ```

2. To see the ready work at any time, run:

   ```bash
   make-docs work next
   ```

   Phase 2 waits until phase 1 is closed. This command changes nothing.

## Step 5: finish one task

1. Say to your agent:

   > Do task T1 of phase 1. Close it when it is done.

2. The agent builds the plant list and tests it. Then it closes the task in Make Docs. The agent reports a line such as:

   ```text
   Closed W1 R0 P1 T1 as done, and released its claim.
   ```

3. Look at the result. Run the app, and read the change.

4. Open `docs/work/2026-11-25-w1-r0-first-release/01-build.md`. The task is ticked:

   ```text
   - [x] T1: Add the plant list.
   ```

   If the box is not ticked yet, run `make-docs project checkpoint`.

5. Commit the change, or ask the agent to commit it.

**You approve:** the result of the task. If it isn't right, say what to change. The agent corrects it.

You have now taken one idea to one finished task. To continue, ask for the next task, or say "Do the next ready work."

## What you approved

| Step | The agent made | You approved |
| --- | --- | --- |
| 1 | A design | What you want |
| 2 | A plan | How the work is done |
| 3 | The PRDs and a work backlog | What the product must do, and the tasks |
| 5 | One finished task | The result |

You don't always need all four documents. See [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md).

## If it fails

| What you see | Meaning | What to do |
| --- | --- | --- |
| The agent has no Make Docs tools | The agent tool didn't read its settings again, or it has no connection. | Start the agent tool again. Then see [Using MCP with Agents](cli-using-mcp-with-agents.md). |
| "This computer has no Make Docs Store." | Setup did not run on this computer. | Run `make-docs setup` in the project folder. |
| "This checkout is not bound to the Store" | The Store exists, but setup did not run in this project folder. | Run `make-docs setup` in the project folder. |

For a different error, see [Troubleshooting Common Errors](troubleshooting-common-errors.md).

## What to do next

- Find, claim, and close work yourself: [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md).
- Let agents do a whole backlog with a review of each result: [Running the Factory](workflows-running-the-factory.md).
- Choose how often the agent asks you: [Choosing Check-In or Decision Log](workflows-choosing-check-in-or-decision-log.md).
- Add Skills for your agent: [Installing and Managing Skills](skills-installing-and-managing-skills.md).

## Related resources

- [Installing Make Docs](getting-started-installing-make-docs.md)
- [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Using MCP with Agents](cli-using-mcp-with-agents.md)
- [Troubleshooting Common Errors](troubleshooting-common-errors.md)
