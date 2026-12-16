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
- [PRD 38](../../prd/38-global-store-and-project-state.md): R-LIFE-3, R-LIFE-10 to R-LIFE-12, R-LIFE-14, R-LIFE-15
- [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-39 to R-SETUP-CLI-42
- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md): R-FLEET-3

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - Approval and handover

### Tasks

- [ ] T1: Add the question with "Yes" as the first choice. Refuse approval from `--yes`, from no terminal, and from a known agent context. Make sure that Ctrl+C stops the run at once. [P4](04-words-and-docs.md) T6 fixes the same fault in setup.
- [x] T2: Add the handover to an exact newer version, one time only, before the question.
- [x] T3: Add a test that no access rule and no MCP tool can run `update`, also with `--dry-run`.

### Acceptance criteria

- A46: One run asks at most one question, and npm asks none. A second run asks 0 questions and changes 0 bytes.
- A47: A newer version starts one time, before the question, with the exact version. It never goes lower. With no network, the command says so and continues.
- A52: `--yes` does not approve. No terminal, `--json`, and a known agent context give the plan only. No access rule and no MCP tool can run `update`.

## Stage 2 - Copies

### Tasks

- [x] T4: Update each npm copy with its own npm, its own folder, and the exact version. Check it with `--version`.
- [ ] T5: Keep the pnpm and Bun delegation where the exact version works. Name every other copy with its exact command.
- [ ] T6: Stop before the question when a copy that R-UPDATE-7 protects cannot be updated.
- [x] T7: Save the intent before npm starts and the result after it, with no schema change, also at schema 9. After a stop, compare the saved target, the manager, and the real version first.

### Acceptance criteria

- A40: Each npm copy changes with its own npm, in its own folder, to the exact version of the screen. The check runs that copy.
- A41: A source link, a folder that needs admin rights, a Node below 24, and a project dependency are only named, with the exact command or step.
- A42: pnpm and Bun copies use the existing delegation when the exact version works. Otherwise they are named with the command.
- A43: A copy that is newer than the target stays as it is.
- A44: On Windows, a locked file gives "close your agent apps, then run again".
- A48: When a copy that the rule protects cannot be updated, the run stops before the question and prints the exact command for it.
- A59: Each npm run has a saved intent before it and a saved result after it, with no schema change, also on schema 9. The test ends the process at this exact stop: npm finished, and the result is not saved. The row then is `pending` and names the target version, the manager, the folder, and the process. The next run finds the target version in the copy, does not start npm for it, closes the row after the one Yes, and continues. Two more stops: before npm changed a file, the copy is planned again; with a copy that prints no version, npm does not run, and the run stops before the question with the exact command. With schema 6 or no Store, no row and no Store are made, and the real version of the copy decides.

## Stage 3 - Store

### Tasks

- [ ] T8: Run the conversion under the one approval, with the verified backup. Name the live work before the question when it cannot run.
- [ ] T9: Let an unfinished setup in one project not block the tools and the Store, under the limits of R-LIFE-11.
- [ ] T10: Keep a 2.1.x MCP server open in the test.
- [ ] T11: Let the Store change at schema version 9 pass a setup lock that is proven dead, under the proof of R-LIFE-11. Today the conversion refuses while any setup lock is there, and each way out in 2.2.1 refuses at schema version 9. Keep the lock and the recovery records, so that the recovery step of the project works after the change. Check the proof again right before the write.

### Acceptance criteria

- A58: The Store change makes and checks a backup. Live claims, running factory work, and a live setup stop it before the question and are named. The named way out of a dead lock works.
- A10 and A58 at schema version 9: with a setup lock that is proven dead, one Yes changes the Store, and the recovery step of that project then works. With a lock of a live process, of another computer, or of an unknown state, the run stops before the question and names it.
- A63: A 2.1.x MCP server that stays open refuses the new Store and changes nothing.

## Dependencies

- The review of [P1](01-read-only-plan.md) passes.
- Owner gate OG-1 is not a gate before this phase since 2026-12-15 ([the order changed](00-index.md#the-order-changed-on-2026-12-15)). All work stays in isolated test computers.

## Closeout Notes

The code of this phase is written. The combined review and its short re-check are done, and the last three points are repaired with a test for each (row 44 of the W38 R0 decision log). The status stays `active`, because tasks are open. This note proves no acceptance case.

- Ticked: T2, T3, T4, and T7. The tests are in [w38-r0-p2-update-apply.test.ts](../../../packages/cli/tests/w38-r0-p2-update-apply.test.ts). They use a stand-in for npm. They do not run on Windows, except the tests of the handover.
- T1 is open: Ctrl+C and a closed input need a real terminal. The recorded demonstration failed on a closed input. The repair came later and has no recorded run.
- T5 is open: no test covers pnpm or Bun (A42).
- T6 is open: no test covers a folder that needs admin rights (A48).
- T8 is open: no test covers live claims and running factory work before the Store change (A21).
- T9 and T11 are open: tests prove that the Store change passes a lock that is proven dead and refuses each other lock. No test runs the recovery step of that project after the change (A10, A58).
- T10 is open: demonstration D1 now keeps a 2.1.2 MCP server open, but no pass of it is recorded (A63).

After the combined review:


- The plan reads the version of each copy from its files. `packages/cli/src/self/update/programs.ts` starts programs, and the plan never loads it.
- After the Yes, each copy must print the version of its files before anything changes. The acceptance check that expects an unknown npm result to stop before the question must now expect the stop after the Yes.
- The Store must be the one of the screen at each later step ([PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) R-UPDATE-20).
- A stopped setup of the agent tools stops the run with a step that was run at schema versions 9 and 10 ([PRD 38](../../prd/38-global-store-and-project-state.md) R-LIFE-16).

## Change History

### 2026-12-15 — W38 R0 P2, Order of the Gates

- Kind: `edit`
- Affected scope: Dependencies.
- Previous scope: This phase waited for owner gate OG-1.
- Replacement scope: This phase does not wait for OG-1. The gate stays open for the release.
- Rationale: The owner wants a complete update first, and all work stays in isolated test computers.
- PRD decision: `none` — no product behavior changes.
- Owner approval: 2026-12-15, rows 24 and 25 of the W38 R0 decision log.
- Source: [W38 R0 backlog](00-index.md#the-order-changed-on-2026-12-15)

### 2026-12-15 — W38 R0 P2

- Kind: `edit`
- Affected scope: Stage 3, new T11 and its acceptance criterion.
- Previous scope: an unfinished setup did not block the Store, and the named way out of a dead lock had to work.
- Replacement scope: the Store change at schema version 9 also passes a setup lock that is proven dead.
- Rationale: P1 found that each way out of a dead lock in 2.2.1 refuses at schema version 9.
- PRD decision: `update-existing` — PRD 38 R-LIFE-11 and R-LIFE-12.
- Owner approval: the approved plan asks for a way out that works.
- Source: [W38 R0 plan](../../plans/2026-12-15-w38-r0-one-command-update/00-overview.md)
