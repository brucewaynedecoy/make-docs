---
title: "Phase 16: Checkout Path Claim Release and Reclaim"
kind: "work"
status: "complete"
coordinate: "W36 R0 P16"
source:
  type: "prd"
  path: "docs/prd/38-global-store-and-project-state.md"
---

# Phase 16: Checkout Path Claim Release and Reclaim

## Purpose

When a folder path is bound to project A but the folder now declares project B, the person needs one reviewed step that frees the path without losing any record of A. This phase builds the release preview and apply, the released-checkout readers, the conditional reclaim, and the schema-aware recovery facts on the schema 10 claim state that P6 creates. It is a Track B phase in the schema 10 release unit.

## Overview

P16 builds MD-10 Part K of the [Checkout Path Claim Release and Machine Store Scope design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md). P6 owns its schema, the Store-only conversion order, and the composite-write runner. P3 gives the `pathClaim` function and the invocation helper. The second owner implementation approval reaches this phase through P6 and P3.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-10 promises: release changes one lookup and keeps every record; a retry is "already done"; release never sets up, adopts, renames, or merges.
- Intended human outcome: the person sees who claims the folder, releases it with one terminal command, keeps all of A's records, and reaches B's setup, or gets an honest stop.
- Human-facing surface or indirect effect: release preview, apply, follow-up, reclaim texts, MCP denial text.
- Implementation work: operations, readers, reclaim, schema branches, twin.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1; EB3, EB4, EB5 reruns in P15; Human Experience Review in P15.
- Executor: P16 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: PRD 38 R-CHECKOUT-17 to R-CHECKOUT-20. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | MD10-K1 to K26 at EB1 with two independent synthetic project IDs in isolated homes and Stores; fault and concurrency hooks for K5 to K11. Executor: P16 implementation worker. Evidence: [evidence report P16](evidence.md#p16-checkout-path-claim-release-and-reclaim). |
| Performance Testing | `not-needed-now` | One row update and one insert per release; no performance candidate. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | The automated cases answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

## Source PRD Docs

- [PRD 38](../../prd/38-global-store-and-project-state.md): R-CHECKOUT-17, R-CHECKOUT-18, R-CHECKOUT-19, R-CHECKOUT-20, R-MAINT-4, R-REGISTER-3, R-MAINT-9 (readers)
- [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md): R-CHECKOUT-13, R-CHECKOUT-14, R-TEST-19
- [PRD 25](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MOVE-ACCESS-7, R-MCP-PROFILE-19
- [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-39 (end-to-end proof; P6 builds the order)
- [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md): R-MOVE-COMPAT-4 link

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) D-096 (release part); the [path claim amendment record](../../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md) (reader inventory)

## Dependencies

- P6.
- P3.

## Stage 1 - Reader inventory and released-row readers

### Tasks

- [x] T1: Repeat the reader inventory of the [path claim amendment record](../../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md) at the branch head with file and line (including `findOtherProjectWithName`, which feeds `checkoutPaths` into `storedRootMatches`), and add a source test that fails when any SQL over `installation_checkouts` outside the listed accessors reads `root_path` without the bound-row rule.
- [x] T2: Route each inventory reader per PRD 38 R-CHECKOUT-19: bound rows only for lookup, path claims, Store containment, locks, factory selection and the one-checkout rule, hooks, harness lookups, maintenance rules and decision items; released wording in `project list` and name refusal text; display strings never feed path comparison.
- [x] T3: Add the release-state consistency check (released row with exactly one open release; no open release on a bound row) as `store-unsafe` in status, release, and reclaim.

### Acceptance criteria

- A111: Every inventory reader passes with a released row present, no reader calls a path API with a released row or a former path, and the source test passes (MD10-K21, K22).

### Dependencies

- None.

## Stage 2 - Release preview and apply

### Tasks

- [x] T4: Build `project.checkout-release.preview` with the K.3 checks, the schema branches of K.9, the authority fields, and the K.4 result, with CLI and MCP surfaces in profile `setup`, deferred.
- [x] T5: Build `project.checkout-release.apply` on the composite-write runner with the derived request ID, the generation compare-and-swap, the release record, the runner receipt, the K.6 replay result, and the K.7 follow-up; refuse MCP and native-rule apply with `store-denied` and the direct CLI command; a terminal never changes the route.
- [x] T6: Update the `pathClaim` next actions of the schema 10 build (PRD 39 R-CHECKOUT-14) and the twin upstream, then dogfood.

### Acceptance criteria

- A112: Preview is read-only and complete; direct CLI apply changes one row and adds one release and one receipt with every other row and file equal; the follow-up names `setup --adopt`; B's adoption then works (MD10-K1 to K3, K12, K24).
- A113: Replay, stale, concurrency, pre-commit fault, and follow-up failure follow the K.6 table (MD10-K5 to K10).
- A114: Blockers and inadmissible targets stop with their codes and texts and change nothing; MCP and native-rule apply are denied with the CLI command; profiles and out-of-profile refusal hold (MD10-K11, K13, K14, K25).

### Dependencies

- Stage 1.

## Stage 3 - Reclaim, name, and schema branches

### Tasks

- [x] T7: Add the typed released source to move preview and apply (K.8), with receipts and retry; the `checkout-released` refusal in `bindCheckout`; and the separate registration digest with released rows.
- [x] T8: Build the name notice and the name-blocked follow-up (K.7) with the exact file and field.
- [x] T9: Run MD10-K16 end to end on the Store-only conversion order that P6 T5 builds (PRD 07 R-SETUP-CLI-39): a schema 9 Store with a foreign claim at P; setup reviews and commits the conversion first, binds no checkout, and then names the release preview; dry run and decline change nothing. If the order fails, the fix goes to P6 by an in-place backlog edit, never by a workaround in P16.

### Acceptance criteria

- A115: Reclaim with proof binds the released checkout and ends its release once; reclaim without proof is refused with the registration route, which works; setup at a folder of a fully released project refuses with both routes (MD10-K18 to K20).
- A116: Distinct names adopt; a same-name occupant gets the name-blocked follow-up with the file and field, and nothing renames or merges (MD10-K4).
- A117: Schema 6 to 9 Stores give read-only facts and `store-conversion-needed`; missing required tables are unsafe; setup at P commits the Store-only conversion before any checkout identity check, binds neither project, and then names the release preview, with no loop (MD10-K15, K16).

### Dependencies

- Stage 2.

## Stage 4 - Old clients, agent, and closeout

### Tasks

- [x] T10: Write MD10-K17 (older published clients against a schema 10 Store with a released row) as an EB3 case for P15, and run its EB1 form with a schema 10 fixture and the inventory entry points.
- [x] T11: Run MD10-K23 at EB1 for path forms available on the build platform and MD10-K26 at EB8. K23 EB1 and both CLI agent runs passed. The MCP agent part is blocked here and assigned to P15 by decision #23.
- [x] T12: Record results in the P16 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P16.

### Acceptance criteria

- A118: Every owned case passed at EB1 or is recorded as blocked; EB3, EB4, and EB5 reruns are left to P15; the phase review passed. Not releasable alone (release unit P6 to P13 and P16).

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P16 section](evidence.md#p16-checkout-path-claim-release-and-reclaim).
- Phase / capability status: complete; the orchestrator closed P16 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (count and help pins not updated; docs still used the long release names; three minor); correction 1 fixed them and the MD10-K26 agent-run failure (decision #22); re-review PASS with two minor findings, fixed. MD10-K26 at EB8: both CLI runs PASS; the MCP agent part goes to P15 (decision #23). Includes the P6 `evidence_digest` correction (decision #18). Not releasable alone (release unit P6 to P13 and P16).
- P6 correction: decision #18 authorized nullable `evidence_digest` in the P6 schema; NULL acceptance and end-once regression pass. No extra migration.
- Validation: integrated P6/P16 seven-file run 130 passed; added published-client probe and final checks are recorded in evidence. Name catalog has seven known later-phase failures and no P16 name diagnostic. No full suite rerun was made after the instruction to stop full runs.
- Twin: authored upstream in lifecycle.md and copied byte for byte downstream. MCP/native callers report the terminal command and stop; direct CLI applies only the exact reviewed claim under authorization.
- Remaining boundaries: K26 fixture scripts and packed candidate are outside the repo for the orchestrator. Full EB3 published-client matrix, EB4 platforms and final EB5 package reruns remain P15. No human acceptance or independent review is claimed by the builder.

- Correction attempt 1: review findings and decisions #21/#22 addressed. Requested targeted batch plus bounded three-file correction rerun leave 801 passing tests and seven known later-phase name-catalog failures; P6/P16 132 tests green. K26 agent rerun and independent re-review remain open.

- Orchestrator handoff: independent P16 re-review PASS; K26 CLI runs PASS (verbatim report in evidence). Decision #23 assigns the blocked MCP agent portion to P15. Final preview condition and twin/decision tests added; integrated head includes P2/P9/P10 and preserves their changes. Phase close remains with the orchestrator.
