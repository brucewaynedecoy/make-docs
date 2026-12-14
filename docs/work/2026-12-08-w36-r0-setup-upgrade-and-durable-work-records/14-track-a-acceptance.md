---
title: "Phase 14: Track A Acceptance and Candidate Readiness"
kind: "work"
status: "complete"
coordinate: "W36 R0 P14"
source:
  type: "prd"
  path: "docs/prd/18-compatibility-classification-and-migration-safety.md"
---

# Phase 14: Track A Acceptance and Candidate Readiness

## Purpose

Track A fixes live setup and upgrade pain and needs no Store schema change, so it must be accepted on its own, without waiting for any Store-track phase. This phase proves Track A on a candidate packed from a branch head that holds closed P1 to P5 and no schema 10 code: the published-baseline regression, the platform matrix, authenticated MCP, fault and stale-state cases, Track A coverage, the agent's Human Experience Review, and the readiness report. It publishes nothing.

## Overview

P14 follows [plan 07 P14](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md#p14-track-a-acceptance-and-candidate-readiness). It closes on its required evidence, the recorded Human Experience Review, and a cross-provider review of the P14 evidence. It has no human acceptance gate: no accepted authority defines one. A closed P14 makes the Track A candidate ready for a release pull request under `RELEASING.md`; readiness is not publication permission, and this phase chooses no release version.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: every MD-1/2, MD-7, and MD-6 promise of the [index trace](00-index.md#human-experience-trace).
- Intended human outcome: a person who upgrades from the published 2.1.0 package, with any harness method including `none`, keeps working clients and keys, sees one truthful refusal with one recovery command when needed, and keeps their edits, kept files, and resource selection.
- Human-facing surface or indirect effect: the installed candidate's setup, refusal, recovery, ownership item, diagnostic, and release guard outputs.
- Implementation work: acceptance runs, the bounded MA-6 fix, guide coverage, register updates, Human Experience Review, readiness report.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB2, EB3, EB4, EB5, EB1; optional EB6; Human Experience Review at EB9; Guided Progress Review offered as advisory.
- Executor: P14 acceptance worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none. The deferred MD-9 recovery cleanup guarantee is a stated limit.

Owning requirements: [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-13 and [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md) Acceptance Criteria. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD12-R32, MD7-U43, W36-I10, and the final-boundary reruns listed in Stage 2 to Stage 4. Executor: P14 acceptance worker. Evidence: [evidence report P14](evidence.md#p14-track-a-acceptance-and-candidate-readiness). A blocked required case keeps P14 from closing and is never counted as passed. |
| Performance Testing | `not-needed-now` | No Track A performance candidate (all `not-needed` in the plan). |
| Guided Progress Review | `offer-advisory` | The agent prepares one short path on the installed candidate (an upgrade with harness `none` and the printed recovery), with one to five steps and the result worth noticing. Valid results: `experienced`, `feedback-recorded`, `declined`, `blocked-by-environment`, `not-applicable`. Every result is advisory; a decline or no response never blocks the close. |
| Unassisted Goal Testing | `not-needed-now` | No material uncertainty remains that the regression, the agent review, and the advisory path cannot answer; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate. The agent inspects the real output of the installed candidate for each Track A promise and records observations, conclusions, limits, and next actions. It needs no owner response. The readiness report ends with the optional experience handoff; it is not a gate.

## Source PRD Docs

- [PRD 18 Compatibility Classification and Migration Safety](../../prd/18-compatibility-classification-and-migration-safety.md): R-UPGRADE-CLASS-13
- [PRD 28 Shared Agentics Installation and Harness Exposure](../../prd/28-shared-agentics-installation-and-harness-exposure.md): R-MCP-KEY-6, Acceptance Criteria
- [PRD 07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-37
- [PRD 10 Packaging, Validation, and Release Reference](../../prd/10-packaging-validation-and-release-reference.md): R-RELEASE-GUARD-1 to R-RELEASE-GUARD-6
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-18
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-TEST-18
- [PRD 03 Open Questions and Risk Register](../../prd/03-open-questions-and-risk-register.md): D-082 to D-095 (Track A entries); D-041 (platform matrix)
- [PRD 23 Generated Document Metadata and Lifecycle Handoffs](../../prd/23-generated-document-metadata-and-lifecycle-handoffs.md): Handoff Metadata, only if MA-6 changes the rule

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: plan maintenance actions MA-1, MA-2, MA-6, MA-8; PRD 03 D-089 (reported ownership case, H1 hypothesis only) and D-095 (MD-9, outside W36)

## Dependencies

- P1 to P5.

## Stage 1 - Candidate and bounded maintenance

### Tasks

- [x] T1: Pack the Track A candidate from a branch head that holds closed P1 to P5 and no schema 10 code. Record its tarball SHA-256 and the commit SHA. No version or digest file changes.
- [x] T2: MA-6, bounded: align the shipped design template's `follow_on.next_prompt` form with its body link and with the metadata validator, upstream first in `packages/docs/template/` and, if needed, `packages/cli/src/document-metadata.ts`, then dogfood. Change PRD 23 Handoff Metadata only if the rule itself changes, with a requirement-history entry. Add no schema.
- [x] T3: Enumerate every new or changed Track A MCP tool from the actual changed surface of P1 to P5, and record the list, including `project_state_status`, the checkout and move previews, and `setup_store_check` and `setup_store_clean` as changed by P3 Stages 4 and 5.

### Acceptance criteria

- A88: The candidate is named by tarball SHA-256 and holds no schema 10 code; the MA-6 template, contract or validator, and installed copy agree, and the metadata validator reports zero findings on a fresh design written from the template; the Track A MCP tool list is recorded.

### Dependencies

- None.

## Stage 2 - Published-baseline regression (EB3)

### Tasks

- [x] T4: Run [baseline scenarios 1 to 10](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md#track-a-published-baseline-regression-eb3) from the published 2.1.0 package (and 2.1.1 where named) to the candidate, isolated, with snapshots at each step (before, after refusal, after recovery, after repeat): byte hashes and file times of project files, user content, managed routers, `.make-docs/config.yaml`, host config files, and a read-only Store dump of ownership records, redacted harness receipts, and `mcpConnection` records (ID and key hash only); also scenario 11 (W36-I15 at EB3, Track A build).
- [x] T5: Scenario 5, required: `npm install -g` of the candidate into a second isolated prefix; start a real MCP SDK client over stdio with the exact command and arguments read from the updated native entry; it connects with the kept key; a symlink to the same binary changes nothing (MD12-R2, R3, R29, R32 at EB2 plus EB5). A native harness starting the server is optional EB6 evidence only.
- [x] T6: Scenario 9: from the published 2.1.0 setup, make each U28 or U30 state that a supported route makes (MD7-U43, a finite probe); run MD7-U28, U29, U31 for each U28 state, once with the machine step complete and once `partial`; run MD7-U30 only when U43 finds a route that makes a U30 state. Name each state that no route made as a limit.
- [x] T7: Scenario 10: 2.1.0 setup with four resource types; candidate recovery keeps all four with zero removals; explicit `none` and a config `[]` as the comparisons (MD7-U35, U36).

### Acceptance criteria

- A89: Harness `none` everywhere: the guarded command refuses `upgrade-required` with an equal snapshot, the printed recovery works, the original command works, the repeat is a no-op, and user content is unchanged (MD7-U1 to U3, U25); configured methods and host files are kept, no unselected harness turns on, and keys are unchanged (MD7-U4, U24).
- A90: Edited routers, including one edited to equal the new template, stay protected (MD7-U6, U7, U18); the saved Codex 0.172 rewrite fixture gives `current` or `update` with unrelated bytes kept (MD12-R8).
- A91: A real MCP client started from the updated native entry after a real relocation connects with the kept key (MD12-R32); keys from another Store or another harness never validate (MD12-R6, R7, R26, R35); durable legacy receipts prove `reconstructed` and a semantic receipt is written only after verification (MD12-R11, R29, R34, R37); 2.1.1 never overwrites a semantic receipt (MD12-R31).
- A92: Each U28 state made by a supported route passes MD7-U28, U29, U31 at EB3; each state not made is named as a limit (MD7-U43); scenario 10 keeps all four resources (MD7-U35, U36); W36-I9 passes at EB3.

### Dependencies

- Stage 1.

## Stage 3 - Platform matrix, MCP transport, and fault cases

### Tasks

- [x] T8: Run the D-041 installed-package matrix on Windows, macOS, and Linux with the source checkout absent (EB4): the MD-1/2 shared key rule and Codex parser, the MD12-R32 client connection on each platform, and the MD-7 classifier, guarded refusals, and recovery; also MD10-D11 and MD10-S13.
- [x] T9: Run one authenticated MCP transport case with a fixture key in an isolated home for each tool from T3, at least: `setup_plan` (key decision), `setup_status`, `setup_compatibility_check`, each guarded tool of the P4 inventory refusing with the CLI's code, message, and command (MD7-U12, W36-I8, W36-I13), `project_state_status` and `setup_compatibility_check` on the nested fixture (MD7-U42), and `setup_plan` returning ownership items with `missingProof` and argv (MD7-U29). Where a tool is not covered, name the narrower transport coverage and the shared-operation proof; also MD10-S4 to S7 and MD10-D3 through the authenticated transport.
- [x] T10: Rerun the Track A concurrency, fault, and stale-state cases at EB1 on the candidate source: MD7-U19, U32 (in-scope parts), U33, U40, U41; MD12-R19, R22; MD7-U9, U22, U21; MD12-R30, R37.
- [x] T18: Rerun MD10-D1, D3, S1, and S5 on the installed candidate at EB2 and record them with the other Track A cases.

### Acceptance criteria

- A93: The platform matrix passes on all three platforms, or each blocked platform is named and keeps P14 open; MD12-R32 connects on each platform.
- A94: Each enumerated MCP tool has one authenticated transport case or a stated narrower coverage; in-process parity is not reported as transport coverage.
- A119: The MD-10 Track A cases pass at EB2, EB3, EB4, and EB5 on the Track A candidate with no schema 10 code (MD10-D1, D3, D11, S1, S4 to S7, S13; W36-I15).

### Dependencies

- Stage 2.

## Stage 4 - Coverage, review, and readiness

### Tasks

- [x] T11: Track A coverage pass under the [guide contract](../../../.make-docs/system/contracts/guide-contract.md) and the [coverage pass contract](../../../.make-docs/system/contracts/coverage-pass-contract.md): `docs/assets/user/cli-setting-up-projects-and-harness-access.md` (key lifecycle, entry states, `--replace-mcp-entry`, checkout wording, upgrade recovery), with a verdict for each topic; check the P5 edit of `RELEASING.md` and `AGENTS.md` when G2 shipped.
- [x] T12: Write the Track A release notes input: the new `SystemHarnessState` value `update`, the new fields, the new refusal codes, and the receipt `schemaVersion` result of MD12-R31.
- [x] T13: Update each Track A entry of D-082 to D-097 (D-096 Track A part) in PRD 03 from the evidence. D-095 (MD-9) stays open and outside W36.
- [x] T14: Record the Human Experience Review (EB9) on the real output for each MD-1/2, MD-7, and MD-6 promise: setup review, blocked, and registration texts; upgrade refusal and recovery; release guard failures; ownership item text, `missingProof` reasons, the kept-file line, the headless disposition, the `ledger-invalid` text, the refusal of a recovery mode that is not admitted, the config-narrowing line, the unknown source version wording, and the nested diagnostic. Record observations, conclusions, limits, and next actions; also the MD-10 path claim status, preview, and refusal texts, and Store check from the home folder with its agent denial.
- [x] T15: Prepare the advisory Guided Progress Review path and record its result.
- [x] T16: Write the readiness report in the P14 section of [evidence.md](evidence.md): what passed, which optional checks ran or were blocked, what stays a limit, the candidate SHA-256, and the optional experience handoff (one to three normal-use steps, what to notice, an invitation for feedback). Do not wait for an answer.
- [x] T17: Run `make-docs project checkpoint`, get the cross-provider review of the P14 evidence, write the history record, and close P14.

### Acceptance criteria

- A95: Every Track A promise has a recorded Human Experience Review with no unresolved material gap; the readiness report lists passes, optional checks, limits, and the optional handoff (W36-I10).
- A96: Every required Track A case passed at its boundary with no Store-track phase present and no wait for an owner response; the phase review passed; nothing is published and no version or digest file changed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; Performance `not-needed-now`; Guided Progress Review `offer-advisory`; Unassisted Goal Testing `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in the P14 evidence section for every Track A promise.
- Optional experience handoff: in the readiness report; silence or no feedback does not block the close.
- Explicit human acceptance gate: none.
- Evidence report: [P14 section](evidence.md#p14-track-a-acceptance-and-candidate-readiness).
- Phase / capability status: active; local execution recorded, with required U42 and W36-I9 gaps and pending full EB4. P14 is not ready to close or enter a release pull request. See the current P14 evidence report.

## Change History

- 2026-12-09: Executed local P14 on corrected Track A head `5c35b969`; retained full boundaries, recorded U42 and W36-I9 findings, and prepared the unrun three-platform CI path. T4, T8, T9 and T17 remain unchecked.

- Pre-push review: restored the whole-link token and explicit URI equality guidance; corrected the manual-only CI step and Windows path scrubbing. T1 requires the new packed identity after this shipped-template correction; prior candidate evidence retains its original identity.
- 2026-12-13: Final acceptance on Track A head `67114d87`: candidate SHA-256 `47f4ec72...37c1`; W36-I9 and U42 closed by decision #32; three-platform matrix run 49085637517 passed 26 of 26 records on each platform. T1, T4, T8 and T9 are complete; T17 remains.
- 2026-12-13: Review attempt 1 corrections: final-package reruns of the published baselines (W36-I9, U42, R31), decision #40 for the unproducible Claude permission-rules variant, and installed MD10-S1/S4 cases (run 49091584634, 28 of 28 records on each platform).
- 2026-12-13: Cross-provider re-review PASS (GPT-6.3 Astra). History record written; P14 closed in the work store.
