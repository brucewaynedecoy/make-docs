---
title: "Phase 6: Records and Test Computers"
kind: "work"
status: "active"
coordinate: "W38 R0 P6"
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/06-records-and-test-computers.md"
---

# Phase 6: Records and Test Computers

## Purpose

This is the approved phase P0, and it comes first. It puts the approved plan into the repository and builds the test computers for the later phases.

## Overview

Follow the [phase plan](../../plans/2026-12-15-w38-r0-one-command-update/06-records-and-test-computers.md). It changes no product code.

## Human Experience Outcome

- Impact and governing promise: `direct`, from the [design](../../designs/2026-12-15-one-command-update.md#human-experience-intent).
- Intended human outcome: Later phases prove each promise against a real old computer, not against a copy of the idea.
- Human-facing surface: The records, and the [fleet](../../../scripts/fleet/README.md) for maintainers.
- Evidence: the acceptance cases below and an agent Human Experience Review under the [contract](../../../.make-docs/system/contracts/human-experience-contract.md).
- Executor: the implementation agent.
- Accepted obligation or deferral route: none.

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required-now` | The fast checks of the tools and one long proof of each state. |
| Performance Testing | `not-needed-now` | No performance candidate. The long proof stays out of normal pull request checks |
| Guided Progress Review | `not-needed-now` | No product surface changes |
| Unassisted Goal Testing | `not-needed-now` | The owner's walk in P5 covers the real goal on real computers |

## Source PRD Docs

- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md): R-FLEET-1, R-FLEET-2
- [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md): R-UPDATE-1 to R-UPDATE-18

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - Records

### Tasks

- [x] T1: Write the design, the plan, and this backlog.
- [x] T2: Change PRDs 39, 07, 15, 18, 38, 05, 28, 03, and 10 with requirement history.

### Acceptance criteria

- The document checks add no finding, and each new behavior has a requirement ID and a case ID.

## Stage 2 - Test computers

### Tasks

- [x] T3: Build the local npm server, the install folders, the Git remotes, and the folder safety checks.
- [x] T4: Write one builder for each starting state with the real published packages.
- [x] T5: Write the fast checks and the long proof.

### Acceptance criteria

- A66: The fleet builds each starting state with the real published packages, and a test proves each one. It refuses to work outside its own folder.

## Dependencies

- None. The owner approved the plan on 2026-12-15.

## Closeout Notes

The records and the fleet are written. The review of this phase is pending, so its status stays `active`.

- A66: `npm run test:fleet` proves each of the 34 states on macOS with the real published packages. `scripts/tests/fleet-tools.test.mjs` proves the folder safety, the npm server, and the stop hook. After the first review, each proof uses fixed facts from outside the builder, and the test breaks eight states on purpose to show that the proof then fails. One shared check guards every write, with one test for each way out of the fleet folder.
- Cases A9, A14, and A16 have the newest copy installed, because their command is the new one. A stand-in version shows the difference from 2.2.1 until a real candidate exists.
- Limits: Linux and Windows did not run the long proof yet. Windows has no real terminal in the fleet, so the two cancelled states are skipped there.
- Two facts in `every-project-row` come from a direct change of the test Store: the folder on a drive that is not connected, and the unverified records. No published command makes them.
- Finding for P1: one dead setup lock stops setup in every other project, also at schema 10 ([D-100](../../prd/03-open-questions-and-risk-register.md#d-100-one-unfinished-setup-stops-every-other-project)).
- Finding for P1: the classifier says `upgrade-required` for a project with an unfinished merge, also when `AGENTS.md` itself is in conflict outside the block.
- Finding for P4 T6: in 2.2.1 setup, Ctrl+C at an early question goes to the next question. It does not stop setup.
- Finding for P3: a 2.0.9 project with no local resource copies needs 10 changed files and no new file. With all local resource copies, it needs 24 changed files and 8 new files.
