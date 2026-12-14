---
title: "Phase 4: Upgrade Compatibility Classifier and Recovery"
kind: "work"
status: "complete"
coordinate: "W36 R0 P4"
source:
  type: "prd"
  path: "docs/prd/18-compatibility-classification-and-migration-safety.md"
---

# Phase 4: Upgrade Compatibility Classifier and Recovery

## Purpose

After an upgrade, a project command must not fail with one vague message for an edited, a broken, or a merely older router. This phase builds one shared classifier (prerequisites, then integrity, then freshness), gates exactly the listed operations, and gives one recovery command that is never refused for the same reason. It also builds the accepted ownership subset: ownership items, record outcomes, the ledger defect boundary with read-only recovery admission, and the resource selection rule. It uses the P3 invocation helper.

## Overview

P4 builds MD-7 D1 to D8, including D3.2 to D3.4 and the reported ownership case, of the [Upgrade Compatibility Classification design](../../designs/2026-12-08-upgrade-compatibility-classification.md), as planned in [plan 01 P4](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p4-upgrade-compatibility-classifier-and-recovery). The trust predicates, the `other-managed` dispositions, and the guarded and unguarded operation sets are fixed from source in the plan's [trust table](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p4-trust-prerequisites-source), [other-managed table](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#other-managed-assets-review-2-finding-r2-f4), and [operation inventory](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p4-guarded-operation-inventory-source); this phase does not reopen them.

Not in P4 and not in W36: the recovery cleanup work that MD-7 D3.4 defers by name (MD-9). P4 builds no confirm-and-lock transaction, no take-back, no reorder of the apply steps after admission (`installation-state.ts:2202` to `:2289`), no new refusal promise for those steps, no Store-wide guard, and no repair command. MD7-U32 (g) and (g2) are not P4 cases.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-7 promises: same bytes means no step; different templates stop before change with versions, files, and one command; the recovery command is never refused for the same reason and other work is not blocked; recovery keeps every harness method, including `none`; an edited block stays protected, also when it equals the new template; a repeat run changes nothing; CLI and MCP agree; setup and guard share one ownership rule; unproved ownership names the missing proof and a supported action, also headless; a kept file stays the person's until one explicit choice; recovery keeps the resource selection; an unreadable installation record is reported truthfully; a nested project is diagnosed as itself; a file's source version is named only when known.
- Intended human outcome: a person who upgrades and runs a guarded command either proceeds, or sees one refusal that names the files, the state, and one command that fixes it; running that command fixes it and changes nothing else.
- Human-facing surface or indirect effect: guarded project commands, refusal text (CLI and MCP), `setup reconfigure`, setup plan and review, `project state status`, `setup_compatibility_check`, `setup_status`, `project state recover`.
- Implementation work: classifier, guards, repair path, refusal shapes, recovery command, recorded-method fallback, diagnostics, provenance reading, ownership items, record outcomes, ledger defect boundary and admission, resource selection, agentic twin.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 and EB2; final EB3 and EB5 runs in P14; Human Experience Review in P14.
- Executor: P4 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none in W36. The guarantee for refusals after admission of a recovery apply is deferred outside W36 (MD-9); it is a stated limit, not an obligation of this backlog.

