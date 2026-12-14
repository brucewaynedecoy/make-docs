# Work Evidence History (Backlog Phases P7 and P8)

## Purpose

Plan the MD-4 behavior on top of the P6 event core. Source: [Work Evidence History](../../designs/2026-12-08-work-evidence-history.md). P6 already owns the tables, the migration, the event insert, the projections, the default read, and the compat route of `work evidence record`.

## P7 Typed Checkpoint, Findings, Aliases, and History

Scope:

1. Typed schemas for the reserved kinds `review`, `validation`, `closeout`, `commit`, `push`, `commit-policy`, `notes`, `finding-resolution`. Copy the exact field lists from today's `buildCheckpoint` in `packages/cli/src/operations/lifecycle/index.ts`, plus the finding fields. Status payloads hold request values only; no Store-set time.
2. Operation `work.evidence.checkpoint`: CLI `make-docs work evidence checkpoint <unit>` and MCP `work_evidence_checkpoint` (names confirmed by PRD 39 at the PRD stage). Inputs: `--checkpoint-id`, statuses, findings, notes, `--resolve`, `--supersede`. Order of [Atomic Writes](../../designs/2026-12-08-work-evidence-history.md#atomic-writes): shape checks, `BEGIN IMMEDIATE`, receipt lookup first, state checks, insert events, receipt, projections, commit. The writer runs inside the P6 composite-write runner, which owns that order.
3. Child event IDs derived from the request ID; request digest over ordered `{kind, payload}` components; `subject_key` compared through `resolve`.
4. `buildCheckpoint` becomes a thin caller of the same writer.
5. `--event-id` (MCP `eventId`) on `work evidence record`; three-part retry comparison; `evidence-id-conflict`.
6. Alias writes: the work-store take-charge transaction writes `promoted` aliases; a work-store move writes `moved` aliases. Cycle refusal.
7. Findings projection, `effectiveStatus: passed-with-open-findings`, `openFindings`, and the closeout refusal `open-findings` for a unit and for a phase over its tasks and stages.
8. `--history` and `--before` (MCP `history`, `before`), 50 per page, newest first, with totals.
9. Factory run loop: one checkpoint per assignment round with ID `<assignment-id>:r<round>`; acceptance follows the open-findings rule.
10. Agentic twins upstream, then dogfood: `packages/docs/template/.make-docs/system/references/work-store.md` (append-only, pass an ID on retry); `packages/skills/factory/references/run-loop.md` evidence step; `packages/skills/preflight/references/store.md` if it records evidence. CLI-free path: keep evidence in the work files and say Store capture was unavailable.

Acceptance (planned): T1 to T6, T11 to T21, T25, T27, T33, T35 through CLI and the shared operation path.

## P8 Evidence Export and Import Admission

Scope:

1. Export format `make-docs.work-evidence-export`, `formatVersion` 1 (name confirmed at the PRD stage): one file per project, complete per unit, canonical JSON, `fileDigest`, `legacy_repo_root` redacted, no projections, no other operation's receipt, no permission record.
2. Import: [Import Admission](../../designs/2026-12-08-work-evidence-history.md#import-admission) stage 1 before the transaction, stage 2 under one `BEGIN IMMEDIATE` transaction in its stated order, then the merge rule of [Ordering](../../designs/2026-12-08-work-evidence-history.md#ordering). All or nothing. Refusal codes `evidence-import-invalid` with its reasons, `evidence-id-conflict`, `checkpoint-id-conflict`, `unit-alias-conflict`.
3. The read bound of the file (the design leaves it to the plan): import refuses a file larger than 64 MiB with `format-unsupported` naming the bound. Reason: one event is at most 64 KiB, so the bound holds about one thousand maximum-size events and far more normal ones, and the read stays bounded on every platform. A project with more evidence exports again by a later format version; that is not in scope now.
4. Summary text: units whose current view changed and why, units kept as history only with reason and the re-record command. The summary calls a continuation "what the file states", never proven history.
5. Command names (proposed `make-docs work evidence export` and `import`; MCP twins) are confirmed by PRD 39.
6. Diagnostic precedence note MA-5: in T42 an `evidence-id-conflict` on the child events may come before `checkpoint-id-conflict`. Both refuse atomically. The test accepts either code and checks that nothing changed.

Acceptance (planned): T9, T22 to T24, T28 to T32, T34, T36 to T49.

### Performance Characterization Budget

Candidate: event table growth and history reads (`characterize-now`, `characterization-baseline`). This plan owns the inquiry. The P8 phase file allocates the next free `PERF-###` (currently `PERF-008`) with the profile template before any run. Finite budget declared here:

- at most 2 characterization passes on one synthetic project with stepped event counts;
- at most 2 materially distinct correction attempts;
- at most 1 review cycle;
- at most 4 hours of elapsed investigation and local compute only, with no external spend;
- stop at budget end or when an attempt does not change the verdict.

The result is a baseline with stated uncertainty. It decides only whether the history page size (50) and the indexes of [03](03-store-schema-10-migration.md#exhaustive-inventory) are enough. It is not a product target. Promotion needs PRD 38 maintenance and owner approval.
