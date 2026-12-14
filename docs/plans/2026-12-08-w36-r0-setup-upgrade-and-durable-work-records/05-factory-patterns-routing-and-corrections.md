# Factory Patterns, Routing, and Corrections (Backlog Phases P9 to P11)

## Purpose

Plan MD-3 from [Portable Factory Patterns and Model Routing](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md). Tables and columns come from P6 only. Product limits stay configurable, and no provider or model is fixed in product code or shipped text.

## P9 Factory Patterns and Transfer

Scope:

1. Operations `factory.pattern.save`, `list`, `show`, `export`, `import`, `remove` (names confirmed by PRD 39), each also an MCP tool in the `factory` profile.
2. `pattern save` builds the manifest from the fixed field list only. It copies no other config field. Every named text is stored by digest, also shipped types (DR-9).
3. Export file `make-docs.factory-pattern-export`, `formatVersion` 1, one revision per file, bounds 256 KiB per text and 4 MiB per file. Export never overwrites a file.
4. Import checks 1 to 8 of the design in order, conflict rules under the transaction, one insert transaction. Strict format: any permission field refuses with `pattern-format-invalid`.
5. Dependency import and export: the closure holds every type, reference, and included pattern text with kind, name, version, and digest; `pattern-dependency-missing`, `-cycle`, `-unsupported`.
6. Plan resolution in `live-plan.ts` takes pinned texts; `pattern-digest-mismatch`, `pattern-missing`, `pattern-needs-newer-make-docs`; the one-line shipped-type version note.
7. Adoption through `factory workflow save --pattern <id>@<revision>` with a field-by-field review and `--review <digest>`. A new pin makes a new plan revision and needs a new test task.
8. Retention: keep revisions named by a kept plan revision, plus the 10 newest per pattern; reviewed removal with the `factory workflow clean` digest pattern.
9. Config: optional `pattern: {id, revision, digest}` in the `factory:` entry (PRD 24).
10. Agentic twins: factory contract Patterns, Saved Records, Resolved Plan sections; `packages/skills/factory-setup/references/save-and-test.md` and `interview.md`.

Acceptance (planned): P1 to P12.

## P10 Model Routing, Observation, and Store Access Causes

Scope:

1. Catalog entries from each bound tool's own listing, written by the agent at setup into `selection_catalog_json`. No shipped list of providers or models.
2. Plan `selection` per role, each part a value or `tool-default`, inside the plan digest. Save-time refusals `model-not-in-catalog`, `effort-not-supported`.
3. Observation on `assignment save`, normalized per part; compare table of the design; `model-mismatch`, `model-unattested`, `effort-unattested`; known losses in the machine binding.
4. Store access `cause` values `write-permission-denied`, `lock-held`, `owner-uncertain`, `unsafe-path` in `database.ts` errors, with the next steps of the design. No lock is ever deleted.
5. Nested-home orientation line on factory and work results.
6. Agentic twins: factory contract Capability Catalog and Assignments; `packages/skills/factory-setup/references/find-and-read.md` and `wire-and-prove.md`; `packages/skills/factory/references/run-loop.md`.

Acceptance (planned): MD-3 R1 to R9, D1 to D4.

## P11 Correction Subjects, Final Escalation, and Launch Boundary

Scope:

