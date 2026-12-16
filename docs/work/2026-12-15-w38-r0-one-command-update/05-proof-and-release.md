---
title: "Phase 5: Proof and Release"
kind: "work"
status: "active"
coordinate: "W38 R0 P5"
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/05-proof-and-release.md"
---

# Phase 5: Proof and Release

## Purpose

Prove the final package, walk it as a person, and release it.

## Overview

Follow the [phase plan](../../plans/2026-12-15-w38-r0-one-command-update/05-proof-and-release.md) and [RELEASING.md](../../../RELEASING.md).

## Human Experience Outcome

- Impact and governing promise: `direct`, from the [design](../../designs/2026-12-15-one-command-update.md#human-experience-intent).
- Intended human outcome: Each of the owner's Macs is done with one command and one answer.
- Human-facing surface: The final package on real computers.
- Evidence: the acceptance cases below and an agent Human Experience Review under the [contract](../../../.make-docs/system/contracts/human-experience-contract.md).
- Executor: the implementation agent.
- Accepted obligation or deferral route: none.

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required-now` | The whole fleet on macOS and Linux, and the main rows on Windows. |
| Performance Testing | `not-needed-now` | No performance candidate. The long proof stays out of normal pull request checks |
| Guided Progress Review | `not-needed-now` | The owner's walk at OG-4 is the review by a person |
| Unassisted Goal Testing | `not-needed-now` | The owner's walk in P5 covers the real goal on real computers |

## Source PRD Docs

- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md): R-FLEET-1 to R-FLEET-6

## Source Obligations, Scenarios, And Findings

None.

## Stage 1 - Proof

### Tasks

- [ ] T1: Add the fleet proof to the release checks for macOS, Linux, and the main rows on Windows. Keep it out of normal pull request checks.
- [ ] T2: Add the walk to RELEASING.md as a step of each release.

### Acceptance criteria

- A67: All starting points pass on macOS and Linux, and the main rows pass on Windows, with the reviewed package file.

## Stage 2 - Release

### Tasks

- [ ] T3: Ask the owner for OG-2 before the pull request, and for OG-3 before the merge.
- [ ] T4: Help the owner with the walk of OG-4. Record the commands, the questions, and the lists of each Mac.
- [ ] T5: After the publication, test public `@latest`. Then deprecate 2.2.1 with the `npx` command in the text.

### Acceptance criteria

- A68: The walk on the Mini, the Air, and the Studio counts 1 command and 1 question on each, with no false "you edited".
- A69: Public `@latest` works after the publication. The deprecation of 2.2.1 comes after that, with the `npx` command in its text.

## Dependencies

- The review of [P4](04-words-and-docs.md) passes.
- Owner gate OG-2: the owner approves the pull request.
- Owner gate OG-3: the owner approves the merge.
- Owner gate OG-4: the owner does the walk and approves the release and the npm stage.

## Closeout Notes

Not started. Every task is open. The owner paused broad testing and release planning on 2026-12-15, and another agent does the release qualification ([the order changed](00-index.md#the-order-changed-on-2026-12-15)).

- Open: the proof on Windows, the owner's read-only run of OG-1, the real upgrade of OG-4, and each release step.
- The five demonstrations of [scripts/acceptance](../../../scripts/acceptance/README.md) are not the proof of this phase. D1 to D4 have a recorded pass and D5 has a recorded failure, all on older commits. They must run again on one final commit.
