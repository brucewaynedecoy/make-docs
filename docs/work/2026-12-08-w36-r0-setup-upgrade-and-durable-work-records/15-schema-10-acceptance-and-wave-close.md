---
title: "Phase 15: Schema 10 Acceptance and Wave Close"
kind: "work"
status: "complete"
coordinate: "W36 R0 P15"
source:
  type: "prd"
  path: "docs/prd/38-global-store-and-project-state.md"
---

# Phase 15: Schema 10 Acceptance and Wave Close

## Purpose

Tracks B to D ship together behind the one schema 10 migration, so they must be accepted together on the integrated candidate. This phase proves the migration and every schema 10 feature from the published package, re-runs the Track A regression on the integrated candidate, records the agent's Human Experience Review, writes the coverage, and closes the Wave. It publishes nothing.

## Overview

P15 follows [plan 07 P15](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md#p15-schema-10-acceptance-and-wave-close). It depends on P6 to P13 and on the closed P14 evidence, which it re-runs and compares; it never depends on a human response. It closes on the same rule as P14 and has no human acceptance gate.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: every MD-4, MD-3, MD-5, and MD-8 promise of the [index trace](00-index.md#human-experience-trace).
- Intended human outcome: after the explicit migration a person reads the same evidence values, a full history, truthful checkpoint and import results, portable patterns, clear model and round messages, and scopes and modes that ask only at real stops.
- Human-facing surface or indirect effect: the installed integrated candidate's migration summary, evidence, factory, decision, and mode outputs.
- Implementation work: acceptance runs, coverage, register updates, Human Experience Review, readiness report, Wave close.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB3, EB4, EB5, EB1; Human Experience Review at EB9; Guided Progress Review offered as advisory.
- Executor: P15 acceptance worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 38](../../prd/38-global-store-and-project-state.md) R-TEST-17 and [PRD 54](../../prd/54-decision-authority-and-operating-modes.md) R-DECISION-17, R-OPMODE-9. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD4-T16, MD3-D5, MD5-A12, and the final-boundary reruns in Stage 2 and Stage 3. Executor: P15 acceptance worker. Evidence: [evidence report P15](evidence.md#p15-schema-10-acceptance-and-wave-close). A blocked required case keeps P15 from closing. |
| Performance Testing | `not-needed-now` | `PERF-008` closed in P8; P15 reuses its result unless its fingerprint changed, then reruns only the affected steps within the P8 budget. |
| Guided Progress Review | `offer-advisory` | One short path on the integrated candidate (a checkpoint history read, a pattern import, and a decision scope start with its end report). Every result is advisory; a decline or no response never blocks the close. |
| Unassisted Goal Testing | `not-needed-now` | No material uncertainty remains that the regression, the agent review, and the advisory path cannot answer; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `update-existing` (owned by P8); performance applicability `characterize-now` (closed in P8); canonical profile [PERF-008](08-evidence-export-and-import.md#perf-008-work-evidence-event-growth-and-history-reads); budget: the P8 budget only; packet: reuse when the fingerprint is unchanged; outcome: the P8 result; gate disposition: advisory, scope as P8 records.

Human Experience Review is separate. The agent inspects the real output for each Tracks B to D promise and records observations, conclusions, limits, and next actions. It needs no owner response.

## Source PRD Docs

- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-STORE-7, R-TEST-17, R-LIFE-8
- [PRD 52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): R-WORK-EVIDENCE-2 to R-WORK-EVIDENCE-8
- [PRD 53 Factory Setup and Orchestration](../../prd/53-factory-setup-and-orchestration.md): R-FACTORY-89
- [PRD 54 Decision Authority and Operating Modes](../../prd/54-decision-authority-and-operating-modes.md): R-DECISION-17, R-OPMODE-9, Rebuild Notes
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-18
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-TEST-18
- [PRD 03 Open Questions and Risk Register](../../prd/03-open-questions-and-risk-register.md): D-082 to D-095 (schema 10 entries); D-041

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: plan maintenance actions MA-3, MA-4, MA-5, MA-7, MA-8

## Dependencies

- P6 to P14, P16.

## Stage 1 - Integrated candidate

### Tasks

- [x] T1: Pack the integrated candidate from the branch head that holds every closed phase. Record its tarball SHA-256 and the commit SHA. No version or digest file changes. [Final candidate](evidence/a15/p15-platform-matrix.json) from `3713a4df4eaa5cef44b22a02afb21d621016588f`, SHA-256 `cb41a4e7ff32308950ec3265977abbad2fdb6302cc9ac7d531e8374ca7719778`.
- [x] T2: Enumerate every new or changed Tracks B to D MCP tool from the actual surface (evidence checkpoint, history read, export, import; every factory pattern tool; the factory save with an owner answer; every decision scope and log tool), and record the list; also the release preview and apply tools and the released-source move.

### Acceptance criteria

- A97: The candidate is named by tarball SHA-256 and holds every closed phase; the MCP tool list is recorded.

### Dependencies

- None.

## Stage 2 - Schema 10 regression and platform matrix

### Tasks

- [x] T3: Run the [schema 10 published-baseline regression](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md#schema-10-published-baseline-regression-eb3): a schema 9 Store made by the published 2.1.1 in an isolated home; the candidate migrates it through the explicit route; default reads are equal (MD4-T7, T25 at EB3); 2.1.1 against the migrated Store refuses with its newer-schema message and is not shown as `upgrade-required` (MD4-T8, MD7-U23 real form); also W36-I14 and MD10-K17 with the published 2.1.0 and 2.1.1 clients.
- [x] T4: Re-run P14 scenarios 1, 2, and 5 unchanged on the integrated candidate and compare with the P14 results. This is a regression check, not a new acceptance of Track A.
- [x] T5: Run the platform matrix (EB4): MD4-T16; MD3-P2 (two installations) and MD3-D5; MD5-A12; also MD10-K23. [Platform safety run 49203055256](evidence/a15/p15-platform-matrix.json) passed 25 of 25 records on each of Windows, Linux and macOS.

### Acceptance criteria

- A98: Migration from the published 2.1.1 Store keeps every default read equal, and 2.1.1 refuses the migrated Store with its own newer-schema message (MD4-T7, T8, T25, MD7-U23).
- A99: P14 scenarios 1, 2, and 5 give the same results as in P14 on the integrated candidate.
- A100: MD4-T16, MD3-P2, MD3-D5, and MD5-A12 pass on Windows, macOS, and Linux, or each blocked platform is named and keeps P15 open.

### Dependencies

- Stage 1.

## Stage 3 - MCP transport and fault cases

### Tasks

- [x] T6: Run one authenticated MCP transport case with a fixture key for each tool from T2 (MD4-T12 included), or state the narrower coverage.
- [x] T7: Rerun the schema 10 concurrency, fault, and stale-state cases: MD4-T5, T20, T21, T27, T46; MD3-C10, C11, C12, L5 to L8; MD5-A8, A19 to A21, A29 to A31; W36-I4 and W36-I5 (fault form).
- [x] T15: Rerun MD10-K14 and K25 through the authenticated transport and MD10-K5 to K10 on the integrated candidate.

### Acceptance criteria

- A101: Each enumerated MCP tool has one authenticated transport case or a stated narrower coverage; the rerun fault and concurrency cases pass on the integrated candidate.
- A120: W36-I14 passes at EB3; older published clients refuse or fail with no change and no access derived from a released row against a schema 10 Store (MD10-K17); MD10-K23 passes on all three platforms or blocks P15; the release MCP cases pass at EB5.

### Dependencies

- Stage 2.

## Stage 4 - Coverage, review, readiness, and Wave close

### Tasks

- [x] T8: Coverage pass under the guide and coverage pass contracts for the work and factory guides: evidence history and checkpoint, patterns and transfer, routing, correction subjects, decision scopes, operating modes, with a verdict for each topic.
- [x] T9: Write the release notes input: schema 10, the older-client refusal, the minimum version (MA-7), and the new refusal codes and commands.
- [x] T10: Update each schema 10 entry of D-082 to D-097 (D-096 release part) in PRD 03 from the evidence; D-095 (MD-9) stays open and outside W36.
- [x] T11: Record the Human Experience Review (EB9) on the real output for each MD-4, MD-3, MD-5, and MD-8 promise: checkpoint failure, history, import summary, migration summary; pattern import result, model refusals, round-limit and final-attempt messages, Store access causes; scope start, resume line, stale-scope refusal, overrule result, end reports; and a check that no shipped default names one owner's style, stop list, provider, or model; also the MD-10 release preview, apply, follow-up, name-blocked, reclaim supported and unsupported, and MCP apply denial texts.
- [x] T12: Prepare the advisory Guided Progress Review path and record its result.
- [x] T13: Write the readiness report in the P15 section of [evidence.md](evidence.md) with the same parts as P14 and the optional experience handoff. Do not wait for an answer.
- [x] T14: Run `make-docs project checkpoint`, get the cross-provider review of the P15 evidence, write the history record, close P15, and close the Wave units with `make-docs work close`.

### Acceptance criteria

- A102: Every Tracks B to D promise has a recorded Human Experience Review with no unresolved material gap, including the shipped-default check.
- A103: The readiness report lists passes, optional checks, limits, the candidate SHA-256, and the optional handoff; silence or no feedback does not block the close.
- A104: Every required case passed at its boundary; the phase review passed; the Wave is closed; nothing is published and no version or digest file changed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; Performance `not-needed-now` (reuse `PERF-008`); Guided Progress Review `offer-advisory`; Unassisted Goal Testing `not-needed-now`.
- Performance evidence: the P8 `PERF-008` result, reused or affected-only rerun.
- Human Experience Review: recorded in the P15 evidence section for every Tracks B to D promise.
- Optional experience handoff: in the readiness report; not a gate.
- Explicit human acceptance gate: none.
- Evidence report: [P15 section](evidence.md#p15-schema-10-acceptance-and-wave-close).
- Phase / capability status: not started. A closed P15 makes the schema 10 candidate ready for a release pull request; release follows `RELEASING.md`.
