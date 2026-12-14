---
title: "Phase 8: Evidence Export and Import Admission"
kind: "work"
status: "active"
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
- Outcome and evidence handoff or `none`: `none` until run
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

- Profile ID, version, and digest: recorded in the packet at Stage 4 T10
- Product build and relevant code state: recorded in the packet
- Dependency and configuration state: recorded in the packet
- Qualified environment: recorded in the packet
- Workload and fixture or dataset: generator seed and step counts, recorded in the packet
- Instrument version: recorded in the packet
- Analysis method: median, 95th percentile, interquartile range
- Comparability result and reasons: not run

#### Budget Ledger

- Authorizing scope and budget event: `W36-R0-P8-PERF-008-B1`
- Requalification authorization: none
- Declared limits: 2 passes, 2 attempts, 1 review cycle, 4 hours, local compute, no spend
- Materially distinct attempts: none yet
- Affected checks: none yet
- Time, compute, and external spend: none yet
- Review cycles used: 0
- Remaining budget: all
- Unchanged evidence reused: none
- Stop reason and escalation: not started

#### Result Record

- Result ID: none yet
- Exact profile binding: none yet
- Build and evidence fingerprint: none yet
- Environment and workload: none yet
- Raw and analyzed evidence: none yet
- Observed distribution: none yet
- Uncertainty and exclusions: none yet
- Budget ledger: above
- Outcome: not run
- Findings: none
- Owner or reviewer disposition: none
- Supported-scope limit: the scope above
- Expiry: the schema 10 release
- Later result: none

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

- [ ] T1: Add export in format `make-docs.work-evidence-export`, `formatVersion` 1, with the names PRD 39 R-NAME-7 confirms (CLI `make-docs work evidence export`, MCP twin): one file per project, complete per unit, canonical JSON, `fileDigest`, `legacy_repo_root` redacted, no projections, no other operation's receipt, no permission record.

### Acceptance criteria

- A49: An exported file holds every event of the project complete per unit with its `fileDigest`, and holds no projection, no other receipt, no permission record, and no repository path (MD4-T9 at EB1 and EB2).

### Dependencies

- None.

## Stage 2 - Import admission

### Tasks

- [ ] T2: Add import (CLI `make-docs work evidence import`, MCP twin): stage 1 checks of the whole file before the transaction, stage 2 under one `BEGIN IMMEDIATE` in the design's order, then the merge rule of Ordering. All or nothing. Refusal codes `evidence-import-invalid` with its reasons, `evidence-id-conflict`, `checkpoint-id-conflict`, and `unit-alias-conflict`.
- [ ] T3: Refuse a file larger than 64 MiB with `format-unsupported` that names the bound (PD-13).
- [ ] T4: Write the summary text: units whose current view changed and why; units kept as history only, with the reason and the re-record command; a continuation is "what the file states", never proven history.
- [ ] T5: Under MA-5, make the MD4-T42 test accept `evidence-id-conflict` or `checkpoint-id-conflict` and check that nothing changed.

### Acceptance criteria

- A50: An import never replaces a current value without proof; history-only units are reported with reason and command (MD4-T22, T23, T28 to T32).
- A51: A file with any invalid part is refused as a whole and changes nothing; the import brings no permission (MD4-T24, T34, T36 to T49; T46 with a fault hook; T42 under MA-5).
- A52: A file over 64 MiB is refused with `format-unsupported` naming the bound.

### Dependencies

- Stage 1.

## Stage 3 - Correctness proof

### Tasks

- [ ] T6: Run every owned case MD4-T9, T22 to T24, T28 to T32, T34, T36 to T49 at its boundary, through CLI and the shared operation path.
- [ ] T7: Record results in the P8 section of [evidence.md](evidence.md) and run `make-docs project checkpoint`.

### Acceptance criteria

- A53: Every owned correctness case passed at its boundary or is recorded as blocked, before any `PERF-008` pass starts.

### Dependencies

- Stage 2.

## Stage 4 - PERF-008 characterization and closeout

### Tasks

- [ ] T8: Fix the packet facts before the first pass: commit SHA, lockfile digest, machine, OS, Node version, generator seed, step counts, runner version, and the profile digest.
- [ ] T9: Build the seeded generator and the read workload with the P8 tests, in an isolated Store at a fixed temporary path.
- [ ] T10: Render the finite execution packet from `PERF-008` into the P8 evidence section, then run at most 2 passes within the budget. Stop at budget end or when an attempt does not change the verdict. Reuse an unchanged-fingerprint result; rerun only affected steps after a material change.
- [ ] T11: Fill the Evidence Fingerprint, Budget Ledger, and Result Record above with the outcome (`pass`, `revise`, or `blocked`) and its supported-scope limit. A `revise` result becomes an in-place backlog edit of P6 or P7; it never becomes a product target.
- [ ] T12: Get the cross-provider phase review, write the history record, run `make-docs project checkpoint`, and close P8.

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
- Phase / capability status: not started. Not releasable alone.
