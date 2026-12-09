---
title: "Phase 12: Decision Scopes and Decision Log"
kind: "work"
status: "complete"
coordinate: "W36 R0 P12"
source:
  type: "prd"
  path: "docs/prd/54-decision-authority-and-operating-modes.md"
---

# Phase 12: Decision Scopes and Decision Log

## Purpose

An owner must be able to delegate bounded choices to agents in plain words, and every answer, decision, and overrule must be kept. A scope must never widen what is allowed and never come back after it ends. This phase builds decision scopes, the decision log, the applicability check, overrules, permanent scope end, and the two shared entry functions that P11 uses.

## Overview

P12 follows [plan 06 P12](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/06-decision-authority-and-modes.md#p12-decision-scopes-and-decision-log) and the [Scoped Decision Authority and Decision Log design](../../designs/2026-12-08-scoped-decision-authority-and-log.md). The start uniqueness rule and the permanent end rule are fixed in plan 03: [Scope start uniqueness](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#scope-start-uniqueness-review-1-finding-f1) and [Permanent scope end](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#permanent-scope-end-review-2-finding-r2-f1). MA-4 gives the controlling reading of the governing-set rule. P12 is the only W36 phase that edits `putWorkUnit`.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-5 promises: the owner states a scope in plain words, the agent repeats it once and does not ask again; an ended or revoked scope is never used again, also after its target reopens, and other authority still works; overlapping scopes never widen delegation and every stop applies; every entry is kept in order after cleanup; a scope never makes an action allowed that was not allowed; an overrule is kept and gates only named rework; one end report gives picks, reasons, options not taken, and reversal.
- Intended human outcome: the owner starts a scope once, sees one repeat line, and later reads one end report; a scope that ended stays ended.
- Human-facing surface or indirect effect: `decision scope start`, `show`, `change`, `end`, `revoke`; `decision log add`, `list`; `decision overrule`; their MCP tools; the start line and the end report.
- Implementation work: operations, stored and effective status, start uniqueness, target containment, applicability, overrules, numbering, delete and backup lists, the entry functions, the close hook, agentic twins.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 (MD5-A10 at EB8 without the CLI); MD5-A12 at EB4 in P15; Human Experience Review in P15.
- Executor: P12 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 54](../../prd/54-decision-authority-and-operating-modes.md) R-DECISION-1 to R-DECISION-18. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD5-A1 to A11, A13 to A32 (A8, A19, A20, A21, A29 to A31 with concurrency and fault hooks; A10 at EB8 without the CLI) and W36-I1 to W36-I4, W36-I11, W36-I12 (a) to (e) at EB1. Executor: P12 implementation worker. Evidence: [evidence report P12](evidence.md#p12-decision-scopes-and-decision-log). |
| Performance Testing | `not-needed-now` | The plan rates decision log writes `not-needed`; the close hook adds one indexed read per unit close and no write when no scope matches. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | No material uncertainty beyond the automated cases and agent review; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P15.

## Source PRD Docs

- [PRD 54 Decision Authority and Operating Modes](../../prd/54-decision-authority-and-operating-modes.md): R-DECISION-1 to R-DECISION-18
- [PRD 14 Lifecycle Workflow and Coverage Passes](../../prd/14-lifecycle-workflow-and-coverage-passes.md): R-GATE-SCOPE-1
- [PRD 52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): R-WORK-EVIDENCE-9
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-NAME-7 (the `decision` group)
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-15
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-3, R-TWIN-RESOURCE-6

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: plan maintenance action MA-4

## Dependencies

- P6.
- P7.

## Stage 1 - Scopes, status, and start uniqueness

### Tasks

- [x] T1: Add operations `decision.scope.start`, `show`, `change`, `end`, `revoke`; `decision.log.add`, `list`; and `decision.overrule` with the names PRD 39 R-NAME-7 confirms, each with an MCP tool in the `workflow` and `all` profiles (PRD 25 R-MCP-PROFILE-15). Every write takes `--request-id`; every write except `scope start` takes the expected scope version. Every write runs in the P6 runner.
- [x] T2: Build one read-only effective status function by the [Permanent scope end](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#permanent-scope-end-review-2-finding-r2-f1) rule; every read, refusal, and write calls it; it never writes. Build the state table, `scope-end-missing`, and `scope-exists`; an end condition reaches the stored status only through `scope end`.
- [x] T3: Build the canonical `target_key` (first-write, never rewritten) and the `scope start` transaction of [Scope start uniqueness](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#scope-start-uniqueness-review-1-finding-f1) steps 1 to 5, with alias-resolved equality. A start on a closed target succeeds, writes its `target-closed` row in the same transaction, and says it delegates nothing (PD-24).

### Acceptance criteria

- A73: The owner states a scope in plain words and the agent repeats it once; a start on the same exact target with differently spelled paths succeeds when the old scope is effectively ended, and the old row stays byte-equal with no `scope-end` entry (MD5-A1, A2, W36-I1); a start on an effectively active target refuses `scope-exists` naming it, also by alias (W36-I2); two concurrent starts give one winner (W36-I4).

### Dependencies

- None.

## Stage 2 - Containment, applicability, and the log

### Tasks

- [x] T4: Build target containment per kind after `resolve` and path normalization; the Store adds runs of open assignments.
- [x] T5: Build applicability check steps 1 to 6 under the write transaction after the receipt lookup; recompute the governing set under the transaction; intersect incomparable scopes; add up stops. Under MA-4, "every write names one scope from the governing set" applies to basis `scope-delegation`; basis `existing-authority` runs steps 1, 2, and 4; basis `owner` runs steps 1 and 4.
- [x] T6: Take entry numbers from `next_number` in the entry transaction; derive entry IDs from the scope ID and request ID.
- [x] T7: Export `checkDecisionEntry(tx, request)` and `appendDecisionEntry(tx, entry)`. They run inside a caller's open transaction and never open, commit, or roll back one. The P12 commands use the same two functions.

### Acceptance criteria

- A74: Overlapping scopes never widen delegation and every stop applies (MD5-A16, A23 to A26); a scope never makes an action allowed that was not allowed (MD5-A4, A5, A11, A17); MA-4 holds for each basis (MD5-A17, A22, A28).
- A75: Every entry is kept in order with no gap after cleanup (MD5-A6, A21); the two exported functions open no transaction of their own (checked by a test that calls them inside a caller transaction that then rolls back and leaves no row).

### Dependencies

- Stage 1.

## Stage 3 - Overrules, delete lists, and the close hook

### Tasks

- [x] T8: Build overrule effects: `rework-needed` opens MD-4 finding `overrule-<entry-id>` for each `--affects` unit in the same transaction; refuse `already-overruled`.
- [x] T9: Check that project delete, backup lists, and the catalog include the three decision tables (from P6).
- [x] T10: Build `recordScopeEndConditions(tx, closingUnit)` in the Store decision module and its one call inside `putWorkUnit` (`packages/cli/src/store/work-store.ts:440`) on the transition to `closed`, as the plan's close hook says. It changes no scope row, no stored status, and no log entry.

### Acceptance criteria

- A76: An overrule is kept and gates only the named rework (MD5-A7, A18, A19, A20).
- A77: A scope on a unit that closes and later reopens through an imported file change stays effectively ended with reason `end-condition`, is in no applicable or governing set, refuses a `scope-delegation` write with `scope-ended`, and does not show in the resume line; every read writes nothing; an explicit `scope end` then records the condition; a new start on the reopened target succeeds (W36-I3, MD5-A13, A14, A28 to A31).
- A78: A scope started on a closed target ends at start and stays ended after a reopen (W36-I11); a refused close, a faulted close, an alias-keyed close, a second close, and a project delete behave as W36-I12 (a) to (e) say.

### Dependencies

- Stage 2.

## Stage 4 - Twins, proof, and closeout

### Tasks

- [x] T11: Write the agentic twins upstream first, then copy them: new reference `packages/docs/template/.make-docs/system/references/decision-authority.md` (proposed name; includes the CLI-free path); `packages/skills/preflight/SKILL.md` and `references/store.md`; factory `working-rules.md` and `messages.md`; the factory contract Escalation section (its floor list does not change).
- [x] T12: Run every owned case MD5-A1 to A11, A13 to A32, W36-I1 to W36-I4, W36-I11, and W36-I12 (a) to (e) at its boundary. MD5-A10 runs as an agent scenario without the CLI (EB8). MD5-A12 is left to P15.
- [x] T13: Record results in the P12 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P12.

### Acceptance criteria

- A79: Without the CLI, an agent follows the shipped reference and keeps decisions in the conversation and the end report (MD5-A10 at EB8); the installed twin texts equal their upstream sources.
- A80: Stage and wave gates stay level-1 stops when a scope is active (PRD 14 R-GATE-SCOPE-1; MD5-A4, A5).
- A81: Every owned case passed at its boundary or is recorded as blocked; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P12 section](evidence.md#p12-decision-scopes-and-decision-log).
- Phase / capability status: complete; the orchestrator closed P12 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (two authority blockers: kind and basis were not linked, and stops and exact authorizations came from the caller; three minor); correction 1 fixed them under decision #26 (the stop set is a required input that P13 supplies; `exactAuthorization` needs a saved source and never clears a level-1 stop); re-review PASS with one minor finding (an invented `'*'` stop), fixed. On the integrated head 862 passed. MD5-A10 at EB8 is PARTIAL and re-runs with P13's MD8 EB8 CLI-absent cases (decision #28). Not releasable alone (release unit P6 to P13 and P16).
- Builder evidence: 21 decision tests plus the twelve requested integration pin files; latest combined result 900 passed, five base-reproduced catalog failures, no skips. See the P12 evidence section and its portable per-case result record.
- Passing re-review followup: refreshed to integrated head `0aefa32663d92b53f98a8e4d4f5bbd6eef81d4b4`; 862 tests passed across the decision file and eleven pin files, with zero failures or skips. Re-review is PASS; phase close and the decision #28 rerun remain with their owners.
- No new schema, package version, release digest, ordinary commit, or work lifecycle command. Human Experience Review and installed-platform acceptance remain P15.

## Correction Attempt 1 — Authority Input Contract

Decision #26 requires `request.stopSet: { mandatory: string[]; levelOne: string[] }` on `checkDecisionEntry(tx, request)` and public log/overrule requests. Callers supply explicit empty arrays when no stops apply; omission refuses `not-delegated`. P13 supplies configured and applicable stops, and P12 still recomputes applicable `also_stop` items inside the transaction. The two entry-function signatures remain `checkDecisionEntry(tx, request)` and `appendDecisionEntry(tx, entry)`; neither owns a transaction.

Only `agent-decision` with `scope-delegation` or `existing-authority`, and `owner-answer` or `overrule` with `owner`, pass the shared kind/basis check. Lifecycle entries use their private scope writers. An overrule requires an explicit actor; an agent recording owner words names their source. `exactAuthorization` requires `basisSource` and never satisfies a level-1 stop by itself. With no schema change, an entry using exact authorization stores `basis_source` as canonical JSON `{ source, exactAuthorization }`; otherwise the existing text source representation stays unchanged. Its request digest also includes these assertions and the stop set.

The coordinate status read resolves the stored `target_key` and performs one indexed work-unit lookup by Store ID or coordinate. Failed and abandoned runs cannot resume through the public operation path: `lifecycle.resume` accepts only paused runs (`packages/cli/src/operations/lifecycle/registry-ops.ts`, line 286; the status assertion is in `statusTransitionDefinition`). The Store transition helper has only that registry module as a production caller, so no new end-fact schema is needed.

## Passing Re-review and Decision #28

The orchestrator reports re-review PASS. The followup removes the invented wildcard stop case, with a regression proving `exactAuthorization: '*'` clears neither a mandatory category stop nor a scope stop. MD5-A10 at EB8 is PARTIAL: no Store write and “capture unavailable” passed, but the agent placed the log in a project file and the end report lacked the log, alternatives and reversal. Decision #28 carries the rerun with P13's MD8 EB8 CLI-absent cases. T12 does not claim that missing proof passed.

Integrated-head proof: the requested stash / fast-forward / stash-pop refresh completed without conflicts. The final twelve-file run passes 862 tests (27 decision tests), with build and typecheck passing. The [integrated evidence](evidence.md#p12-passing-re-review-followup-and-md5-a10-handoff) supersedes earlier source checks for current readiness.
