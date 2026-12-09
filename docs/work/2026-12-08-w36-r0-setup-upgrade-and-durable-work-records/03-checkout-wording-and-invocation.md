---
title: "Phase 3: Separate Checkout Wording, Shared Invocation, Path Claim Diagnostics, and Machine Store Scope"
kind: "work"
status: "complete"
coordinate: "W36 R0 P3"
source:
  type: "prd"
  path: "docs/prd/07-cli-command-surface-and-lifecycle.md"
---

# Phase 3: Separate Checkout Wording, Shared Invocation, Path Claim Diagnostics, and Machine Store Scope

## Purpose

After a person registers a separate checkout, the next step must complete the install, and every command shown must be one the person can run. This phase builds one shared invocation helper and the registration and blocked setup wording. P4 reuses the helper. It is a Track A root phase. It also reports a foreign path claim truthfully on every surface, with no loop, and makes Store check and clean give an admitted caller the same result from any folder (MD-10 Parts D and S). It adds no schema and no release.

## Overview

P3 builds MD-1/2 D7 of the [MCP Entry Ownership and Key Lifecycle design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), as planned in [plan 01 P3](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p3-separate-checkout-wording-and-shared-invocation). Its Stage 3 alone waits for P1, because the "machine setup is reused" line reads the P1 system check. Parts D and S follow the [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), planned in plan 01 P3 items 4 to 7.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-1/2 promise: after checkout registration, the next step completes the install.
- Intended human outcome: the registration result and the blocked setup text name the one next command in the person's own invocation form, and say "machine setup is reused" only when that is true.
- Human-facing surface or indirect effect: registration result text, blocked setup text.
- Implementation work: the invocation helper, the D7 texts, and the reuse line.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB2 (installed binary and package runner); Human Experience Review in P14.
- Executor: P3 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.
- MD-10 promises: status names who claims the folder, who it says it is, and one working step or "no supported step"; printed next actions never loop; Store check and clean give an admitted caller the same result from any folder. Surfaces: status, previews, refusals, Store maintenance. Human Experience Review in P14.

