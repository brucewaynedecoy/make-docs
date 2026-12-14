---
title: "Phase 11: Correction Subjects, Final Escalation, and Launch Boundary"
kind: "work"
status: "complete"
coordinate: "W36 R0 P11"
source:
  type: "prd"
  path: "docs/prd/53-factory-setup-and-orchestration.md"
---

# Phase 11: Correction Subjects, Final Escalation, and Launch Boundary

## Purpose

Correction rounds must count per issue, not per job; the round limit must give one clear message; a final attempt must run only when configured and permitted; and an agent must never be launched twice by accident. This phase builds correction subjects rooted in MD-4 findings, final escalation with the owner answer write, and the launch boundary.

## Overview

P11 follows [plan 05 P11](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/05-factory-patterns-routing-and-corrections.md#p11-correction-subjects-final-escalation-and-launch-boundary) and the [Correction Subjects](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#correction-subjects), [Final Escalation](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#final-escalation), and [Launch Boundary](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#launch-boundary) sections. It depends on P7 (finding roots), P10 (selection catalog and observation), and P12 (`checkDecisionEntry` and `appendDecisionEntry`). P12 does not depend on P11. MA-3 gives the controlling reading of MD3-L6.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-3 promises: each issue has its own round count; the limit gives one clear message; a final attempt runs only when configured and permitted; no blind second launch, and an unclear launch is reported once.
- Intended human outcome: the person is asked once at the limit, a yes is saved with its owner answer in one write, and a launch whose state is unclear is reported once, never repeated blindly.
- Human-facing surface or indirect effect: correction moves, round-limit and final-attempt messages, escalation, the foreman run loop.
- Implementation work: subjects, correction moves, reset, final escalation, launch steps, resume, request IDs, the grant writer, the owner answer composite write, agentic twins.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 (W36-I6 and W36-I7 also EB8); Human Experience Review in P15.
- Executor: P11 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 53](../../prd/53-factory-setup-and-orchestration.md) R-FACTORY-41, R-FACTORY-80 to R-FACTORY-84 and [PRD 54](../../prd/54-decision-authority-and-operating-modes.md) R-DECISION-15. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD3-C1 to C8, C10 to C14, MD3-L1 to L8, W36-I5 to W36-I7 at EB1 (C10, C11, C12 concurrency and fault hooks; L8 with a slow fake tool; W36-I6 and W36-I7 also EB8). MD3-C7 runs without a scope and with an active scope. Executor: P11 implementation worker. Evidence: [evidence report P11](evidence.md#p11-correction-subjects-final-escalation-and-launch-boundary). |
| Performance Testing | `not-needed-now` | No performance candidate: per-assignment writes. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | No material uncertainty beyond the automated cases and agent review; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P15.

## Source PRD Docs

- [PRD 53 Factory Setup and Orchestration](../../prd/53-factory-setup-and-orchestration.md): R-FACTORY-41, R-FACTORY-80 to R-FACTORY-84, R-FACTORY-88
- [PRD 54 Decision Authority and Operating Modes](../../prd/54-decision-authority-and-operating-modes.md): R-DECISION-15

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: plan maintenance action MA-3

## Dependencies

- P7.
- P10.
- P12.

## Stage 1 - Correction subjects and rounds

### Tasks

- [x] T1: Root subjects in MD-4 finding IDs: mint once, find later through `factory_correction_subject_findings` with `resolve`, never recompute.
- [x] T2: Make correction moves name findings (`--findings`) and spend one round per named subject in the assignment transaction. Refuse `correction-subject-required`, `round-limit-reached`, `repeated-failure`, and `subject-terminal`. `--continues` and supersede links carry the count; joined subjects sum rounds.
- [x] T3: Allow reset only by a `once` `reset-correction-rounds` grant with `--reset-subject`; refuse `reset-subject-required`.

### Acceptance criteria

- A66: Each issue has its own round count; the limit gives one clear message; a reset needs its own `once` grant and names the subject (MD3-C1 to C5, C8, C13, C14).

### Dependencies

- None.

## Stage 2 - Final escalation and the owner answer write

### Tasks

- [x] T4: Build the portable final escalation `{enabled, selection}` and the local `final-escalation` grant that names its permitted selection; refuse `grant-out-of-scope`; add `assignment start --attempt final-escalation --findings`.
- [x] T5: Make the existing grant-only save (`factory.workflow.save` with `grants.add`) require `permittedSelection` for a `final-escalation` grant and store it in `factory_grants.permitted_selection_json`. A pattern import never writes a grant.
- [x] T6: Build the owner's yes as one composite write in the P6 runner, as [plan 05 P11 item 9](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/05-factory-patterns-routing-and-corrections.md#p11-correction-subjects-final-escalation-and-launch-boundary) says: input with `requestId`, one `grants.add` item, and an optional `ownerAnswer`; after the receipt lookup: grant checks, P12 `checkDecisionEntry` with basis `owner`, grant insert, P12 `appendDecisionEntry`, receipt `{grantIds, entryId, number}`, commit. Add no new command and no second CLI call.
- [x] T7: On an entry refusal, save nothing in that write; the foreman saves the grant alone with a new request ID, keeps the answer in the conversation and the end report, and says once that durable capture was unavailable. It never asks the owner again. Save an existing explicit owner instruction that covers the exact attempt once as a `run` or `standing` grant and use it without a new question.
- [x] T8: Put request IDs on every P11 composite write, with `request-id-conflict`, all through the P6 runner.

### Acceptance criteria

- A67: With an active scope, one write saves the `final-escalation` grant with its permitted selection and one `owner-answer` entry; replay returns both as `already-recorded`; a fault after the grant insert saves neither; another digest gets `request-id-conflict` (MD3-C7 with scope, W36-I5).
- A68: When the entry check refuses, nothing is saved by that write, the grant is then saved alone, and the owner is asked once in total (W36-I6); an existing owner instruction is saved once and used with no question, and a pattern import brings no grant (W36-I7, MD3-C6).
- A69: Without a scope, the grant alone is saved (MD3-C7 without scope); a final attempt runs only when the plan enables it and a local grant permits its selection (MD3-C10 to C12).

### Dependencies

- Stage 1.

## Stage 3 - Launch boundary and resume

### Tasks

- [x] T9: Build launch steps 1 to 5: observe outside the lock, reserve, mark `launching`, launch outside any transaction, record. A proven not-started launch releases the final allowance and the `once` grant use in the same transaction as the not-started record; started or unknown stays consumed; a reset use is never released.
- [x] T10: Resume only from `reserved` after the mark; check `launching` with no handle by correlation. Under MA-3, "absent" means proven absent; a missing correlation alone keeps the assignment `unknown` and the allowance consumed.

### Acceptance criteria

- A70: No blind second launch occurs in any interrupted or resumed case, and an unclear launch is reported once (MD3-L1 to L8, L6 under MA-3, L8 with a slow fake tool).

### Dependencies

- Stage 2.

## Stage 4 - Twins, proof, and closeout

### Tasks

- [x] T11: Write the agentic twins upstream first, then copy them: the factory contract Correction Rounds and Limits, Grants and Escalation, and Assignments sections; run loop "More Rounds After the Limit"; `packages/skills/factory/references/messages.md` and `working-rules.md`.
- [x] T12: Run every owned case MD3-C1 to C8, C10 to C14, MD3-L1 to L8, and W36-I5 to W36-I7 at its boundary.
- [x] T13: Record results in the P11 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P11.

### Acceptance criteria

- A71: The installed twin texts equal their upstream sources, and the product default round limit stays 3 per plan with final escalation off unless configured and granted; no engagement model name appears in product text.
- A72: Every owned case passed at its boundary or is recorded as blocked; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P11 section](evidence.md#p11-correction-subjects-final-escalation-and-launch-boundary).
- Phase / capability status: implementation and EB1 proof complete. T12 remains open for the orchestrator-owned W36-I6 rerun; W36-I7 passed. T13 evidence, isolated checkpoint and history are complete; the orchestrator reported cross-provider review PASS, with both small fixes now tested. Decision 36 enforces a fresh receipt ID for the grant-only capture fallback; I6 is reset for rerun, and phase close remains orchestrator-owned. Not releasable alone. See the P11 evidence section for results and base-reproduced regression limits.

### P11 correction history — quick-item finding resolution

The I6 rerun exposed a P7/P11 closeout blocker: checkpoint translated a quick-item store ID to its numeric coordinate, then rejected it in the phase-only identity resolver. Checkpoint now resolves numeric quick-item coordinates and store IDs within the current project, using the existing unit key and typed finding-resolution transaction. CLI/MCP coverage resolves findings and their correction subject by both spellings. No schema or operation was added.

The I6 fallback checker also counted help text as entry refusals. It now counts only identified workflow-save results; the observer no longer infers codes from arbitrary stdout. The existing reset trace deletion is asserted and verified in an isolated reset fixture. The completed I6 rerun state is preserved.
- 2026-12-13: Phase close. P11 was integrated as `7932d112`; partner review rounds 3 and 4 (GPT-6.3 Astra) fixed correction-link transfer, launch permission rechecks and the older factory tests, decision #39 widened the schema 10 link key, and the full suite then passed with zero failures. W36-I6 (corrected checker) and W36-I7 passed at EB8. P11 closed in the work store.
