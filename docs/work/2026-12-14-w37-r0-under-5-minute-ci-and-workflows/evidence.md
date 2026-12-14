---
title: "W37 R0 — CI timing evidence"
kind: "work"
status: "active"
coordinate: "W37 R0"
---

# W37 R0 CI timing evidence

The [design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) identifies duplicated Windows work and serial dependencies as the initial bottlenecks. The [plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md) calls for separate measurements. No W37 change has been executed or accepted. CodeQL, Dependabot and prose checks remain outside scope (none, not-needed).

## Baselines

| Workflow or reference | Run | Wall time |
| --- | --- | --- |
| Platform safety • v2.2.0 dispatch | [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299) | 52m 25s |
| Publish npm package • v2.2.0 | [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398) | 23m 45s |
| Platform safety • PR | [48673842043](https://github.com/brucewaynedecoy/make-docs/actions/runs/48673842043) | 46m 50s |
| Platform safety • Windows contract reference | [49081549609](https://github.com/brucewaynedecoy/make-docs/actions/runs/49081549609) | 44m 45s |
| Platform safety • Linux file reference | [49203055256](https://github.com/brucewaynedecoy/make-docs/actions/runs/49203055256) | 47m 36s |
| Publish npm package • v2.1.1 | [47983644718](https://github.com/brucewaynedecoy/make-docs/actions/runs/47983644718) | 15m 05s |

## Timing log

Use the preceding comparable green run for each before value. Keep failed runs, queue times and corrections in separate rows. Attach per-job seconds, platform totals, image IDs, cache state and sanitized raw references. Record A1–A10 observations and decisions here as evidence arrives.

| Change | SHA | Before run and time | After URL and time | Delta | Jobs, counts and disposition |
| --- | --- | --- | --- | --- | --- |
| 1 • Deduplicate | — | [52m 25s](#baselines) | — | — | Pending |
| 2 • Parallelize | — | — | — | — | Pending |
| 3 • Linux shards | — | — | — | — | Pending |
| 4 • Contract shards | — | — | — | — | Pending |
| 5 • Cache | — | — | — | — | Pending |
| 6 • Splits | — | — | — | — | Pending |
| 7a • Store | — | — | — | — | Pending |
| 7b • Workers, first | — | — | — | — | Pending |
| 7b • Workers, second | — | — | — | — | Pending |
| 9 • Documentation | — | — | — | — | Pending |

## Measurement records

For [PERF-009](#perf-009), [PERF-010](#perf-010) and [PERF-011](#perf-011), each source digest covers the UTF-8 bytes of the linked accepted phase plan. Version the profile separately when protocol or scope changes. Compare only matching runner class, architecture, dependency lock, workload and instrument, allowing the named change under test. Log differences and reject confounded comparisons. Keep the predeclared two-run worker check together. No other unchanged reruns are authorized.

## Performance Applicability


| Field | Value |
| --- | --- |
| Candidate ID | `W37-9` |
| Title | Platform safety feedback |
| Testing Type | Performance Testing |
| Base Maintenance Action | `update-existing` |
| Protected Outcome | Return trustworthy three-platform results promptly |
| Decision Informed | Accept the tuned configuration |
| Failure Cost | A false pass hides broken platforms. A false fail delays merging. Revert the affected commit. |
| Risk And Reversibility | A false pass hides broken platforms. A false fail delays merging. Revert the affected commit. |
| Supported Scope | Package PR graph and live Platform safety dispatch including Track A. No live PR timing claim from dispatch alone. |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Source Authority | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Source Evidence | [Baselines](#baselines) |
| Baseline Availability | [49225172299 dispatch and 48673842043 PR](#baselines) |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Owner | Make Docs maintainer |
| Lifecycle Coordinate | W37 R0 P1–P5 |
| Gate Effect | Blocks W37 acceptance for this scope |
| Reason | Historical elapsed time exceeds the accepted budget |
| Next Record | [PERF-009](#perf-009) |

### PERF-009

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-009` |
| Profile Version | `1` |
| Source Digest | `sha256:5054b37a5d61dec9f3df94ecf870308619c53f69825c7470e574a46a6658e5f2` |
| Title | Platform safety feedback |
| Protected Outcome | Return trustworthy three-platform results promptly |
| Source Requirements | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) |
| Canonical Owner | docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Risk And Failure Cost | A false pass hides broken platforms. A false fail delays merging. Revert the affected commit. |
| Owner | Make Docs maintainer |
| Approver | Make Docs repository owner |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | Platform safety feedback |
| Platform Or Runtime | ubuntu-latest, windows-latest and macos-latest |
| Deployment Or Device Class | Standard GitHub-hosted runners, record image and architecture |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Account And Network State | Repository Actions access and normal npm registry connectivity |
| Resource Envelope | Standard public runners, 20 concurrent jobs including at most 5 macOS |
| Exclusions | Release staging and confirmed external outage cancellations |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | [49225172299 dispatch and 48673842043 PR](#baselines) |
| Target | < 300 |
| Unit | seconds |
| Direction | lower |
| Tolerance | 0 seconds |
| Target Source | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Target Approval | [Accepted W37 design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) and [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | Exact branch SHA per timing row, pending |
| Dependency State | Record lockfile hash and resolved Node, npm and Vitest versions |
| Configuration | Record workflow and weights hashes, worker flags and cache keys |
| Qualified Environment | ubuntu-latest, windows-latest and macos-latest |
| Dataset Or Fixture | Tracked test inventory and candidate tarball digest per SHA |
| Workload | Build, test and verify installed artifacts |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Concurrency | Record each matrix width and worker count from run YAML |
| Operation Mix | Build, test and verify installed artifacts |
| Workload Exclusions | No synthetic retries or local extrapolation |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | Run creation through last required job completion including queue and setup |
| Instrument And Version | GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings |
| Cold Or Warm State | Fresh runner, record cache hits and misses separately |
| Warmup Rule | No warmup or discarded first run |
| Repetitions Or Observation Window | 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check |
| Statistic | Maximum wall time across the final paired runs and final documentation check |
| Variance Reporting | Show all observations and range by OS, no variance estimate for singletons |
| Uncertainty Reporting | Report queue and image variation and timestamp resolution. Revise if the margin is unresolved. |
| Outlier Treatment | Keep all observations. Label confirmed external outage cancellations separately and exclude only those. |
| Comparison Method | Workflow elapsed seconds under the equivalence rule above |
| Raw Evidence Retention | Retain sanitized job JSON, logs and run links with the timing log through review and expiry |
| Observer Effects | Read completed runs offline to avoid timing instrumentation overhead |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Check disjoint file unions, assertions and counts |
| Durability | Verify FULL synchronous writes and recovery tests |
| Safety | Require all applicable gates and installed proofs |
| Security | Inspect pinned actions, digest, OIDC and guard results |
| Privacy | Redact tokens and local paths before retaining logs |
| Accessibility | Check readable OS and shard labels in text logs |
| Portability | Confirm Linux, Windows and macOS proof parity |
| Cost | Check ledger against zero external spend |
| Maintainability | Test automatic discovery and canonical membership |
| Fixture And Measurement Seam | Reconcile known run timestamps and counts before changing code |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) • W37 R0 P1–P5 |
| Budget Event ID | W37-R0-PERF-009-01 |
| Characterization Pass Limit | 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check |
| Materially Distinct Correction Attempt Limit | 3 per issue |
| Review Cycle Limit | 2 |
| Elapsed Investigation Time Limit | 8 hours |
| Compute Limit | 13 standard public-repo runs total |
| External Resource Spend Limit | $0 |
| Unchanged Fingerprint Action | Reuse valid evidence |
| Material Change Action | Repeat only affected checks within remaining budget |
| Diminishing Return Rule | Stop when further gains are below 10 s or the decision is settled |
| Budget Exhaustion Disposition | Stop and escalate to owner as blocked unless a scoped failure is established |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Both tuned runs and final dispatch green below 300 s and every constraint proven |
| `fail` | Reproduced guardrail miss where applicable or proven constraint violation |
| `revise` | Protocol, equivalence or resolution cannot support the decision |
| `blocked` | Required access, comparable logs, environment or budget missing |
| `waived` | Only documented owner acceptance of a scoped miss with expiry and intact constraints, never success |

| Field | Value |
| --- | --- |
| Severity Treatment | `critical for safety loss, major for missed guardrail, moderate for variance, minor for reporting` |
| Reproducibility Treatment | `not-attempted initially, reproduced on matching repeats, intermittent for mixed results, otherwise not-reproduced` |
| Finding Route | [PRD 03](../../prd/03-open-questions-and-risk-register.md) and [P5](05-prd-maintenance-and-acceptance.md) before acceptance |
| Escalation Route | Repository owner decides scope, remediation or bounded waiver |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | Build, dependency, image, profile, fixture, workflow, instrument or analysis changes |
| Time Or Release Boundary | W37 R0 closeout or material change |
| Current-Use Invalidation Rule | Invalidate affected evidence immediately on drift or expiry |
| Next Review Condition | Review before reuse and on any trigger |
| Requalification Authority | Separate owner authorization required |
| Requalification Budget | New finite event required, no automatic renewal |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [P5](05-prd-maintenance-and-acceptance.md) |
| Result Links | none |
| Finding Links | none |
| Obligation Links | none |
| History Links | none |
| Support Links | [Baselines](#baselines) |

#### Evidence Fingerprint

- Profile ID, version, and digest: PERF-009 v1 sha256:5054b37a5d61dec9f3df94ecf870308619c53f69825c7470e574a46a6658e5f2
- Product build and relevant code state: Pending measured SHA
- Dependency and configuration state: Pending lock and configuration hashes
- Qualified environment: ubuntu-latest, windows-latest and macos-latest image IDs pending
- Workload and fixture or dataset: One full Linux suite, two contract suites and three installed proofs per dispatch inventory digest pending
- Instrument version: GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings
- Analysis method: Workflow elapsed seconds v1
- Comparability result and reasons: not-comparable until execution identities are recorded

#### Budget Ledger

- Authorizing scope and budget event: [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) W37-R0-PERF-009-01
- Requalification authorization: none
- Declared limits: 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check, 3 per issue corrections, 2 reviews, 8 hours, 13 standard public-repo runs total, $0
- Materially distinct attempts: none
- Affected checks: Platform safety feedback pending
- Time, compute, and external spend: 0 hours, 0 runs, $0
- Review cycles used: 0
- Remaining budget: 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check, 3 per issue corrections, 2 reviews, 8 hours, 13 standard public-repo runs total, $0
- Unchanged evidence reused: none
- Stop reason and escalation: Awaiting implementation, no escalation

#### Result Record

No execution or result yet. No gate credit.

#### Finding Record

None recorded.

#### Waiver Record

None requested or granted.

## Performance Applicability


| Field | Value |
| --- | --- |
| Candidate ID | `W37-10` |
| Title | Publish npm package projection |
| Testing Type | Performance Testing |
| Base Maintenance Action | `update-existing` |
| Protected Outcome | Stage the reviewed package promptly with provenance |
| Decision Informed | Accept the projected release path |
| Failure Cost | A false pass risks an unsafe release. A false fail delays staging. Revert workflow changes before release. |
| Risk And Reversibility | A false pass risks an unsafe release. A false fail delays staging. Revert workflow changes before release. |
| Supported Scope | Projected Linux release path only, live confirmation at next real release |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Source Authority | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Source Evidence | [Baselines](#baselines) |
| Baseline Availability | [49301592398 and 47983644718](#baselines) |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Owner | Make Docs maintainer |
| Lifecycle Coordinate | W37 R0 P2–P5 |
| Gate Effect | Blocks W37 acceptance for this scope |
| Reason | Historical elapsed time exceeds the accepted budget |
| Next Record | [PERF-010](#perf-010) |

### PERF-010

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-010` |
| Profile Version | `1` |
| Source Digest | `sha256:5054b37a5d61dec9f3df94ecf870308619c53f69825c7470e574a46a6658e5f2` |
| Title | Publish npm package projection |
| Protected Outcome | Stage the reviewed package promptly with provenance |
| Source Requirements | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) |
| Canonical Owner | docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Risk And Failure Cost | A false pass risks an unsafe release. A false fail delays staging. Revert workflow changes before release. |
| Owner | Make Docs maintainer |
| Approver | Make Docs repository owner |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | Publish npm package projection |
| Platform Or Runtime | ubuntu-latest |
| Deployment Or Device Class | Standard GitHub-hosted runners, record image and architecture |
| Scale | One Linux full suite plus serial release steps |
| Account And Network State | Repository Actions access and normal npm registry connectivity |
| Resource Envelope | Standard public runners, 20 concurrent jobs including at most 5 macOS |
| Exclusions | Real release and registry writes |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | [49301592398 and 47983644718](#baselines) |
| Target | < 300 |
| Unit | seconds |
| Direction | lower |
| Tolerance | 0 seconds |
| Target Source | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Target Approval | [Accepted W37 design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) and [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | Exact branch SHA per timing row, pending |
| Dependency State | Record lockfile hash and resolved Node, npm and Vitest versions |
| Configuration | Record workflow and weights hashes, worker flags and cache keys |
| Qualified Environment | ubuntu-latest |
| Dataset Or Fixture | Tracked test inventory and candidate tarball digest per SHA |
| Workload | Build, test and model verified staging |
| Scale | One Linux full suite plus serial release steps |
| Concurrency | Match Linux full-suite shards and workers |
| Operation Mix | Build, test and model verified staging |
| Workload Exclusions | No publish or OIDC invocation |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | Verification start through modeled staging completion |
| Instrument And Version | GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings |
| Cold Or Warm State | Fresh runner, record cache hits and misses separately |
| Warmup Rule | No warmup or discarded first run |
| Repetitions Or Observation Window | 2 local YAML and script validation passes, reuse PERF-009 Linux runs |
| Statistic | Maximum Linux shard elapsed plus measured serial overhead from 49301592398 (~20 s), including any added setup cost |
| Variance Reporting | Show all observations and range by OS, no variance estimate for singletons |
| Uncertainty Reporting | Report queue and image variation and timestamp resolution. Revise if the margin is unresolved. |
| Outlier Treatment | Keep all observations. Label confirmed external outage cancellations separately and exclude only those. |
| Comparison Method | Critical path estimate under the equivalence rule above |
| Raw Evidence Retention | Retain sanitized job JSON, logs and run links with the timing log through review and expiry |
| Observer Effects | Read completed runs offline to avoid timing instrumentation overhead |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Check disjoint file unions, assertions and counts |
| Durability | Verify FULL synchronous writes and recovery tests |
| Safety | Require all applicable gates and installed proofs |
| Security | Inspect pinned actions, digest, OIDC and guard results |
| Privacy | Redact tokens and local paths before retaining logs |
| Accessibility | Check readable OS and shard labels in text logs |
| Portability | Confirm Linux, Windows and macOS proof parity |
| Cost | Check ledger against zero external spend |
| Maintainability | Test automatic discovery and canonical membership |
| Fixture And Measurement Seam | Reconcile known run timestamps and counts before changing code |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) • W37 R0 P2–P5 |
| Budget Event ID | W37-R0-PERF-010-01 |
| Characterization Pass Limit | 2 local YAML and script validation passes, reuse PERF-009 Linux runs |
| Materially Distinct Correction Attempt Limit | 2 within local pass limit |
| Review Cycle Limit | 2 |
| Elapsed Investigation Time Limit | 2 hours within the shared investigation |
| Compute Limit | 2 local passes, zero extra hosted jobs |
| External Resource Spend Limit | $0 |
| Unchanged Fingerprint Action | Reuse valid evidence |
| Material Change Action | Repeat only affected checks within remaining budget |
| Diminishing Return Rule | Stop when further gains are below 10 s or the decision is settled |
| Budget Exhaustion Disposition | Stop and escalate to owner as blocked unless a scoped failure is established |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Equivalent Linux projection below 300 s with valid release YAML and every constraint proven |
| `fail` | Reproduced guardrail miss where applicable or proven constraint violation |
| `revise` | Protocol, equivalence or resolution cannot support the decision |
| `blocked` | Required access, comparable logs, environment or budget missing |
| `waived` | Only documented owner acceptance of a scoped miss with expiry and intact constraints, never success |

| Field | Value |
| --- | --- |
| Severity Treatment | `critical for safety loss, major for missed guardrail, moderate for variance, minor for reporting` |
| Reproducibility Treatment | `not-attempted initially, reproduced on matching repeats, intermittent for mixed results, otherwise not-reproduced` |
| Finding Route | [PRD 03](../../prd/03-open-questions-and-risk-register.md) and [P5](05-prd-maintenance-and-acceptance.md) before acceptance |
| Escalation Route | Repository owner decides scope, remediation or bounded waiver |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | Build, dependency, image, profile, fixture, workflow, instrument or analysis changes |
| Time Or Release Boundary | Next real release or material change |
| Current-Use Invalidation Rule | Invalidate affected evidence immediately on drift or expiry |
| Next Review Condition | Review before reuse and on any trigger |
| Requalification Authority | Separate owner authorization required |
| Requalification Budget | New finite event required, no automatic renewal |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [P5](05-prd-maintenance-and-acceptance.md) |
| Result Links | none |
| Finding Links | none |
| Obligation Links | none |
| History Links | none |
| Support Links | [Baselines](#baselines) |

#### Evidence Fingerprint

- Profile ID, version, and digest: PERF-010 v1 sha256:5054b37a5d61dec9f3df94ecf870308619c53f69825c7470e574a46a6658e5f2
- Product build and relevant code state: Pending measured SHA
- Dependency and configuration state: Pending lock and configuration hashes
- Qualified environment: ubuntu-latest image IDs pending
- Workload and fixture or dataset: One Linux full suite plus serial release steps inventory digest pending
- Instrument version: GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings
- Analysis method: Critical path estimate v1
- Comparability result and reasons: not-comparable until execution identities are recorded

#### Budget Ledger

- Authorizing scope and budget event: [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) W37-R0-PERF-010-01
- Requalification authorization: none
- Declared limits: 2 local YAML and script validation passes, reuse PERF-009 Linux runs, 2 within local pass limit corrections, 2 reviews, 2 hours within the shared investigation, 2 local passes, zero extra hosted jobs, $0
- Materially distinct attempts: none
- Affected checks: Publish npm package projection pending
- Time, compute, and external spend: 0 hours, 0 runs, $0
- Review cycles used: 0
- Remaining budget: 2 local YAML and script validation passes, reuse PERF-009 Linux runs, 2 within local pass limit corrections, 2 reviews, 2 hours within the shared investigation, 2 local passes, zero extra hosted jobs, $0
- Unchanged evidence reused: none
- Stop reason and escalation: Awaiting implementation, no escalation

#### Result Record

No execution or result yet. No gate credit.

#### Finding Record

None recorded.

#### Waiver Record

None requested or granted.

## Performance Applicability


| Field | Value |
| --- | --- |
| Candidate ID | `W37-11` |
| Title | Store connection reuse |
| Testing Type | Performance Testing |
| Base Maintenance Action | `link-only` |
| Protected Outcome | Recover every installation step with less database overhead |
| Decision Informed | Keep or revert 7a |
| Failure Cost | Recovery loss is critical. A false pass risks corrupt state. A false fail retains extra I/O. Revert 7a. |
| Risk And Reversibility | Recovery loss is critical. A false pass risks corrupt state. A false fail retains extra I/O. Revert 7a. |
| Supported Scope | P3 versus 7a installation-heavy CI jobs only |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Source Authority | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) |
| Source Evidence | [Baselines](#baselines) |
| Baseline Availability | P3 control pending, historical runs lack split parity |
| Applicability | `characterize-now` |
| Target Class | `characterization-baseline` |
| Owner | Make Docs maintainer |
| Lifecycle Coordinate | W37 R0 P4 |
| Gate Effect | Informational, safety failures block retention |
| Reason | Connection churn may limit worker reductions |
| Next Record | [PERF-011](#perf-011) |

### PERF-011

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-011` |
| Profile Version | `1` |
| Source Digest | `sha256:7cc214268eeab3e91de68706887da56689e62c41bb7221eccc5f16971d80f389` |
| Title | Store connection reuse |
| Protected Outcome | Recover every installation step with less database overhead |
| Source Requirements | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) and [PRD 38](../../prd/38-global-store-and-project-state.md) |
| Canonical Owner | docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Applicability | `characterize-now` |
| Target Class | `characterization-baseline` |
| Risk And Failure Cost | Recovery loss is critical. A false pass risks corrupt state. A false fail retains extra I/O. Revert 7a. |
| Owner | Make Docs maintainer |
| Approver | Make Docs repository owner |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | Store connection reuse |
| Platform Or Runtime | ubuntu-latest, windows-latest and macos-latest |
| Deployment Or Device Class | Standard GitHub-hosted runners, record image and architecture |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Account And Network State | Repository Actions access and normal npm registry connectivity |
| Resource Envelope | Standard public runners, 20 concurrent jobs including at most 5 macOS |
| Exclusions | End-user device speed claims |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | P3 control pending, historical runs lack split parity |
| Target | none |
| Unit | seconds |
| Direction | none |
| Tolerance | none |
| Target Source | none |
| Target Approval | none |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | Exact branch SHA per timing row, pending |
| Dependency State | Record lockfile hash and resolved Node, npm and Vitest versions |
| Configuration | Record workflow and weights hashes, worker flags and cache keys |
| Qualified Environment | ubuntu-latest, windows-latest and macos-latest |
| Dataset Or Fixture | Tracked test inventory and candidate tarball digest per SHA |
| Workload | Compare projection, reinstall, installed assets, smoke and Track A |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Concurrency | Record each matrix width and worker count from run YAML |
| Operation Mix | Compare projection, reinstall, installed assets, smoke and Track A |
| Workload Exclusions | No synthetic retries or local extrapolation |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | Job start to completion and nested test durations |
| Instrument And Version | GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings |
| Cold Or Warm State | Fresh runner, record cache hits and misses separately |
| Warmup Rule | No warmup or discarded first run |
| Repetitions Or Observation Window | 2 matched observations, P3 and 7a |
| Statistic | Sum the Windows and Linux reductions in longest installation-heavy job duration, report macOS separately |
| Variance Reporting | Show all observations and range by OS, no variance estimate for singletons |
| Uncertainty Reporting | Report queue and image variation and timestamp resolution. Revise if the margin is unresolved. |
| Outlier Treatment | Keep all observations. Label confirmed external outage cancellations separately and exclude only those. |
| Comparison Method | Matched before and after job deltas under the equivalence rule above |
| Raw Evidence Retention | Retain sanitized job JSON, logs and run links with the timing log through review and expiry |
| Observer Effects | Read completed runs offline to avoid timing instrumentation overhead |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Check disjoint file unions, assertions and counts |
| Durability | Verify FULL synchronous writes and recovery tests |
| Safety | Require all applicable gates and installed proofs |
| Security | Inspect pinned actions, digest, OIDC and guard results |
| Privacy | Redact tokens and local paths before retaining logs |
| Accessibility | Check readable OS and shard labels in text logs |
| Portability | Confirm Linux, Windows and macOS proof parity |
| Cost | Check ledger against zero external spend |
| Maintainability | Test automatic discovery and canonical membership |
| Fixture And Measurement Seam | Reconcile known run timestamps and counts before changing code |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) • W37 R0 P4 |
| Budget Event ID | W37-R0-PERF-011-01 |
| Characterization Pass Limit | 2 matched observations, P3 and 7a |
| Materially Distinct Correction Attempt Limit | 3 per issue |
| Review Cycle Limit | 2 |
| Elapsed Investigation Time Limit | 2 hours |
| Compute Limit | 2 shared standard hosted runs only |
| External Resource Spend Limit | $0 |
| Unchanged Fingerprint Action | Reuse valid evidence |
| Material Change Action | Repeat only affected checks within remaining budget |
| Diminishing Return Rule | Stop and revert below 10 s combined savings or any durability, recovery or contention failure |
| Budget Exhaustion Disposition | Stop and escalate to owner as blocked unless a scoped failure is established |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Comparable paired characterization recorded without a speed threshold and every constraint proven |
| `fail` | Reproduced guardrail miss where applicable or proven constraint violation |
| `revise` | Protocol, equivalence or resolution cannot support the decision |
| `blocked` | Required access, comparable logs, environment or budget missing |
| `waived` | Only documented owner acceptance of a scoped miss with expiry and intact constraints, never success |

| Field | Value |
| --- | --- |
| Severity Treatment | `critical for safety loss, major for missed guardrail, moderate for variance, minor for reporting` |
| Reproducibility Treatment | `not-attempted initially, reproduced on matching repeats, intermittent for mixed results, otherwise not-reproduced` |
| Finding Route | [PRD 03](../../prd/03-open-questions-and-risk-register.md) and [P4](04-store-connection-reuse-and-worker-tuning.md) before acceptance |
| Escalation Route | Repository owner decides scope, remediation or bounded waiver |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | Build, dependency, image, profile, fixture, workflow, instrument or analysis changes |
| Time Or Release Boundary | W37 R0 closeout or material change |
| Current-Use Invalidation Rule | Invalidate affected evidence immediately on drift or expiry |
| Next Review Condition | Review before reuse and on any trigger |
| Requalification Authority | Separate owner authorization required |
| Requalification Budget | New finite event required, no automatic renewal |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) and [P4](04-store-connection-reuse-and-worker-tuning.md) |
| Result Links | none |
| Finding Links | none |
| Obligation Links | none |
| History Links | none |
| Support Links | [Baselines](#baselines) |

#### Evidence Fingerprint

- Profile ID, version, and digest: PERF-011 v1 sha256:7cc214268eeab3e91de68706887da56689e62c41bb7221eccc5f16971d80f389
- Product build and relevant code state: Pending measured SHA
- Dependency and configuration state: Pending lock and configuration hashes
- Qualified environment: ubuntu-latest, windows-latest and macos-latest image IDs pending
- Workload and fixture or dataset: One full Linux suite, two contract suites and three installed proofs per dispatch inventory digest pending
- Instrument version: GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings
- Analysis method: Matched before and after job deltas v1
- Comparability result and reasons: not-comparable until execution identities are recorded

#### Budget Ledger

- Authorizing scope and budget event: [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) W37-R0-PERF-011-01
- Requalification authorization: none
- Declared limits: 2 matched observations, P3 and 7a, 3 per issue corrections, 2 reviews, 2 hours, 2 shared standard hosted runs only, $0
- Materially distinct attempts: none
- Affected checks: Store connection reuse pending
- Time, compute, and external spend: 0 hours, 0 runs, $0
- Review cycles used: 0
- Remaining budget: 2 matched observations, P3 and 7a, 3 per issue corrections, 2 reviews, 2 hours, 2 shared standard hosted runs only, $0
- Unchanged evidence reused: none
- Stop reason and escalation: Awaiting implementation, no escalation

#### Result Record

No execution or result yet. No gate credit.

#### Finding Record

None recorded.

#### Waiver Record

None requested or granted.

## Human Experience Review

Pending P5. The agent will record reviewer and date, direct observations, evidence links, conclusions, limits and next actions for each [promise](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md#human-experience-propagation).

| Promise | Inspect | Observation and conclusion | Limits and next action |
| --- | --- | --- | --- |
| PR feedback | Gate name, counts, three OS results and duration | Pending | Distinguish dispatch from live PR evidence |
| Manual and release feedback | Track A, release guards and projection | Pending | Confirm live timing on the next real release |
| Failure diagnosis | Job names, shard headers and failed checks | Pending | Identify any failure path without an observed example |
| Queue stability | Peak slots, waits, recovery and timeouts | Pending | Report macOS pool variance and any untested overlap |
