---
title: "Phase 5: Reconcile PRDs and verify acceptance"
kind: "work"
status: "completed"
coordinate: "W37 R0 P5"
---

# Phase 5: Reconcile PRDs and verify acceptance

## Purpose

Give maintainers a defensible timing result and a clear account of remaining uncertainty.

## Overview

Follow the [phase plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [measurement sequence](00-index.md#usage-notes). Inspect the final check suite, release projection, risk register and all four promises.

## Human Experience Outcome

The implementation agent owns this indirect [design promise](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) under the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md). Give maintainers a defensible timing result and a clear account of remaining uncertainty. Use the stage checks below and retain observations for the [review](evidence.md#human-experience-review). No accepted deferral applies.

## Current Testing Decisions

| Testing type | Current decision | Decision record or reason |
| --- | --- | --- |
| Automated Implementation Testing | required-now | The implementation agent runs the stage checks before acceptance. Inspect the final check suite, release projection, risk register and all four promises. A failed check blocks the phase. |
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

## Stage 1 - Reconcile PRDs and verify acceptance

### Tasks

- [x] T1: Update PRD 10 for three-platform topology, warmed cache, sharded publish and PERF-009/010. Update PRD 09 for shard discovery, canonical membership and weight maintenance. Update PRD 03 for all three profiles, 20-job and five-macOS limits and pool variance. Add scoped non-normative W37 R0 requirement history. Keep PRD 38 link-only.
- [x] T2: Reconcile before/after URLs, counts, fingerprints, budgets and findings. Close PERF-009 on live evidence, PERF-010 on equivalent shards plus offline workflow validation with real release confirmation outstanding, and PERF-011 on matched characterization. Record scope and expiry.
- [x] T3: Complete the four-promise Human Experience Review from actual jobs, logs, gates and queue evidence. Record reviewer, observations, limits and next actions.
- [x] T4: Run `make-docs project paths validate --path <file> ... --format text` with one `--path` per file for PRDs 03, 09 and 10, the W37 index, phases 1–5 and evidence. Check the history breadcrumb’s relative links separately. Run `make-docs check performance-evidence --target-root .`, `npm run test:smoke-harness`, `node --test scripts/tests/ci-shard.test.mjs`, `node --test scripts/release-guards.test.mjs` and `npm run validate:defaults`. Require an empty `git diff origin/main -- packages/cli/package.json .github/release-candidates/`.
- [x] T5: Commit documentation as Change 9, push and perform the final Platform safety dispatch. Record the URL and timing, reconcile phase closeout and run make-docs project checkpoint after phase closure once review permits.
- [x] T6: Report the commit list, comparison table, run links, review limits and outstanding decisions to the owner. Stop before PR creation or merge.

### Acceptance criteria

- A9: All validations pass, protected paths have zero diff and the final documentation SHA has a green dispatch under 300 s.
- A10: Each promise has a supported conclusion or explicit open limit. The projection stays distinct from live release confirmation and no PR or merge occurs.

### Dependencies

- [P4](04-store-connection-reuse-and-worker-tuning.md) implementation complete. The [PERF-009](evidence.md#perf-009) waiver covered A8 at P5 closeout.

### Closeout Notes

T1–T6 complete. The path check passed with zero findings across all 10 content files. The [history breadcrumb](../../../.make-docs/archive/history/2026-12-14-w37-r0-p5-prd-maintenance-and-acceptance.md) lies outside the content path scope. All 10 of its relative links resolved in a separate check. After moving the W37 timing decision out of Open Questions, `npm run validate:defaults` passed 54/54 tests (exit 0). The repository-wide performance check still reports older findings outside W37.

Change 9 (`6e466381`) finished [dispatch 49386174280](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280) with all 18 jobs successful after one external macOS arm64 runner timeout. On 2026-12-14 the repository owner granted a [bounded waiver](evidence.md#waiver-record) for the PERF-009 timing miss (380 s clean against <300 s). A8 and A9 closed with timing `waived` for `58d24a01` and `6e466381`. The owner approved opening a PR from `ci/under-5-min-workflows` to `main`. No PR or merge occurred during P5. The [timing log](evidence.md#timing-log) lists commits and comparisons. The [A10 review](evidence.md#human-experience-review) retains queue and release limits. The coordinating agent handles the post-closeout checkpoint.

The waiver expired at `ffd57de0`. The repository owner must renew the bounded waiver for `ffd57de0` and the current PR #82 head before merge. That decision is pending.
