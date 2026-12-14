---
title: "Phase 6: Store Schema 10 Migration and Evidence Event Core"
kind: "work"
status: "complete"
coordinate: "W36 R0 P6"
source:
  type: "prd"
  path: "docs/prd/38-global-store-and-project-state.md"
---

# Phase 6: Store Schema 10 Migration and Evidence Event Core

## Purpose

Work evidence today keeps one row per kind and phase and overwrites it. Tracks B to D need new tables. This phase makes the one Store schema 9 to 10 step that holds every new table, column, index, and trigger of MD-4, MD-3, and MD-5, and the MD-10 checkout claim state, with backup, admission, old-writer refusal, rollback, and recovery. It also builds the MD-4 event core and the shared composite-write runner that every schema 10 writer uses. Before any evidence code, it settles the digest recipe (handoff H1). It is the Track B root phase.

## Overview

P6 follows [plan 03](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md) and the [Store Schema Step](../../designs/2026-12-08-work-evidence-history.md#store-schema-step) of the Work Evidence History design. The [exhaustive inventory](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#exhaustive-inventory) is the complete schema list; no later phase adds schema outside it. A later need edits this phase by an in-place backlog edit before release.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-4 promises: a record never removes or changes an earlier record; the default read shows the same values after upgrade, and the migration summary says lost history stays lost.
- Intended human outcome: after the explicit migration, `work evidence read` shows the same values as before; the summary names what was converted and says that records overwritten before the upgrade cannot be recovered; an older CLI refuses the whole Store with its own newer-schema message.
- Human-facing surface or indirect effect: the migration summary, the default evidence read, the older-client refusal.
- Implementation work: digest recipe settlement, schema inventory, migration procedure, catalog and lists, event core, runner, minimum version note.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 with a schema 9 Store made by the published package; final EB3 run in P15; Human Experience Review of the migration summary in P15.
- Executor: P6 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 38](../../prd/38-global-store-and-project-state.md) R-DB-8, R-LIFE-8 and [PRD 52](../../prd/52-work-store-and-work-queue.md) R-WORK-EVIDENCE-1, R-WORK-EVIDENCE-2. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD4-T7, T8, T10, T25, T26, MD3-C9, and W36-I12 (f) at EB1, with the schema 9 fixture made by the published 2.1.1 package in an isolated home; runner cases (receipt-first replay, `request-id-conflict`, rollback on callback refusal or fault). Executor: P6 implementation worker. Evidence: [evidence report P6](evidence.md#p6-store-schema-10-migration-and-evidence-event-core). |
| Performance Testing | `not-needed-now` | The one candidate (event growth and history reads) is owned by P8 as `PERF-008`. P6 runs no performance check. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | The automated equality and refusal cases answer the current uncertainty; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `update-existing` (PRD 38 links the P8 profile); performance applicability `characterize-now`, owned by P8; canonical profile [PERF-008 in P8](08-evidence-export-and-import.md#perf-008-work-evidence-event-growth-and-history-reads); budget and packet in P8; outcome `none` in P6; gate disposition `not-applicable` in P6.

Human Experience Review is separate and recorded in P15 on the real migration summary.

## Source PRD Docs

- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-DB-8, R-MAINT-8, R-LIFE-8, R-MIN-2 rows (evidence events, aliases, current view, findings, request receipts, patterns, correction subjects, decision scopes, decision log, decision scope end conditions), R-XFER-10 (digest recipe link), R-DB-8 claim state and Store-only conversion order, R-MIN-2 rows (`installation_checkouts` path, key, and verification; `claim_state`, `claim_generation`; `installation_checkout_releases`; `project_register` retention), R-MAINT-9 (catalog)
- [PRD 07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-39 (conversion order)
- [PRD 52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): R-WORK-EVIDENCE-1, R-WORK-EVIDENCE-2, R-WORK-EVIDENCE-4 (digest recipe), R-WORK-EVIDENCE-9 (end-condition table)
- [PRD 53 Factory Setup and Orchestration](../../prd/53-factory-setup-and-orchestration.md): R-FACTORY-41, R-FACTORY-80 (legacy correction subjects)
- [PRD 54 Decision Authority and Operating Modes](../../prd/54-decision-authority-and-operating-modes.md): R-DECISION-3, R-DECISION-4 (tables only)

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) D-082 (schema 10 lockout of older clients), D-085, D-087 (minimum version), D-088 (legacy correction subject migration), D-096 (schema part); PRD review handoff H1

## Dependencies

- The owner gives the second implementation approval for this Wave.

## Stage 1 - Digest recipe and identity fixtures (handoff H1)

This stage runs before any P6 or P7 code. It settles the accepted MD-4 recipe as fixtures. It adds no feature and opens no design cycle.

### Tasks

- [x] T1: Write the canonical serialization and digest recipe as one test fixture module from the accepted [MD-4 Digest](../../designs/2026-12-08-work-evidence-history.md#digest), [Identity](../../designs/2026-12-08-work-evidence-history.md#identity), and [Event ID and Retry](../../designs/2026-12-08-work-evidence-history.md#event-id-and-retry) sections: canonical JSON (sorted keys, no extra spaces, UTF-8); `payload_digest` = SHA-256 over `{kind, payload}`; the checkpoint request digest = SHA-256 over `{components}` in request order; child IDs `<cp>:<kind>`, `<cp>:note:<n>`, `<cp>:resolve:<finding-id>`, and `<assignment-id>:r<round>`; the 160-character child ID limit; the first-write `subject_key` compared through `resolve` and never hashed; no unit key, time, event ID, checkout, or path in any digest.
- [x] T2: Add identity fixtures with fixed inputs and expected digests and IDs for: a schema-shaped event; a checkpoint with statuses, two notes, and one resolution; a retry with the same and with a changed payload, kind, and unit; an alias-promoted subject; an import file event (the same `payload_digest` and immutable fields as the stored copy). P7 and P8 tests import these fixtures; no other phase defines its own recipe.
- [x] T3: Check that PRD 52 R-WORK-EVIDENCE-2 and R-WORK-EVIDENCE-4 and PRD 38 R-XFER-10 carry the accepted recipe or link it. Where one does not, add one link-only sentence to the MD-4 Digest section with a `W36 R0 P6` requirement-history entry; change no normative meaning. If the accepted design leaves a real gap that a fixture cannot settle, stop and report it to the owner under the Wave model owner gates; do not invent a recipe.

### Acceptance criteria

- A34: The fixture module reproduces every value the MD-4 Digest section states, and the P6 evidence section names each PRD clause that carries or links the recipe; no new hashing rule appears anywhere.

### Dependencies

- None.

## Stage 2 - Schema inventory and migration

### Tasks

- [x] T4: Create every table, column, index, and trigger of the [exhaustive inventory](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#exhaustive-inventory) in one migration: the four MD-4 tables, `store_request_receipts`, the five MD-3 tables, the ten added factory columns, and `decision_scopes`, `decision_log_entries`, and `decision_scope_end_conditions` (empty, with indexes and triggers). Every new table gets the Store write guard triggers; event, entry, and end-condition rows are immutable except the scoped project delete.
- [x] T5: Implement the [migration procedure](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-store-schema-10-migration.md#migration-procedure) only on the existing explicit migration route, never at ordinary open: preconditions and the quiescence barrier outside the lock; a verified backup with path and digest in the plan output; one `BEGIN IMMEDIATE` transaction that checks the version 9 catalog, creates objects, converts each `work_evidence` row to one `legacy-baseline` event, builds the projections, creates legacy correction subjects with one subject event each (PD-7), verifies default-read equality per unit and row counts, and writes the receipt, the journal row 10, and the version; then the summary text. When setup offers this migration at a project folder, run it as a Store-only prerequisite in this order (PRD 38 R-DB-5, R-DB-8; PRD 07 R-SETUP-CLI-39): select and admit the Store, review and run the migration under the existing bootstrap and exclusive Store coordination, commit its Store-scoped journal row, receipt, and version, and only then let setup evaluate the target's checkout identity and project state. The migration binds no checkout, writes no `project_register`, project quiescence, or project receipt record, changes no project file, needs no project config ownership at the target, and is never blocked by a foreign path claim. Decouple it from today's project migration lock path that records quiescence through `bindCheckout`. Keep the existing Store access, backup, schema, write guard, and transaction guards; add no recovery cleanup, rollback, or session equality behavior (R-DB-3 unchanged).
- [x] T6: Move the table catalog to physical schema 10 with every new table's record class and maintenance class and the obsolete `work_evidence` entry. Name every new project-scoped table in the backup lists, the compatibility list, and `deleteProjectRows`.
- [x] T7: Keep router ownership records, harness receipt JSON, and the global config `mcpConnection` records byte for byte; the migration never re-redacts, re-fingerprints, or normalizes them.
- [x] T8: MA-7: record the minimum package version that reads schema 10 in the journal description and in a release notes input, and make the new CLI's newer-schema message name the minimum version for any later schema.
- [x] T14: Add the MD-10 claim state to the one migration: rebuild `installation_checkouts` with foreign key enforcement off (nullable `root_path` and `root_path_key`, `claim_state`, `claim_generation`, the table check, the key index), backfill NULL keys from `root_path`, create `installation_checkout_releases` with its unique keys, partial open-release index, guard triggers, and end-once trigger, and pass `PRAGMA foreign_key_check` before commit. Add the table to `STORE_ROLLBACK_MARKER_TABLES`.
- [x] T15: Add the claim columns and `installation_checkout_releases` to the table catalog (class `keep`, release and reclaim as writers), the backup and compatibility lists, and the R-MIN-2 rows; verify inside the migration that checkout count, IDs, paths, keys (except the NULL-key backfill), and verification are equal and no row is released.

### Acceptance criteria

- A35: Migrating the published-package schema 9 fixture gives the same default read for every unit, field by field, and matching row counts (MD4-T7, T25); the summary names converted rows and legacy subjects at or past the limit, and says that overwritten records cannot be recovered.
- A36: A fault anywhere inside the transaction rolls back to version 9 with no journal row and no receipt, and the run can repeat (MD4-T26); the backup stays usable.
- A37: An older CLI refuses a version 10 Store with its newer-schema message, distinct from `upgrade-required` (MD4-T8 at EB1); a new CLI refuses ordinary open of a version 9 Store with the migration-required error.
- A38: Router ownership records, harness receipt bytes, and `mcpConnection` records are byte-equal before and after migration; every new table is in the catalog, backup list, compatibility list, and delete list; the three decision tables exist empty with their indexes and triggers (W36-I12 (f)).
- A110: After migration every checkout is bound with generation 0 and equal IDs, paths, keys (except the NULL-key backfill), and verification; `installation_checkout_releases` exists empty with its keys and triggers; a forged released row without an open release is refused as `store-unsafe`; a fault rolls back to schema 9; setup at a folder with a foreign path claim on a schema 9 Store reviews and commits the Store-only conversion first, binds no checkout, and then names the release preview (MD10-K15 schema part and MD10-K16, run end to end in P16).

### Dependencies

- Stage 1.

## Stage 3 - Event core and composite-write runner

### Tasks

- [x] T9: Build the shared composite-write runner: shape checks before the transaction; one `BEGIN IMMEDIATE`; receipt lookup in `store_request_receipts` by operation and request ID (same digest returns the stored result as `already-recorded`; another digest refuses `request-id-conflict`); the caller's state checks and writes as callbacks with the open transaction; the receipt row with written IDs in component order; commit. A refusal or fault in a callback rolls back everything. No external tool runs inside it. Export it for P7, P11, and P12.
- [x] T10: Build the MD-4 event core on the runner: event insert, the current view and findings projections, the default read, and the compat route of `work evidence record`, so no writer reaches the obsolete table after migration.
- [x] T11: Build MD-3 C9 (legacy correction subjects from the migration) and MD4-T10 at EB1.

### Acceptance criteria

- A39: Replay with the same request ID and digest returns the stored result as `already-recorded` and writes nothing; another digest gets `request-id-conflict`; a refusal or fault in a callback leaves no row and no receipt (runner cases, EB1).
- A40: After migration the compat route of `work evidence record` writes events, never the v9 table (MD4-T10); legacy subjects carry real counts with no cap (MD3-C9).

### Dependencies

- Stage 2.

## Stage 4 - Proof and closeout

### Tasks

- [x] T12: Run MD4-T7, T8, T10, T25, T26, MD3-C9, W36-I12 (f), and the runner cases at EB1 with the published-package fixture. Name the fixture source package by its tarball SHA-256.
- [x] T13: Record results, the fixture recipe, and the MA-7 note in the P6 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P6.

### Acceptance criteria

- A41: Every owned case passed at EB1 or is recorded as blocked; the EB3 reruns are left to P15; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Correction attempt 1: fixed the six review findings with regression tests. The one full P6 run had 79 passes and 3 failures; the three corrected cases then passed a targeted recheck. Final CLI typecheck passed. Exact published fixture and MD4-T8 commands, environments and outputs are linked in evidence. Independent review remains orchestrator-owned; T13 stays unchecked.

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: owned by P8 (`PERF-008`).
- Human Experience Review: recorded in P15 on the migration summary.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P6 section](evidence.md#p6-store-schema-10-migration-and-evidence-event-core).
- Implementation and automated proof: T1 to T12, T14 and T15 complete. The published-package schema 9 fixture and targeted tests cover the owned EB1 cases; see the evidence report for boundaries.
- MA-7: planned minimum schema 10 reader is package 2.2.0; the journal and release input record it. Package version and release digest are unchanged.
- Twin review: P6 changes the deterministic Store core and migration. Typed checkpoint orchestration and corresponding shipped agent instructions remain owned by P7–P13 and P16; no agentic text rewrite is needed for this schema-only prerequisite.
- Project checkpoint: executed with isolated HOME and MAKE_DOCS_HOME; no Store configured in that temporary home, so files remain authoritative and nothing synced. The real Store was never opened.
- Independent review: Claude Opus 5.5, medium effort, four rounds. Review 1 FAIL (the migration refused unresolvable legacy coordinates; five minor). Correction 1 applied decision #7. Review 2 FAIL (subject keys could flip). Correction 2. Review 3 FAIL (the `work_units` row was checked before the existing key; key chosen outside the transaction; absolute paths). Correction 3 applied decision #10. Review 4 PASS with no findings: the reviewer's own probes kept one key and one row per target and kind in every case, and the five P6 files passed 89 of 89 on the published 2.1.1 fixture.
- Phase / capability status: complete; the orchestrator closed P6 on 2026-12-09. Not releasable alone (release unit P6 to P13 and P16).

## Change History

### 2026-12-09 — P16 schema prerequisite finding

P16's isolated first release probe failed with `NOT NULL constraint failed: installation_checkout_releases.evidence_digest` for an ordinary checkout with no saved verification. Design K.1 requires nullable `evidence_digest`; K.4 explicitly returns null when no saved evidence exists. Standing Rule 7 reserves the repair to P6. No schema change was made by P16.

- [x] T16: Correct the P6 schema 10 release table to admit null evidence digests, and rerun migration, release-state guards and rollback proof. Preserve the design's conditional reclaim refusal when saved proof is absent. Do not synthesize an evidence digest to bypass the constraint. Reopen P6 validation for this correction before P16 release/reclaim implementation resumes.

### 2026-12-09 — Decision #18 correction

The orchestrator authorized the P6-owned correction in the P16 worktree. `evidence_digest` is nullable TEXT, matching design K.1 and plan 03. The end-once trigger remains unchanged: `IS NOT` compares NULL safely. The added regression accepts a NULL digest, refuses changing it while ending, accepts one valid end, and refuses a second end. Nothing has shipped, so no additional migration was added. The five P6 files pass 90 tests on the isolated published 2.1.1 fixture; the integrated seven-file P6/P16 run passes 130 tests. Existing independent P6 review is historical; this correction remains part of the pending P16 candidate review.

### 2026-12-09 — Decision #25 correction

P8 found that source_seq required origin=import, contradicting the design’s preservation of original event origins. The orchestrator authorized correcting P6’s unshipped schema 10 CHECK to allow NULL or a positive source_seq with any valid origin, without another migration. The regression accepts checkpoint and legacy-baseline origins with source_seq 5 and refuses zero. P8 correction attempt 1 adds this previously omitted P6 change record.
