# Decision Authority and Operating Modes (Backlog Phases P12 and P13)

## Purpose

Plan MD-5 and MD-8 from [Scoped Decision Authority and Decision Log](../../designs/2026-12-08-scoped-decision-authority-and-log.md) and [Check-In and Decision-Log Operating Modes](../../designs/2026-12-08-check-in-and-decision-log-modes.md). New PRD 54 owns both (PD-3). MD-8 adds no table.

## P12 Decision Scopes and Decision Log

Scope:

1. Operations `decision.scope.start`, `show`, `change`, `end`, `revoke`; `decision.log.add`, `list`; `decision.overrule` (names confirmed by PRD 39), each with an MCP tool. Every write takes `--request-id`; every write except `scope start` takes the expected scope version.
2. Stored and effective status, the state table, `scope-end-missing`, `scope-exists`; an end condition reaches the stored status only through `scope end`. The `scope-exists` check and the canonical `target_key` are exactly those of [Scope start uniqueness](03-store-schema-10-migration.md#scope-start-uniqueness-review-1-finding-f1). One read-only function computes the effective status by the rule of [Permanent scope end](03-store-schema-10-migration.md#permanent-scope-end-review-2-finding-r2-f1), and every read, refusal, and write calls it. It never writes. A scope that was effectively ended stays ended after its target reopens.
3. Target containment per kind after `resolve` and path normalization; the Store adds runs of open assignments.
4. Applicability check steps 1 to 6 under the write transaction after the receipt lookup; governing set recomputed under the transaction; intersection for incomparable scopes; stops add up.
5. MA-4: the rule "every write names one scope from the governing set" applies to basis `scope-delegation`. Basis `existing-authority` runs steps 1, 2, and 4, and basis `owner` runs steps 1 and 4, as the basis table says.
6. Overrule effects; `rework-needed` opens MD-4 finding `overrule-<entry-id>` per `--affects` unit in the same transaction; `already-overruled`.
7. Entry numbers from `next_number` in the entry transaction; entry IDs from scope and request ID.
8. Project delete, backup lists, and catalog include the three decision tables (from P6).
9. Transaction-participating primitives for other phases (review 1 finding F3). P12 exports two functions that run inside a caller's open transaction from the P6 composite-write runner and never open, commit, or roll back a transaction themselves: `checkDecisionEntry(tx, request)` runs the applicability check for the entry's basis (steps 1 to 6, steps 1, 2, and 4, or steps 1 and 4) against current state; `appendDecisionEntry(tx, entry)` takes the number from `next_number`, derives the entry ID from the scope ID and the caller's request ID, inserts the entry, and returns `{entryId, number}`. The P12 commands use the same two functions. P11 is their first other caller (see [P11 item 9](05-factory-patterns-routing-and-corrections.md#p11-correction-subjects-final-escalation-and-launch-boundary)). P12 does not depend on P11.
10. Agentic twins upstream, then dogfood: new reference `packages/docs/template/.make-docs/system/references/decision-authority.md` (proposed name); `packages/skills/preflight/SKILL.md` and `references/store.md`; factory `working-rules.md` and `messages.md`; factory contract Escalation (the floor list does not change). The CLI-free path is in the same reference.
11. The close hook of [Permanent scope end](03-store-schema-10-migration.md#permanent-scope-end-review-2-finding-r2-f1) (review 2 finding R2-F1). P12 owns `recordScopeEndConditions(tx, closingUnit)` in the Store decision module and its one call inside `putWorkUnit` (`packages/cli/src/store/work-store.ts:440`) on the transition to `closed`. P12 is the only W36 phase that edits `putWorkUnit`; P7 writes aliases in its own functions. A later need to edit `putWorkUnit` goes through an in-place backlog edit that names both phases. The `scope start` transaction writes the same row when the target is closed at start. The hook adds one indexed read to each unit close and no write when no stored `active` `coordinate` scope matches.

Dependencies: P6 (tables, including `decision_scope_end_conditions`, and the composite-write runner) and P7 (MD-4 findings for `rework-needed`, and the alias `resolve` that the start check and the close hook use). Later consumers: P11 (the final-attempt grant with an owner answer) and P13.

Acceptance (planned): A1 to A32 (A10 is an agent scenario without the CLI; A12 runs in P15). Plan integration cases W36-I1 to W36-I4 and W36-I11 to W36-I12 of [08](08-validation-traceability.md#plan-integration-cases). They include the review 1 case (a `named-work` scope whose `expires-at` has passed is still stored `active`; a new `scope start` on the same exact target, with the paths spelled differently, succeeds; the old row is byte-equal before and after; no `scope-end` entry is written for it; it is never applicable again) and the review 2 cases (close and reopen with no successor and no read while closed; a scope started on a closed target; close refusal, fault, alias, and second-close forms).

## P13 Operating Modes

Scope:

1. `mode` on the scope (from P12); selection precedence levels 1 to 4; check-in fallback only with no current instruction and no readable applicable scope.
2. Optional `interaction:` block in `.make-docs/config.yaml` (key name confirmed by PRD 24): `question_style` and `stop_categories` with `mandatory` or `advisory`. No `default_mode` key. Invalid config names the field. No category is on by default.
3. `make-docs project checkpoint` adds one line when a scope is applicable; the resume read writes nothing.
4. End report shape: results first, then "Needs your decision", "Done, reversible", then convenience picks with redo cost.
5. Agentic twins upstream, then dogfood: new reference `packages/docs/template/.make-docs/system/references/operating-modes.md` (proposed name); `human-experience.md` points to the question style; preflight reads it; factory `messages.md` and `working-rules.md`. Whether one router line points to the modes reference is decided in P13 under the rule that routers do not infer unavailable policy; the default is no new router line.
6. The names are `check-in` and `decision-log` only (OD-1). "loop-in" is ordinary words.

Acceptance (planned): M1 to M25, run as agent scenarios with the CLI and without it (EB8).
