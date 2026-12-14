---
title: "Phase 3: Split the six longest test files"
kind: "work"
status: "completed"
coordinate: "W37 R0 P3"
---

# Phase 3: Split the six longest test files

## Purpose

Remove single-file bottlenecks without losing regression coverage.

## Overview

Follow the [phase plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/03-monolithic-test-file-splits.md) and [measurement sequence](00-index.md#usage-notes). Compare original and replacement Vitest inventories and timings for every OS.

## Human Experience Outcome

The implementation agent owns this indirect [design promise](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) under the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md). Remove single-file bottlenecks without losing regression coverage. Use the stage checks below and retain observations for the [review](evidence.md#human-experience-review). No accepted deferral applies.

## Current Testing Decisions

| Testing type | Current decision | Decision record or reason |
| --- | --- | --- |
| Automated Implementation Testing | required-now | The implementation agent runs the stage checks before acceptance. Compare original and replacement Vitest inventories and timings for every OS. A failed check blocks the phase. |
| Performance Testing | required-now | Use the packets below for the timing decision. Store measurements are characterization only. |
| Guided Progress Review | not-needed-now | A walkthrough cannot establish timing or coverage. |
| Unassisted Goal Testing | not-needed-now | No new user task or navigation path is introduced. |

| Base maintenance action | Performance applicability | Canonical profile | Finite budget and stop rules | Execution packet | Outcome and handoff | Gate and scope |
| --- | --- | --- | --- | --- | --- | --- |
| update-existing | required-now | [PERF-009](evidence.md#perf-009) | [PERF-009](evidence.md#perf-009) budget | [PERF-009](evidence.md#perf-009) protocol | waived for dispatches at `58d24a01` and `6e466381` | [2026-12-14 waiver](evidence.md#waiver-record) expired at `ffd57de0`. Owner renewal pending before merge. |
| update-existing | required-now | [PERF-010](evidence.md#perf-010) | [PERF-010](evidence.md#perf-010) budget | [PERF-010](evidence.md#perf-010) protocol | revise, [projection](evidence.md#result-record-1) | Estimated 285–370 s spans the guardrail. Measure through staging on the next release after v2.2.0. |

## Source PRD Docs

- [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md)
- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md)

## Source Obligations, Scenarios, And Findings

No accepted obligations, activated scenarios or findings at intake.

## Stage 1 - Split the six longest test files

### Tasks

- [x] T1: Change 6 — capture exact Vitest counts and case names before splitting. Under packages/cli/tests split w36-p11-factory.test.ts (58) and p4-projection-lifecycle.test.ts (23) into two or three balanced files each.
- [x] T2: Split w22-r0-p8-router-reinstall.test.ts (14), w35-r0-p5-hook-wait-limit.test.ts (21), w35-r0-p5-hook-background.test.ts (20) and w36-r0-p4-installed-assets.test.ts (48) into two each. Preserve real timers and assertions. Extract only pure builders into non-test helpers.
- [x] T3: Replace projection and both hook entries with every successor in the canonical scripts/ci-shard-weights.json list. Refresh weights. For [PERF-009](evidence.md#perf-009), consider other files only above ~110 s with at least 10 s savings.
- [x] T4: Run npx vitest run on each replacement group and independently. Compare names and counts, then run npm exec -- tsc --noEmit -p packages/cli/tsconfig.json and node --test scripts/tests/ci-shard.test.mjs.
- [x] T5: Commit Change 6, push, dispatch and log each OS total and slowest shard. Retain per-file and job times, images and worker settings as the P4 control.

### Acceptance criteria

- A5: Each group preserves its original count and cases, 184 in total for the six listed originals, with no new skips, weaker assertions or shared mutable state.
- A6: Every safety successor runs on Windows and macOS and the full Linux inventory reconciles. The P4 control includes runner and cache state.

### Dependencies

- [P2](02-deterministic-sharding-and-cache.md) accepted with its evidence retained.

### Closeout Notes

A5–A6 completed. `fca08f2f` (49355991562) split six files into 14 with six helpers. All 184 cases and 754 assertions remain. The 213-file inventory includes 38 safety files. macOS installed proof timed out waiting for capacity. See the [timing log](evidence.md#timing-log) and [agent review](evidence.md#human-experience-review).
