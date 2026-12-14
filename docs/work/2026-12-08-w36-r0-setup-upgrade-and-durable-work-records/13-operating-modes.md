---
title: "Phase 13: Operating Modes"
kind: "work"
status: "complete"
coordinate: "W36 R0 P13"
source:
  type: "prd"
  path: "docs/prd/54-decision-authority-and-operating-modes.md"
---

# Phase 13: Operating Modes

## Purpose

An owner must be able to say how often agents ask: `check-in` (ask in the project's style) or `decision-log` (decide inside the scope and report). Mandatory stops must still reach the owner in either mode. This phase builds the mode on the P12 scope, the `interaction:` config block, the resume line, and the end report. MD-8 adds no table.

## Overview

P13 follows [plan 06 P13](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/06-decision-authority-and-modes.md#p13-operating-modes) and the [Check-In and Decision-Log Operating Modes design](../../designs/2026-12-08-check-in-and-decision-log-modes.md). The names are `check-in` and `decision-log` only (OD-1); "loop-in" is ordinary words, not a name or an alias.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-8 promises: decision-log starts from one sentence with a one-line repeat; with nothing set, check-in asks in the project's style; mandatory stops reach the owner in either mode and independent work goes on; a current instruction holds when the Store cannot record it; an exactly authorized action is reported, not asked again; a resumed agent shows one state line and does not ask again; one end report is grouped "needs your decision" and "done, reversible".
- Intended human outcome: the owner says one sentence, sees one repeat, is asked only at real stops, and reads one grouped end report; after a resume, one line says the current scope and mode.
- Human-facing surface or indirect effect: agent start, stop, and end messages; `make-docs project checkpoint` output; `.make-docs/config.yaml` `interaction:` block.
- Implementation work: mode selection, config block, checkpoint line, end report shape, agentic twins.
- Evidence source or testing type selected under current authority: Automated Implementation Testing as agent scenarios at EB8, with and without the CLI and with a denied Store fixture; Human Experience Review in P15.
- Executor: P13 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 54](../../prd/54-decision-authority-and-operating-modes.md) R-OPMODE-1 to R-OPMODE-9. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD8-M1 to M25 as EB8 agent scenarios: M1 to M15, M17, M19 to M21, M23, M24 with the CLI; M16 and M22 with the CLI absent; M18 and M25 with a denied Store fixture. Deterministic parts (config validation, checkpoint line) also have EB1 unit tests. Executor: P13 implementation worker. Evidence: [evidence report P13](evidence.md#p13-operating-modes). |
| Performance Testing | `not-needed-now` | The plan rates MD-8 cadence `not-needed`. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | The agent scenarios and the agent review answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P15, including a check that no shipped default names one owner's style or stop list.

## Source PRD Docs

- [PRD 54 Decision Authority and Operating Modes](../../prd/54-decision-authority-and-operating-modes.md): R-OPMODE-1 to R-OPMODE-9
- [PRD 24 Project Configuration and Convention Overlay](../../prd/24-project-configuration-and-convention-overlay.md): R-CONFIG-INTERACTION-1
- [PRD 52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): R-WORK-CHECKPOINT-17
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-CHECKPOINT-CMD-6
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-3, R-TWIN-RESOURCE-6
- [PRD 49 Human Experience Standard and Intent](../../prd/49-human-experience-standard-and-intent.md): question style standard (link-only)

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- `none`

## Dependencies

- P12.

## Stage 1 - Mode selection and configuration

### Tasks

- [x] T1: Use `mode` on the scope (from P12) with selection precedence levels 1 to 4; fall back to `check-in` only with no current instruction and no readable applicable scope.
- [x] T2: Accept the optional `interaction:` block in `.make-docs/config.yaml` (PRD 24 R-CONFIG-INTERACTION-1): `question_style`, and `stop_categories` with `mandatory` or `advisory`. No `default_mode` key. Invalid config names the field. No category is on by default.

### Acceptance criteria

- A82: With nothing set, check-in asks in the project's style (MD8-M1, M11, M22); an invalid `interaction:` value names the field; no category is on by default.

### Dependencies

- None.

## Stage 2 - Resume line and end report

### Tasks

- [x] T3: Make `make-docs project checkpoint` add one line when a scope is applicable (PRD 52 R-WORK-CHECKPOINT-17, PRD 39 R-CHECKPOINT-CMD-6); the resume read writes nothing.
- [x] T4: Build the end report shape: results first, then "Needs your decision", then "Done, reversible", then convenience picks with redo cost.

### Acceptance criteria

- A83: A resumed agent shows one state line and does not ask again; the resume read writes nothing (MD8-M10, M19, M21, M23, M24).
- A84: The end report is grouped as stated (MD8-M12, M13, M15).

### Dependencies

- Stage 1.

## Stage 3 - Agentic twins

### Tasks

- [x] T5: Write the agentic twins upstream first, then copy them: new reference `packages/docs/template/.make-docs/system/references/operating-modes.md` (proposed name); `human-experience.md` points to the question style; preflight reads the modes reference; factory `messages.md` and `working-rules.md`.
- [x] T6: Decide whether one router line points to the modes reference, under the rule that routers do not infer unavailable policy. The default is no new router line. Record the decision and its reason in the P13 evidence section.

### Acceptance criteria

- A85: Decision-log starts from one sentence with a one-line repeat (MD8-M2); mandatory stops reach the owner in either mode while independent work goes on (MD8-M4, M5, M6, M9); an exactly authorized action is reported, not asked again (MD8-M7, M8); the installed twin texts equal their upstream sources.
- A86: When the Store cannot record, a current instruction still holds in the conversation-only log (MD8-M3, M16, M18, M25).

### Dependencies

- Stage 2.

## Stage 4 - Proof and closeout

### Tasks

- [x] T7: Run every owned case MD8-M1 to M25 at its EB8 form, with the CLI, without the CLI, and with a denied Store fixture as listed.
- [x] T8: Record results and the router line decision in the P13 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P13.

### Acceptance criteria

- A87: Every owned case passed in its EB8 form or is recorded as blocked (including MD8-M14, M17, M20); the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P13 section](evidence.md#p13-operating-modes).
- Phase / capability status: complete; the orchestrator closed P13 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (a new checkpoint input the PRD forbids, no line for an unreadable Store, and a router line a no-CLI agent could not use; four minor); correction 1 fixed all seven; re-review PASS with two minor findings, fixed. MD8-M1 to M25 at EB8: all 25 PASS (orchestrator agent runs; three re-runs after a harness authorship artifact); M16 also closes MD5-A10 (decision #28). Not releasable alone (release unit P6 to P13 and P16).
- Deterministic proof: 199 passed, 2 base-reproduced failures, 2 skipped across seven targeted files; final decision-only rerun after receipt-first correction: 29 passed. Typecheck and project paths validate pass.
- T7 complete: all 25 MD8 EB8 cases PASS (including judged passes); M16 also completes the MD5-A10 rerun for decision #28. See the [orchestrator results](evidence.md#p13-eb8-orchestrator-results).
- T8 remains open for orchestrator close. Re-review is PASS and EB8 is complete; no work lifecycle command or commit ran for this evidence update.


## Correction Attempt 1 — Checkpoint and Router

Addressed all three blocking and four minor findings: no scope input, current checkout work priority, failure-contained scope read, mismatch explanation, local-first router with CLI-absent full-log clause, shape-before-stop merge, direct/session-start cadence and field-naming invalid config handling. Typecheck passes; 32 decision tests and then 8 focused regression tests pass. Required EB8 execution and cross-provider re-review remain orchestrator-owned; T7/T8 stay open. See the [correction evidence](evidence.md#p13-correction-attempt-1--checkpoint-and-unavailable-policy-review).


## Passing Re-review Followup

The orchestrator reports re-review PASS. Usable Store reads now work under files authority, and estimated resume targets prefer in-progress work without a live claimant. Integrated base is `8ecf103a`; build and typecheck pass. Requested 38-file run: 1,612 passed, 13 failed, 6 skipped. Base comparison identifies seven existing failures; changed-output pins were corrected and the two affected files reran with 79 passed and only the two known admission failures. Final per-file tally: 1,618 passed, seven base failures, six skipped. All 34 decision tests pass. [Evidence](evidence.md#p13-passing-re-review-followup--integrated-test-run). T7 is now complete through the orchestrator EB8 results; T8 awaits orchestrator close.