1. Subjects rooted in MD-4 finding IDs: minted once, found later through `factory_correction_subject_findings` with `resolve`, never recomputed.
2. Correction moves name findings (`--findings`), spend one round per named subject in the assignment transaction, refuse `correction-subject-required`, `round-limit-reached`, `repeated-failure`, `subject-terminal`; `--continues` and supersede links carry the count; joined subjects sum rounds.
3. Reset only by a `once` `reset-correction-rounds` grant with `--reset-subject`; `reset-subject-required`.
4. Final escalation: portable `{enabled, selection}`; local `final-escalation` grant that names its selection; `grant-out-of-scope`; `assignment start --attempt final-escalation --findings`.
5. Launch boundary steps 1 to 5: observe outside the lock, reserve, mark `launching`, launch outside any transaction, record. Spend policy: proven not-started releases the final allowance and the `once` grant use in the same transaction as the not-started record; started or unknown stays consumed; a reset use is never released.
6. Resume: launch only from `reserved` after the mark; `launching` with no handle is checked by correlation. MA-3: "absent" in L6 means proven absent. A missing correlation alone is not proof; without proof the assignment stays `unknown` and the allowance stays consumed.
7. Request IDs on every composite write; `request-id-conflict`. Every P11 composite write runs in the P6 composite-write runner.
8. The `final-escalation` grant writer: the existing grant-only save (`factory.workflow.save` with `grants.add`, `packages/cli/src/operations/factory/operations.ts`) requires `permittedSelection` when the action is `final-escalation` and stores it in `factory_grants.permitted_selection_json`. A pattern import never writes a grant or any permission field (P9 refuses them), so a destination always uses its own grant.
9. The owner's yes as one composite write (review 1 finding F3; [MD-3 Final Escalation](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#final-escalation)). P11 owns this operation and its acceptance. It changes the grant-only save; it adds no new command and no second CLI call. Names are confirmed by PRD 39.
   - Input: the grant-only save with `requestId`, one `grants.add` item for `final-escalation` (scope, expiry, `grantedBy`, `permittedSelection`), and an optional `ownerAnswer` (scope ID, the subject, rounds used, and selection as the subject line, the pick, the reason, the work, and the `source` of the owner's words).
   - Data flow: the foreman asks once. On a yes, it reads the applicable scopes with the read-only check (steps 1, 2, 4, and 5). When one governing scope is effectively `active`, it sends `ownerAnswer` naming it; otherwise it sends none. Inside the runner, after the receipt lookup: the grant checks; then the P12 `checkDecisionEntry` with basis `owner` (steps 1 and 4); then the grant insert; then the P12 `appendDecisionEntry`; then the receipt with result `{grantIds, entryId, number}` in that order; then commit.
   - Request digest: canonical JSON of the grant fields and the `ownerAnswer` fields, without the request ID, times, or the session reference.
   - Replay: the same request ID and digest returns the stored grant ID and `DL-n` marked `already-recorded` and writes nothing. A fault at any point saves neither the grant nor the entry.
   - Entry refusal: when `checkDecisionEntry` refuses (for example `scope-target-mismatch`), nothing is saved. This is a capture refusal for an authorized choice: the foreman saves the grant alone with a new request ID, keeps the answer in the conversation and the end report, and says once that durable capture of the answer was unavailable. It never asks the owner again.
   - An existing explicit owner instruction that covers the exact attempt is saved once by the same operation as a `run` or `standing` grant (with `ownerAnswer` when a scope applies) and is then used without a new question (MD-3 C6, MD-5 A5).
   - MD-5 "With a grant" (a grant use and an entry in one request) holds by construction: any operation that combines them calls the same runner and the same two P12 functions. In W36, the final-attempt start (`assignment start --attempt final-escalation`) writes the use, the allowance, and the reservation as MD-3 lists them, and writes no decision entry.
10. Agentic twins: factory contract Correction Rounds and Limits, Grants and Escalation, Assignments; run loop "More Rounds After the Limit"; `packages/skills/factory/references/messages.md` and `working-rules.md`.

Dependencies: P6 (tables and the runner), P7 (MD-4 findings as subject roots), P10 (selection catalog and observation), and P12 (`checkDecisionEntry` and `appendDecisionEntry`). P12 does not depend on P11, so there is no cycle.

Acceptance (planned): C1 to C14, L1 to L8, D5 in P15. MD-3 C7 runs in two forms: without a scope (grant only) and with an active scope (W36-I5 to W36-I7 of [08](08-validation-traceability.md#plan-integration-cases): grant and owner answer together, replay, fault rollback, `request-id-conflict`, entry refusal, and a saved prior authorization).

## Product Defaults Versus Engagement Settings

The product default round limit stays 3, settable per plan. Final escalation is off unless a plan sets it and a local grant permits it. This engagement's 3 normal attempts plus one Fable 5.2 or Astra 6.2 final attempt are engagement instructions only; they map to a plan limit and one owner grant and never become shipped defaults.
