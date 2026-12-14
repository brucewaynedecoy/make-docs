---
title: "W36 Ownership Amendment Integration Record"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# W36 Ownership Amendment Integration Record

This record keeps how the reported ownership amendment of MD-7 was integrated into the formal documents, what was deferred, and why. It is non-authoritative project material. The [MD-7 design](../../../designs/2026-12-08-upgrade-compatibility-classification.md) owns the decisions; the [W36 plan](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md) owns sequencing; the [plan decision record](plan-decision-record.md) holds PD-26 to PD-28. Temporary inputs are named as `<temp-dir>/...`; their SHA-1 values identify the exact files.

Author: design sub-agent, Claude Opus 5.5, under the root orchestrator. No child agent. Date: 2026-12-08. Branch `fix/upgrade-codex-factory-compatibility`, base `4aabf926`.

## Scope and Authority

- The owner approved a **scope split** on 2026-12-08 (PD-27): integrate the accepted contract subset of the amendment, and defer the unresolved recovery cleanup redesign as separate tracked work. This is an integration of accepted text plus an authorized split. It is not another repair attempt of the exhausted cleanup design.
- Approved: formal Stage 2 documents only. Not approved: implementation, code, tests, shipped templates, Skills, package version, release digest.
- Not touched: the reported project and its nested projects (no file, command, Store, or UI access), the live Store, host config, staging, commits, pushes.
- Lifecycle departure: this revisits the design stage (MD-7) after plan review 3 returned READY. The owner directed the revisit. PRD authoring stays held until a fresh independent integration review passes.
- Kept as it was: the incidental `W35 R0 P5 T10` checkbox edit in `docs/work/`. It is not progress of this wave.

## Inputs

| Input | SHA-1 | Use |
| --- | --- | --- |
| `<temp-dir>/w36-ownership-evidence-amendment-draft-owner-exception.md` | `1ba9edae9a4f11281dc5a1c3f8142e025fef0f32` | Source text of the accepted subset |
| `<temp-dir>/w36-ownership-amendment-owner-exception-resolution-map.md` | `d0b4c9c7d18299db904bc183ee94ccb6ba8562a7` | Map; its "Source facts and limits" fallback line selects FV-F2 |
| `<temp-dir>/w36-ownership-owner-exception-verification-sol-<id>/review.md` | `a3f62bb68bd47b32869a43a1a6e742dcf2816fe8` | Final verification and its exact integration checklist |
| `<temp-dir>/w36-ownership-amendment-review3-sol-<id>/review.md` | `fd477bf20790c67c41bfed5dc38e9149317709bf` | Amendment review 3 and its narrow integration checklist |
| `<temp-dir>/w36-plan-review3-sol-<id>/review.md` | `86b3392bdefdd81c7926d0baf6e91634fb12be66` | Plan review 3 (READY); contracts to preserve |

Earlier drafts and maps are kept unchanged in the temporary folder: pass 1 `6a4e0229…`, pass 2 `e7874200…` (map `6f01519a…`), pass 3 `e12b110c…` (map `a2b216fc…`), final correction `b42f0067…` (map `b550a186…`). Their review dispositions are kept below.

## Owner Scope Split

| Option | Effect | Chosen |
| --- | --- | --- |
| Integrate the accepted subset; defer the cleanup redesign as tracked work | Accepted ownership, adoption, resource, and diagnostic fixes move forward. The cleanup gap is stated and tracked. | **Yes** (PD-27) |
| Another repair pass of the cleanup mechanism | Not authorized: the owner exception was the last pass. | No |
| Hold the whole amendment until cleanup is solved | Holds independent fixes behind one unsolved coordination problem. | No |
| Integrate the exception draft as verified | The final verification said NOT READY. | No |

Tradeoff: a direct recovery whose record cannot be read now stops before any change. A refusal later in an admitted recovery apply keeps today's effects and gets no new guarantee until the deferred work lands.

