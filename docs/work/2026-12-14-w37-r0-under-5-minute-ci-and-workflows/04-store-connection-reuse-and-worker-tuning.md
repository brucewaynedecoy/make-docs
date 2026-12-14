---
title: "Phase 4: Reuse Store connections and tune workers"
kind: "work"
status: "completed"
coordinate: "W37 R0 P4"
---

# Phase 4: Reuse Store connections and tune workers

## Purpose

Keep setup recoverable and avoid false timeouts when PRs compete for runners.

## Overview

Follow the [phase plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) and [measurement sequence](00-index.md#usage-notes). Inspect recovery tests, matched P3 and 7a runs and two consecutive tuned runs.

## Human Experience Outcome

The implementation agent owns this indirect [design promise](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) under the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md). Keep setup recoverable and avoid false timeouts when PRs compete for runners. Use the stage checks below and retain observations for the [review](evidence.md#human-experience-review). No accepted deferral applies.

## Current Testing Decisions

| Testing type | Current decision | Decision record or reason |
| --- | --- | --- |
| Automated Implementation Testing | required-now | The implementation agent runs the stage checks before acceptance. Inspect recovery tests, matched P3 and 7a runs and two consecutive tuned runs. A failed check blocks the phase. |
| Performance Testing | required-now | Use the packets below for the timing decision. Store measurements are characterization only. |
| Guided Progress Review | not-needed-now | A walkthrough cannot establish timing or coverage. |
| Unassisted Goal Testing | not-needed-now | No new user task or navigation path is introduced. |

| Base maintenance action | Performance applicability | Canonical profile | Finite budget and stop rules | Execution packet | Outcome and handoff | Gate and scope |
| --- | --- | --- | --- | --- | --- | --- |
| update-existing | required-now | [PERF-009](evidence.md#perf-009) | [PERF-009](evidence.md#perf-009) budget | [PERF-009](evidence.md#perf-009) protocol | waived for dispatches at `58d24a01` and `6e466381` | [2026-12-14 waiver](evidence.md#waiver-record) expired at `ffd57de0`. Owner renewal pending before merge. |
| update-existing | required-now | [PERF-010](evidence.md#perf-010) | [PERF-010](evidence.md#perf-010) budget | [PERF-010](evidence.md#perf-010) protocol | revise, [projection](evidence.md#result-record-1) | Estimated 285–370 s spans the guardrail. Measure through staging on the next release after v2.2.0. |
| link-only | characterize-now | [PERF-011](evidence.md#perf-011) | [PERF-011](evidence.md#perf-011) budget | [PERF-011](evidence.md#perf-011) protocol | pass (characterization), [log](evidence.md#timing-log) | Inform reuse decision only |

## Source PRD Docs

- [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md)
- [PRD 10](../../prd/10-packaging-validation-and-release-reference.md)
- [PRD 03](../../prd/03-open-questions-and-risk-register.md)
- [PRD 38](../../prd/38-global-store-and-project-state.md)

## Source Obligations, Scenarios, And Findings

No accepted obligations, activated scenarios or findings at intake.

## Stage 1 - Reuse Store connections and tune workers

### Tasks

- [x] T1: Change 7a — review the deterministic and agentic twins guide and cross-checkout claim tests. In packages/cli/src/store/installation-state.ts open one SQLite connection per outer withInstallationOperation after lock and lease acquisition. Reuse only for matching root and storeRoot. Close in finally on success, errors and nested unwind.
- [x] T2: Seed the next ordinal from MAX once and update priorByPath on insert. Query competing claims live. Preserve PRAGMA synchronous = FULL, foreign_keys = ON, busy_timeout, backup fsync and SHA checks, both lock checks, drift checks and immediate per-step insert and applied commits.
- [x] T3: Extend installation-state.test.ts for nested access, faults, lock release, deletion, reopen and recovery. Run the Store, installation, ownership, projection, compatibility, lease, race and smoke-pack suites named in the phase plan, tsc --noEmit and npm run build -w packages/cli.
- [x] T4: Commit 7a, push, dispatch and compare matched P3 jobs and files on all three OSes for PERF-011. Stop and revert on any durability, recovery or contention failure or combined Windows and Linux savings below 10 s.
- [x] T5: Change 7b — refresh weights. Try 3–4 Linux shards with 3–4 CI workers, 3–4 Windows shards initially serial and 1–2 macOS shards. Keep local maxWorkers at 2. Mirror Linux settings in publish-npm.yml. Count peak simultaneous jobs and macOS slots against 20 and 5 for two PRs.
- [x] T6: Commit 7b, push and dispatch twice on the same SHA as one qualification. Log both runs. Revert tuning immediately on a flake or timeout, retain stable settings and report any remaining capacity risk.

### Acceptance criteria

- A7: Journal rows, recovery and competing claims are unchanged. Matched evidence explains the retain or revert decision without claiming a setup speed guarantee.
- A8: Two consecutive green runs each take under 300 s. Record actual peak concurrency, the 9–11 job goal and any queueing exposure for simultaneous PRs.

### Dependencies

- [P3](03-monolithic-test-file-splits.md) accepted with its evidence retained.

### Closeout Notes

A7 supports keeping `a8686559` (49362026623) with 182 s combined reduction in shard maxima (241 s using Windows shard 1). `0a32ff26` (49366325721) tuned workers and `edb11970` (49370592662) capped macOS at two runners. The stability pair moved to `58d24a01` (49376186986 and 49381454103) after Track A parallelization. Implementation is complete. A8 failed and remains with [P5](05-prd-maintenance-and-acceptance.md). See the [timing log](evidence.md#timing-log) and [agent review](evidence.md#human-experience-review).
