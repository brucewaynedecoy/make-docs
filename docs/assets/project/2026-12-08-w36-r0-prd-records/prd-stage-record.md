---
title: "W36 R0 PRD Stage Record"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# W36 R0 PRD Stage Record

This record keeps how the current PRD set was updated from the seven accepted W36 designs and the [W36 R0 plan](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md): the approval state, the requirement map, the choices and their reasons, the two applied review handoffs, the checks, the limits, and the changed files. It is non-authoritative project material. The PRDs own the product contract; the plan owns sequencing; the designs own decisions. Temporary inputs are named as `<temp-dir>/...`.

Author: design sub-agent, Claude Opus 5.5, PRD authoring attempt 1 of at most 3, under the root orchestrator; correction attempt 2 of 3 after PRD review 1 (see [Review 1 Resolution Map](#review-1-resolution-map)). No child agent. Date: 2026-12-08. Branch `fix/upgrade-codex-factory-compatibility`, base `4aabf926`.

## Approval State

| Item | State | Source |
| --- | --- | --- |
| Stage 1 proposal and formal documentation stage | Approved by the owner on 2026-12-08 for formal lifecycle documents only | [Plan decision record](../2026-12-08-w36-r0-plan-records/plan-decision-record.md#approval-state) |
| Plan | Plan review 3 READY (`<temp-dir>/w36-plan-review3-sol-<id>/review.md`) | Same record |
| Ownership amendment integration | Integration review READY with two nonblocking P3 handoffs (`<temp-dir>/w36-ownership-integration-review-sol-<id>/review.md`) | [Integration record](../2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md) |
| Owner scope split (PD-27) | Approved 2026-12-08: the recovery cleanup redesign is deferred, not fixed, outside W36 (board item MD-9) | Same record |
| This PRD stage | Authorized under the documentation approval. No code, test, shipped template, Skill, config, version, release digest, staging, commit, or push | Orchestrator instruction |
| Implementation | Not approved. Needs the second owner approval | Stage 1 gates |

No access to the reported project or its subprojects occurred. No board write, Store write, or checkpoint ran. The incidental `W35 R0 P5 T10` checkbox edit in `docs/work/` stays as it was.

## Lifecycle Position

Default arc: design, plan, PRD, work backlog. This is the PRD step. No departure: the backlog is not written here, and no formal next-stage backlog was started.

## PRD Decisions

The plan's [PRD Change Obligations](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#prd-change-obligations) table is the authoritative scope. Every row has one outcome below.

| PRD | Plan obligation | Outcome | New or changed IDs |
| --- | --- | --- | --- |
| 00 | modify | Done: row 54, focus of 14, 18, 28, 38, 52, 53, related links, intro paragraph naming current owners only, reading order | Navigation |
| 01 | modify | Done: four capabilities, one limitation | Navigation |
| 02 | keep | No change | — |
| 03 | modify | Done: D-082 to D-095; D-083, R-UPGRADE-CLASS-13, and R-TEST-17 link D-041 | D-082 to D-095 |
| 04 | modify | Done: `Correction round` updated; 20 terms added | Glossary |
| 05 | modify (was keep) | Done | R-INSTALL-PLAN-1 to 6 |
| 06 | modify | Done | R-TWIN-RESOURCE-1 to 6 |
| 07 | modify | Done; `Public command model` notes the `decision` group | R-SETUP-CLI-27 to 37, R-CLI-SETUP-7 |
| 08 | keep | No change | — |
| 09 | modify | Done | R-RELEASE-TWIN-1 |
| 10 | modify | Done; one Validation Matrix row | R-RELEASE-GUARD-1 to 6 |
| 14 | modify | Done | R-GATE-SCOPE-1 |
| 15 | modify | Done | R-ROUTER-KEEP-1 to 4 |
| 16 | keep | No change | — |
| 17 | modify | Done | R-RESOURCE-STATE-4 to 6 |
| 18 | modify | Done; classification priority item 3 gains one sentence | R-UPGRADE-CLASS-1 to 13 |
| 21, 22 | keep | No change | — |
| 23 | keep now; MA-6 conditional | No change: MA-6 is not applied in this stage, so no rule changed | — |
| 24 | modify | Done; the key name `interaction` is confirmed | R-CONFIG-WORK-5, R-CONFIG-INTERACTION-1 |
| 25 | modify | Done | R-MCP-PROFILE-13 to 18 |
| 28 | modify | Done; R-HARNESS-7 gains `update` | R-MCP-KEY-1 to 6, R-CODEX-ENTRY-1 to 7 |
| 30, 34 to 36 | keep | No change | — |
| 38 | modify | Done; the `work_evidence` R-MIN-2 row changed; nine new R-MIN-2 rows | R-DB-8, R-STORE-7, R-MAINT-8, R-XFER-10 to 12, R-LIFE-8, R-HARNESS-STATE-10, 11, R-TEST-17 |
| 39 | modify | Done; R-TOP-1 and R-SETUP-12 changed | R-NAME-7, R-SETUP-26 to 28, R-STATE-10, R-CHECKPOINT-CMD-6, R-MIG-8, R-TEST-18 |
| 45 to 47 | keep | No change | — |
| 48 | keep (link-only) | No body change: PRD 38 R-MAINT-8 links PRD 48 and states that the characterization is plan-owned | — |
| 49 | keep (link-only) | No body change: PRD 54 Scope and Integrations link PRD 49 and the index lists 49 as related to 54 | — |
| 50, 51 | keep | No change | — |
| 52 | modify | Done; Operations table gains five rows | R-WORK-EVIDENCE-1 to 10, R-WORK-CHECKPOINT-17 |
| 53 | modify | Done; R-FACTORY-19, R-FACTORY-41, and R-FACTORY-62 changed | R-FACTORY-76 to 89 |
| 54 | create | Done: one capability PRD | R-DECISION-1 to 18, R-OPMODE-1 to 9 |

Every changed PRD except the index (00) and the register (03), which use their own navigation and item contracts, has a dated `2026-12-08 — W36 R0` requirement-history entry: one each, two in PRD 18, and three in PRD 38. New PRD 54 has none. The coordinate appears only in history entries and source links, never in a filename, title, or kind. Every "Previous contract" copies the current normative text or says "not specified"; no implementation defect is written as a previous product contract.

## Requirement Map

Design decisions and plan phases to current PRD requirements. Case IDs keep their design prefixes; the case-to-phase map stays in [plan 08](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md).

| Design and sections | Plan phase | PRD requirements |
| --- | --- | --- |
| MD-1/2 D2 key lifecycle, D2.2 plan state, D2.3 authority | P1 | 28 R-MCP-KEY-1 to 3, 6; 38 R-HARNESS-STATE-10; 07 R-SETUP-CLI-27; 39 R-MIG-8, R-SETUP-12 |
| MD-1/2 D3 Codex ownership and span writes, D4.1 and D4.2 messages and states | P2 | 28 R-CODEX-ENTRY-1 to 4, 6; 07 R-SETUP-CLI-27 |
| MD-1/2 D4.3 JSON harnesses, D6 manual-offer gate | P1 | 28 R-MCP-KEY-4, 5 |
| MD-1/2 D4.4 replace input | P2 | 07 R-SETUP-CLI-28; 39 R-SETUP-26; 25 R-MCP-PROFILE-16 |
| MD-1/2 D5 legacy receipts (MA-1, MA-2) | P2 | 28 R-CODEX-ENTRY-5; 38 R-HARNESS-STATE-11 |
| MD-1/2 D7 checkout wording and invocation | P3 | 07 R-SETUP-CLI-29 |
| MD-1/2 D8 twins | P1, P2 | 28 R-CODEX-ENTRY-7; 06 R-TWIN-RESOURCE-1 |
| MD-7 D1 and D2 classifier and Step 0 to Step 4 | P4 | 18 R-UPGRADE-CLASS-1 to 3; 15 R-ROUTER-KEEP-1, 3 |
| MD-7 D3 guarded and unguarded operations, D3.1 repair path | P4 | 18 R-UPGRADE-CLASS-4, 5; 07 R-SETUP-CLI-33, R-CLI-SETUP-7 |
| MD-7 D3.2 ownership items and dispositions | P4 | 18 R-UPGRADE-CLASS-6, 7; 07 R-SETUP-CLI-34; 05 R-INSTALL-PLAN-1; 15 R-ROUTER-KEEP-2; 39 R-SETUP-27; 25 R-MCP-PROFILE-16 |
| MD-7 D3.3 record outcomes and RC1 to RC5 | P4 | 05 R-INSTALL-PLAN-2 to 5 |
| MD-7 D3.4 ledger defect and recovery admission (accepted subset) | P4 | 18 R-UPGRADE-CLASS-8; 38 R-XFER-11, 12; 07 R-SETUP-CLI-36; 25 R-MCP-PROFILE-17; 39 R-STATE-10 |
| MD-7 D3.4 "Deferred, by name" | Outside W36 (MD-9) | 18 R-UPGRADE-CLASS-11 (stated limit); 38 R-XFER-11 (stated limit); 03 D-095 |
| MD-7 D4 refusal shape and version wording | P4 | 18 R-UPGRADE-CLASS-9; 07 R-SETUP-CLI-30 |
| MD-7 D5 recovery command, recorded-method fallback, resource selection R1 to R5 | P4 | 07 R-SETUP-CLI-31, 32, 35; 39 R-SETUP-28; 17 R-RESOURCE-STATE-6; 05 R-INSTALL-PLAN-6; 24 Validation |
| MD-7 D6 provenance and reading rule (FV-F2 `unknown` fallback) | P4 | 17 R-RESOURCE-STATE-4, 5 |
| MD-7 D7 twins | P4 | 18 R-UPGRADE-CLASS-12; 15 R-ROUTER-KEEP-4; 06 R-TWIN-RESOURCE-2 |
| MD-7 U42 nested diagnosis; reported case H1 | P4, P14 | 18 R-UPGRADE-CLASS-10, 13; 03 D-089 |
| MD-6 D1 to D6 | P5 | 10 R-RELEASE-GUARD-1 to 6; 09 R-RELEASE-TWIN-1 |
| MD-4 records, identity, retry, digest | P6, P7 | 52 R-WORK-EVIDENCE-1, 2; 38 R-MIN-2 rows, R-DB-8 |
| MD-4 reserved kinds, typed writer, atomic writes | P7 | 52 R-WORK-EVIDENCE-3, 4; 39 R-NAME-7; 25 R-MCP-PROFILE-13 |
| MD-4 findings, projection, readers, ordering | P7 | 52 R-WORK-EVIDENCE-5 to 7 |
| MD-4 export, import admission | P8 | 52 R-WORK-EVIDENCE-8; 38 R-XFER-10 |
| MD-4 migration from schema 9 and joint Store Schema Step | P6 | 38 R-DB-8, R-MAINT-8, R-LIFE-8; 03 D-082, D-085, D-087 |
| MD-4 factory and Skill changes, twins | P7 | 53 R-FACTORY-85; 52 R-WORK-EVIDENCE-10; 06 R-TWIN-RESOURCE-5 |
| MD-3 patterns, using a pattern, transfer | P9 | 53 R-FACTORY-76 to 78; 24 R-CONFIG-WORK-5; 38 R-MIN-2 pattern row; 39 R-NAME-7; 25 R-MCP-PROFILE-14 |
| MD-3 model routing and observation | P10 | 53 R-FACTORY-79 |
| MD-3 correction subjects and legacy migration | P11, P6 | 53 R-FACTORY-41, 80, 81; 38 R-MIN-2 subject row; 03 D-088 |
| MD-3 final escalation, owner answer composite write | P11 | 53 R-FACTORY-82, 83; 54 R-DECISION-15 |
| MD-3 launch boundary (MA-3) | P11 | 53 R-FACTORY-84 |
| MD-3 orientation and Store access causes | P10 | 53 R-FACTORY-86; 38 R-STORE-7 |
| MD-3 unchanged on purpose, twins, product versus engagement settings | P9 to P11 | 53 R-FACTORY-87, 88; 06 R-TWIN-RESOURCE-4 |
| MD-5 scope, states, containment, applicability, overlap, recovery | P12 | 54 R-DECISION-1 to 9 |
| MD-5 decision log, basis (MA-4), precedence, overrules, atomic writes | P12 | 54 R-DECISION-10 to 16; 14 R-GATE-SCOPE-1 |
| MD-5 permanent end (PD-21, PD-24) | P6, P12 | 54 R-DECISION-3, 4; 52 R-WORK-EVIDENCE-9; 38 R-MIN-2 end-condition row |
| MD-5 commands, twins, CLI-free path | P12 | 39 R-NAME-7; 25 R-MCP-PROFILE-15; 54 R-DECISION-18; 06 R-TWIN-RESOURCE-3 |
| MD-8 modes, stops, configuration, selection, start and resume, end report | P13 | 54 R-OPMODE-1 to 8; 24 R-CONFIG-INTERACTION-1; 52 R-WORK-CHECKPOINT-17; 39 R-CHECKPOINT-CMD-6 |
| Human Experience promises of the plan map | P14, P15 | 28 R-MCP-KEY-6; 07 R-SETUP-CLI-37; 52 R-WORK-EVIDENCE-2 to 8; 53 R-FACTORY-89; 54 R-DECISION-17, R-OPMODE-9; 10 R-RELEASE-GUARD-1 to 5; 38 R-STORE-7 |
| Acceptance and proof (planned only) | P14, P15 | 18 R-UPGRADE-CLASS-13; 28 Acceptance Criteria; 38 R-TEST-17; 39 R-TEST-18; 25 R-MCP-PROFILE-18; 10 R-RELEASE-GUARD-6; 54 Rebuild Notes |

Case coverage is unchanged: 253 design cases plus 13 plan integration cases, 266 mapped, none run. U32 (g) and (g2) stay deferred reference IDs; U32 and U34 count only for their in-scope parts.

## Choices, Reasons, and Tradeoffs

| ID | Choice | Alternatives | Reason | Tradeoff |
| --- | --- | --- | --- | --- |
| PS-1 | New unique requirement ID families for new subjects (R-DECISION, R-OPMODE, R-UPGRADE-CLASS, R-MCP-KEY, R-CODEX-ENTRY, R-WORK-EVIDENCE, R-INSTALL-PLAN, R-RELEASE-GUARD, R-RELEASE-TWIN, R-GATE-SCOPE, R-TWIN-RESOURCE, R-CONFIG-INTERACTION, R-ROUTER-KEEP); existing families extended where a PRD already owns the family (PRD 38, 39, 07, 17, 24, 25, 52, 53) | Extend only existing families; one W36 family | A new family names its subject and cannot collide; `R-MODE` is already used by retired PRD 34, so modes use `R-OPMODE`. PRD 39 uses R-TEST-18 so it does not collide with PRD 38's new R-TEST-17 | More families in the index of IDs |
| PS-2 | Recovery admission and status are owned by PRD 38 (R-XFER-11, R-XFER-12); PRD 18 points to them | Write the admission in PRD 18 too | One owner avoids two competing texts; PRD 38 already owns recovery, R-DB-3, and the R-XFER family | PRD 18 readers follow one link |
| PS-3 | Record outcomes and RC1 to RC5 live in PRD 05; PRD 18 owns ownership states and the record repair bar | Put all of D3.3 in PRD 18 | PRD 07 delegates the planner and apply contract to PRD 05, as the plan obligation row says | Two PRDs share one subject by a clear split |
| PS-4 | The proposed command names are confirmed in PRD 39 R-NAME-7, including a new `decision` group; R-TOP-1 says it becomes the twelfth group when its operations are admitted | Nest decision commands under `work` or `factory` | The accepted MD-5 design proposes `make-docs decision ...` and asks PRD 39 to confirm. Decisions are one capability that works inside and outside the factory, so R-NAME-1 gives it its own group. The current eleven-group statement stays true until admission | One more top-level group; flagged for the PRD review |
| PS-5 | `interaction` is confirmed as the config key; `pattern` is the workflow pin key | Other names | The designs proposed them; PRD 24 confirms as the plan asked | None |
| PS-6 | Decision tools join the `workflow` and `all` MCP profiles | Also `factory` | The `workflow` profile owns lifecycle and work evidence; the factory reaches the owner-answer entry through `factory_workflow_save`. No design names a profile | A factory-only connection does not list decision tools |
| PS-7 | The new-PRD capability `54-decision-authority-and-operating-modes.md` uses the subsystem template headings | Overview or reference template | It owns behavior and contracts like PRDs 52 and 53 | None |
| PS-8 | Target requirements say plainly that nothing is implemented at base `4aabf926` (PRD 54 Rebuild Notes, PRD 01 limitation, index intro, section preambles) | Write them as current behavior | The PRD stage must not claim implementation | Readers see a target marker in several places |
| PS-9 | Plan maintenance actions: MA-1, MA-2 (PRD 28, 38), MA-3 (PRD 53 R-FACTORY-84), MA-4 (PRD 54 R-DECISION-11), MA-7 (PRD 38 R-LIFE-8, D-087) carry their controlling reading into PRD text. MA-5 (P8 test), MA-6 (template, validator), and MA-8 (case prefixes) are plan and backlog actions with no PRD text | Apply the optional design wording fixes for MA-1 to MA-4 now | The PRD text carries each reading. The accepted design bytes stay what their reviews read; only the two review handoffs below change design or plan bytes | Design readers still consult the plan for MA-1 to MA-4 |
| PS-10 | PRDs 48 and 49 stay unchanged: their link-only rows are met by links from PRD 38, PRD 54, and the index | Add a pointer line inside 48 and 49 | The plan rows say "keep (link-only)"; current authority in 48 and 49 is sufficient | A reader of 49 does not see 54 from inside 49 |
| PS-11 | PRD 23 stays unchanged | Edit Handoff Metadata now | Its change is conditional on MA-6 changing the rule, which is a later implementation task | DR-26 remains a maintenance action |

## Review Handoffs Applied

The passing integration review asked for two bounded P3 changes during this stage. Both are applied exactly; no trust, hash, state, storage, command, or case ID changed, and no cleanup redesign was started.

| Handoff | Change | Files and places |
| --- | --- | --- |
| 1. Neutral wording when chronology is unknown | An unknown source version now reads "instructions that differ from this version"; the running version reads "Make Docs is running <version>."; "older" or "was upgraded" appears only when evidence establishes the order. The D6 reading rule is stated as the router rule, and the legacy resource `providerVersion` rule stays independent. The U1 note says the fixture evidence may describe its known 2.1.0 to 2.1.1 sequence while the classifier returns `unknown` | [MD-7 design](../../../designs/2026-12-08-upgrade-compatibility-classification.md): Human Experience promise, D4 example and its note, D4 "Version wording", D6 "Reading rule" (three bullets), D6 cost, D7 agentic rule, U1, U1 note, U26, U27, Consequences, DL-15. Mirrored summaries: plan 00 PRD 07 obligation row, PD-28 in the plan decision record, and two rows of the integration record. PRD text uses the same wording (PRD 07 R-SETUP-CLI-30, PRD 15 R-ROUTER-KEEP-4, PRD 18 R-UPGRADE-CLASS-12) |
| 2. U39 (r) boundary | The plan 08 row reads "MD7-U39 \| P4 \| EB1, EB2; variant (r): EB1 only (it needs fixture builds with different package versions)" | [Plan 08](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md) |

## Review 1 Resolution Map

PRD review 1 (`<temp-dir>/w36-prd-review1-sol-<id>/review.md`) found the PRD set not ready for the backlog, with four P2 conflicts between an old normative clause and a new W36 requirement, and one P3 precision handoff. Correction attempt 2 rewrote each old clause in place and narrowed it to the accepted contract. It added no exception paragraph beside an old rule, changed no requirement ID, and added no new requirement. The old text of every changed clause is kept in the existing `2026-12-08 — W36 R0` history entry of its PRD.

| Finding | Accepted contract | Sections and IDs changed | Resolution | Validation |
| --- | --- | --- | --- | --- |
| F1 (P2) keep policy published project ownership | MD-7 D3.3 rows 3 to 5 and 7, RC3 and RC4, as carried by PRD 05 R-INSTALL-PLAN-2 and R-INSTALL-PLAN-3 | PRD 05 `Component and Capability Map` conflict item, `Managed-File Conflict Planning` disposition list and keep item, `Rebuild Notes` selected-file policy; PRD 15 `Initialization and Adoption Safety` (adoption item and kept-router item), `Managed-Block Conflict Resolution` disposition list and keep paragraph; mirrors with the same mismatch: PRD 07 `Conflict Review Contract` (two items), PRD 18 `Ordered Migration` disposition item, PRD 39 R-SETUP-23 | The disposition is now "keep", and PRD 05 R-INSTALL-PLAN-2 is named as the one owner of its record outcome. The `--adopt` keep makes a path project-owned only within the row 4 limit (RC4); a path with untrusted earlier records is an ownership item. `--conflicts keep` outside adoption carries the earlier pair (row 5): the path stays protected, is not counted as resolved, and is not project-owned. A fully proved project-owned path keeps its records (row 3); an untracked kept path gets no record (row 7). Block and outside-text preservation, path safety, and per-path authority are unchanged | Old and new clauses read together give one answer; history entries in PRDs 05, 07, 15, 18, and 39 quote the replaced text. The PRD 15 entry quotes the old adoption bullet of `Initialization and Adoption Safety` since the backlog stage (final PRD review nonblocking handoff; see the [W36 R0 backlog stage record](../2026-12-08-w36-r0-backlog-records/backlog-stage-record.md#prd-15-history-handoff)) |
| F2 (P2) config refused the pattern pin digest | MD-3 Using a Pattern; PRD 24 R-CONFIG-WORK-5 | PRD 24 R-CONFIG-WORK-3 | One named exception: the `digest` field of a workflow's `pattern` pin holds a definition manifest digest. A digest anywhere else is still refused. Grants, bindings, machine data, receipts, claims, locks, proofs, and secrets stay refused | R-CONFIG-WORK-3 and R-CONFIG-WORK-5 agree; PRD 24 history quotes the former blanket rule |
| F3 (P2) factory record ban excluded pattern texts | MD-3 Patterns (fixed manifest, texts by digest, strict import, bounds) | PRD 53 R-FACTORY-26, R-FACTORY-76 | R-FACTORY-26 keeps its ban and names one bounded exception: the definition texts of a pattern revision, held by digest in the pattern text records and the export file, at most 256 KiB each, entered only by `pattern save` or the strict import, and never changed. The exception admits no credential, key, environment value, run-time worker prompt or brief, transcript, grant, binding, proof, test result, or other runtime payload, and reaches no other record. The one-line rule stays for every other field; the credential and environment check runs on every field and text. R-FACTORY-76 points to the exception | R-FACTORY-26, R-FACTORY-76, R-FACTORY-78, and the PRD 38 R-MIN-2 pattern row agree; PRD 53 history quotes the former rule. R-FACTORY-68 is unchanged: a factory URI read still shows no file contents or prompt |
| F4 (P2) queue-wide profile and version rules reached evidence operations | PRD 25 R-MCP-PROFILE-13; PRD 52 R-WORK-EVIDENCE-2, 4, and 8; the source profile lists at base (queue tools `backlog` and `workflow`, evidence tools `workflow`) | PRD 52 R-WORK-QUEUE-12, R-WORK-QUEUE-13 | R-WORK-QUEUE-12 keeps one shared core for every operation in the table, keeps the nine `work.queue.*` tools and the checkpoint in `backlog` and `workflow`, and places the five evidence tools in `workflow` and `all`, owned by PRD 25. R-WORK-QUEUE-13 keeps write permission and typed Store outcomes for every write, keeps `expectedVersion` for every `work.queue.*` write, and names the two writes without one: the checkpoint (unchanged) and the evidence writes, whose safety is the event ID, the checkpoint receipt, and whole-file admission. No evidence version is invented, and no permission layer is added | One MCP inventory follows from PRDs 25 and 52; PRD 39 R-RUN-4 already names only queue and factory operations and is unchanged |
| H1 (P3) digest recipe precision | MD-4 Digest and plan 04 P7 item 3 | None in this attempt | Kept as a handoff, as the review classed it nonblocking: before the P7 implementation, the PRD 52 R-WORK-EVIDENCE-2 and R-WORK-EVIDENCE-4 owner and PRD 38 R-XFER-10 carry or delegate the accepted recipe (SHA-256 over canonical UTF-8 JSON of `{kind,payload}`; the checkpoint digest over ordered `{components}`; the first-write subject compared through aliases separately; the accepted child-ID derivation). No hashing redesign | Not applicable |

### Correction Choices

| ID | Choice | Alternatives | Reason | Tradeoff |
| --- | --- | --- | --- | --- |
| PC-1 | Rewrite each old clause in place and keep its old words only in history | Add an exception paragraph after the old clause | The review and the orchestrator asked for one normative answer; an added exception beside an unchanged rule leaves two | History entries grow |
| PC-2 | Fix the same keep mismatch in PRDs 07, 18, and 39 | Fix only PRDs 05 and 15 | The review asked to check mirror clauses; each of those three stated the old "preserve as project-owned" or "maps to project-owned" outcome | Three more PRDs change, each by one sentence or phrase |
| PC-3 | F4 places evidence tools by naming them, and does not move any tool | Add evidence tools to `backlog` | PRD 25 R-MCP-PROFILE-13 and the source at base put them in `workflow` only; the review asked not to change profiles | A `backlog`-only connection does not list evidence tools, as today |
| PC-4 | H1 stays a handoff | Add the recipe now | The orchestrator scoped this attempt to the four P2 findings; the review marked H1 nonblocking and already decided by MD-4 | The backlog must carry H1 |

## Deferred and Not Done

- The recovery cleanup guarantee after admission and its Windows session cleanup (MD-7 D3.4 "Deferred, by name", FV-F1): not fixed, outside W36, tracked as MD-9; stated as limits in PRD 38 R-XFER-11 and PRD 18 R-UPGRADE-CLASS-11, and as D-095. The existing PRD 38 duties, including R-DB-3, are unchanged and not weakened.
- Shipped template, reference, router, and Skill changes: named as targets in PRD 06 R-TWIN-RESOURCE-1 to 6; left to the backlog after the second approval.
- The W36 backlog under `docs/work/`: not written; it follows an independent PRD review.
- MA-5, MA-6, MA-8: plan and backlog actions.

## Checks Run

Document checks only, on 2026-12-08. They prove document shape, not runtime behavior. Outputs are in `<temp-dir>/w36prd/val/`.

| Check | Result |
| --- | --- |
| `make-docs check prd --target-root . --json` | `passed`, 0 diagnostics, 781 Markdown files scanned |
| `make-docs project paths validate --scope content` on the 33 changed or new files (this record checked separately) | 0 findings, valid |
| `make-docs project markdown validate` on the same files | 109 findings in 11 files before one fix. Two touched lines of PRD 18: one heading-spacing finding from the insert, fixed by a blank line; one list-continuation finding on an existing wrapped list item whose sentence was extended, kept as the existing structure. The other findings are on unchanged lines (pre-existing). PRD 54 has none |
| Generated metadata validator (`validateGeneratedDocumentMetadata`) on the same files, the MD-7 design with `humanExperienceMode: required` | 0 findings on every PRD, including PRD 54, on every plan file, and on the design. `invalid-kind` for `kind: reference` on the two plan records (and this record): the validator does not support that kind; not claimed as a pass |
| New requirement IDs | 143 new IDs, each defined exactly once, and every reference to a new ID resolves. Pre-existing duplicate IDs across PRD 38 and 39 (such as R-TEST-1 and R-CHECKOUT-1) are unchanged |
| Relative links and anchors on the same files | 2,363 links; 37 broken, all pre-existing (links in PRD 03 to retired PRDs 20, 43, and 44, and one PRD 17 anchor to D-029); none added |
| Case coverage of plan 08 | 253 design cases, 0 missing; 13 integration cases |
| Trailing whitespace; `git diff --check` | None; pass |
| `make-docs check performance-evidence` | Not run again: no profile changed. Prior saved result: 129 existing diagnostics, none in W36 files; not a repository pass |

`make-docs project checkpoint` was not run: no file under `docs/work/` changed in this stage.

Correction attempt 2 checks are in [Correction 2 Checks](#correction-2-checks).

## Correction 2 Checks

Document checks only, on 2026-12-08, after the correction 2 edits. Outputs are in `<temp-dir>/`. No feature test ran.

| Check | Result |
| --- | --- |
| `make-docs check prd --target-root . --json` | `passed`, 0 diagnostics |
| `make-docs project paths validate --scope content` on the nine files changed in correction 2 | 9 checked, 0 findings, 0 I/O errors, valid |
| `make-docs project markdown validate` on the same nine files | 42 findings, all in PRDs 15, 18, 24, 39, and 52; compared by path, rule, and text with the review 1 baseline output: 0 added and 0 removed. Not a clean result for those files; the findings are pre-existing |
| Requirement IDs | Every ID that the corrected clauses define or name (R-INSTALL-PLAN-1 to 3, R-CONFIG-WORK-3 and 5, R-FACTORY-26, 68, and 76 to 78, R-WORK-QUEUE-12 and 13, R-MCP-PROFILE-13, R-WORK-EVIDENCE-2, 4, and 8, R-WORK-CHECKPOINT-9 and 10, R-SETUP-23, R-XFER-10) is defined exactly once. No ID was added, removed, or renumbered. The pre-existing duplicate IDs across PRDs are unchanged |
| Relative links and anchors in the nine files | 664 links, 0 broken |
| Old against new clauses | Searched all active PRDs for "preserve as project-owned", "preserve-as-project-owned", and "conflicts keep": every normative hit now names keep with the PRD 05 record outcome, and the remaining hits are history or the D-089 register issue text. Searched for `expectedVersion` rules: PRD 52 R-WORK-QUEUE-13 and PRD 39 R-RUN-4 (queue and factory operations only) agree |
| `git diff --check` | Pass |
| Performance evidence | Not run again: no profile changed. The 129 saved diagnostics are pre-existing |

## Limits

- No runtime, fixture, installed-package, MCP transport, platform, or feature test ran. Every requirement added here is a target.
- Source facts come from the designs and plan as read; no source code was read again in this stage.
- The `decision` group (PS-4) and the decision tool profiles (PS-6) are this stage's readings of the designs, flagged for review.
- External URLs and rendered layout were not checked.

## Changed Files

PRDs: `docs/prd/00-index.md`, `01-product-overview.md`, `03-open-questions-and-risk-register.md`, `04-glossary.md`, `05-installation-profile-and-manifest-lifecycle.md`, `06-template-contracts-and-generated-assets.md`, `07-cli-command-surface-and-lifecycle.md`, `09-dogfood-and-maintainer-operations.md`, `10-packaging-validation-and-release-reference.md`, `14-lifecycle-workflow-and-coverage-passes.md`, `15-agent-instruction-ownership-and-managed-blocks.md`, `17-system-asset-materialization-and-local-bootstrap.md`, `18-compatibility-classification-and-migration-safety.md`, `24-project-configuration-and-convention-overlay.md`, `25-typescript-runtime-cli-mcp-operation-boundaries.md`, `28-shared-agentics-installation-and-harness-exposure.md`, `38-global-store-and-project-state.md`, `39-cli-command-model-and-operation-registry.md`, `52-work-store-and-work-queue.md`, `53-factory-setup-and-orchestration.md`, and new `54-decision-authority-and-operating-modes.md`.

Handoff wording and mapping: `docs/designs/2026-12-08-upgrade-compatibility-classification.md`, `docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md`, `08-validation-traceability.md`, `docs/assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md`, and `ownership-amendment-integration-record.md`.

New: this record.

## Next Step

A fresh independent cross-provider PRD review of the changed PRDs, the new PRD 54, and the handoff edits. The W36 backlog follows a passing review. Implementation needs the separate second owner approval.