## Accepted Subset Mapping

| Accepted contract | Integrated in |
| --- | --- |
| One ownership rule; project-owned classification and guard semantics (full retained predicates; incomplete or inactive project-owned is `untrusted`; no write permission; other checks kept) | MD-7 D2 (three paragraphs after the Step 1 table); P4 item 10; P4 inventory cell for `project.surface.ensure` |
| Loader check before any write; no invalid pending `after_ledger`; validator not relaxed | MD-7 D2 "Record coherence"; D3.3 "Refuse when a coherent baseline is impossible"; P4 item 12 |
| Ownership items; per-path CLI disposition that honors existing authority; `--yes` is approval only; precedence and duplicate refusal; batch scope kept | MD-7 D3.1 table, D3.2; P4 item 11; PRD 07 and 39 obligations |
| Coherent paired records for adoption; equal-body adoption (RC2); earlier receipt kept in result and `before_ledger` | MD-7 D3.2 outcome 2; D3.3 rows 1 and 2 |
| Protected genuine edits, also equal to the template | MD-7 D3.2; U39 |
| No blind proof from markers, git, equal bytes, or history | MD-7 D3.2; Alternatives |
| No silent promotion; carried records with their limits (only the three source fields move); RC1 to RC5 complete list | MD-7 D3.3; U29, U30 |
| Truthful non-no-op repair and adoption versus unresolved no-mutation (h1 no publication, h2 resolved-keep publication) | MD-7 D3.1 "No silent no-op", "Convergence"; D3.3 rows 5 and 6; U30 |
| Ledger defect boundary; `ledger-invalid`; status loads before `ready`; read-only recovery admission in the shared core for every caller, before any cleanup, lock, or replay; status mode choice; no repair route; never-offered list; Store-wide work kept | MD-7 D3.4 items 1 to 7 (item 3 steps 1 to 4); D4 placement table; P4 item 13 |
| Resource selection R1 to R5: explicit CLI, then valid config (also `[]`), invalid config refuses, then last applied ledger, then unset; unsafe paths refuse; physical files only propose; unknown never becomes `none` or all | MD-7 D5; U35 to U37; P4 item 14 |
| Configured harness methods kept, including `none`; explicit diagnosis when missing | MD-7 D5 (unchanged); U38 |
| Current `.make-docs/AGENTS.md` path treated as current, not legacy | MD-7 "Reported ownership case"; U27 |
| Reported persistent ownership failure: H1 conditional, not a confirmed cause | MD-7 "Reported ownership case"; evidence note H1; plan 08 Limits |
| Nested backup-only project with no config: diagnosis only, no parent fallback, no access to the reported project | MD-7 U42; evidence note H2 |
| Existing Store, schema, path-trust checks kept; one joint schema 9 to 10 step unaffected; no new stored field | MD-7 D3.4 item 7, D6; PRD 38 obligation ("No schema change comes from the MD-7 amendment") |

## FV-F2 Selection

The final verification accepted only the existing `unknown` fallback. Selected: `recordedSourceVersion` is a version only for a trusted, intact, fresh record read by the version that published the ledger; every other reading is `unknown` (PD-28). Not integrated: the pre-carry case and the carry boundary constant.

| Location named by the verification | Integrated as |
| --- | --- |
| D6 rule, no-substitute, per-file, unchanged classification | MD-7 D6 "Reading rule" and the edited D6 table row and router bullets |
| D1 output comment | MD-7 D1 |
| D4 version wording and `unknown` example | MD-7 D4 "Version wording"; the 2.1.0 example now names the running version and says "instructions that differ from this version" (neutral wording applied at the PRD stage) |
| U27 (a) and (b); U30 (h2); U39 (r) | U27 (a) `unknown` before recovery, (b) running version after recovery; U30 (h2) and U39 (r) `unknown` |
| DL-15, Alternatives, Consequences, review line | MD-7 DL-15, two Alternatives entries, Consequences, "Ownership amendment resolution" |
| P4, HX, PRD obligations | P4 item 10, source-version table; overview HX row and PRD 07, 17, 18, 25, 38 rows |

