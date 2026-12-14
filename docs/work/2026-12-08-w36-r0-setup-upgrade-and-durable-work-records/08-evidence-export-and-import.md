---
title: "Phase 8: Evidence Export and Import Admission"
kind: "work"
status: "complete"
coordinate: "W36 R0 P8"
source:
  type: "prd"
  path: "docs/prd/52-work-store-and-work-queue.md"
---

# Phase 8: Evidence Export and Import Admission

## Purpose

Work evidence must move between Stores without replacing a current value that lacks proof, and a bad file must be refused as a whole. This phase builds evidence export, whole-file import admission, and its summary. It also owns the one W36 performance inquiry, `PERF-008`.

## Overview

P8 follows [plan 04 P8](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/04-work-evidence-history.md#p8-evidence-export-and-import-admission) and the [Import Admission](../../designs/2026-12-08-work-evidence-history.md#import-admission) and [Ordering](../../designs/2026-12-08-work-evidence-history.md#ordering) sections of the Work Evidence History design. Digests and IDs use the P6 Stage 1 fixtures. MA-5 applies to MD4-T42.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-4 promises: an import never replaces a current value without proof, and history-only is reported; an import checks the whole file first, refuses as a whole, and brings no permission.
- Intended human outcome: after an import the person reads which units changed and why, which stayed history-only with the reason and the re-record command, and that a continuation is "what the file states", never proven history; a bad file changes nothing and the refusal names the reason.
- Human-facing surface or indirect effect: `work evidence export`, `work evidence import`, and their MCP twins; the import summary and refusals.
- Implementation work: export format, two-stage import admission, merge rule, refusal codes, read bound, summary text, `PERF-008`.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 (MD4-T9 also EB2); Performance Testing `characterize-now` under `PERF-008`; Human Experience Review in P15.
- Executor: P8 implementation worker; `PERF-008` executor is the same worker under the budget below; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 52](../../prd/52-work-store-and-work-queue.md) R-WORK-EVIDENCE-8 and [PRD 38](../../prd/38-global-store-and-project-state.md) R-XFER-10. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD4-T9 (EB1, EB2), T22 to T24, T28 to T32, T34, T36 to T49 (EB1; T46 fault hook; T42 accepts either refusal code under MA-5). Executor: P8 implementation worker. Evidence: [evidence report P8](evidence.md#p8-evidence-export-and-import-admission). |
| Performance Testing | `characterize-now` | [PERF-008](#perf-008-work-evidence-event-growth-and-history-reads): a `characterization-baseline` with the finite budget below. It runs only after the owned correctness cases pass. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | The automated admission cases answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields:

- Base maintenance action: `update-existing` (PRD 38 R-MAINT-8 links this profile and holds no target)
- Performance applicability: `characterize-now`
- Canonical `PERF-###` profile link or `none`: [PERF-008](#perf-008-work-evidence-event-growth-and-history-reads)
- Finite evidence budget and stop-rule reference or `not-applicable`: [Evidence Budget And Stop Rules](#evidence-budget-and-stop-rules) (from the [plan budget](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/04-work-evidence-history.md#performance-characterization-budget))
- Execution packet link or `not-applicable`: Stage 4 T10 renders the packet from this profile into the P8 evidence section
- Outcome and evidence handoff or `none`: `revise`; two passes and 1,080 timings retained in [P8 evidence](evidence.md#p8-evidence-export-and-import-admission); decision #27 corrects SQL paging while P7 stays closed.
- Gate disposition and supported-scope limit or `not-applicable`: characterization only; advisory to the P8 close; a `revise` result routes to a P6 index change or a page size change by an in-place backlog edit, never to a product target

Human Experience Review is separate and recorded in P15 on the real import summary and refusals.

## Performance Evidence

### Performance Applicability

| Field | Value |
| --- | --- |
| Candidate ID | `W36-PERF-MD4-EVENTS` |
| Title | Work evidence event growth and history reads |
| Testing Type | Performance Testing |
| Base Maintenance Action | `update-existing` |
| Protected Outcome | A person can read a unit's current evidence and its history in pages without the read slowing in a way that changes the history page size or the index set. |
| Decision Informed | Whether the history page size (50) and the indexes of the P6 inventory are enough. |
| Failure Cost | Moderate: slow history reads on large projects; reversible by an index or page size change before release. |
| Risk And Reversibility | Local to one project's evidence reads; reversible before the schema 10 release; a false pass could hide slow reads, a false fail could add an index with extra write cost. |
| Supported Scope | `work evidence read` default and `--history` on one synthetic project in an isolated Store, through the shared operation path |
| Product Maturity | New capability, pre-release |
| Source Authority | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md#performance-evidence-candidates), [plan performance table](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#performance-evidence-plan), PRD 38 R-MAINT-8 |
| Source Evidence | none yet |
| Baseline Availability | none; this profile makes the first baseline |
| Applicability | `characterize-now` |
| Target Class | `characterization-baseline` |
| Owner | W36 P8 phase owner (the orchestrator role) |
| Lifecycle Coordinate | W36 R0 P8 Stage 4 |
| Gate Effect | Advisory to the P8 close; no product gate |
| Reason | PD-11: the contract gives a characterization baseline to the work record that owns the inquiry; build and fixture facts exist only at implementation. |
| Next Record | `PERF-008` |

### PERF-008 Work Evidence Event Growth and History Reads

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-008` |
| Profile Version | `1` |
| Source Digest | Computed at Stage 4 T10 as SHA-256 of this section's text at the commit that runs it; recorded in the packet |
| Title | Work evidence event growth and history reads |
| Protected Outcome | Readable current and history evidence reads as event counts grow |
| Source Requirements | [PRD 52](../../prd/52-work-store-and-work-queue.md) R-WORK-EVIDENCE-6, R-WORK-EVIDENCE-7; [PRD 38](../../prd/38-global-store-and-project-state.md) R-MAINT-8 |
| Canonical Owner | This phase file |
| Product Maturity | New capability, pre-release |
| Applicability | `characterize-now` |
| Target Class | `characterization-baseline` |
| Risk And Failure Cost | Moderate; reversible before release |
| Owner | W36 P8 phase owner |
| Approver | The owner, for any promotion to a product target through PRD 38 maintenance |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | `work evidence read` default and `--history` (CLI and shared operation path) |
| Platform Or Runtime | The maintainer machine that runs the phase; Node from the repository's supported range |
| Deployment Or Device Class | Local CLI with an isolated Store |
| Scale | One synthetic project; stepped event counts declared in the packet |
| Account And Network State | No network |
| Resource Envelope | Local compute only |
| Exclusions | Other platforms, MCP transport, import and export timing, concurrent writers |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | none |
| Target | none (characterization only) |
| Unit | milliseconds per read |
| Direction | lower is better |
| Tolerance | none |
| Target Source | none |
| Target Approval | none |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | Source build at the P8 Stage 4 commit, named by commit SHA |
| Dependency State | The lockfile digest at that commit |
| Configuration | Default Store settings; history page size 50 |
| Qualified Environment | The machine, OS, and Node version recorded in the packet |
| Dataset Or Fixture | One synthetic project built by a seeded generator with typed, free-form, and finding events across tasks, stages, and phases |
| Workload | Default read and the first and a middle `--history` page for one unit and for one phase |
| Scale | Stepped event counts per project (for example 1 000, 10 000, 100 000), fixed in the packet before the first pass |
| Concurrency | One reader, no writer |
| Operation Mix | Reads only |
| Workload Exclusions | Writes, import, export, migration |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | From the operation call to its returned result, in process |
| Instrument And Version | `performance.now()` in the test runner, with the runner version recorded |
| Cold Or Warm State | Warm Store file after one discarded read |
| Warmup Rule | One discarded read per step |
| Repetitions Or Observation Window | 30 reads per step and operation |
| Statistic | Median and 95th percentile |
| Variance Reporting | Interquartile range |
| Uncertainty Reporting | Stated per step as the spread of the 30 reads |
| Outlier Treatment | Kept and reported; none removed |
| Comparison Method | Growth across steps only; no target comparison |
| Raw Evidence Retention | Raw timings as one JSON file under `evidence/a54/` when kept; summary in the P8 evidence section |
| Observer Effects | Timer overhead only; no profiler attached |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Every owned P7 and P8 correctness case passed before the first pass; reads return the same values at every step |
| Durability | No write in the workload |
| Safety | Isolated Store at a fixed temporary path; never the real Store |
| Security | No key or secret in the fixture |
| Privacy | Synthetic data only |
| Accessibility | Not applicable (no rendered surface) |
| Portability | No platform-specific code in the workload |
| Cost | No external spend |
| Maintainability | The generator and workload live with the P8 tests |
| Fixture And Measurement Seam | The generator is seeded and its seed is in the packet |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [Plan budget](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/04-work-evidence-history.md#performance-characterization-budget), W36 R0 P8 |
| Budget Event ID | `W36-R0-P8-PERF-008-B1` |
| Characterization Pass Limit | 2 |
| Materially Distinct Correction Attempt Limit | 2 |
| Review Cycle Limit | 1 |
| Elapsed Investigation Time Limit | 4 hours |
| Compute Limit | Local compute only |
| External Resource Spend Limit | None |
| Unchanged Fingerprint Action | Reuse the recorded result; do not rerun |
| Material Change Action | Rerun only the affected steps after a change to the indexes, the page size, or the read path |
| Diminishing Return Rule | Stop when an attempt does not change the verdict |
| Budget Exhaustion Disposition | Record `blocked` or `revise` with the remaining question; no new budget without a new authorization |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Both passes complete within budget and the baseline shows no step where page reads grow in a way that argues for a different page size or an added index |
| `fail` | Not used for a characterization baseline |
| `revise` | The baseline argues for an index or page size change; routed to P6 or P7 by an in-place backlog edit |
| `blocked` | A required precondition is missing (correctness not passed, fixture not buildable) |
| `waived` | Not used |

| Field | Value |
| --- | --- |
| Severity Treatment | `moderate` |
| Reproducibility Treatment | `reproduced` required for `revise` (both passes agree) |
| Finding Route | P8 evidence section, then an in-place backlog edit of P6 or P7 |
| Escalation Route | The owner, only when a product target is proposed (PRD 38 maintenance) |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | A change to the evidence tables, indexes, page size, read path, or SQLite driver |
| Time Or Release Boundary | The schema 10 release |
| Current-Use Invalidation Rule | Any trigger above invalidates the result for current use |
| Next Review Condition | A history read complaint or a schema change of the evidence tables |
| Requalification Authority | A new phase or owner authorization |
| Requalification Budget | A new finite budget is required |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [Plan 04](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/04-work-evidence-history.md), this phase |
| Result Links | none yet |
| Finding Links | none yet |
| Obligation Links | none |
| History Links | none yet |
| Support Links | [PRD 48](../../prd/48-performance-evidence-governance.md) |

#### Evidence Fingerprint

- Profile: PERF-008 version 1; exact current profile-body digest `0561215aa1a3510f073b7e69a3a899e93ab68436240feb90310decabd3bd3b58` at the authorized run, retained in [packet](evidence/a54/packet.json).
- Build: commit `43cb8cad510a23652b1a1cf5c0d17c9eb970b725` plus uncommitted source fingerprint `bc65cfc11da3dffddb5e49c9cd67a984edd6b1a54d79bcb2c85fdc81902cf038`; dependency digest in the packet. No P8 commit was authorized.
- Environment: darwin 27.2.0, arm64, Node v26.13.1; Vitest 5.0.5, performance.now().
- Workload: seed 836008, 100 / 1,000 / 10,000 synthetic events, current and first/middle history pages for a task and phase, page size 50, 30 warm samples per operation/pass, all outliers retained.
- Comparability: this read-path change invalidates the original baseline for current use; the initial packet/result/timings are historical under `evidence/a54/initial-characterization/`. Both new passes use one fingerprint. No other-build or platform equivalence is claimed.

#### Budget Ledger

- Original authorization: W36-R0-P8-PERF-008-B1, two passes spent; retained historical timeout after 1,080 completed samples.
- Requalification authorization: orchestrator decision #27, W36-R0-P8-PERF-008-B2; one additional invocation, two internal passes, 600-second runner limit, local compute, no spend. This explicitly departs from B1's exhausted pass limit.
- Materially distinct attempts: 2 total invocations; four total passes across the two authorizations. Correction attempt 1 uses the second invocation; no further rerun is authorized.
- Current execution: 56.82 seconds runner wall time; both passes complete, 1,080 samples, one passing opt-in test. Approximately 15 minutes correction investigation; the four-hour overall inquiry limit was not approached.
- Review cycles: one cross-provider code review reported PASS with six minor findings, but its tests were disk-blocked; this correction and fresh tests await orchestrator disposition.
- Remaining budget: zero additional invocations. Reuse these observations for the unchanged read path. No external spend.
- Stop reason: the one newly authorized rerun completed. Residual growth is recorded as revise; no additional experiment, index or page-size change is made here.

#### Result Record

- Result ID: `PERF-008-P8-2026-12-09-C1`.
- Exact profile binding, source, environment and dependency fingerprint: [packet](evidence/a54/packet.json), fixed before the rerun's first sample. Report-field edits occur after measurement.
- Raw and analyzed evidence: [timings](evidence/a54/timings.json), [result](evidence/a54/result.json), [P8 report](evidence.md#p8-evidence-export-and-import-admission).
- Observed history-page median ranges: 15.07–21.20 ms at 100 events, 17.19–23.97 ms at 1,000, 54.81–90.56 ms at 10,000. All distributions retain p95, IQR and min/max spread.
- Uncertainty and exclusions: machine contention, local Store-open and scoped-total costs remain within the operation measurement. No outlier removed. One machine/project; no MCP transport, concurrent writer, or import/export timing claim.
- Outcome: `revise`, conservatively retained because larger-step page medians still grow in both passes. The rerun itself passed within 600 seconds; the original 60-second runner failure is historical.
- Departure and disposition: decision #27 corrected SQL paging in P7's read path instead of the profile's original “index or page size” remedy. Page size 50 and P6 indexes stay unchanged. P7 stays closed and its open T13 is removed. Decision #29: the growth is not in the history page path; current-view reads with many open findings and the history count(*) total grow. No P6 or P7 change is needed. Residual growth is owned by [R-053](../../prd/03-open-questions-and-risk-register.md#r-053-evidence-current-view-findings-and-history-totals-grow-with-event-volume); no new P7 task or product speed target is introduced.
- Supported scope and expiry: the stated synthetic local scope only; invalidated by a material evidence schema/index, page-size, read-path or SQLite-driver change, and expires at schema 10 release.
- Later result: none.

## Source PRD Docs

- [PRD 52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): R-WORK-EVIDENCE-8
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-XFER-10, R-MAINT-8 (link to `PERF-008`)
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-NAME-7 (export and import names)
- [PRD 48 Performance Evidence Governance](../../prd/48-performance-evidence-governance.md): method only (link-only)

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: plan maintenance action MA-5

## Dependencies

- P7.

## Stage 1 - Export

### Tasks

- [x] T1: Add export in format `make-docs.work-evidence-export`, `formatVersion` 1, with the names PRD 39 R-NAME-7 confirms (CLI `make-docs work evidence export`, MCP twin): one file per project, complete per unit, canonical JSON, `fileDigest`, `legacy_repo_root` redacted, no projections, no other operation's receipt, no permission record.

### Acceptance criteria

- A49: An exported file holds every event of the project complete per unit with its `fileDigest`, and holds no projection, no other receipt, no permission record, and no repository path (MD4-T9 at EB1 and EB2).

### Dependencies

- None.

## Stage 2 - Import admission

### Tasks

- [x] T2: Add import (CLI `make-docs work evidence import`, MCP twin): stage 1 checks of the whole file before the transaction, stage 2 under one `BEGIN IMMEDIATE` in the design's order, then the merge rule of Ordering. All or nothing. Refusal codes `evidence-import-invalid` with its reasons, `evidence-id-conflict`, `checkpoint-id-conflict`, and `unit-alias-conflict`.
- [x] T3: Refuse a file larger than 64 MiB with `format-unsupported` that names the bound (PD-13).
- [x] T4: Write the summary text: units whose current view changed and why; units kept as history only, with the reason and the re-record command; a continuation is "what the file states", never proven history.
- [x] T5: Under MA-5, make the MD4-T42 test accept `evidence-id-conflict` or `checkpoint-id-conflict` and check that nothing changed.

### Acceptance criteria

- A50: An import never replaces a current value without proof; history-only units are reported with reason and command (MD4-T22, T23, T28 to T32).
- A51: A file with any invalid part is refused as a whole and changes nothing; the import brings no permission (MD4-T24, T34, T36 to T49; T46 with a fault hook; T42 under MA-5).
- A52: A file over 64 MiB is refused with `format-unsupported` naming the bound.

### Dependencies

- Stage 1.

## Stage 3 - Correctness proof

### Tasks

- [x] T6: Run every owned case MD4-T9, T22 to T24, T28 to T32, T34, T36 to T49 at its boundary, through CLI and the shared operation path.
- [x] T7: Record results in the P8 section of [evidence.md](evidence.md) and run `make-docs project checkpoint`.

### Acceptance criteria

- A53: Every owned correctness case passed at its boundary or is recorded as blocked, before any `PERF-008` pass starts.

### Dependencies

- Stage 2.

## Stage 4 - PERF-008 characterization and closeout

### Tasks

- [x] T8: Fix the packet facts before the first pass: commit SHA, lockfile digest, machine, OS, Node version, generator seed, step counts, runner version, and the profile digest.
- [x] T9: Build the seeded generator and the read workload with the P8 tests, in an isolated Store at a fixed temporary path.
- [x] T10: Render the finite execution packet from `PERF-008` into the P8 evidence section, then run at most 2 passes within the budget. Stop at budget end or when an attempt does not change the verdict. Reuse an unchanged-fingerprint result; rerun only affected steps after a material change.
- [x] T11: Fill the Evidence Fingerprint, Budget Ledger, and Result Record above with the outcome (`pass`, `revise`, or `blocked`) and its supported-scope limit. A `revise` result becomes an in-place backlog edit of P6 or P7; it never becomes a product target.
- [x] T12: Get the cross-provider phase review, write the history record, run `make-docs project checkpoint`, and close P8.

### Acceptance criteria

- A54: The packet names every fingerprint fact before the first pass; at most 2 passes and 4 hours were used; the result records its outcome, distribution, uncertainty, and scope limit, and claims no product target.
- A55: The phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; Performance `characterize-now` (`PERF-008`); Guided Progress Review and Unassisted Goal Testing `not-needed-now`.
- Performance evidence: `PERF-008` base action `update-existing`, applicability `characterize-now`, packet, result, budget ledger, and scope limit in the P8 evidence section once run.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P8 section](evidence.md#p8-evidence-export-and-import-admission).
- Phase / capability status: complete; the orchestrator closed P8 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 PASS on code with six minor findings (the disk was full, so tests ran later); correction 1 fixed them, including the P6 `source_seq` correction (decision #25) and the PERF-008 read-path fix done as a P7 correction (decision #27); re-review PASS with two minor findings, fixed (relative paths from `repoRoot`; PERF-008 residual growth owned by risk R-053, decision #29). On the integrated head 983 of 984 tests passed before the last row-count pin fix, then name-catalog 49 of 49. PERF-008 outcome: `revise` (advisory). Not releasable alone (release unit P6 to P13 and P16).


### Implementation Closeout — 2026-12-09

- Evidence: [P8](evidence.md#p8-evidence-export-and-import-admission). Export/import core, operation surfaces, strict admission and rollback are implemented; P6 decision #25 corrects source_seq origin preservation without a new migration.
- Automated tests: final P7/P8 52/52; requested pin run 902 passed / 4 failed / 1 skipped, with the P8 reminder count then corrected and 81/81 rechecked. Three remaining catalog failures reproduce on the base. Expanded captured-fixture replay through CLI and shared MCP passed 38/38; refusal snapshots stay equal. The sparse-file bound also passes on both adapters.
- Performance: `revise`, two completed passes, 1,080 samples, raw distributions retained. Runner timeout is explicit. decision #27 corrects SQL paging while P7 stays closed; no product speed target. No rerun under the spent two-pass budget.
- Four testing decisions remain Automated required, Performance characterize-now, Guided Progress Review and Unassisted Goal Testing not-needed-now. Integrated Human Experience Review remains P15; no explicit human acceptance gate.
- Capability status: implementation delivered for independent review. T12 remains unchecked: cross-provider review and phase close were excluded from the builder assignment. History record is written; isolated project checkpoint exited 0 with no configured Store and no synchronization. No ordinary commit or work claim/report/close.
- Optional normal-use handoff: export with `work evidence export --out <new-file>`, import with `work evidence import <file>`, then inspect each current/history-only reason and re-record hint. Feedback on those messages can be routed through P15.


### Correction attempt 1 — decision #27 rerun authorization

The cross-provider code review passed with six minor findings; its test run was blocked by a full disk. Decision #27 authorizes one additional PERF-008 invocation after correcting P7’s read path, with the opt-in test timeout raised to 600,000 ms. This is a material read-path change. The new invocation retains the same seed, steps, sample counts and two internal passes; it is an explicit departure from the original exhausted two-pass authorization, not an unchanged-fingerprint rerun. Budget event: `W36-R0-P8-PERF-008-B2`, one invocation, at most two passes, 600 seconds runner limit, local compute, no spend. Original packet, raw timings and result remain in `evidence/a54/initial-characterization/`. The benchmark now writes only packet.json and timings.json; the implementation worker records the report separately.


### Correction attempt 1 closeout

All six review findings are addressed: projection rebuilds are restricted to touched canonical units; stored resolution replay skips factory side effects; non-object events refuse shape-invalid; relative transfer paths use context.cwd; P6 records decision #25; benchmark writes only packet/timings and has a 600-second timeout; P7 records decision #27's SQL paging correction and remains closed without T13. The authorized opt-in rerun passed, retaining revise conservatively for residual growth. Final requested tests and portable-path validation are recorded in the P8 evidence section. No commit or work claim/report/close.


### Second review follow-ups — decision #29

Re-review PASS reported by the orchestrator. Relative evidence paths now use explicit repoRoot before context.cwd. The added real MCP-adapter test supplies repoRoot and a relative file without a cwd override, with its own generic harness setup/adoption and fixture credentials. The authorized in-place fast-forward preserves P4; current test counts and the focused fixture recheck are in the P8 evidence section. Decision #29 leaves PERF-008 revise, owns residual current-view/open-finding and history-total growth in R-053, and requires no P6/P7 change. No new performance run or ordinary commit.
