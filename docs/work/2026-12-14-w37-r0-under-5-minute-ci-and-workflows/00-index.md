---
title: "W37 R0 — Under-five-minute CI and workflows"
kind: "work"
status: "completed"
coordinate: "W37 R0"
follow_on:
  route: "implementation-loop"
  next_prompt: ".make-docs/system/references/execution-workflow.md"
  why: "The accepted plan defines a sequence of separately measured changes."
  coordinate_handoff: "Carry W37 R0 and the phase number into history and commits."
---

# W37 R0 — Under-five-minute CI and workflows

## Purpose

Bring package-change checks and release verification below five minutes without losing a test, platform, installed proof or release safeguard. Follow the [design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) and [accepted plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md). The [evidence report](evidence.md) separates measured dispatch times from the release projection. All five phases are complete.

## Human Experience Trace

| Impact or promise | Source design and plan | Owning PRD or preserved boundary | Work phase | Evidence source or selected testing type | Implementation gate | Accepted obligation, if any |
| --- | --- | --- | --- | --- | --- | --- |
| Indirect • Maintainers see the same PR merge gate with complete three-platform feedback in under five minutes | [Intent](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) and [plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md#human-experience-propagation) | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md), [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md) | P1–P4, P5 | [PERF-009](evidence.md#perf-009) and count audit | All required jobs green and measured wall time <300 s | none |
| Indirect • Manual runs include Track A and release staging keeps its checks within the five-minute budget | [Intent](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) and [plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md#human-experience-propagation) | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) | P1–P5 | [PERF-009](evidence.md#perf-009), [PERF-010](evidence.md#perf-010) and release guard tests | Track A succeeds on dispatch and equivalent Linux projection <300 s with all guards | none |
| Indirect • Failures identify the OS, shard and failed check | [Intent](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) and [plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md#human-experience-propagation) | [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md), [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) | P2, P3, P5 | [Job list and shard logs](evidence.md#human-experience-review) | Job names and headers locate the failing work | none |
| Indirect • Concurrent PRs queue without false timeouts | [Intent](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) and [plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md#human-experience-propagation) | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md), [PRD 38](../../prd/38-global-store-and-project-state.md), [PRD 03](../../prd/03-open-questions-and-risk-register.md) | P4, P5 | [PERF-011](evidence.md#perf-011) and runner counts | Two clean runs and a documented queue limit | none |

## Phase Map

| File | Purpose |
| --- | --- |
| [01-workflow-dedup-and-parallelism.md](01-workflow-dedup-and-parallelism.md) | Remove duplicate checks and parallelize installed proofs |
| [02-deterministic-sharding-and-cache.md](02-deterministic-sharding-and-cache.md) | Shard tests and reuse the npm cache |
| [03-monolithic-test-file-splits.md](03-monolithic-test-file-splits.md) | Split the six longest test files |
| [04-store-connection-reuse-and-worker-tuning.md](04-store-connection-reuse-and-worker-tuning.md) | Reuse Store connections and tune workers |
| [05-prd-maintenance-and-acceptance.md](05-prd-maintenance-and-acceptance.md) | Reconcile PRDs and verify acceptance |

## Usage Notes

Work in order on `ci/under-5-min-workflows`. For each numbered change, run its checks, commit separately, push and dispatch Platform safety with `check_release_digest=false`. Confirm the run SHA before entering the [timing log](evidence.md#timing-log). If a change makes any platform check fail, flake, or weaken, revert that commit at once and report it before a retry. Stop at three failed repairs for one issue, a profile limit or a safety regression. Never change the package version or candidate digests in this wave.

Keep evidence for each A case in the report. Reuse valid evidence and repeat only affected checks after a material change. Missing, stale, incomparable or unrun required proof leaves acceptance open. Unassisted Goal Testing is `not-needed-now` for this indirect change.

## Closeout Notes

Change 9 (`6e466381`) finished [dispatch 49386174280](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280) with all 18 jobs successful after one external macOS arm64 runner timeout. On 2026-12-14 the repository owner granted a [bounded waiver](evidence.md#waiver-record) for the PERF-009 timing miss (380 s clean against <300 s). A8 and A9 close with timing `waived`, never `pass`. The owner approved opening a PR from `ci/under-5-min-workflows` to `main`. No PR or merge occurred during P5.

## Intended Follow-On

After the coordinating agent checkpoints [P5](05-prd-maintenance-and-acceptance.md#closeout-notes), open the approved PR. Confirm [projected release timing](evidence.md#perf-010) at the next published release.

- Route: `implementation-loop`
- Next step: `.make-docs/system/references/execution-workflow.md`
- Why: The accepted plan defines a sequence of separately measured changes.
- Coordinate Handoff: Carry W37 R0 and the phase number into history and commits.
