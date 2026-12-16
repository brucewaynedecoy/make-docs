---
title: "Phase 3: Projects"
kind: "work"
status: "active"
coordinate: "W38 R0 P3"
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/03-projects.md"
---

# Phase 3: Projects

## Purpose

Update each safe project, and keep every other project as it is.

## Overview

Follow the [phase plan](../../plans/2026-12-15-w38-r0-one-command-update/03-projects.md). Setup and update use one apply function.

## Human Experience Outcome

- Impact and governing promise: `direct`, from the [design](../../designs/2026-12-15-one-command-update.md#human-experience-intent).
- Intended human outcome: Every safe project is done after one answer. Every other project is listed with its next step.
- Human-facing surface: The progress lines and the end screen.
- Evidence: the acceptance cases below and an agent Human Experience Review under the [contract](../../../.make-docs/system/contracts/human-experience-contract.md).
- Executor: the implementation agent.
- Accepted obligation or deferral route: none.

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required-now` | All fleet states, each with a second run, and all setup tests. |
| Performance Testing | `not-needed-now` | No performance candidate. The long proof stays out of normal pull request checks |
| Guided Progress Review | `not-needed-now` | The automated count of commands and questions answers the open question |
| Unassisted Goal Testing | `not-needed-now` | The owner's walk in P5 covers the real goal on real computers |

## Source PRD Docs

- [PRD 05](../../prd/05-installation-profile-and-manifest-lifecycle.md): R-INSTALL-PLAN-7, R-INSTALL-PLAN-8
- [PRD 15](../../prd/15-agent-instruction-ownership-and-managed-blocks.md): R-ROUTER-KEEP-1, R-ROUTER-KEEP-5
- [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md): R-UPGRADE-CLASS-4, R-UPGRADE-CLASS-5, R-UPGRADE-CLASS-15 to R-UPGRADE-CLASS-18
- [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md): R-MIG-2, R-UPDATE-8 to R-UPDATE-11, R-UPDATE-13, R-UPDATE-15, R-UPDATE-17
- [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md): R-HARNESS-24, R-HARNESS-25
- [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-42 to R-SETUP-CLI-46

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - One apply function

### Tasks

- [ ] T1: Move the apply part of setup out of `packages/cli/src/cli.ts` with no change in behavior. Run all setup tests. Commit this alone.
- [x] T2: Use it in `update`, with the second check right before each write.

### Acceptance criteria

- A50: A project is written as a whole or not at all. A file that changed after the screen is not written. Bytes outside the block stay. A recorded file that is missing is not made again. The 2.0.9 changes work with and without local resource copies.
- A64: Setup and update give the same files and the same records for the same project. All setup tests pass after the move.

## Stage 2 - Project rows

### Tasks

- [ ] T3: Apply the group of each project. Keep one failure away from the other projects.
- [ ] T4: Add the two named groups: files that are already new, and older text.
- [ ] T5: List a project from before version 2 with its next step and no second question.
- [ ] T6: Show an agent entry that names an npx folder before the question, with its repair step.

### Acceptance criteria

- A23: In the Store, folder here, safe: updated.
- A24: New files are already there, from `git pull`: only this computer's record is updated. The file does not change.
- A25: Older Make Docs text with a newer record, from a branch change or `git restore`: its own group "Older Make Docs text, cause unknown", with every path and the new text before the Yes. Only when Git has the same text committed, with no change in it. Otherwise the project needs the person.
- A26: Already done: listed as done.
- A27: Other uncommitted work in the project: updated. The screen says that the work stays.
- A28: A merge is not finished, or a managed file is in conflict: needs you.
- A29: The known remote branch changed the same managed files: "Run `git pull`, then run update again".
- A30: The branch is behind its remote, and the managed files did not change there: updated when it is safe, with the last known count and "Run `git pull` before you commit".
- A31: Project with several branches: the update goes to the branch that is open now, and the screen names it.
- A32: Nested project with its own ID: its own row.
- A33: Linked Git worktree: its files are never written. One line with the count, a record update after a merge, or "merge the updated branch, then run update again".
- A34: An agent works in it now: only that project is skipped, when the Store does not need a change.
- A35: Edited block, unverified record, foreign claim, no evidence, unfinished operation, or a recorded file that is missing: needs you.
- A36: Folder gone: one line with the count. Nothing is deleted.
- A37: Drive not connected: its own line.
- A38: On disk, not in the Store: not searched. The current folder is checked. The end screen says how to add others.
- A49: One project that fails does not stop the others. A lost Store or a failed Store change stops everything after it.
- A51: Agent files have the same bytes before and after. No run from npx saves a temporary path. An entry that names an npx folder is shown before the question with its repair step.
- A57: No commit, push, pull, fetch, or branch change happens. No record is deleted, and no copy of the tool is removed. PATH stays the same, and no process is stopped. The approved updates of copies, records, and project files are allowed.
- A62: A project from before version 2 is listed with its next step. It adds no second question.

## Stage 3 - Starting points and the end screen

### Tasks

- [ ] T7: Add the end screen, the commit command for each Git repository, and the text for an agent.
- [ ] T8: Run every starting point with the candidate in the fleet, two times each.

### Acceptance criteria

- A1: From "2.0.9, older Store", the run does what is left: tools, Store, projects. Questions: 1. The second run changes nothing.
- A2: From "2.1.1 or 2.1.2, schema 9, nothing done", the run does what is left: tools, Store, projects. Questions: 1. The second run changes nothing.
- A3: From "2.2.0 or 2.2.1 installed, schema 9 still", the run does what is left: tools, Store, projects. Questions: 1. The second run changes nothing.
- A4: From "2.2.0 or 2.2.1, schema 10, one or two projects done, then gave up (the Mini now)", the run does what is left: tools and the other projects. Questions: 1. The second run changes nothing.
- A5: From "Schema 10, one copy still 2.1.x", the run does what is left: the old copy and the projects. Questions: 1. The second run changes nothing.
- A6: From "Tool is the newest, projects are left", the run does what is left: projects only. Questions: 1. The second run changes nothing.
- A7: From "Setup cancelled in one project", the run does what is left: a normal project. Questions: 1. The second run changes nothing.
- A8: From "Setup failed in one project", the run does what is left: that project is listed, the rest runs. Questions: 1. The second run changes nothing.
- A9: From "Updated on another Mac, then pulled", the run does what is left: records only. Questions: 1. The second run changes nothing.
- A10: From "Setup cancelled after it changed some files", the run does what is left: that project is listed, the rest runs. Questions: 1. The second run changes nothing.
- A11: From "Schema 9, with updated files pulled from another Mac", the run does what is left: tools, Store, projects, records. Questions: 1. The second run changes nothing.
- A12: From "One new and one old copy, in both PATH orders", the run does what is left: the old copy and the rest. Questions: 1. The second run changes nothing.
- A13: From "No installed copy (npx only)", the run does what is left: store and projects. No copy is installed. Questions: 1. The second run changes nothing.
- A14: From "A project changed its branch after the update", the run does what is left: its own named group. Questions: 1. The second run changes nothing.
- A15: From "The `ursa` shape: `main` far behind its remote, several branches and more than 60 worktrees, uncommitted work, a root project that needs the person, and nested projects that are safe", the run does what is left: the nested projects are updated on the open branch with the "pull before you commit" note. The root is listed. Worktrees are one line. When the remote changed the same files, the nested projects say "pull first". Questions: 1. The second run changes nothing.
- A16: From "The `ursa` shape again, after `git pull` and after a branch change", the run does what is left: nothing, or the named group. Questions: 0 or 1. The second run changes nothing.
- A17: From "This command stopped after a tool, the Store, inside a project, or after project 3", the run does what is left: the rest. A half-written project is recovered or listed. Questions: 1. The second run changes nothing.
- A18: From "The old `make-docs update` was run first", the run does what is left: the rest. Questions: 1. The second run changes nothing.
- A19: From "Only problem projects are left", the run does what is left: lists them. Questions: 0. The second run changes nothing.
- A20: From "All done", the run does what is left: says so. Questions: 0. The second run changes nothing.
- A21: From "Agents hold live work, and the Store must change", the run does what is left: names them, changes nothing. Questions: 0. The second run changes nothing.
- A22: From "Agents hold live work, and the Store is done", the run does what is left: skips only the busy projects. Questions: 1. The second run changes nothing.
- A56: The commit command names only the changed files, for each Git repository. New files get `git add` first. A file with the person's own uncommitted text gets a warning.

## Dependencies

- The review of [P2](02-approval-tools-and-store.md) passes. Since 2026-12-15, P2, P3, and P4 are built at the same time, with one combined review ([the order changed](00-index.md#the-order-changed-on-2026-12-15)).

## Closeout Notes

The code of this phase is written. The combined review and its short re-check are done, and the last three points are repaired with a test for each (row 44 of the W38 R0 decision log). The status stays `active`, because tasks are open. This note proves no acceptance case. Only T2 is ticked.

- T1: `packages/cli/src/project-apply.ts` holds the shared function. Setup and update use it. The task is open, because no full run with all setup tests is recorded as a pass after the move (A64).
- T2 to T4: `packages/cli/src/self/update/apply-projects.ts` plans each project again right before its write, compares it with the approved plan, and writes that same new plan. The tests of T2 are in [w38-r0-p3-apply-projects.test.ts](../../../packages/cli/tests/w38-r0-p3-apply-projects.test.ts) and [w38-r0-p3-links.test.ts](../../../packages/cli/tests/w38-r0-p3-links.test.ts).
- T3 and T4 are open: the demonstrations cover a part of the groups, and not on the final commit.
- T5 and T6 are open, because no test covers them (A62, A51). Their code: the plan of [P1](01-read-only-plan.md) lists these cases, and the end screen repeats them.
- T7: `packages/cli/src/self/update/render-end.ts` makes the end screen. Tests cover the commit command and the lists. The task is open, because no test covers the text for an agent.
- T8 belongs to the acceptance tests and is open.
- After a hard stop, the next run lists that project with one step: `project state recover` with `--resume` when the plan was saved whole, or with `--rollback` when it was not, and `setup store clean` when only the lock is left. A failed write in a run that goes on gets its old files back at once.
- Two old faults stood in the way and are repaired: the ownership rule did not accept the record that setup writes for a Skill body ([PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-2), and `make-docs setup skills` failed in a project that was not updated yet.
- After the combined review: `update` writes no file with a second name ([PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) R-UPDATE-19), and a Skill link or copy must be exactly the recorded one. `setup` still writes through a hard link, as before.
