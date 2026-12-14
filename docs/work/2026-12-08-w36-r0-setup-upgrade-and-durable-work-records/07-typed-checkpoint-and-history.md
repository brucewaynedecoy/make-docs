---
title: "Phase 7: Typed Checkpoint, Findings, Aliases, and History"
kind: "work"
status: "complete"
coordinate: "W36 R0 P7"
source:
  type: "prd"
  path: "docs/prd/52-work-store-and-work-queue.md"
---

# Phase 7: Typed Checkpoint, Findings, Aliases, and History

## Purpose

Evidence for different tasks and stages must stay separate, a retry must never record twice, and a pass with open findings must say so. This phase builds the typed checkpoint writer, findings, unit aliases, and the history read on the P6 event core.

## Overview

P7 follows [plan 04 P7](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/04-work-evidence-history.md#p7-typed-checkpoint-findings-aliases-and-history) and the [Work Evidence History design](../../designs/2026-12-08-work-evidence-history.md). Every digest and child ID uses the P6 Stage 1 fixtures. Every write runs inside the P6 composite-write runner.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-4 promises: history shows every record, newest first; records for different tasks or stages stay separate; a failed checkpoint saves nothing and says so truthfully, and busy never shows success; a retry says `already-recorded`, also after take-charge; passed with open findings shows the added field, and closeout names blockers and commands; an old writer of a reserved kind keeps working or gets one exact command.
- Intended human outcome: a person or agent can record a checkpoint, retry it safely, read the full history, and see why a closeout is refused and which command clears it.
- Human-facing surface or indirect effect: `work evidence checkpoint`, `work evidence record`, `work evidence read --history`, closeout refusal text, the factory run loop evidence step.
- Implementation work: typed schemas, the checkpoint operation, child IDs, retry comparison, aliases, findings projection and closeout rule, history paging, factory round checkpoints, agentic twins.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1; MD4-T12 also EB5 in P15; Human Experience Review in P15.
- Executor: P7 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 52](../../prd/52-work-store-and-work-queue.md) R-WORK-EVIDENCE-2 to R-WORK-EVIDENCE-7. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD4-T1 to T6, T11 to T15, T17 to T21, T27, T33, T35 at EB1 (T20, T21 with fault and concurrency hooks), through CLI and the shared operation path. Executor: P7 implementation worker. Evidence: [evidence report P7](evidence.md#p7-typed-checkpoint-findings-aliases-and-history). |
| Performance Testing | `not-needed-now` | History read cost is characterized once by `PERF-008` in P8. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | The automated cases and the agent review answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none` in P7; performance applicability owned by P8 (`PERF-008`); canonical profile [PERF-008](08-evidence-export-and-import.md#perf-008-work-evidence-event-growth-and-history-reads); budget `not-applicable` in P7; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P15.

## Source PRD Docs

- [PRD 52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): R-WORK-EVIDENCE-2 to R-WORK-EVIDENCE-7, R-WORK-EVIDENCE-10
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-NAME-7
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-13
- [PRD 53 Factory Setup and Orchestration](../../prd/53-factory-setup-and-orchestration.md): R-FACTORY-85
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-5, R-TWIN-RESOURCE-6

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) evidence overwrite defect entry in D-082 to D-095

## Dependencies

- P6.

## Stage 1 - Typed schemas and the checkpoint writer

### Tasks

- [x] T1: Copy the exact field lists from today's `buildCheckpoint` in `packages/cli/src/operations/lifecycle/index.ts` into typed schemas for the reserved kinds `review`, `validation`, `closeout`, `commit`, `push`, `commit-policy`, `notes`, and `finding-resolution`, plus the finding fields. Status payloads hold request values only; no Store-set time.
- [x] T2: Add operation `work.evidence.checkpoint`: CLI `make-docs work evidence checkpoint <unit>` and MCP `work_evidence_checkpoint` in the `workflow` and `all` profiles, as PRD 39 R-NAME-7 and PRD 25 R-MCP-PROFILE-13 confirm. Inputs: `--checkpoint-id`, statuses, findings, notes, `--resolve`, `--supersede`. It runs in the P6 runner in the MD-4 Atomic Writes order.
- [x] T3: Derive child event IDs from the request ID and the request digest over ordered components, with the P6 fixtures; compare `subject_key` through `resolve`.
- [x] T4: Make `buildCheckpoint` a thin caller of the same writer.
- [x] T5: Add `--event-id` (MCP `eventId`) to `work evidence record`, with the three-part retry comparison and `evidence-id-conflict` naming the part that differs. An old writer of a reserved kind keeps working through the compat route or gets one exact command.

### Acceptance criteria

- A42: A checkpoint writes one event per component with derived child IDs; a retry with the same ID and digest says `already-recorded` and writes nothing; a changed part refuses `evidence-id-conflict` naming it (MD4-T6, T17, T18, T19, T33).
- A43: A failed checkpoint saves nothing and says so; busy never shows success (MD4-T4, T20, T27 with fault hooks); an old reserved-kind writer keeps working or gets one exact command (MD4-T13).

### Dependencies

- None.

## Stage 2 - Aliases, findings, and closeout

### Tasks

- [x] T6: Write `promoted` aliases in the work-store take-charge transaction and `moved` aliases in a work-store move, in P7's own functions (P12 alone edits `putWorkUnit`). Refuse alias cycles under the transaction.
- [x] T7: Build the findings projection, `effectiveStatus: passed-with-open-findings`, `openFindings`, and the closeout refusal `open-findings` for a unit and for a phase over its tasks and stages, naming each blocker and its command.

### Acceptance criteria

- A44: A retry after take-charge or a move still says `already-recorded` (MD4-T6 forms, T19); records for different tasks or stages stay separate (MD4-T2, T15).
- A45: Passed with open findings shows the added field, and closeout names each blocking finding and its command (MD4-T3, T14, T35).

### Dependencies

- Stage 1.

## Stage 3 - History read and factory step

### Tasks

- [x] T8: Add `--history` and `--before` (MCP `history`, `before`) to `work evidence read`: 50 per page, newest first, with totals. The default read keeps today's shape.
- [x] T9: In the factory run loop, record one checkpoint per assignment round with ID `<assignment-id>:r<round>`; acceptance follows the open-findings rule (PRD 53 R-FACTORY-85).
- [x] T10: Write the agentic twins upstream first, then copy them: `packages/docs/template/.make-docs/system/references/work-store.md` (evidence is append-only; pass an ID on retry; CLI-free path keeps evidence in the work files and says Store capture was unavailable), `packages/skills/factory/references/run-loop.md` (evidence step), and `packages/skills/preflight/references/store.md` if it records evidence.

### Acceptance criteria

- A46: History shows every record newest first in pages of 50 with totals, and a record never removes or changes an earlier one (MD4-T1, T5, T11, T21).
- A47: The factory round checkpoint ID is `<assignment-id>:r<round>` and the installed twin texts equal their upstream sources byte for byte.

### Dependencies

- Stage 2.

## Stage 4 - Proof and closeout

### Tasks

- [x] T11: Run every owned case MD4-T1 to T6, T11 to T15, T17 to T21, T27, T33, T35 at EB1, through CLI and the shared operation path. MD4-T12 runs here at EB1; its EB5 run is in P15.
- [x] T12: Record results and the twin review in the P7 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P7.

### Acceptance criteria

- A48: Every owned case passed at EB1 or is recorded as blocked; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: owned by P8.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P7 section](evidence.md#p7-typed-checkpoint-findings-aliases-and-history).
- Phase / capability status: complete; the orchestrator closed P7 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (the core writer was right, but P7 broke `work report --note`, blocked reports on open findings, dropped the old checkpoint result shape, changed returned path spelling, and missed count, help, and skill-text pins; one minor); correction 1 fixed all eight; after two rebases onto the integrated head the re-review PASSED with three minor findings, fixed (claim and version checks now precede the open-findings check; only a `done` close is blocked, decision #24; regression test added: 36 passed). Authenticated MCP and live factory resume remain P15 evidence. Not releasable alone (release unit P6 to P13 and P16).
- Departures: no commit, work claim/report/close, or real Store access under this implementation assignment.
- Evidence limits: CLI and shared-operation checks are in-process; authenticated MCP transport and EB5 factory acceptance remain P15. The broader targeted run has the seven known future-name failures and one unrelated lifecycle backup fixture failure at the macOS temporary-directory symlink boundary.



## Change History

### 2026-12-09 — Decision #27 correction

The orchestrator authorized the PERF-008 history-read correction here as P7 work. History now scopes and pages in SQL (LIMIT 50), queries totals separately, and validates the cursor in the same scope; it expands alias keys without materializing the wave’s events. The page size and existing P6 indexes stay unchanged. This departs from the profile’s original “index or page size” remedy by correcting the read path instead. The former open T13 is removed; P7 stays closed. P8 records the newly authorized characterization rerun and its supported-scope limits.