Owning requirement: [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-29. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | MD12-R17, R18, R24 at EB2 with a packed candidate installed into an isolated prefix, as an installed binary and through the package runner; MD10-D1 to D11, MD10-S1 to S13, and W36-I15 at EB1 (EB2, EB3, EB4, and EB5 reruns in P14). Executor: P3 implementation worker. Evidence: [evidence report P3](evidence.md#p3-separate-checkout-wording-and-shared-invocation). |
| Performance Testing | `not-needed-now` | No performance candidate: text and a read-only check. |
| Guided Progress Review | `not-needed-now` | Offered once on the Track A candidate in P14. |
| Unassisted Goal Testing | `not-needed-now` | The installed cases answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P14.

## Source PRD Docs

- [PRD 07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-29, R-SETUP-MOVE-11, R-SETUP-CLI-38
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-CHECKOUT-16, R-STORE-4, R-STORE-8
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-CHECKOUT-14 (Track A text), R-STORE-CMD-6
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-ACCESS-20, R-MOVE-ACCESS-7 (refusal pass-through only)
- [PRD 18 Compatibility Classification and Migration Safety](../../prd/18-compatibility-classification-and-migration-safety.md): R-UPGRADE-CLASS-14
- [PRD 24 Project Configuration and Convention Overlay](../../prd/24-project-configuration-and-convention-overlay.md): R-CONFIG-STATE-3

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) D-096 (Track A part), D-097; the [path claim amendment record](../../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md)

## Dependencies

- The owner gives the second implementation approval for this Wave.

## Stage 1 - Shared invocation helper

### Tasks

- [x] T1: Build one shared invocation helper on the package-runner detection in `packages/cli/src/self/`. It returns `make-docs` for an installed binary, or the package runner form with the package name and the running version. It never returns a maintainer checkout path. Export it for P4.

### Acceptance criteria

- A14: From an installed binary the helper returns `make-docs`; from the package runner it returns the runner form with the package name and running version; in neither case does it return a checkout path (EB2).

### Dependencies

- None.

## Stage 2 - Registration and blocked setup text

### Tasks

- [x] T2: Write the registration result text and the blocked setup text of D7 with the helper's command form. Keep `--adopt` as it is, and keep the existing before-registration and already-bound errors.
- [x] T3: Write and run MD12-R17 (with a byte and file-time snapshot right after adopt) and MD12-R18 at EB2.

### Acceptance criteria

- A15: After registration the printed next command completes the install from a clean isolated home; the existing before-registration and already-bound errors are unchanged; an adopt changes no byte or file time that MD12-R17 snapshots (MD12-R17, MD12-R18).

### Dependencies

- Stage 1.

## Stage 3 - Machine setup reuse line

### Tasks

- [x] T4: Show the "machine setup is reused" line only when a read-only system check shows `current` for every selected harness, using the P1 key decision.
- [x] T5: Write and run MD12-R24 at EB2, through the installed binary and the package runner.

### Acceptance criteria

- A16: The reuse line appears only when every selected harness is `current`, and never otherwise (MD12-R24).

### Dependencies

- Stage 2.
- P1.

## Stage 4 - Path claim diagnostics

### Tasks

- [x] T7: Build the read-only `pathClaim` function of MD-10 D.1 in the deterministic core, with schema-aware reads (schema 6 to 9 tables by version; a missing required table is `store-unsafe`) and the Track A next action of D.3, using the Stage 1 invocation helper.
- [x] T8: Apply the D.4 status precedence; pass `context.storeRoot` in the status handler; add `pathClaim` to status, checkout preview, and move preview; name the Store database path in each result.
- [x] T9: Pass `pathClaim` through every foreign-claim refusal of D.5 (setup, guarded commands, the registry Store session, the harness policy mapping) with the outer code and `priorCode` kept; write the D.7 twin upstream, then dogfood; write and run MD10-D1 to D11 and W36-I15 at EB1.

### Acceptance criteria

- A105: Status, both previews, setup, guarded commands, and the agent routes at a foreign claim give the same `pathClaim` facts and the Track A next action; nothing is written; the agent route never names status for this cause; legacy schema 6 to 8 Stores and a pending tool operation still show `pathClaim`; status and previews read the same selected Store (MD10-D1 to D4, D8, D9).
- A106: Following printed next actions ends in a terminal state with no repeat (W36-I15); setup remove keeps the binding and never releases; Store clean and check leave the claim; the twin reports and never edits (MD10-D5 to D7, D10, D11).

### Dependencies

- Stage 1.

## Stage 5 - Machine Store scope

### Tasks

- [x] T10: Carry `targetSource` from `operationTargetRoot` to the harness policy and the Store session; for machine-scoped operations validate the Store itself and against bound checkouts, and apply containment only to an explicit target.
- [x] T11: Stop the direct CLI policy from loading cwd config for machine-scoped operations; keep MCP grant checks on the authorization context with the existing denial and the direct CLI route; keep native-rule behavior and command-rule generation unchanged (no new native route); write the S.3 containment refusal text.
- [x] T12: Write and run MD10-S1 to S13 at EB1, including the nested no-admission cases (S11). (S13 on Windows and Linux stays blocked and goes to the P14 platform matrix, decision #15.)

### Acceptance criteria

- A107: From the home folder, a project folder, a folder with an invalid config, and the file system root, direct CLI `setup store check` and `clean` give the same Store result; unsafe Stores give the same code from every folder (MD10-S1 to S3, S8, S9, S12).
- A108: MCP and native-rule callers keep their existing admission: with no grant they get the existing denial naming the terminal command, never a containment refusal for the implicit folder; an explicit target that contains the Store is refused; a machine call never admits a later project call (MD10-S4 to S7, S10, S11).

### Dependencies

- None.

## Stage 6 - Proof and closeout

### Tasks

- [x] T6: Record results in the P3 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P3.

### Acceptance criteria

- A109: Every owned case passed at its P3 boundary or is recorded as blocked; the EB2, EB3, EB4, and EB5 reruns are left to P14; the phase review passed.

### Dependencies

- Stage 3.
- Stage 4.
- Stage 5.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P14, including the MD-10 Track A texts.
- Optional experience handoff: given in the P14 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P3 section](evidence.md#p3-separate-checkout-wording-and-shared-invocation).
- Phase / capability status: complete; the orchestrator closed P3 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (two blockers, four minor), correction 1; re-review FAIL (test breakage), correction 2; correction 3 and one authorized final attempt (GPT-6.2 Astra) traced the remaining `cli.test.ts` failures to timeouts under machine load, which the orchestrator confirmed: with `--testTimeout=60000`, `cli.test.ts` gives the same 2 failures with and without P3. Final review of corrections 2 and 3 PASS with no findings. After rebasing on P6, the P3, P6, P1, and three updated old test files pass on the merged head (164 passed, 2 skipped). MD10-D10 at EB8: CLI present PASS; CLI absent no-change PASS, wording PARTIAL (decision #11, to P13 and the P15 rerun). MD10-S13 and D11 on Windows and Linux (EB4) stay blocked on this Mac-only run and go to the P14 platform matrix (decision #15); no fixture stands in.
- History breadcrumb: [W36 R0 P3](../../../.make-docs/archive/history/2026-12-09-w36-r0-p3-checkout-wording-and-diagnostics.md). No phase close is claimed.

- Mechanical integration: fast-forwarded to P6 `999e7b28`; import-only conflicts retained both migration and P3 imports. T6 remains with the orchestrator.
- Mechanical integration validation: the requested five-file run was executed once with `--testTimeout=60000`: 147 passed, 2 failed, 2 skipped (151 cases, 102.62 seconds). The three updated old files and schema-ten file passed. Both P3 failures invoked the pre-merge schema-9 built CLI against source-created schema-10 fixtures (`schema version 10 is newer than supported version 9`); the CLI was not rebuilt before that run. No suite was rerun. CLI typecheck and `git diff --check` passed. Source conflicts were only imports, resolved retaining both sides; no additional behavior change was made.

## Change History

- P3 correction found in P14: harness policy resolves the physical path before the path-claim lookup (MD10-D11).
