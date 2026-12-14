---
title: "Phase 2: Codex Semantic Ownership and Legacy Receipts"
kind: "work"
status: "complete"
coordinate: "W36 R0 P2"
source:
  type: "prd"
  path: "docs/prd/28-shared-agentics-installation-and-harness-exposure.md"
---

# Phase 2: Codex Semantic Ownership and Legacy Receipts

## Purpose

Codex may rewrite its own `config.toml` with the same meaning. Today Make Docs decides ownership by markers and raw bytes, so such a rewrite blocks setup. This phase makes Codex ownership semantic: location, receipt identity, field integrity, and field permission. It builds on the P1 key decision.

## Overview

P2 builds MD-1/2 D1 fix 2, D3, D4.1, D4.2, D4.4, and D5 of the [MCP Entry Ownership and Key Lifecycle design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), as planned in [plan 01 P2](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p2-codex-semantic-ownership-and-legacy-receipts). Maintenance actions MA-1 and MA-2 give the controlling reading ([plan 07](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md#maintenance-actions)).

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-1/2 promises: a harness rewrite with the same meaning says "No change is needed"; setup never edits an unowned setting or a changed command without explicit approval; a blocked entry names file, line, problem, and one safe step, with no duplicate-table paste.
- Intended human outcome: after Codex rewrites its config with the same meaning, `setup` says no change is needed; when Codex config is truly blocked, the person sees the file, the line, the problem, and one safe step.
- Human-facing surface or indirect effect: Codex `config.toml`, the setup plan and status, blocked setup text, `--replace-mcp-entry`.
- Implementation work: TOML validation, a bounded span scanner, inspection results, three separate ownership checks, exact span writes, legacy receipt proof, the replace input, the receipt version decision, messages, and the agentic twin.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 and EB3; Human Experience Review in P14.
- Executor: P2 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md) R-CODEX-ENTRY-1 to R-CODEX-ENTRY-7. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases at EB1 and EB3 as named; MD12-R8 from the saved Codex 0.172 rewrite fixture (required), with a live Codex run as optional EB6. Executor: P2 implementation worker. Evidence: [evidence report P2](evidence.md#p2-codex-semantic-ownership-and-legacy-receipts). |
| Performance Testing | `not-needed-now` | The plan rates the Codex parse per setup run `not-needed`: one small file per run. |
| Guided Progress Review | `not-needed-now` | Offered once on the Track A candidate in P14. |
| Unassisted Goal Testing | `not-needed-now` | The automated cases and the agent review answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate. The agent records it on the real output in P14. No human response is needed to close P2.

## Source PRD Docs

- [PRD 28 Shared Agentics Installation and Harness Exposure](../../prd/28-shared-agentics-installation-and-harness-exposure.md): R-CODEX-ENTRY-1 to R-CODEX-ENTRY-7
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-HARNESS-STATE-11
- [PRD 07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-27, R-SETUP-CLI-28
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-SETUP-26
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-16
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-1, R-TWIN-RESOURCE-6

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: plan maintenance actions MA-1 and MA-2

## Dependencies

- P1.

## Stage 1 - Parser selection and inventory

### Tasks

- [x] T1: Check `smol-toml` against the plan criteria (PD-12): a maintained release in the last year, pure JavaScript with no native build, an MIT-compatible license, no runtime dependencies, Node 24 on Windows, macOS, and Linux, and one exact pinned version. Record each check with its source. If a check fails, stop and report; do not pick another library silently.
- [x] T2: Inventory the existing overwrite and adoption inputs (`--conflicts`, `--adopt`, and others) in CLI, interactive setup, and MCP `setup_plan`. Record whether one already carries the per-harness replace meaning of D4.4.

### Acceptance criteria

- A7: The P2 evidence section records each `smol-toml` check with its source and the pinned version, or a stop report; and the input inventory with the reuse decision.

### Dependencies

- None.

## Stage 2 - Semantic ownership and span writes

### Tasks

- [x] T3: Add the pinned `smol-toml` dependency for whole-file TOML 1.0 validation and semantic values, with its 1-based line and column on parse errors.
- [x] T4: Build a small in-house scanner for the bounded grammar of D3.1 only. It returns the byte span of each owned statement. Its semantic result must equal the `smol-toml` value of the same table; any difference is `unsupported`, never a guess.
- [x] T5: Return inspection results `absent`, `present`, `malformed`, `unsupported`, and the classes of D3.3. Implement receipt identity, field integrity, and field permission as three separate checks (DL-8).
- [x] T6: Write only exact spans: validate after write, compare-and-swap the file, and treat a formatting-only difference as a no-op (D3.4).
- [x] T7: Store the semantic receipt value `codex-mcp-semantic-v1` inside the existing receipt shape (D5.4). Prove MD12-R38 first: the redactor leaves the value unchanged.

### Acceptance criteria

- A8: A Codex rewrite with the same meaning gives `current` or `update` with every unrelated byte kept, from the saved Codex 0.172 rewrite fixture (MD12-R8, R10, R11); a live Codex run is reported as optional EB6 evidence or as blocked.
- A9: Setup never edits an unowned setting or a changed command without explicit approval (MD12-R9, R12, R13, R21, R23, R27, R36), and a fault between validate and swap leaves the file as it was (MD12-R22).

### Dependencies

- Stage 1.

## Stage 3 - Legacy receipts, replace input, and messages

### Tasks

- [x] T8: Implement the six ordered steps of legacy proof of D5.2, with MA-1 (rotation only for an invalid key; a valid key with a different ID is `identity-only` and kept) and MA-2 (the older caller-identity block goes through U1, not the key-block structure check) as the controlling reading.
- [x] T9: Add `--replace-mcp-entry <harness>` to CLI, interactive setup, and the MCP `setup_plan` and apply path, reusing an existing input only when T2 showed it already carries the same per-harness meaning.
- [x] T10: Run MD12-R31 at EB3: an older published CLI (2.1.1) against a Store that holds a semantic receipt. If it blocks or reports drift, keep receipt `schemaVersion` 2. If it would overwrite, use `schemaVersion` 3 and run MD12-R31 again. Record the result as a release notes input.
- [x] T11: Write the messages of D4.1 and the `entryState` codes of D4.2: each blocked entry names the file, the line, the problem, and one safe step, and never asks for a duplicate-table paste.
- [x] T12: Extend the P1 agentic twin upstream first with "never add a `make_docs` table when one exists in any form", then copy it into the installed instance.

### Acceptance criteria

- A10: A durable redacted legacy receipt from the real 2.1.0 or 2.1.1 writer proves `reconstructed` on an ordinary move, and a semantic receipt is written only after verification (MD12-R11, R29, R34, R37); a valid key with a different ID is kept (MD12-R35).
- A11: The receipt `schemaVersion` result of MD12-R31 is recorded with the older-client behavior that decided it.
- A12: Each blocked Codex entry text names file, line, problem, and one safe step (MD12-R14, R15, R30, R33).

### Dependencies

- Stage 2.

## Stage 4 - Proof and closeout

### Tasks

- [x] T13: Write and run every owned case: MD12-R7 to MD12-R15, MD12-R21 to MD12-R23, MD12-R25 to MD12-R31, MD12-R33 to MD12-R38, plus the Codex reruns of MD12-R3 and MD12-R6, at the boundaries of [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#md-12-r1-to-r38), through CLI and MCP.
- [x] T14: Record results, the parser checks, and the twin review in the P2 section of [evidence.md](evidence.md). Run `make-docs project checkpoint`.
- [x] T15: Get the cross-provider phase review, fix findings within the attempt limit, write the history record, and close P2.

### Acceptance criteria

- A13: Every owned case passed at its required boundary or is recorded as blocked; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: scheduled in P14; P2 message/projection and twin checks are recorded in the evidence report.
- Optional experience handoff: given in the P14 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P2 section](evidence.md#p2-codex-semantic-ownership-and-legacy-receipts).
- Phase / capability status: complete; the orchestrator closed P2 on 2026-12-09 on `w36/track-a`. The cross-provider review (Claude Opus 5.5) passed with no blockers; its three minor findings (the `cli.test.ts` Codex-drift flow for semantic receipts, the R31 receipt and global-config checks, and the 2.1.1 "verified" wording in the R31 row and release-notes input) were fixed. On the Track A base the requested run passed 225 with 3 failures: 2 passed on a focused rerun and 1 is the known 15-second timeout in the Skills-scope reconfigure flow.

## Change History

- 2026-12-09, decision #38: bundle `smol-toml` for copied-dist startup/update; the only remaining external runtime package is the SDK in the lazy MCP branch, unreachable from copied update. Candidate `f1f8dd3f354025b1317607fd103301d194d3c93a130c5944f2def258fc1f3779` passes local smoke (including copied update) and the workflow-equivalent macOS Track A installed proof. [Evidence](../../assets/project/2026-12-09-w36-r0-p2-bundle-proof.json).