Consequence stated, not hidden: U1 said "both versions". A stale router has no established source version under the fallback, so U1 now expects the running version and "instructions that differ from this version" (MD-7 D8 U1 note; neutral wording applied at the PRD stage). The case ID and the rest of U1 are unchanged. The Human Experience promise "names the recorded and running versions when known" stays true.

## Deferred Recovery Cleanup Work

Deferred and **not fixed** (MD-7 D3.4 "Deferred, by name"):

- A confirmation of the admitted candidate when an apply takes its lock, and the refusal for a changed candidate.
- Any reorder or take-back of the dead lease cleanup, the dead lock row cleanup, or the writer lock.
- Any promise that a refusal after admission of an apply leaves the Store, its lock files, or its session entries as they were.
- The Windows session cleanup behavior of such a refusal (PRD 38 R-DB-3).

Why: the final verification found three contradictions in the proposed mechanism. The take-back has no admitted Store access path for every refusal it must undo (`acquireStoreAccess` refuses while a recovery or removal guard exists; `skipPreparation` does not skip that). Lease file removal is not atomic and can span the selected Store and the machine Store, so a database rollback does not restore a file. A "no session entry of the call remains" postcondition conflicts with the Windows rule of PRD 38 R-DB-3.

What stays today: every apply step after admission keeps its order and effects. A candidate that changes after admission to a value that does not load is refused at the latest by the terminal commit. The admission proof covers only admission refusals and dry runs, and excludes session entries.

Tracking: OpenBoard item **MD-9**, "Recovery apply: guarantee refusal effects after admission, and Windows session cleanup", in project Make Docs, lane Backlog, label Investigate, module Setup. Created on 2026-12-08 after a duplicate search of the Make Docs board (terms: recovery, cleanup, lease, lock, session, Windows, admission; no match; MD-7 is the router misclassification item, not a duplicate). Its notes cite this record, the evidence note, and the final verification by name and SHA-1. Reproduction status: source reading only. Root cause: not runtime-proven. No other board item was changed.

Retained reference IDs for this work: MD-7 U32 (g) and U32 (g2); FV-F1. They are not mapped, counted, or claimed by W36.

## Case Coverage

| Set | Count | Note |
| --- | --- | --- |
| MD-7 design cases | 43 | U1 to U43; 17 new (U27 to U43), each a numbered in-scope case |
| All design cases | 253 | 236 + 17; checked by script against plan 08: 0 missing |
| W36 plan integration cases | 13 | W36-I1 to W36-I13, unchanged |
| Mapped total | 266 | Mapped, not run. No case is claimed as passed or current |

- In-scope lettered variants: U27 (a, b), U28 (a to f), U29 (a to g), U30 (f, g, h1, h2), U32 (a to f), U36 (a to d), U37 (a to g), U39 (r). Lettered variants add no case.
- Partly deferred numbered cases: U32 (variants g and g2 deferred) and U34 (only dry runs and admission refusals are in scope). Both are mapped for their in-scope parts.
- Amended expectation: U1 version wording (FV-F2).
- Phases: 15. P14 still depends on P1 to P5 only. Track A stays independent. No new human wait.

## Review Dispositions Kept

| Finding | Disposition in the integrated text |
| --- | --- |
| F1 invented human wait | Resolved: per-path headless disposition; `--yes` is approval only |
| F2 body equality as proof | Resolved: adoption is a new baseline; record repair only with proven evidence (not built until proven) |
| F3 blanket keep bypass | Resolved: full project-owned predicates; other checks stay |
| F4 / R2-F1 invalid pairs | Resolved: coherent pairs; loader check before any write |
| F5 / R2-F2 resource inference | Resolved: R1 to R5 |
| F6 invented history | Resolved: present predicates only |
| R2-F3 / R3-F1 direct recovery admission | Resolved for admission: read-only admission in the shared core for every caller, before any change |
| R3-F2 record-only rule | Resolved: RC1 to RC5 |
| FV-F1 refusal after admission | **Open, deferred** by the owner scope split (MD-9). Not claimed fixed |
| FV-F2 source version | Resolved by the `unknown` fallback only |

