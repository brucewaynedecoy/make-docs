---
title: "Phase 1: Read-Only Plan"
kind: "work"
status: "active"
coordinate: "W38 R0 P1"
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/01-read-only-plan.md"
---

# Phase 1: Read-Only Plan

## Purpose

Show the real plan of a computer and change nothing. The owner can then look at the real lists before any write code runs.

## Overview

Follow the [phase plan](../../plans/2026-12-15-w38-r0-one-command-update/01-read-only-plan.md). This phase adds `update --dry-run` and `update --json`. It has no write path.

## Human Experience Outcome

- Impact and governing promise: `direct`, from the [design](../../designs/2026-12-15-one-command-update.md#human-experience-intent).
- Intended human outcome: A person sees every copy, the Store, and every project with its group and next step.
- Human-facing surface: The plan screen of `make-docs update --dry-run`.
- Evidence: the acceptance cases below and an agent Human Experience Review under the [contract](../../../.make-docs/system/contracts/human-experience-contract.md).
- Executor: the implementation agent.
- Accepted obligation or deferral route: none.

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required-now` | Fleet states with a digest of every file before and after. |
| Performance Testing | `not-needed-now` | No performance candidate. The long proof stays out of normal pull request checks |
| Guided Progress Review | `not-needed-now` | Gate OG-1 is the review by a person |
| Unassisted Goal Testing | `not-needed-now` | The owner's walk in P5 covers the real goal on real computers |

## Source PRD Docs

- [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md): R-UPDATE-1 to R-UPDATE-5, R-UPDATE-8, R-UPDATE-9, R-UPDATE-13 to R-UPDATE-15
- [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-40 to R-SETUP-CLI-45
- [PRD 38](../../prd/38-global-store-and-project-state.md): R-LIFE-9
- [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md): R-UPGRADE-CLASS-15 to R-UPGRADE-CLASS-17
- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md): R-FLEET-2

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - Limit the search first

### Tasks

- [ ] T1: Put every fixed search folder in one list that a test can replace: both Homebrew folders, `/usr/local`, and the Windows folders. Make the fleet pass its own list. Do this before any finder code runs in a fleet.

### Acceptance criteria

- A70: A test input limits the fixed search folders. In a fleet, the search lists and changes no folder outside the fleet.

## Stage 2 - Read the Store and find the copies

### Tasks

- [ ] T2: Write a Store reader for schemas 6, 9, and 10 that opens, locks, cleans, and repairs nothing. Schema 6 has no project names, so use its folder list.
- [ ] T3: Write the copy finder. Read only the launch path from an agent entry, and never its key.
- [ ] T4: Prove that the named way out of a dead setup lock works, also at schema 10. One dead lock stops setup in every project today (fleet state `stopped-setup`).

### Acceptance criteria

- A39: The finder lists each copy one time, with its path, version, owner, and the agent tools that use it. It never lists a runner cache as a copy, and it never runs a file only because it was found.
- A45: `--dry-run` changes no byte in the home, the Store, the projects, or the agent files on schema 6, 9, and 10. The same is true for No, Ctrl+C, and a closed input in P2.

## Stage 3 - Put projects in groups

### Tasks

- [x] T5: Build the list of hashes of all managed texts that earlier versions shipped. Take them from the published packages. Local resource copies also changed from 2.2.0 to 2.2.1.
- [ ] T6: Put each project in one group of the project table. Read the Git state with no network. The classifier does not see an unfinished merge, so read it from Git.
- [ ] T7: Add `--dry-run`, `--json`, the exit codes, and the plan screens.

### Acceptance criteria

- A55: `--json` gives one object on standard output and never asks. Exit codes are 0, 1, and 2 as the requirement says.
- A71: The read-only plan names the right work for each starting point and the right group for each project row.

## Dependencies

- The review of file [06](06-records-and-test-computers.md) (approved phase P0) passes.
- Owner gate OG-1 is open: the owner runs the read-only mode on the Mini, the Air, and the Studio and looks at the real lists. Since 2026-12-15, P2 and P3 do not wait for it ([the order changed](00-index.md#the-order-changed-on-2026-12-15)).

## Closeout Notes

The code of `make-docs update --dry-run` and `make-docs update --json` is written. The first review of the code found 6 blockers. They are repaired, and the combined review checked them again. The scenario tests and gate OG-1 are open, so the status stays `active`. No acceptance case of this phase is proven yet.

- T1 is open. The list of search folders and its limit are written, and the fleet sets the limit for each command ([fleet guide](../../../scripts/fleet/README.md#limit-the-search-for-copies)). No test proves yet that nothing outside the fleet is read (A70).
- T2, T3, T6, and T7 have code. They stay open, because no test proves the whole task: equal bytes at schemas 6, 9, and 10 (A45), each copy one time (A39), the exit codes and the JSON object (A55), and the full table of groups (A71).
- T2: the reader copies the database and its log to a private temporary folder and opens only the copy. SQLite can make side files next to a Store that it only reads.
- T4 is open. At schema version 9, version 2.2.1 has no way out of a dead setup lock: setup, recovery, and `setup store clean` all refuse. [P2](02-approval-tools-and-store.md) T11 makes the Store change pass a lock that is proven dead. At schema version 9, the plan says to do the step of such a project after the Store change. The demonstrations ran the named step after a stop at schema version 10, but not on the final commit.
- T5: the list has the texts of the 14 published versions up to 2.2.1. [RELEASING.md](../../../RELEASING.md#each-release) says when to make it again.
