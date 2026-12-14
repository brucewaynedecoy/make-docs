---
title: "Phase 2: Shard tests and reuse the npm cache"
kind: "work"
status: "completed"
coordinate: "W37 R0 P2"
---

# Phase 2: Shard tests and reuse the npm cache

## Purpose

Reduce the slowest shard and install times while keeping failures identifiable by platform and shard.

## Overview

Follow the [phase plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/02-deterministic-sharding-and-cache.md) and [measurement sequence](00-index.md#usage-notes). Compare file unions, per-OS counts, guard tests and Windows cache timings.

## Human Experience Outcome

The implementation agent owns this indirect [design promise](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) under the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md). Reduce the slowest shard and install times while keeping failures identifiable by platform and shard. Use the stage checks below and retain observations for the [review](evidence.md#human-experience-review). No accepted deferral applies.

## Current Testing Decisions

| Testing type | Current decision | Decision record or reason |
| --- | --- | --- |
| Automated Implementation Testing | required-now | The implementation agent runs the stage checks before acceptance. Compare file unions, per-OS counts, guard tests and Windows cache timings. A failed check blocks the phase. |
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

## Stage 1 - Shard tests and reuse the npm cache

### Tasks

- [x] T1: Change 3 — add dependency-free scripts/ci-shard.mjs and scripts/ci-shard-weights.json. Discover all packages/cli/tests/**/*.test.ts for full and validate the canonical safety list for platform-safety. Balance by descending platform duration, alphabetical ties and conservative unknown weights. Validate platform, shard and total, print a shard summary to stderr and support --print or direct test invocation.
- [x] T2: Add scripts/tests/ci-shard.test.mjs covering both suites on all platforms at N = 1, 2, 4, 6. Test determinism, new files, stale paths, disjointness and exact union. Use six Linux shards in platform-safety.yml and publish-npm.yml with fail-fast disabled. Run smoke and defaults on shard 1 plus type and helper checks in Platform safety.
- [x] T3: Gate publish on verify-tag-and-version and every test-cli shard. Preserve ancestry, version, prerelease, npm absence and latest checks. Pin actions and npm 11.17.0, repack and match the reviewed digest, recheck latest and keep provenance and OIDC write permission in the uncached staging job alone.
- [x] T4: Run node --test scripts/tests/ci-shard.test.mjs and npm run test:smoke-harness. Validate release YAML without staging. Commit Change 3, push, dispatch and reconcile Linux totals.
- [x] T5: Change 4 — use measured weights for six serial-worker Windows shards and two macOS shards. Prove Linux full includes the 34 files before removing the Ubuntu duplicate. Run tsc --noEmit once on Linux shard 1. Require both matrices and installed proofs in comparison and merge gates.
- [x] T6: Commit Change 4, push, dispatch and compare each OS total with its own unsplit inventory.
- [x] T7: Change 5 — let scripts/w22-p6-package-proof.mjs use the warmed npm cache with isolated fallback. Inspect scripts/lib/w36-acceptance.mjs and reuse cache for candidate and published210 where cold. Keep separate prefixes and --ignore-scripts --no-audit --no-fund. Test selection and isolation in scripts/tests/w22-p6-package-proof.test.mjs.
- [x] T8: Run npm run test:smoke-harness. Commit Change 5, push, dispatch and log both Windows proof durations before and after.

### Acceptance criteria

- A3: Every selected file runs exactly once per intended OS. For [PERF-009](evidence.md#perf-009), Linux covers at least 5,216 tests and each contract OS at least 946. Job names and headers expose OS and shard.
- A4: Release tests match Linux partitioning and all staging guards remain effective. Cache sharing never shares installed files or skips assertions.

### Dependencies

- [P1](01-workflow-dedup-and-parallelism.md) accepted with its evidence retained.

### Closeout Notes

A3–A4 completed. `b5678593` (49336204474), `ab54501f` (49342558166) and `71112f76` (49347215781) introduced Linux and release shards, contract shards and npm cache reuse. External macOS cancellations prevented whole-run success. Final runs confirm coverage. See the [timing log](evidence.md#timing-log) and [agent review](evidence.md#human-experience-review).