Owning requirements: [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-1 to R-UPGRADE-CLASS-13. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD7-U1 to MD7-U42 and W36-I8, W36-I9, W36-I13 at the boundaries of [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#md-7-u1-to-u43): EB1 for logic, parity, and fault hooks; EB2 on packed fixtures for MD7-U1 to U4, U5 to U11, U13 to U18, U27 to U29, U31, U34 to U36, U39. Executor: P4 implementation worker. Evidence: [evidence report P4](evidence.md#p4-upgrade-compatibility-classifier-and-recovery). |
| Performance Testing | `not-needed-now` | The plan rates classifier reads `not-needed`: bounded `lstat` and hash reads of managed assets per guarded call. |
| Guided Progress Review | `not-needed-now` | Offered once on the Track A candidate in P14. |
| Unassisted Goal Testing | `not-needed-now` | The published-baseline regression in P14 and the agent review answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P14 on the real refusal, recovery, ownership item, `ledger-invalid`, admission refusal, config-narrowing, unknown-version, and nested diagnostic texts.

## Source PRD Docs

- [PRD 18 Compatibility Classification and Migration Safety](../../prd/18-compatibility-classification-and-migration-safety.md): R-UPGRADE-CLASS-1 to R-UPGRADE-CLASS-13
- [PRD 15 Agent Instruction Ownership and Managed Blocks](../../prd/15-agent-instruction-ownership-and-managed-blocks.md): R-ROUTER-KEEP-1 to R-ROUTER-KEEP-4
- [PRD 05 Installation Profile and Manifest Lifecycle](../../prd/05-installation-profile-and-manifest-lifecycle.md): R-INSTALL-PLAN-1 to R-INSTALL-PLAN-6
- [PRD 07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-30 to R-SETUP-CLI-36, R-CLI-SETUP-7
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-SETUP-27, R-SETUP-28, R-STATE-10
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-16, R-MCP-PROFILE-17
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-XFER-11, R-XFER-12 (R-DB-3 unchanged)
- [PRD 17 System Asset Materialization and Local Bootstrap](../../prd/17-system-asset-materialization-and-local-bootstrap.md): R-RESOURCE-STATE-4 to R-RESOURCE-STATE-6
- [PRD 24 Project Configuration and Convention Overlay](../../prd/24-project-configuration-and-convention-overlay.md): Validation (absent `resourceProjection` is not an explicit empty list)
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-2, R-TWIN-RESOURCE-6

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) D-089 (reported ownership case) and D-095 (deferred recovery cleanup, MD-9, outside W36)

## Dependencies

- P3.

## Stage 1 - Drift check and inventory

### Tasks

- [x] T1: Re-run the plan's reference search for writers of managed project assets and for router evidence checks against the branch head, and compare with the [operation inventory](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p4-guarded-operation-inventory-source) at base `4aabf926`. A new writer found is added to the guarded table by an in-place backlog edit with its source reference; the search does not reopen the existing dispositions.
- [x] T2: Find in-repo callers and tests that match the old router evidence message text, and list them for change in T10.

### Acceptance criteria

- A17: The P4 evidence section records the drift search result against the branch head and the old-message caller list; any added guarded writer has a source reference and a backlog edit.

### Dependencies

- None.

## Stage 2 - Classifier and one ownership rule

### Tasks

- [x] T3: Build `classifyInstalledAssets` in the operations layer: pure, no write, `lstat` only, never follows a link; Steps 0 to 4 of D2 in order, over routers, system resources, and every `other-managed` asset kind of the plan's table; the D2 summary (`unsafe`, then `conflict`, then `upgrade-required`; `not-checked` changes nothing).
- [x] T4: Build one Step 1 function used by the guard, the diagnostics, and the setup plan step, with exactly the trust predicates of the plan's trust table and the project-owned classification predicates of D2. Matching hashes never make an `untrusted` record trusted; a `project-owned` record that is not `verified` and `active` is `untrusted`.
- [x] T5: Map `recordedSourceVersion` from existing fields only (D6), with the reading rule: a version only for a trusted, intact, fresh record read by the version that published the ledger; else `unknown`. Add no stored field. If a field is proved necessary, stop and edit P6 in this backlog (joint item); never store it elsewhere.
- [x] T6: Show the same classification on every diagnostic surface (D3): `setup_compatibility_check`, `project state status`, `setup_status`, and the plan step of `setup` and `setup reconfigure`.

### Acceptance criteria

- A18: Same bytes after an upgrade give `compatible` and no step (MD7-U5); an edited router, and one edited to equal the new template, stay protected (MD7-U6, U7, U18); a stale intact router gives `upgrade-required`, not a conflict.
- A19: Each `other-managed` kind of W36-I13 gets its D1 item on both diagnostic surfaces, a recorded `symlink` exposure link alone is not `unsafe` and is never followed, and a Skill file's freshness is `not-checked`.
- A20: An unknown source version reads "instructions that differ from this version", the running version is named, and "older" appears only when the order is established (MD7-U27, U39 including variant (r) at EB1).

### Dependencies

- Stage 1.

## Stage 3 - Guards, refusals, and recovery

### Tasks

- [x] T7: Gate exactly the four guarded operations of the inventory, after Step 0 and before any project or Store write, and no other operation. Replace the per-router evidence loop of `project.surface.ensure` with the classifier. Keep every existing guard named in the inventory.
- [x] T8: Build the repair path of D3.1 in `setup reconfigure`, the project step of `setup`, and `setup --adopt`: classify in the plan step, plan a scoped repair with the existing dispositions, and keep the plan snapshot compare-and-swap.
- [x] T9: Write the refusal shape and texts of D4 with codes `upgrade-required`, `managed-asset-conflict`, and `managed-asset-unsafe`, and the version wording of D4.
- [x] T10: Change each in-repo caller and test from T2 that matches the old message text.
- [x] T11: Build the recovery command of D5 with every method flag, the project target option, and the P3 invocation helper: `recovery.argv` and shell-quoted `recovery.command` per platform. Build the reconfigure recorded-method fallback under `--yes`.

### Acceptance criteria

- A21: Each guarded operation refuses a stale project before any write with the D4 code, message, and recovery; each unguarded operation runs with its existing guards only; newer-schema, access, and safety refusals keep their own messages; another project in the same Store is not refused (W36-I8, CLI and MCP).
- A22: Refuse, then run the printed recovery, then run the command again: the recovery is never refused for the same reason, the original command works, and a repeat run changes nothing; a prepared `project layout apply` stops at its byte proof and works after a new prepare (W36-I9, MD7-U3, U17, U20).
- A23: Recovery keeps every recorded harness method, including `none`; a disagreement asks instead of guessing (MD7-U2, U4, U16, U24).

### Dependencies

- Stage 2.

## Stage 4 - Ownership items and record outcomes

### Tasks

- [x] T12: Build the ownership items of D3.2 in the frozen per-path map: plan, preview, machine output (`missingProof`, allowed dispositions, exact argv), interactive review, the non-interactive per-path input `--conflict-resolution <path>=<keep|overwrite>` with its precedence and duplicate refusal, export-and-replace for adoption, equal-body adoption (RC2), compare-and-swap of bytes and records, and the guard on the early unchanged return (`install.ts:207`). Make `project-owned` and `untrusted` routers reachable by the per-path input through the planner's `overwrite` branch (`planner.ts:438`). Keep batch `--conflicts` at its current reach.
- [x] T13: Build the record outcomes of D3.3: carry kept records instead of the rebuild at `project-projection.ts:196` and `planner.ts:837` (only the three source fields move; `expectedSourceHash` is not rewritten for a carried record); limit the `--adopt` keep receipt at `planner.ts:846` to D3.3 row 4; validate the planned ledger before `writeManifest` (`install.ts:275`) and before any project write; refuse an unresolved non-interactive item with no saved `after_ledger`; refuse when no coherent pair exists. The record-only changes are exactly RC1 to RC5.

### Acceptance criteria

- A24: For each U28 state the guard refuses with no change, a recovery dry run changes nothing, interactive and headless per-path adoption both work, a setup re-preview is a no-op, and the original ensure then works; a kept file stays "kept as your file" until one explicit per-path choice (MD7-U28, U29, U31, EB1 and EB2).
- A25: A planned ledger that would not load is refused before `writeManifest` and before any project write; only RC1 to RC5 change records without changing bytes (MD7-U33, U37, U38).

### Dependencies

- Stage 3.

## Stage 5 - Ledger defect boundary and resource selection

### Tasks

- [x] T14: Build the ledger defect boundary of D3.4: the shared loader in status and diagnostics; the `ledger-invalid` value and its placement per D4; read-only candidate admission inside the shared recovery core (`recoverInstallationOperation`, `store/installation-state.ts:2138`) for a dry run and an apply, before any lease cleanup, lock cleanup, lock, or replay; one read-only admission helper used by status (`:1821`), the pending-operation refusal (`:1385`), detached next actions, and the setup recovery review; wrappers pass the core's block through and name no retry (`store/layout-state.ts:87`); the item 5 text. Leave the apply steps after admission unchanged.
- [x] T15: Prove the D3.4 admission proof for admission refusals and dry runs: project files, Store rows, and Store lock files are unchanged; session entries follow PRD 38 R-DB-3 unchanged. Offer record repair only if P4 proves an evidence class that meets MD-7 D3.2; otherwise do not build it, and record that result.
- [x] T16: Build the resource selection table of D5 in `resolveSelections` (`cli.ts:2286`) and in the recovery builder: only an explicit current or saved choice removes a resource; physical evidence only proposes; remove the absent-to-`[]` default at `cli.ts:2305`; turn the inference's unsafe-path throw into a preflight refusal.
- [x] T17: Diagnose a nested project as itself on both diagnostic tools (MD7-U42).

### Acceptance criteria

- A26: A ledger that does not load shows `ledger-invalid` with no false `ready` and no useless command; an admission refusal and a dry run change no project file, Store row, or Store lock file (MD7-U32 and MD7-U34, in-scope parts only; U32 (g) and (g2) are not run).
- A27: Recovery keeps all four selected resource types with zero removals; explicit `none` and a config `[]` remove as chosen (MD7-U35, U36); a nested project is diagnosed as itself (MD7-U42).

### Dependencies

- Stage 4.

## Stage 6 - Agentic twin, proof, and closeout

### Tasks

- [x] T18: Write the agentic twin of D7 upstream first (the router and reference text for out-of-date managed instructions: never edit a managed block; report and ask the person to run the printed command), then copy it byte for byte into the installed instance.
- [x] T19: Run every owned case MD7-U1 to MD7-U42, W36-I8, W36-I9, and W36-I13 at its P4 boundaries, through CLI and MCP. MD7-U23 runs here against a synthetic newer journal (EB1). U1 uses its amended version wording. Name the candidate by its tarball SHA-256.
- [x] T20: Record results, the drift search, and the twin review in the P4 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P4.

### Acceptance criteria

- A28: Every owned case passed at its P4 boundary or is recorded as blocked, with the EB3 and EB5 parts left to P14; no deferred MD-9 behavior is built or claimed; the phase review passed.

### Dependencies

- Stage 5.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: remains scheduled in P14.
- Optional experience handoff: belongs to the P14 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P4 section](evidence.md#p4-upgrade-compatibility-classifier-and-recovery).
- Phase / capability status: complete; the orchestrator closed P4 on 2026-12-09 on `w36/track-a`. Cross-provider review (Claude Opus 5.5) PASS: the reviewer re-ran the real published 2.1.0 to 2.1.1 regression (2.1.1 fails with "Router evidence changed or is malformed"; the candidate refuses `upgrade-required` with the running version, the differing files, and a P3 invocation recovery command, mutates nothing, recovers through `setup reconfigure --project-resources none --yes`, and a second retry is a no-op with user content kept) and the edited-block companion case (`managed-asset-conflict`, protected and distinguishable from staleness). Three minor findings fixed (269 passed, 0 failed, 2 skipped). MD-9 recovery cleanup stays deferred outside W36.

## Change History

- 2026-12-09, decision #32, MD7-U42: admit authenticated MCP identity diagnostics for an unconfigured target through its own folder and selected Store only; retain write denial and every other grant rule.
- 2026-12-09, decision #32, W36-I9: supersede only CLI layout proposals with intact before-byte proof and no saved apply effects during approved setup; preserve stale byte-proof refusal, fresh-prepare apply, and recovery for failed, manual, staged, or applied work.
- 2026-12-09, decision #32 review correction attempt 1: preserve public pending-layout status/apply guidance and second-prepare exit; restrict supersession checks to setup, return `snapshot-drift` with “Preview and prepare a new layout.” for the stale saved plan, and retain configured-without-grant compatibility behavior.
- 2026-12-09, decision #32 review correction attempt 2, option (a): decide prepared-layout review after project and machine plans exist; retain it for unchanged or machine-changing setup, with the existing layout apply command in the current invocation. No-op and machine-setup blocked actions use that same exit instead of a setup loop.
- 2026-12-09, re-review 2 PASS follow-ups: report retired layout operation IDs and the new-layout notice in setup results; print one blocked reason and one next action; record decision #37 as PRD 03 R-053, owned by deferred MD-9 with manual file restoration as interim.
- 2026-12-09, platform validation follow-up: update decision #32 read-admission and exact guard pins without loosening write/key/byte checks; use next-available R-053 on Track A and retain the strict risk inventory. Full CLI run: 4,731 passed, 3 local environment/fixture failures, 18 skipped; causes and targeted diagnostics recorded in evidence.
