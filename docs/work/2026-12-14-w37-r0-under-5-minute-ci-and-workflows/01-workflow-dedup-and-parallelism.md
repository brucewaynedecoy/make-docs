---
title: "Phase 1: Remove duplicate checks and parallelize installed proofs"
kind: "work"
status: "completed"
coordinate: "W37 R0 P1"
---

# Phase 1: Remove duplicate checks and parallelize installed proofs

## Purpose

Shorten the wait for installed proof while keeping the same PR merge gate.

## Overview

Follow the [phase plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/01-workflow-dedup-and-parallelism.md) and [measurement sequence](00-index.md#usage-notes). Inspect the job graph, source result checks and three downloaded proof files.

## Human Experience Outcome

The implementation agent owns this indirect [design promise](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) under the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md). Shorten the wait for installed proof while keeping the same PR merge gate. Use the stage checks below and retain observations for the [review](evidence.md#human-experience-review). No accepted deferral applies.

## Current Testing Decisions

| Testing type | Current decision | Decision record or reason |
| --- | --- | --- |
| Automated Implementation Testing | required-now | The implementation agent runs the stage checks before acceptance. Inspect the job graph, source result checks and three downloaded proof files. A failed check blocks the phase. |
| Performance Testing | required-now | Use the packets below for the timing decision. Store measurements are characterization only. |
| Guided Progress Review | not-needed-now | A walkthrough cannot establish timing or coverage. |
| Unassisted Goal Testing | not-needed-now | No new user task or navigation path is introduced. |

| Base maintenance action | Performance applicability | Canonical profile | Finite budget and stop rules | Execution packet | Outcome and handoff | Gate and scope |
| --- | --- | --- | --- | --- | --- | --- |
| update-existing | required-now | [PERF-009](evidence.md#perf-009) | [PERF-009](evidence.md#perf-009) budget | [PERF-009](evidence.md#perf-009) protocol | waived for dispatches at `58d24a01` and `6e466381` | [2026-12-14 waiver](evidence.md#waiver-record) expired at `ffd57de0`. Owner renewal pending before merge. |

## Source PRD Docs

- [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md)
- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md)

## Source Obligations, Scenarios, And Findings

No accepted obligations, activated scenarios or findings at intake.

## Stage 1 - Remove duplicate checks and parallelize installed proofs

### Tasks

- [x] T1: Verify branch, Actions and contents access, baseline timestamps and test inventory. Inspect the W22 proof library, smoke-pack and W36 consumers for checkout and workspace dependencies.
- [x] T2: Change 1 — remove the duplicate source matrix from installed-package in platform-safety.yml. Retain all 34 files on three platforms in platform-contract and keep its dependency. Drop installed prepack only if all consumers use the tarball alone. Keep npm ci for workspace imports.
- [x] T3: Run npm run test:smoke-harness. Commit Change 1, push, dispatch and log each job and the Windows saving.
- [x] T4: Change 2 — separate Linux build-candidate (prepack, pack, candidate digest checks, tarball_name and artifact upload) from full-suite (prepack, smoke harness, CLI suite with 120000 ms timeout for [PERF-009](evidence.md#perf-009) per the [phase plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/01-workflow-dedup-and-parallelism.md) and defaults). Start installed-package and the separate three-OS w36-track-a-installed artifact matrix after changes and build-candidate. Restrict Track A to package dispatches.
- [x] T5: Require explicit platform-contract and full-suite success plus all three installed proofs in compare-installed-package. Never report source success prematurely. Keep PR merge gate dependent on changes, build, suites, proofs, Track A and comparison. Preserve docs-only routing and allow the Track A skip on PRs.
- [x] T6: Run npm run test:smoke-harness and node --test scripts/release-guards.test.mjs. Commit Change 2, push, dispatch and record overlap and elapsed time.

### Acceptance criteria

- A1: The first run proves one source matrix per OS and the same reviewed tarball across installed jobs.
- A2: The second run shows parallel starts, three Track A artifacts and the unchanged gate name. A failed required suite or missing proof prevents success.

### Dependencies

- [Accepted plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md) and verified branch access.

### Closeout Notes

A1–A2 completed. `af9352a4` (49316123299) removed repeated source checks. `71eb90d4` (49326524159) separated packing from tests and ran installed proofs concurrently. Both runs passed after macOS capacity reruns. See the [timing log](evidence.md#timing-log) and [agent review](evidence.md#human-experience-review).
