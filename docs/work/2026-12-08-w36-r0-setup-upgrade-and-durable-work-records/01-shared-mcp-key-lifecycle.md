---
title: "Phase 1: Shared MCP Key Lifecycle and Manual-Offer Gate"
kind: "work"
status: "complete"
coordinate: "W36 R0 P1"
source:
  type: "prd"
  path: "docs/prd/28-shared-agentics-installation-and-harness-exposure.md"
---

# Phase 1: Shared MCP Key Lifecycle and Manual-Offer Gate

## Purpose

A normal setup, or a setup after the executable moved, must never break a working MCP client. Today any planned adapter change mints a new key, and the connection matcher accepts any owner. This phase gives each `mcp` harness one key decision per Store and harness, and it adds the owner check to the matcher. It is a Track A root phase and depends on no other phase. It needs the second owner approval.

## Overview

P1 builds MD-1/2 D1 fix 1, D2, D4.3, and D6 of the [MCP Entry Ownership and Key Lifecycle design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), as planned in [plan 01 P1](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p1-shared-mcp-key-lifecycle-and-manual-offer-gate). It does not change the Codex parser; until P2 lands, a Codex entry with a lost marker still blocks, and P1 must not make that case worse.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-1/2 promises: a normal setup or a moved path never breaks a working MCP client; a key change says why in one line and says to restart; a blocked entry names file, line, problem, and one safe step; approvals for this run are not asked again for safe follow-on writes ([index trace](00-index.md#human-experience-trace)).
- Intended human outcome: after `setup` or `setup system`, a person whose MCP client worked still has a working client with the same key; when a key does change, the review says why in one line and says to restart the client.
- Human-facing surface or indirect effect: `setup`, `setup system`, MCP `setup_plan` and `setup_status`, the setup review text.
- Implementation work: owner-checked matcher, one key decision per `mcp` harness, plan state `update`, review texts and prompt rules, the manual entry offer gate, and the no-CLI agent rule.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 and EB3 boundaries; Human Experience Review of the review texts in P14.
- Executor: P1 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md) R-MCP-KEY-1 to R-MCP-KEY-6. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases below at EB1 (isolated homes, CLI and MCP shared path) and EB3 where named. Executor: P1 implementation worker. Evidence: [evidence report P1](evidence.md#p1-shared-mcp-key-lifecycle-and-manual-offer-gate). Scope: key decision, matcher, plan state, gate, texts. |
| Performance Testing | `not-needed-now` | The plan rates the per-run key decision `not-needed`: one small read per setup run; no timing claim can change a decision. |
| Guided Progress Review | `not-needed-now` | P14 offers one advisory progress path on the whole Track A candidate. A P1-only path would repeat it. |
| Unassisted Goal Testing | `not-needed-now` | No material human uncertainty remains that the automated cases and the agent review cannot answer; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate. The agent records it on the real setup output in P14 for each P1 promise. P1 keeps the real outputs of its text cases as evidence input. No human response is needed to close P1.

## Source PRD Docs

- [PRD 28 Shared Agentics Installation and Harness Exposure](../../prd/28-shared-agentics-installation-and-harness-exposure.md): R-MCP-KEY-1 to R-MCP-KEY-6; R-CODEX-ENTRY-7 (agentic twin rule)
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-HARNESS-STATE-10
- [PRD 07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-27
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-MIG-8, R-SETUP-12
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-1, R-TWIN-RESOURCE-6

## Source Obligations, Scenarios, And Findings

- `none` (no accepted `O-###`)
- `none` (no `NUAT-###` activated)
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) key rotation defect entry in D-082 to D-095

## Dependencies

- The owner gives the second implementation approval for this Wave.

## Stage 1 - Inventory

### Tasks

- [x] T1: Inventory every caller of `matchMcpConnection` in `packages/cli/src/` and every in-repo consumer of the `SystemHarnessState` union, the MCP `setup_plan` output, and the MCP `setup_status` output (DL-1). Record the list with file and line in the P1 evidence section. Done when every caller and consumer has a planned change or a reason it needs none.
- [x] T2: Find the shipped agentic text that tells an agent how to handle harness access without the CLI, upstream in `packages/docs/template/` or `packages/skills/`, and its installed copies. Record the paths. Done when the twin target list is complete.

### Acceptance criteria

- A1: The P1 evidence section lists every `matchMcpConnection` caller and every `SystemHarnessState` consumer with a planned change or a stated reason, and the twin target paths.

### Dependencies

- None.

## Stage 2 - Key decision and matcher

### Tasks

- [x] T3: Change `matchMcpConnection` in `packages/cli/src/mcp-connection.ts` to take the expected owner (Store and harness) and return no match for another owner. Keep the timing-safe compare. Update each caller from T1.
- [x] T4: In `packages/cli/src/setup-system.ts`, compute one key decision per `mcp` harness before the adapter plan: `keep`, `mint`, `rotate`, or `none`, with the reason codes of D2.1. Remove the branch in `buildAdapterPlans` that mints a key when any adapter change is planned.
- [x] T5: Add plan state `update` to `SystemHarnessState`, and the machine fields `keyDecision`, `keyReason`, and `fieldChanges`, with key values shown only as `"<redacted>"`. Keep the setup JSON `schemaVersion` at 2. Make every consumer from T1 match the union exhaustively. Record the new state value as a release notes input in the P1 evidence section.
- [x] T6: Give Claude Code and GitHub Copilot the key decision and the manual-offer gate only; they keep their JSON writers (D4.3).

### Acceptance criteria

- A2: A moved executable keeps the same connection ID and key; the old key still validates for this Store and this harness, and a key from another Store or another harness never validates (MD12-R1, MD12-R2, MD12-R6, through CLI and MCP).
- A3: No key text appears in any CLI output, MCP output, log line, or Store row written by these cases; keys show only as `"<redacted>"`.

### Dependencies

- Stage 1.

## Stage 3 - Texts, prompts, and the manual-offer gate

### Tasks

- [x] T7: Write the review texts of D2.2 and the prompt rules of D2.3: a kept key, a receipt refresh, and an equal adopt ride the approved run with no new prompt; a rotation gets its own review line that says why in one line and says to restart the client.
- [x] T8: Offer a manual entry only for state `missing` with an unwritable native file (D6), for Codex, Claude Code, and GitHub Copilot alike.
- [x] T9: Add the agentic twin rule of D8 upstream first, in the target from T2: never write or copy a key; never add a second `make_docs` entry; report the state and ask the person to run the CLI command. Then copy it byte for byte into this repository's installed instance.

### Acceptance criteria

- A4: The real setup review output for a rotation shows one reason line and a restart line; a kept key, a receipt refresh, and an equal adopt add no prompt to an approved run (MD12-R3, MD12-R4, MD12-R5, MD12-R20).
- A5: A manual entry is offered only for `missing` with an unwritable native file, for all three harnesses (MD12-R16); the installed twin text equals its upstream source byte for byte.

### Dependencies

- Stage 2.

## Stage 4 - Proof and closeout

### Tasks

- [x] T10: Write and run the owned cases MD12-R1 to MD12-R6, MD12-R16, MD12-R19 (fault hook), and MD12-R20 at their boundaries in [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#md-12-r1-to-r38), plus the plan's GitHub Copilot key-rule case. Also exercise MD12-R14, MD12-R25, MD12-R26, and the link part of MD12-R34 for the JSON harnesses (P2 owns them). Run each case through CLI and MCP. EB3 parts of MD12-R1, R3, and R6 run against the published 2.1.0 package in an isolated home.
- [x] T11: Record the results, the release notes input, and the twin review in the P1 section of [evidence.md](evidence.md). Run `make-docs project checkpoint` after each edit under this backlog.
- [x] T12: Get the cross-provider phase review of the P1 evidence. Fix each finding within the engagement attempt limit. Write the phase history record and close P1 with `make-docs work close`.

### Acceptance criteria

- A6: Every owned case passed at its required boundary, or is recorded as blocked with its reason; none is reported as passed from a fixture that stands in for a required boundary. The phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; Performance, Guided Progress Review, and Unassisted Goal Testing `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P14 for the P1 promises.
- Optional experience handoff: not applicable in P1; given in the P14 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P1 section](evidence.md#p1-shared-mcp-key-lifecycle-and-manual-offer-gate).
- Phase / capability status: complete; the orchestrator closed P1 on 2026-12-09 after the cross-provider re-review passed. T1 through T11 are complete. Recovery triage passed on base and after the P1 fix. Targeted regression: 126 passed, 0 failed, 2 conditional skips; final focused transport, authentication, early-branch, manual-text, and secret-scan checks also passed. Build, typecheck, packed-dist equality, and twin byte comparisons passed. Real npm 2.1.0 fixtures and real MCP stdio were used; no EB5 relocation or native OS harness proof is claimed.
- Boundary note: R19 uses the existing in-process fault hook between reviewed plan and shared apply; CLI/MCP plan and status surfaces were exercised through real processes. No MCP machine-apply operation exists, so a transported apply/fault hook is not claimed.
- Correction attempt 1: five review findings addressed; portable evidence, configured-state projection, precise blocked reasons, W_OK access check, and runtime identity clarification. P1 files run once: 32 passed, 0 failed, 0 skipped. Build/typecheck passed. Project paths validation: exit 0, 1,193 files, no findings or I/O errors. The independent re-review (Claude Opus 5.5) passed on 2026-12-09. Its one new minor finding (a writable native file in a read-only parent folder gets no manual offer; also true in 2.1.0) moves to P2.
- Review handoff: use the P1 evidence section and its retained packet. T12, work-store claim/report/close, and commit remain with the orchestrator. No owner decision was needed.
- Checkpoint: invoked with isolated nonempty MAKE_DOCS_HOME; returned no Store, docs/work authority, synced nothing. Real Store was not accessed.