## Changed Files

- `docs/designs/2026-12-08-upgrade-compatibility-classification.md` (MD-7): Context, Experience promises, Evidence required, D1, D2, D3.1, D3.2 to D3.4 (new), D4, D5, D6, D7, D8 (U1 note, U27 to U43), Alternatives, Consequences, Decision log, Ownership amendment resolution.
- `docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md`: Objective, Human Experience Propagation, Candidate Decision Matrix, PRD Change Obligations (03, 04, 05, 07, 15, 17, 18, 24, 25, 38, 39), Requirement History Entries.
- `docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md`: P4 design line, items 10 to 14, acceptance, loader note, inventory cell, source-version table.
- `docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md`: scenarios 9 and 10, EB5, EB1, Human Experience Review.
- `docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md`: MD-7 rows U27 to U43, deferred note, Limits.
- `docs/assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md`: Approval State rows, PD-26 to PD-28, Not Decided Here.
- `docs/assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-reported-ownership-evidence.md` (new) and its folder `README.md` (one row).
- This record (new).

No PRD, backlog, code, test, template, Skill, version, or digest file was changed.

## Document Checks

See [Document Check Results](#document-check-results). These checks prove document shape only.

### Document Check Results

Run on 2026-12-08 on the 18 Markdown files in the design, the plan folder, and the two record folders. Outputs are in `<session-temp>/w36-oe-validation/`.

| Check | Result |
| --- | --- |
| `make-docs project paths validate --scope content` (four `--path` values) | 18 files, 0 findings, 0 files changed |
| `make-docs project markdown validate` (same paths) | First run: 3 block-spacing findings in the MD-7 design (D3.3 and D3.4 lists). Fixed by adding blank lines. Second run: 18 files, no findings |
| `validateGeneratedDocumentMetadata` (plan attempt 3 script, extended to the design, the evidence note, the folder README, and this record) | 0 findings on the nine plan files, the MD-7 design, and the README. `invalid-kind` for `kind: reference` on the plan decision record, this record, and the evidence note: that validator does not support `reference`; these files are not claimed as passing it (same as the earlier plan validation) |
| Negative control (changed `why` in memory) | Exactly `follow-on-why-mismatch` |
| Plan overview required headings | None missing |
| Relative links and heading anchors, fences, trailing spaces | 140 links, 0 missing files or anchors; fences balanced; no trailing spaces. External URLs and rendering not checked |
| Case coverage (plan 08 against U1 to U43 and every other design prefix) | 253 design cases, 0 missing; W36-I1 to W36-I13 each with a phase and a boundary; total 266 mapped. MD-7 design table: 43 unique U rows |
| `git diff --check` | Pass (tracked diff only; new files covered by the trailing-space check) |
| `make-docs check performance-evidence` | Exit 1, status `failed`, 129 diagnostics, identical to the saved plan attempt 3 output; none in W36 files. Existing state, not an all-repository pass |

`make-docs project checkpoint` was not run: no file under `docs/work/` changed in this integration.

## Limits

- No runtime, fixture, or feature test ran. Every source fact is a reading at `4aabf926`.
- The PRD bodies were not read again, except PRD 38 R-DB-3 and R-TEST-10.
- The final verification's source reading of `lease-recovery.ts`, `database.ts`, and `table-catalog.ts` was used as given; this integration did not run it.
- The `>>> Agent notes` block in MD-9 is plain text in OpenBoard.

## Next Step

A fresh independent integration review of the edited documents, before PRD authoring. Implementation needs the separate second approval.
