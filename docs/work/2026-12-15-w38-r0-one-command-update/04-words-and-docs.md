---
title: "Phase 4: Words and Docs"
kind: "work"
status: "active"
coordinate: "W38 R0 P4"
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/04-words-and-docs.md"
---

# Phase 4: Words and Docs

## Purpose

Tell people about the one command in every place where they meet an old version.

## Overview

Follow the [phase plan](../../plans/2026-12-15-w38-r0-one-command-update/04-words-and-docs.md). No shipped instruction text changes.

## Human Experience Outcome

- Impact and governing promise: `direct`, from the [design](../../designs/2026-12-15-one-command-update.md#human-experience-intent).
- Intended human outcome: A person who meets an old version reads one command that works for them.
- Human-facing surface: Refusal texts, status, help, README files, and user guides.
- Evidence: the acceptance cases below and an agent Human Experience Review under the [contract](../../../.make-docs/system/contracts/human-experience-contract.md).
- Executor: the implementation agent.
- Accepted obligation or deferral route: none.

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required-now` | Each printed command runs against its state. |
| Performance Testing | `not-needed-now` | No performance candidate. The long proof stays out of normal pull request checks |
| Guided Progress Review | `not-needed-now` | The agent reviews the real texts |
| Unassisted Goal Testing | `not-needed-now` | The owner's walk in P5 covers the real goal on real computers |

## Source PRD Docs

- [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-30, R-SETUP-CLI-31, R-SETUP-CLI-40 to R-SETUP-CLI-44, R-SETUP-CLI-47
- [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md): R-BARE-1, R-UPDATE-1, R-UPDATE-13, R-UPDATE-16
- [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md): R-UPGRADE-CLASS-15
- [PRD 38](../../prd/38-global-store-and-project-state.md): R-MIN-6, R-LIFE-13

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - Messages

### Tasks

- [x] T1: Name `make-docs update` in `upgrade-required`, the message for an older Store, `project state status`, and bare `make-docs`, but only where update fixes that folder. Keep the own next step of every other case.
- [x] T2: Fix the false "you edited" text for a pulled file and for older text.
- [ ] T3: Check every screen against real states, with real counts.
- [x] T6: Make Ctrl+C stop setup at every question. In 2.2.1 setup, Ctrl+C at an early question goes to the next question and does not stop setup. Setup must stop and say what changed and what did not.

### Acceptance criteria

- A53: Each printed next step runs against its state and gives the result that it names. It has the form that the person uses, and no folder path is inside the command.
- A54: The screens for the plan, the Store change, a pulled project, work in progress, the end, nothing to do, a Store that cannot change now, and a failed step say the right thing with real counts.
- A61: A pulled file is never called edited. The text says that the record of this computer is older, and it names `make-docs update`.
- A72: Ctrl+C at each question of setup stops setup at once. No later question follows. The text says what changed and what did not change, and the files and the Store agree with it.

## Stage 2 - Version check

### Tasks

- [x] T4: Add the check at most once a day for a person who runs bare `make-docs` in a terminal. Add the switch that turns it off. Move the entry of R-MIN-6 into the register table of PRD 38, and add its line to the Store table catalog in the same commit.

### Acceptance criteria

- A60: Bare `make-docs` in a terminal asks npm at most once a day and shows one line for a newer version. It never asks in agent, MCP, script, or CI runs, or when the person turned it off. A failed check shows nothing.

## Stage 3 - Guides

### Tasks

- [x] T5: Update the README files, the upgrade guide, the other user guides that name `update`, the help, and the draft release notes. Tell script users about exit code 2.

### Acceptance criteria

- A65: The README files, the upgrade guide, the release notes, and the help lead with the `npx` command for the first time and `make-docs update` after that.

## Dependencies

- The review of [P3](03-projects.md) passes. Since 2026-12-15, P2, P3, and P4 are built at the same time, with one combined review ([the order changed](00-index.md#the-order-changed-on-2026-12-15)).

## Closeout Notes

Open: T3, the review of this phase, and the acceptance cases on a packed candidate.

- The next steps of `upgrade-required`, of a pulled file, and of an older Store ran against a real project from the published 2.1.2. Each one led to `make-docs update`, which asked one question and settled the project. A second run asked nothing.
- Setup in 2.2.1 asked up to six more questions after Ctrl+C. Now each of the eight questions of a first setup ends the run, and no file changes. With an older Store, the text names the Store change that the person approved before the stop.
- The keys came through a pipe that acts as a terminal. A check in a real terminal is part of the acceptance cases.
- `setup --target --dry-run` took the flag as a folder name, so the look became a write. The value flags of setup now refuse it.
- T5: the [upgrade guide](../../assets/user/cli-upgrade-upgrading-make-docs.md) explains each reason that the plan, the stop screen, and the end screen can give. The [command reference](../../assets/user/cli-reference-setup-projects-and-mcp.md) lists each reason code of `--json`.
- Tests: [w38-r0-p4-words.test.ts](../../../packages/cli/tests/w38-r0-p4-words.test.ts).
