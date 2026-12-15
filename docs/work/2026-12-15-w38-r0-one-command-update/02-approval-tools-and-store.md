---
title: "Phase 2: Approval, Tools, and Store"
kind: "work"
status: "active"
coordinate: "W38 R0 P2"
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/02-approval-tools-and-store.md"
---

# Phase 2: Approval, Tools, and Store

## Purpose

Ask the one question, update every copy of the tool, and change the Store.

## Overview

Follow the [phase plan](../../plans/2026-12-15-w38-r0-one-command-update/02-approval-tools-and-store.md). Nothing is written before the Yes.

## Human Experience Outcome

- Impact and governing promise: `direct`, from the [design](../../designs/2026-12-15-one-command-update.md#human-experience-intent).
- Intended human outcome: One answer updates every copy and the Store. A stop leaves a computer that works.
- Human-facing surface: The question, the progress lines, and the stop screens.
- Evidence: the acceptance cases below and an agent Human Experience Review under the [contract](../../../.make-docs/system/contracts/human-experience-contract.md).
- Executor: the implementation agent.
- Accepted obligation or deferral route: none.

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required-now` | Fleet states with a stop at each point. |
| Performance Testing | `not-needed-now` | No performance candidate. The long proof stays out of normal pull request checks |
| Guided Progress Review | `not-needed-now` | OG-1 already showed the real lists to the owner |
| Unassisted Goal Testing | `not-needed-now` | The owner's walk in P5 covers the real goal on real computers |

## Source PRD Docs

- [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md): R-SELF-2, R-SELF-3, R-UPDATE-2, R-UPDATE-4, R-UPDATE-6, R-UPDATE-7, R-UPDATE-12
- [PRD 38](../../prd/38-global-store-and-project-state.md): R-LIFE-3, R-LIFE-10 to R-LIFE-12
- [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-39 to R-SETUP-CLI-42
- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md): R-FLEET-3

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - Approval and handover

### Tasks

- [ ] T1: Add the question with "Yes" as the first choice. Refuse approval from `--yes`, from no terminal, and from a known agent context. Make sure that Ctrl+C stops the run at once. In 2.2.1 setup, Ctrl+C in an early question goes to the next question.
- [ ] T2: Add the handover to an exact newer version, one time only, before the question.
- [ ] T3: Add a test that no access rule and no MCP tool can run `update`, also with `--dry-run`.

### Acceptance criteria

- A46: One run asks at most one question, and npm asks none. A second run asks 0 questions and changes 0 bytes.
- A47: A newer version starts one time, before the question, with the exact version. It never goes lower. With no network, the command says so and continues.
- A52: `--yes` does not approve. No terminal, `--json`, and a known agent context give the plan only. No access rule and no MCP tool can run `update`.

## Stage 2 - Copies

### Tasks

- [ ] T4: Update each npm copy with its own npm, its own folder, and the exact version. Check it with `--version`.
- [ ] T5: Keep the pnpm and Bun delegation where the exact version works. Name every other copy with its exact command.
- [ ] T6: Stop before the question when a copy that R-UPDATE-7 protects cannot be updated.
- [ ] T7: Save the tool results with no schema change. Compare the saved target, the manager, and the real version after a stop.

### Acceptance criteria

- A40: Each npm copy changes with its own npm, in its own folder, to the exact version of the screen. The check runs that copy.
- A41: A source link, a folder that needs admin rights, a Node below 24, and a project dependency are only named, with the exact command or step.
- A42: pnpm and Bun copies use the existing delegation when the exact version works. Otherwise they are named with the command.
- A43: A copy that is newer than the target stays as it is.
- A44: On Windows, a locked file gives "close your agent apps, then run again".
- A48: When a copy that the rule protects cannot be updated, the run stops before the question and prints the exact command for it.
- A59: Tool results are saved with no schema change. A stop after npm finished and before the save is found on the next run, also on schema 9. npm does not run again when its result is not known.

## Stage 3 - Store

### Tasks

- [ ] T8: Run the conversion under the one approval, with the verified backup. Name the live work before the question when it cannot run.
- [ ] T9: Let an unfinished setup in one project not block the tools and the Store, under the limits of R-LIFE-11.
- [ ] T10: Keep a 2.1.x MCP server open in the test.

### Acceptance criteria

- A58: The Store change makes and checks a backup. Live claims, running factory work, and a live setup stop it before the question and are named. The named way out of a dead lock works.
- A63: A 2.1.x MCP server that stays open refuses the new Store and changes nothing.

## Dependencies

- The review of [P1](01-read-only-plan.md) passes.
- Owner gate OG-1: the owner looked at the read-only lists on 3 Macs.

## Closeout Notes

Not started.
