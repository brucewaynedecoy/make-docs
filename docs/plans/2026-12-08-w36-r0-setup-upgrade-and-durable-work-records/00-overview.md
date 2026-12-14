---
title: "W36 R0 Setup, Upgrade, and Durable Work Records Plan"
kind: "plan"
status: "draft"
coordinate: "W36 R0"
follow_on:
  route: "prd-generation"
  next_prompt: "../../../.make-docs/system/prompts/plan-to-prd-change.prompt.md"
  why: "The eight accepted designs change product behavior that current PRDs own, and MD-5 with MD-8 needs one new capability PRD. The PRDs must state the current contract before the backlog cites them."
  coordinate_handoff: "Carry W36 R0 into the requirement-history entries, the new PRD 54 source links, and the new docs/work/ backlog with the slug w36-r0-setup-upgrade-and-durable-work-records, dated on the day it is written."
---

# W36 R0 Setup, Upgrade, and Durable Work Records Plan

## Purpose

This plan turns eight accepted designs into one implementation plan. It covers Stage 1 items MD-1 to MD-8 of the owner-approved proposal and the owner-requested amendment MD-10.

| Item | Design | Track |
| --- | --- | --- |
| MD-1/2 | [MCP Entry Ownership and Key Lifecycle](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) | A |
| MD-7 | [Upgrade Compatibility Classification](../../designs/2026-12-08-upgrade-compatibility-classification.md) | A |
| MD-6 | [Release Digest and Version Guards](../../designs/2026-12-08-release-digest-and-version-guards.md) | A (maintainer) |
| MD-4 | [Work Evidence History](../../designs/2026-12-08-work-evidence-history.md) | B |
| MD-3 | [Portable Factory Patterns and Model Routing](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md) | C |
| MD-5 | [Scoped Decision Authority and Decision Log](../../designs/2026-12-08-scoped-decision-authority-and-log.md) | C |
| MD-8 | [Check-In and Decision-Log Operating Modes](../../designs/2026-12-08-check-in-and-decision-log-modes.md) | D |
| MD-10 | [Checkout Path Claim Release and Machine Store Scope](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md) | A (Parts D, S); B (Part K) |

Track A needs no Store schema change. Tracks B, C, and D, with P16, share one Store schema step, version 9 to version 10. The plan sequences both, names who owns each part, and says how each part is accepted and proved.

This plan is review material. It authorizes no code, test, migration, template, Skill, router, package version, release digest, or live Store change. Implementation needs a second, separate owner approval. The approval record and the routine planning choices are in the [W36 R0 plan decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md).

## Objective

The plan is complete when all of these are true:

- Every accepted design decision maps to one backlog phase of W36 R0, with its owner, dependencies, acceptance, and evidence ([Phase Map](#phase-map)).
- Every current PRD has one change decision with a reason and target sections, and MD-5 and MD-8 have one PRD owner ([PRD Change Obligations](#prd-change-obligations)).
- The schema 9 to 10 step is one migration with an exhaustive inventory, a backup, admission, old-writer refusal, rollback, and recovery ([03 Store Schema 10 Migration](03-store-schema-10-migration.md)).
- Every design case (MD-1/2 R1 to R38, MD-7 U1 to U43, MD-6 V1 to V18, MD-4 T1 to T49, MD-3 P1 to P12, R1 to R9, C1 to C14, L1 to L8, D1 to D5, MD-5 A1 to A32, MD-8 M1 to M25, MD-10 D1 to D11, S1 to S13, K1 to K26) maps to a phase, an evidence owner, and an execution boundary ([08 Validation Traceability](08-validation-traceability.md)). No case is claimed as run.
- Each accepted Human Experience promise maps to a PRD, a surface, a phase, and evidence ([Human Experience Propagation](#human-experience-propagation)).
- The four nonblocking review notes and the design-template `next_prompt` mismatch are bounded maintenance actions, not new design work ([07 Coverage, Maintenance, and Acceptance](07-coverage-maintenance-and-acceptance.md)).
- Track A has its own acceptance phase (P14) that needs no Store-track phase, and Tracks B to D have theirs (P15). Both close on evidence and agent review, not on an owner response. Each approval, review, and release step names its source authority once ([Authority and Release Boundaries](#authority-and-release-boundaries)).
- Every cross-phase write has one owning phase and dependency edge, and the MD-7 guard and trust inventories are listed from source in this plan, not left to discovery ([01](01-track-a-setup-and-upgrade.md#p4-guarded-operation-inventory-source)).
- The plan review 1 findings F1 to F4 and the plan review 2 findings R2-F1, R2-F2, and R2-F4 map to corrected sections and planned proof in the [review 1 resolution map](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md#review-1-resolution-map) and the [review 2 resolution map](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md#review-2-resolution-map).
- The reported ownership amendment of MD-7 (U27 to U43) and its owner-approved scope split map to sections, phases, and deferred work in the [ownership amendment integration record](../../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md).
- The owner-reported path replacement and Store check scope cases (MD-10) map to sections, phases, and cases in the [path claim amendment record](../../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md).

## Governing Invariant

> `docs/prd/` describes the current authoritative shape of the product. It must never describe the editorial operation used to change that authority.

Implementation order, migration steps, the schema version number as a work item, and editorial language stay in this plan, the backlog, and history records.

## Coordinate Decision

- Coordinate: `W36 R0`
- Classification: `new-wave`
- Evidence: Explicit owner guidance and the outcome test. The owner approved the Stage 1 proposal (attempt 3) for formal documents on 2026-12-08. That proposal sequences this work as new implementation waves after the formal documents. No existing Wave plan promised these outcomes: Codex semantic ownership, kept MCP keys on a path move, integrity-then-freshness upgrade classification, release digest guards, append-only evidence events, portable factory patterns, per-issue correction subjects, decision scopes, or operating modes. W29 (work store) and W30 (factory) are still open, but their plans promised one record per evidence kind and per-job round counts, which these designs replace. The owner-approved proposal already chose new waves over extending them, so no owner gate is open. The complete coordinate inventory comes from `make-docs backlog snapshot --target-root . --work-store --json` on 2026-12-08, with the work store in charge (`make-docs work status`: authority `store`, schema 9, files and Store match). It found 86 work records (62 live, 24 archived) and 35 Waves. The highest Wave with a work record is W35. W36 appears only as this plan's own directory, with no work record and no other plan. `work next` shows readiness only and is not used as proof of the highest ID. So the new Wave is W36 at `r0`. No work record is registered or claimed by this plan. The proposal's implementation groups "Wave A" to "Wave D" become Tracks A to D inside W36 R0 (see PD-1 in the [decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md)). The designs' coordinate handoffs said "unresolved; planner must resolve". This section resolves them.

The coordinate identifies this plan and its backlog. Product PRDs carry it only in requirement-history entries and source links.

## Maintenance Inputs

| Input | Format | Location | Confidence |
| --- | --- | --- | --- |
| Eight accepted designs | Markdown designs | The table in [Purpose](#purpose) | Accepted after cross-provider review: installation review 3 READY; factory final verification READY |
| Setup, upgrade, and release evidence | Redacted evidence records | [setup-upgrade-and-release-design-evidence](../../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/README.md) | Reproduced, Source, and Reported facts as each record marks them |
| MD-3, MD-4, MD-5, MD-8 records | Decision record, evidence, review map | [md3-md4-md5-md8-design-records](../../assets/project/2026-12-08-md3-md4-md5-md8-design-records/decision-record.md) | As each record marks them |
| Stage 1 proposal attempt 3 and its public scope change map | Owner-approved scope input | Summarized in the [plan decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md); the temporary files are not a dependency | Owner-approved for formal documents only |
| Installation design review 3 and factory final verification | Review reports | Summarized with their nonblocking notes in the plan decision record | READY verdicts; four nonblocking wording notes kept as maintenance actions |
| Owner-reported path replacement and Store check scope | Reported, redacted | [path claim amendment record](../../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md) | Reported; source-derived hypotheses only |
| Current source at base `4aabf926` | Source reads | `packages/cli/src/store/database.ts`, `store/factory-store-schema.ts`, `store/table-catalog.ts`, `document-metadata.ts` | Source, read for this plan; nothing ran |

Open questions found while planning go to `docs/prd/03-open-questions-and-risk-register.md` in the PRD stage ([Affected Links, Risks, Plans, And Work](#affected-links-risks-plans-and-work)).

## Active Authority Baseline

- Active `docs/prd/` status: current set, 00 to 53 with intentional gaps.
- Current index: `docs/prd/00-index.md`.
- Discovery pass required: no. The designs name their owners, and this plan checked each owner's current headings.
- Known noncompliance: the design template's `next_prompt` form differs from its body link and from the metadata validator (DR-26). It is maintenance action MA-6, not a PRD defect.

## Human Experience Propagation

Authority: the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md) and the [Human Experience Reference](../../../.make-docs/system/references/human-experience.md). Each source design holds its full intent. MD-6 is `indirect`; the others are `direct`. No promise has an accepted `O-###` obligation now. "HX Review" means the Human Experience Review that the agent records on the real output in P14 for Track A promises (MD-1/2, MD-7, MD-6) and in P15 for Tracks B to D promises. It needs no owner response or approval.

| Promise (short form) | Owning PRD | Surface or effect | Work phase | Evidence | Obligation |
| --- | --- | --- | --- | --- | --- |
| MD-1/2: a normal setup or a moved path never breaks a working MCP client | 28, 38 | `setup`, `setup system`, MCP setup tools | P1 | R1 to R5, R29, R32; HX Review | none |
| MD-1/2: a key change says why in one line and says to restart | 28, 07 | Setup review text | P1 | R4, R6, R7, R20, R25, R26; HX Review | none |
| MD-1/2: a harness rewrite with the same meaning says "No change is needed" | 28 | Setup plan and status | P2 | R8, R10, R11; HX Review | none |
| MD-1/2: setup never edits an unowned setting or a changed command without explicit approval | 28, 07 | Codex config, setup plan | P2 | R9, R12, R13, R21, R23, R27, R36 | none |
| MD-1/2: every blocked entry names file, line, problem, and one safe step; no duplicate-table paste | 28, 07 | Blocked setup text | P1, P2 | R6, R14, R15, R16, R30, R33; HX Review | none |
| MD-1/2: after checkout registration, the next step completes the install | 07 | Registration and blocked setup text | P3 | R17, R18, R24; HX Review | none |
| MD-1/2: approvals given for this run are not asked again for safe follow-on writes | 28, 07 | Setup approvals | P1, P2 | R3, R28, R29 | none |
| MD-7: same bytes after an upgrade means no step | 18 | Guarded project commands | P4 | U5 | none |
| MD-7: different templates stop before change with versions, files, and one command | 18, 07 | Refusal text, CLI and MCP | P4 | U1, U12, U25, U26; HX Review | none |
| MD-7: the recovery command is never refused for the same reason; other work is not blocked | 18, 07 | `setup reconfigure`, Store and machine commands | P4 | U17, U20, U23 | none |
| MD-7: recovery keeps every harness method, including `none`; disagreement asks | 18, 07 | Recovery command | P4 | U2, U4, U16, U24; baseline regression | none |
| MD-7: an edited block stays protected, also when it equals the new template | 15, 18 | Reconfigure plan | P4 | U6, U7, U18; HX Review | none |
| MD-7: after recovery, a repeat run changes nothing | 18 | Reconfigure | P4 | U3; baseline regression | none |
| MD-7: CLI and MCP give the same state, message, and command | 25, 18 | Both surfaces | P4 | U12 | none |
| MD-7: setup and guard share one ownership rule | 18 | Setup plan, guarded commands | P4, P14 | U28, U30, U31; scenario 9 | none |
| MD-7: unproved ownership names missing proof and a supported action, also headless | 18, 07, 39 | Refusal text, plan output | P4, P14 | U29, U30, U32; HX Review | none |
| MD-7: a kept file stays the person's until one explicit choice returns it | 15, 05 | Plan, reconfigure review | P4, P14 | U28, U29; scenario 9 | none |
| MD-7: recovery keeps the resource selection | 17, 07, 24 | Recovery command | P4, P14 | U35 to U37; scenario 10 | none |
| MD-7: an unreadable installation record is reported truthfully, with no false ready and no useless command; an admission refusal changes nothing | 18, 38 | Status, setup, guarded commands, recovery | P4 | U32, U34; HX Review | none in W36; the guarantee for refusals after admission is deferred to separate tracked work (MD-7 D3.4) |
| MD-7: a nested project is diagnosed as itself | 18 | Status and compatibility check | P4, P14 | U42; HX Review | none |
| MD-7: a file's source version is named only when known | 18, 17, 07 | Refusal text, MCP output | P4 | U27, U39; HX Review | none |
| MD-6 (indirect): ordinary PRs need no version bump and never fail on digest checks | 10, 09 | Platform safety workflow | P5 | V1 to V4 | none |
| MD-6: published digest evidence cannot change; failure names file and version | 10 | Platform safety workflow | P5 | V6, V7, V13, V17 | none |
| MD-6: a release PR can replace its own unreleased candidate digest after review | 10 | Release PR checks | P5 | V8, V9, V12, V15 | none |
| MD-6: an ordinary PR cannot change the version; failure says how to declare a release | 10, 09 | Platform safety workflow | P5 | V5, V10, V11, V18 | none |
| MD-6: a stable release lower than `latest` stops before staging | 10 | Publish workflow | P5 | V14, V16 | none |
| MD-4: a record never removes or changes an earlier record; history shows all, newest first | 38, 52 | `work evidence read --history` | P6, P7 | T1, T25; HX Review | none |
| MD-4: records for different tasks or stages stay separate | 52 | Evidence read | P7 | T2, T15 | none |
| MD-4: a failed checkpoint saves nothing and says so truthfully; busy never shows success | 52 | Checkpoint result text | P7 | T4, T20, T27; HX Review | none |
| MD-4: a retry says `already-recorded`, also after take-charge | 52 | Evidence writes | P7 | T6, T17, T18, T19, T33 | none |
| MD-4: passed with open findings shows the added field; closeout names blockers and commands | 52, 53 | Read and closeout | P7 | T3, T14, T35; HX Review | none |
| MD-4: an old writer of a reserved kind keeps working or gets one exact command | 52, 39 | `work evidence record` | P7 | T13; HX Review | none |
| MD-4: default read shows the same values after upgrade; summary says lost history stays lost | 38, 52 | Read and migration summary | P6 | T7, T25, T26; HX Review | none |
| MD-4: an import never replaces a current value without proof; history-only is reported | 38, 52 | Import summary | P8 | T22, T23, T28 to T32, T44 | none |
| MD-4: an import checks the whole file first and refuses as a whole; brings no permission | 38, 52 | Import refusals | P8 | T36 to T49; HX Review | none |
| MD-3: export and import add exactly, no-op, or refuse with one step; never half-import | 53, 38 | `factory pattern export` and `import` | P9 | P2 to P8, P12 | none |
| MD-3: after import, the person is told what to set up at the destination | 53 | Import result text | P9 | P2, P11; HX Review | none |
| MD-3: a workflow without a pattern is unchanged; pattern changes only on request with review | 53 | `factory workflow save` | P9 | P9, P10 | none |
| MD-3: the named provider, model, and effort ran, or the run stops; `unknown` only under an accepted loss | 53 | Plan save, assignment save | P10 | R1 to R9 (MD-3); HX Review | none |
| MD-3: each issue has its own round count; limit gives one clear message; final attempt only when configured and permitted | 53 | Correction moves, escalation | P11 | C1 to C14; HX Review | none |
| MD-3: no blind second launch; an unclear launch is reported once | 53 | Foreman run loop | P11 | L1 to L8 | none |
| MD-3: a Store access failure names its cause and one safe step | 38 | Store error output | P10 | D1, D2; HX Review | none |
| MD-5: the owner states a scope in plain words; the agent repeats it once and does not ask again | 54 | Scope start line | P12 | A1, A2; HX Review | none |
| MD-5: an ended or revoked scope is never used again, also after its target reopens; other authority still works | 54, 52 | Scope writes, resume, unit close | P12 | A13, A14, A28 to A31, W36-I3, W36-I11 | none |
| MD-5: overlapping scopes never widen delegation; every stop applies | 54 | Applicability check | P12 | A16, A23 to A26 | none |
| MD-5: every entry is kept in order after cleanup | 54, 38 | Decision log | P12 | A6, A21 | none |
| MD-5: a scope never makes an action allowed that was not allowed | 54, 53, 14 | Gates | P12 | A4, A5, A11, A17 | none |
| MD-5: an overrule is kept and gates only named rework | 54, 52 | Overrule result, closeout | P12 | A7, A18, A19, A20 | none |
| MD-5: one end report with picks, reasons, options not taken, and reversal | 54 | End report | P12 | A1, A12; HX Review | none |
| MD-8: decision-log starts from one sentence with a one-line repeat | 54 | Agent start line | P13 | M2; HX Review | none |
| MD-8: with nothing set, check-in asks in the project's style | 54, 24 | Agent questions | P13 | M1, M11, M22 | none |
| MD-8: mandatory stops reach the owner in either mode; independent work goes on | 54 | Agent stop message | P13 | M4, M5, M6, M9 | none |
| MD-8: a current instruction holds when the Store cannot record it | 54 | Conversation-only log | P13 | M3, M16, M18, M25 | none |
| MD-8: an exactly authorized action is reported, not asked again | 54 | Agent report | P13 | M7, M8 | none |
| MD-8: a resumed agent shows one state line and does not ask again | 54, 52 | `project checkpoint` line, resume read | P13 | M10, M19, M21, M23, M24; HX Review | none |
| MD-8: one end report grouped "needs your decision" and "done, reversible" | 54 | End report | P13 | M12, M13, M15; HX Review | none |
| MD-10: status names who claims the folder, who it says it is, and one working step or "no supported step" | 38, 07, 39 | `project state status`, checkout and move previews, refusals | P3 | MD10-D1 to D4, D8; W36-I15; HX Review | none |
| MD-10: printed next actions never loop | 07, 25 | Every refusal surface, CLI and MCP | P3, P16 | MD10-D3, D5; W36-I15 | none |
| MD-10: release changes one lookup, keeps every record, and says beforehand what a later reclaim needs | 38 | Release preview and apply, reclaim | P16 | MD10-K1, K2, K18 to K20, K24; W36-I14; HX Review | none |
| MD-10: a retry is "already done"; an old retry never changes the current state; a committed release is reported even when the next step fails | 38, 25 | Release apply | P16 | MD10-K5, K6, K10 | none |
| MD-10: release never sets up, adopts, renames, or merges; on a schema 9 Store, setup converts the Store first and then names the release preview | 38, 07 | Release result, follow-up, setup conversion | P6, P16 | MD10-K3, K4, K16 | none |
| MD-10: Store check and clean give an admitted caller the same result from any folder | 38, 39, 25 | `setup store check` and `setup store clean`, MCP tools | P3 | MD10-S1 to S13; HX Review | none |

## Performance Evidence Plan

Authority: the [Performance Evidence Governance Contract](../../../.make-docs/system/contracts/performance-evidence-governance.md). This plan adds no product target.

| Candidate | Base maintenance action | Performance applicability | Target class | Canonical `PERF-###` or next record | Finite budget and stop reference | Lifecycle point |
| --- | --- | --- | --- | --- | --- | --- |
| MD-4 event table growth and history reads | `update-existing` | `characterize-now` | `characterization-baseline` | Next record: one new `PERF-###` profile (next free ID, currently `PERF-008`) in the P8 backlog phase file, which owns the inquiry. PRD 38 links to it and holds no target. | [04 Work Evidence History](04-work-evidence-history.md#performance-characterization-budget) | P8 close |
| MD-1/2 Codex parse per setup run | `none` | `not-needed` | `none` | none | not applicable | none |
| MD-7 classifier reads | `none` | `not-needed` | `none` | none | not applicable | none |
| MD-6 guard lookups | `none` | `not-needed` | `none` | none | not applicable | none |
| MD-3 pattern files and imports | `none` | `not-needed` | `none` | none | not applicable | none |
| MD-5 decision log writes | `none` | `not-needed` | `none` | none | not applicable | none |
| MD-8 cadence | `none` | `not-needed` | `none` | none | not applicable | none |
| MD-10 release and diagnostics | `none` | `not-needed` | `none` | none | not applicable | none |

## Candidate Decision Matrix

Every candidate requirement has one decision. "Track" names the delivery group.

| Candidate | Decision | Owning PRD or new subject | Reason | Evidence |
| --- | --- | --- | --- | --- |
| MCP key keep or rotate per Store and harness; owner check in the matcher | `update-existing` | 28, 38 | PRD 28 owns harness connection methods; PRD 38 owns connection records | MD-1/2 D2, D5.1 |
| Codex semantic ownership, entry states, exact span writes | `update-existing` | 28 | Native entry ownership is PRD 28 "Manifest Ownership" and "Native Harness Exposure" | MD-1/2 D3, D4 |
| Semantic and legacy harness receipts | `update-existing` | 38 | PRD 38 R-HARNESS-STATE owns receipts | MD-1/2 D5 |
| Manual entry offer gate | `update-existing` | 28 | Same owner | MD-1/2 D6 |
| `--replace-mcp-entry`, review texts, checkout wording | `update-existing` | 07, 39 | Setup text (07) and command grammar (39) | MD-1/2 D2.2, D4.4, D7 |
| Installed-asset classifier, states, guarded operations, repair path | `update-existing` | 18 | Compatibility classification owner | MD-7 D1 to D3.1 |
| Edited-block protection with freshness | `update-existing` | 15 | Managed block owner | MD-7 D2, D3.1 |
| Provenance mapping from existing fields | `update-existing` | 17 | Materialization provenance owner | MD-7 D6 |
| Refusal codes and CLI/MCP parity | `update-existing` | 25 | Operation boundary owner | MD-7 D4, D7 |
| Recovery command and reconfigure recorded-method fallback | `update-existing` | 07, 39 | Setup command contract | MD-7 D5 |
| Router ownership items, per-path dispositions, record outcomes, ledger defect boundary with recovery admission, resource selection table, source version reading rule | `update-existing` | 18, 05, 07, 15, 17, 25, 38, 39 | Each part sits inside an existing owner; see [PRD Change Obligations](#prd-change-obligations) | MD-7 D2 to D6, D8 U27 to U43 |
| Release guards G1 to G3 and PR #74 regression | `update-existing` | 10, 09 | Release reference and maintainer operations | MD-6 D1 to D6 |
| Evidence events, aliases, projections, findings, Store tables | `update-existing` | 38 | Store schema and record classes | MD-4 Records, Store Schema Step |
| Typed checkpoint writer, history read, closeout rule, compat route | `update-existing` | 52 | Work evidence commands and queue | MD-4 Reserved Kinds, Readers |
| Evidence export and import admission | `update-existing` | 38, 52 | PRD 38 R-XFER and PRD 52 operations | MD-4 Export, Import Admission |
| Factory evidence checkpoint IDs and open-findings acceptance | `update-existing` | 53 | Factory run loop owner | MD-4 Factory and Skill Changes |
| Patterns, transfer, model routing, correction subjects, final escalation, launch boundary | `update-existing` | 53 | Factory owner | MD-3 |
| Pattern pin in config; `interaction:` block | `update-existing` | 24 | Project configuration owner | MD-3 Using a Pattern; MD-8 Project Configuration |
| Store access `cause` diagnostics | `update-existing` | 38 | Store access owner | MD-3 Store Access Diagnostics |
| New commands and MCP tools | `update-existing` | 39, 25 | Command grammar and MCP profiles | All designs |
| Decision scopes, log, applicability, overlap, overrules, precedence | `create` | New PRD 54 | No existing owner covers delegation inside and outside the factory (PD-3) | MD-5 |
| Operating modes, selection, cadence, resume, end report | `create` (same new PRD) | New PRD 54 | The mode is an attribute of the MD-5 scope; one owner avoids split precedence (PD-3) | MD-8 |
| Stage and wave gates seen from decision scopes | `update-existing` | 14 | Lifecycle gate owner; link to 54 | MD-5 What Still Stops |
| Project checkpoint active-scope line | `update-existing` | 52 | Checkpoint output owner | MD-8 Resume |
| Human-facing question style default | `link-only` | 49 | PRD 49 stays the standard; PRD 54 owns the cadence rule | MD-8 |
| New shipped references (`decision-authority.md`, `operating-modes.md`) | `update-existing` | 06 | Template contract and resource list | MD-5, MD-8 twins |
| Glossary terms | `update-existing` | 04 | Terms owner | All |
| Risks and decisions | `update-existing` | 03 | Register owner | All |
| Index row for PRD 54 and focus text | `update-existing` | 00 | Navigation | PD-3 |
| Product capability summary | `update-existing` | 01 | Product overview lists capabilities | MD-5, MD-3 |
| Design-template `next_prompt` form | `none` now; `update-existing` 23 only if MA-6 changes the contract | 23 | Maintenance action, not a requirement change now | DR-26 |
| Performance characterization of evidence growth | `link-only` | 48, 38 | PRD 48 owns the method; the profile lives in P8 | MD-4 Performance |
| Backlog review reads of evidence | `none` | 51 | The default read keeps today's shape | MD-4 Readers |
| Path claim diagnostics and status precedence | `update-existing` | 38, 39, 07, 25 | Checkout binding (38), command next actions (39), setup text (07), refusal mapping (25) | MD-10 Part D |
| Path claim release, claim state schema, reclaim, Store-only conversion order | `update-existing` | 38, 39, 25, 07, 18 | Schema and checkout (38), grammar (39), access and profiles (25), setup conversion order (07), move compatibility (18) | MD-10 Part K |
| Machine Store scope | `update-existing` | 38, 39, 25 | Store location (38), Store commands (39), access (25) | MD-10 Part S |
| Same remote is not shared identity | `update-existing` | 24 | Declarative identity | MD-10 Terms |
| Path claim is not a compatibility state | `update-existing` | 18 | Classifier boundary | MD-10 D.5 |

## PRD Change Obligations

This is the complete obligation table for the PRD stage. "Keep" means no edit, with the reason. "Maintenance" means a plan action that does not become PRD text unless it changes a current requirement. No maintenance action becomes a standalone PRD.

| PRD | Obligation | Target sections | Rationale |
| --- | --- | --- | --- |
| 00 Index | modify | Document Map (add 54; update focus of 18, 28, 38, 52, 53) | Navigation to current owners. The intro names current product owners only; W36 appears only in requirement-history entries and source links. MD-10: focus text of 38 and 39 names path claim diagnostics, release, and machine Store scope |
| 01 Product Overview | modify | Capabilities list | Add decision authority, portable patterns, and durable evidence as capabilities |
| 02 Architecture Overview | keep | none | Runtime zones and the Store boundary do not change; PRD 38 holds record families |
| 03 Risk Register | modify | New D-082 onward (schema 10 lockout of older clients; key rotation defect; upgrade refusal defect; evidence overwrite defect; optional release guards; newer-schema message minimum version; legacy correction subject migration; setup no-op and guard disagree on router ownership (reported); kept router unreachable by any CLI input; setup promotes unresolved router records when bytes equal the running body (source); kept router outside `--adopt` plans a ledger that fails final validation after writes start (source); status reports ready for a ledger that does not load (source); a direct recovery replays files before the commit rejects its ledger (source); deferred: no guarantee yet for refusals after admission of a recovery apply, and its Windows session cleanup (MD-7 D3.4)); link D-041 | Open defects and decisions until acceptance. MD-10: D-096 (replaced folder path keeps a foreign checkout claim) and D-097 (machine Store maintenance inherits project containment from the current folder) |
| 04 Glossary | modify | Terms | evidence event, current view, unit alias, finding, correction subject, pattern, launch reservation, decision scope, decision log, governing set, check-in, decision-log, key decision, upgrade-required, ownership item, return to management, record repair, carried record, ledger defect, candidate ledger. MD-10: path claim, foreign path claim, claim holder, occupant, path claim release, released checkout, claim generation, reclaim, machine-scoped Store operation |
| 05 Installation Profile | modify (was keep) | Planner and apply ownership; the per-path resolution map | Ownership items, per-path adoption, the MD-7 D3.3 record outcomes with the complete record-only list RC1 to RC5, carried records, planned-only versus published candidates, the loader check before any write, and the absent-selection rule change the planner and apply contract that PRD 07 delegates to 05 |
| 06 Template Contracts | modify | Resource list | Two new shipped references (proposed names) and changed factory and preflight Skill text |
| 07 CLI Command Surface | modify | Plan review, confirmation, and apply orchestration; Setup Composition and Store-Free Use; Checkout Move Review; Conflict Review Contract; Requirement History | Key review texts, blocked texts, `--replace-mcp-entry`, registration wording, recovery command, recorded-method fallback; ownership items, `missingProof`, headless per-path disposition (`keep` and `overwrite` meanings) with precedence and duplicate refusal, resource flags in the recovery command, absent-selection rule, `ledger-invalid` text, the text for a recovery mode that is not admitted, and the MD-7 D4 version wording (a source version only when established, else "instructions that differ from this version", and "older" only when that order is established). MD-10: R-SETUP-MOVE-11 (path claim in setup review), R-SETUP-CLI-38 (removal keeps the binding), R-SETUP-CLI-39 (Store-only conversion before any checkout identity check) |
| 08 Skills Catalog | keep | none | No catalog or distribution rule changes; Skill text changes belong to 53 and 54 |
| 09 Dogfood and Maintainer | modify | Contracts and Data; Integrations | Release guard script and its twin text in `RELEASING.md` and `AGENTS.md` |
| 10 Packaging and Release | modify | Maintainer Release Procedure; Candidate Artifact and Publication Identity; Validation Matrix; Requirement History | G1, G2, G3, PR #74 regression, `release/v<version>` branch rule |
| 14 Lifecycle Workflow | modify | Coordinate Selection and Amendment (link); Phase-Close Obligation and UAT Gates | Wave and stage gates stay level-1 stops; decision scopes link to 54 |
| 15 Managed Blocks | modify | Managed-Block Conflict Resolution; Discovery Without the CLI; Initialization and Adoption Safety | Edited equals template stays protected; stale intact block; agentic rule; kept files are reviewable; return to management per path; a fully proved `project-owned` record gives no ownership contribution and no write permission; incomplete or inactive project-owned is untrusted |
| 16 Package Runtime | keep | none | Package identity and runner rules do not change; recovery reuses existing runner detection |
| 17 System Asset Materialization | modify | Requirements (provenance); resource selection | `recordedSourceVersion` mapping; freshness derived, never stored; resource selection table R1 to R5 (only an explicit current or saved choice removes; physical evidence only proposes); the MD-7 D6 reading rule (a source version only when established, else `unknown`) |
| 18 Compatibility Classification | modify | Requirements; Ordered Migration; Compatibility Bridge Contract; Requirement History | Classifier, states, trust predicates, the guarded and unguarded operation sets of the [P4 inventory](01-track-a-setup-and-upgrade.md#p4-guarded-operation-inventory-source) as product rules, refusal codes, repair path; schema 10 migration safety and older-client refusal; one Step 1 rule; project-owned predicates; loader-enforced predicates; record outcomes per disposition; ledger defect versus ownership item; read-only recovery admission by candidate ledger for a direct dry run and apply, its order, and the admission proof; the D6 reading rule for `recordedSourceVersion`; the status mode choice; record repair bar; nested diagnosis; the deferred recovery cleanup boundary stated as a limit. MD-10: R-UPGRADE-CLASS-14 (a foreign path claim is not a compatibility state) and one link sentence after R-MOVE-COMPAT-4 (released source) |
| 21 to 22 | keep | none | Resource tiers and asset model do not change |
| 23 Generated Metadata | keep now; maintenance MA-6 | Handoff Metadata only if MA-6 changes the rule | Template mismatch is a maintenance action |
| 24 Project Configuration | modify | Work and Factory Settings; Validation | Optional `pattern` pin; optional `interaction:` block (key name confirmed here); one Validation sentence that an absent `resourceProjection` is not an explicit empty list and that config is the desired value over the applied ledger selection, if the current text does not already say so. MD-10: one Declarative Identity sentence (the same remote is not shared identity) |
| 25 Operation Boundaries | modify | Required MCP Surface; MCP Profile Exposure; Current MCP Surface | New MCP tools and profiles; classifier parity; ownership items and argv in `setup_plan`; `ledger-invalid` and `ledgerDefect` placement per surface (MD-7 D4), including the `setup_status` manifest part; `project_state_recover` admission parity with the CLI, including the admission proof; `recordedSourceVersion` values in MCP output follow MD-7 D6; no MCP apply for setup. MD-10: R-MOVE-ACCESS-7 (release access and refusal pass-through), R-ACCESS-20 (machine-scoped operations), R-MCP-PROFILE-19 (release tools); R-ACCESS-12 unchanged |
| 28 Harness Exposure | modify | Harness Connection Methods; Native Harness Exposure; Manifest Ownership; Migration and Lifecycle Safety; Acceptance Criteria; Requirement History | Key lifecycle, Codex semantic ownership, entry states, manual-offer gate, legacy receipts |
| 30, 34 to 36 | keep | none | Plugin and retired Playbook subjects are not touched |
| 38 Global Store | modify | R-MIN (new record rows), R-DB, R-MAINT (catalog), R-XFER, R-LIFE, R-HARNESS-STATE, R-PS, R-TEST, Requirement History | Schema 10 tables (including the decision scope end-condition record), record classes, retention, migration, backup, delete, evidence import, semantic receipts, access `cause`. Added, nothing replaced: the status value `ledger-invalid`; status runs the loader before `ready`; the recovery admission of MD-7 D3.4 item 3 (candidate, order, the admission proof for admission refusals and dry runs; the existing shared session rules of R-DB-3 stay as they are; the apply steps after admission keep their effects); `installationVersion` in status is the package that published the installation record and is not a file's source version; `pendingOperation.candidates`. No schema change comes from the MD-7 amendment. The deferred recovery cleanup guarantee is not a PRD 38 change in W36. MD-10: R-DB-8 claim state and Store-only conversion, R-STORE-4, R-CHECKOUT-2, R-MAINT-4, R-REGISTER-3, and R-MIN-2 rows replaced in place; new R-CHECKOUT-16 to R-CHECKOUT-20, R-STORE-8, R-MAINT-9, R-TEST-18 |
| 39 Command Model | modify | R-SETUP; R-NAME; R-REG; R-CHECKPOINT-CMD; R-MIG; R-TEST | Confirm every proposed command, flag, and MCP name; `--conflict-resolution <path>=<keep|overwrite>` (proposed name), R-SETUP; `project state recover` keeps its command and flags and gains the admission refusal. MD-10: R-CHECKOUT-13, R-CHECKOUT-14, R-STORE-CMD-6, R-TEST-19 |
| 45 to 47 | keep | none | No obligation, UAT, or Persona rule changes |
| 48 Performance Governance | keep (link-only) | none | The profile is a plan-owned characterization |
| 49 Human Experience | keep (link-only) | Integrations link only | 54 owns cadence; 49 stays the standard |
| 50 Testing | keep | none | Testing decisions live in the backlog |
| 51 Backlog Review | keep | none | Default evidence read keeps today's fields |
| 52 Work Store | modify | Checkpoint; Ready, claim, report, and close; Operations; Records; Requirement History | Typed writer, history read, aliases at take-charge and move, closeout open-findings rule, active-scope checkpoint line, evidence export and import; a unit close records the permanent end of the decision scopes that target that unit (link to 54) |
| 53 Factory | modify | Workflow types; Saved records; Resolved workflow plan; Assignments; Run loop; Escalation and acceptance; Working rules; Operations; Assignment status moves; Requirement History | Patterns, routing, observation, correction subjects, final escalation, launch boundary, evidence checkpoint IDs, orientation line |
| 54 (new) Decision Authority and Operating Modes | create | Full capability PRD | MD-5 and MD-8 normative text (PD-3) |

Maintenance actions MA-1 to MA-8 in [07 Coverage, Maintenance, and Acceptance](07-coverage-maintenance-and-acceptance.md#maintenance-actions) are plan actions. MA-1 to MA-5 give the controlling reading that the PRD text must use.

## Existing PRDs To Update

Each update is surgical: current normative text inline, unrelated text kept. The table above names the sections. Each owner keeps its number.

## Genuinely New Product PRDs

| New PRD | Product-oriented kind | Coherent subject | Why no existing owner is suitable |
| --- | --- | --- | --- |
| `docs/prd/54-decision-authority-and-operating-modes.md` | capability | How an owner delegates bounded choices to agents, how every answer, decision, and overrule is kept, and how often agents ask | PRD 53 grants are action permissions bound to a workflow and removed with it. PRD 14 owns stage gates, not delegation. PRD 49 owns the interaction standard, not authority. The subject works inside and outside the factory. |

## Requirement History Entries

Each entry uses date 2026-12-08 or the PRD-stage date, coordinate `W36 R0`, and a source link to the governing design.

| Owning PRD | Affected requirement | Previous contract | Replacement contract |
| --- | --- | --- | --- |
| 28 | Native entry ownership | Markers and raw-byte fingerprint decide ownership | Semantic location, receipt identity, field integrity, field permission |
| 28, 38 | MCP key lifecycle | Any planned adapter change mints a new key; matcher accepts any owner | Keep a key valid for this Store and harness; rotate only on request or invalid key |
| 38 | `work_evidence` record | One row per kind and phase, upsert | Append-only events, aliases, rebuildable current view and findings |
| 52 | Evidence writes and reads | One value per kind; generic writer for all kinds | Typed checkpoint writer, compat route, history read, open-findings closeout |
| 53 | Correction rounds | Counted per job (unit, role, part) | Counted per correction subject (one issue) |
| 53 | Custom workflow types | File in the destination checkout | Optional pinned pattern from the Store |
| 18 | Router evidence check | One message for edited, malformed, and older intact blocks | Integrity then freshness, three refusal codes, scoped repair |
| 07 | Reconfigure methods | Explicit method flag required | Recorded single method used under `--yes` |
| 10 | Release signal | Version or digest change means a release PR | Optional `release/v<version>` declaration plus published-digest immutability |
| 18 | Router ownership and plan agreement | Copied from the current normative PRD text at the PRD stage, or "not specified" | One Step 1 rule for setup, guard, and diagnostics; ownership items; carried records; ledger defect boundary; recovery admission |
| 05 | Planner and apply ownership | Copied from the current normative PRD text at the PRD stage, or "not specified" | Per-path dispositions, D3.3 record outcomes, loader check before any write |
| 07 | Conflict review and recovery text | Copied from the current normative PRD text at the PRD stage, or "not specified" | Headless per-path disposition, `ledger-invalid` text, version wording |
| 15 | Kept router blocks | Copied from the current normative PRD text at the PRD stage, or "not specified" | Kept files are reviewable and can return to management per path |
| 17 | Source version provenance | Copied from the current normative PRD text at the PRD stage, or "not specified" | A source version only when established, else `unknown` |
| 38 | Installation status and recovery | Copied from the current normative PRD text at the PRD stage, or "not specified" | `ledger-invalid`; loader before `ready`; recovery admission; `pendingOperation.candidates` |
| 39 | Setup and recovery command surface | Copied from the current normative PRD text at the PRD stage, or "not specified" | `--conflict-resolution`; admission refusal on `project state recover` |
| 38 | Checkout claim state, release, reclaim, machine Store scope, Store-only conversion | R-DB-8, R-STORE-4, R-CHECKOUT-2, R-MAINT-4, R-REGISTER-3, and the R-MIN-2 rows quoted as they were; new requirements "not specified" | Schema 10 claim state and release table; foreign path claim facts; reviewed release; conditional reclaim; machine scope; the conversion binds no checkout |
| 39 | Release commands and path claim next actions | Not specified | R-CHECKOUT-13, R-CHECKOUT-14, R-STORE-CMD-6, R-TEST-19 |
| 25 | Release access, machine scope, release tools | Not specified; R-ACCESS-12 unchanged | R-MOVE-ACCESS-7, R-ACCESS-20, R-MCP-PROFILE-19 |
| 07 | Setup at a foreign path claim, removal, conversion order | Not specified | R-SETUP-MOVE-11, R-SETUP-CLI-38, R-SETUP-CLI-39 |
| 18 | Path claim and released move source | Not specified; R-MOVE-COMPAT-4 unchanged | R-UPGRADE-CLASS-14; link sentence after R-MOVE-COMPAT-4 |
| 24 | Declarative identity across folders | Not specified | Different `projectId` values are two projects, even with the same remote |

Wording rule for the MD-7 ownership rows above: the "Previous contract" column copies the current normative PRD text at the PRD stage. Where the PRD said nothing, it says "not specified". An implementation defect is never written as the previous product contract.

## Affected Links, Risks, Plans, And Work

| Surface | Artifact | Required maintenance | Authority role |
| --- | --- | --- | --- |
| Links and index | `docs/prd/00-index.md` | Add 54; update focus text | Navigation only |
| Risks and decisions | `docs/prd/03-open-questions-and-risk-register.md` | New D entries listed above | Living register |
| Plans | This plan only | No other plan changes. W29 and W30 plans stay as they are; their open work is not moved. | Sequencing |
| Work | New `docs/work/` backlog with the slug `w36-r0-setup-upgrade-and-durable-work-records` | New backlog after independent plan review and the PRD stage | Implementation queue |
| History | `.make-docs/archive/history/` | Phase history records at each phase close | Provenance |
| User guide | `docs/assets/user/cli-setting-up-projects-and-harness-access.md` and factory and work guides | Coverage pass in P14 (setup guide) and P15 (work and factory guides) | Audience guide |
| Designs | The eight designs | No change in this task. MA-1 to MA-4 wording may be applied at the PRD stage as bounded clarifications. | Decision record |

## Phase Map

Plan files:

| File | Purpose |
| --- | --- |
| `01-track-a-setup-and-upgrade.md` | Backlog phases P1 to P4: key lifecycle, Codex ownership, checkout wording, upgrade classifier |
| `02-release-guards.md` | Backlog phase P5: PR #74 regression and optional guards G1 to G3 |
| `03-store-schema-10-migration.md` | Backlog phase P6: the one schema 9 to 10 migration, inventory, admission, rollback, recovery |
| `04-work-evidence-history.md` | Backlog phases P7 and P8: typed checkpoint, findings, aliases, export and import admission |
| `05-factory-patterns-routing-and-corrections.md` | Backlog phases P9 to P11: patterns, routing, correction subjects, launch boundary |
| `06-decision-authority-and-modes.md` | Backlog phases P12 and P13: decision scopes and log, operating modes |
| `07-coverage-maintenance-and-acceptance.md` | Backlog phases P14 (Track A acceptance) and P15 (schema 10 acceptance and Wave close): guides, maintenance actions, baseline regression, platform matrix, authenticated MCP, HX Review, readiness report with an optional experience handoff |
| `08-validation-traceability.md` | Every design case and plan integration case mapped to phase, evidence owner, and execution boundary |

Backlog phases of W36 R0 (to be written after plan review and the PRD stage):

| Phase | Name | Track | Depends on |
| --- | --- | --- | --- |
| P1 | Shared MCP key lifecycle and manual-offer gate | A | none |
| P2 | Codex semantic ownership and legacy receipts | A | P1 |
| P3 | Separate checkout wording, shared invocation, path claim diagnostics, and machine Store scope | A | none (P1 for R24 reuse line) |
| P4 | Upgrade compatibility classifier and recovery | A | P3 (invocation helper) |
| P5 | Release guards (maintainer) | A | none |
| P6 | Store schema 10 migration and evidence event core | B | none in code; release-gated with P7 to P13 |
| P7 | Typed checkpoint, findings, aliases, and history | B | P6 |
| P8 | Evidence export and import admission | B | P7 |
| P9 | Factory patterns and transfer | C | P6 |
| P10 | Model routing, observation, and Store access causes | C | P6 (P9 for pattern routing preferences) |
| P11 | Correction subjects, final escalation, and launch boundary | C | P7, P10, P12 |
| P12 | Decision scopes and decision log | C | P6, P7 |
| P13 | Operating modes | D | P12 |
| P14 | Track A acceptance and candidate readiness | A | P1 to P5 |
| P15 | Schema 10 acceptance and Wave close | B, C, D | P6 to P14, P16 |
| P16 | Checkout path claim release and reclaim | B | P6, P3 |

## Dependencies

```text
Track A (no schema change; accepted alone in P14; can ship alone):
  P1 ──► P2 ──┐
  P3 ──► P4 ──┼──► P14 (Track A acceptance: evidence and review)
  P5 ─────────┘

Tracks B, C, D (one Store schema 10; accepted together in P15; ship together):
  P6 ──► P7 ──► P8
  P6 ──► P9 ──► P10
  P6, P7 ──► P12 ──► P13
  P7, P10, P12 ──► P11
  P6, P3 ──► P16

P6..P14, P16 ──► P15 (schema 10 acceptance and Wave close: evidence and review)
```

- P6 owns the whole schema step. No later phase adds a table, column, or index outside the inventory in [03](03-store-schema-10-migration.md#exhaustive-inventory). A later need goes back to P6 by an in-place backlog edit before release.
- Tracks B, C, and D, with P16, are one release unit (DR-2). A build that has the schema 10 migration but not every feature of B, C, D, and P16 must not be released.
- P16 adds behavior only; its schema (claim state and release table) and the Store-only conversion order are part of P6. P16 depends on P3 for the `pathClaim` function and the invocation helper. This is a Track B to Track A edge, as P15 to P14 is, and adds no Track A dependency on schema 10. P14's ancestors stay P1 to P5.
- Track A phases close at their own gates, are accepted together in P14, and can ship before or with the schema release. They read and write no schema 10 table. MD-1/2 receipt changes stay inside the existing receipt JSON (design D5.4).
- P11 depends on P12 because the owner's yes to a final attempt is one composite write that saves the grant and, with an active scope, the MD-5 `owner-answer` entry ([05 P11 item 9](05-factory-patterns-routing-and-corrections.md#p11-correction-subjects-final-escalation-and-launch-boundary)). P12 exports the transaction-participating entry functions; P6 owns the shared composite-write runner and receipt order. P12 does not depend on P11, so the graph has no cycle.
- P15 depends on P14 because P15 re-runs P14's Track A regression scenarios on the integrated candidate and compares them with P14's recorded results. The dependency is on P14's closed evidence and review, never on a human response.
- External: a published 2.1.0 package and a published 2.1.1 package on npm (for the baseline regression); an MCP SDK client for the required R32 connection (EB5); Codex 0.172 or a later Codex for the live native-writer check (optional, EB6); Windows, macOS, and Linux runners for D-041. A missing required external keeps the phase that needs it from acceptance; it is reported as blocked.

## Authority and Release Boundaries

Each step has one source authority, given once. Writing or accepting this plan authorizes no implementation and no publication.

| Step | Source authority | Asked when | Covers | Does not cover |
| --- | --- | --- | --- | --- |
| Formal documents (designs, this plan, PRD updates, backlog) | Owner approval of the Stage 1 proposal, 2026-12-08 | Already given | Documentation only | Code, tests, migration, release |
| Implementation | One second owner approval after the reviewed documentation package, set by the same Stage 1 approval | Once, before any W36 implementation phase starts | Every W36 phase P1 to P16 as planned | A live repair or migration of the owner's real Store, host config, or projects; a live release of a path claim in the owner's real Store; a version or digest change; publication |
| Phase close, including P14 and P15 | The phase-close rule of [PRD 14](../../prd/14-lifecycle-workflow-and-coverage-passes.md#phase-close-obligation-and-uat-gates) and the evidence rule of the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md#evidence-and-completion): the phase's required evidence, the Human Experience Review that the agent records, and a cross-provider review of the phase evidence (engagement instruction) | At each phase close | That phase; for P14, Track A candidate readiness; for P15, Tracks B to D candidate readiness and Wave close | A human acceptance gate; release; publication |
| Optional experience handoff | Human Experience Contract (completion communication, not a gate) | In the P14 and P15 readiness reports | One to three normal-use steps, what to notice, an invitation for feedback | Silence, refusal, or no feedback never blocks a close or creates an obligation |
| Significant change to this plan or its backlog | Owner gates of the [Wave model](../../../.make-docs/system/references/wave-model.md#owner-gates) | Only when such a change is proposed | That change | Routine edits of unfinished work that fit the plan |
| Release | `RELEASING.md`: the release pull request with the reviewed candidate digest, the maintainer's GitHub Release publication, and an npm maintainer's approval of the staged package with two-factor authentication | When the maintainer chooses to release a ready candidate | Version, candidate digest, publication | Anything this plan decides; readiness is not a release request |

No W36 phase has a human acceptance gate. The Human Experience Contract allows one only when the user, an accepted design or PRD, release authority, or safety authority defines it with its scope, reviewer, surface, question, and effect. The Stage 1 approval defines only the documentation approval and the second implementation approval; the seven designs, PRD 14, and the lifecycle reference define none for P14 or P15. So a missing owner response is not missing evidence. The real human steps stay where their sources put them: the second implementation approval, the Wave model owner gates, and the release and publication steps of `RELEASING.md`.

Ordinary W36 pull requests change no package version and no file in `.github/release-candidates/`. The maintainer release guards of P5 apply to this repository only; they are not consumer product rules.

## Output Contract

- Plan directory: `docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/`
- Existing PRDs to update: 00, 01, 03, 04, 06, 07, 09, 10, 14, 15, 17, 18, 24, 25, 28, 38, 39, 52, 53
- New PRD: `docs/prd/54-decision-authority-and-operating-modes.md`
- Requirement-history entries: the table above
- Shared PRD surfaces: `docs/prd/00-index.md`, `docs/prd/03-open-questions-and-risk-register.md`, `docs/prd/04-glossary.md`
- Work backlog (new): `docs/work/YYYY-MM-DD-w36-r0-setup-upgrade-and-durable-work-records/` with `00-index.md`, sixteen phase files, and one backlog-root `evidence.md` grouped by phase and case (filled as phases run, never pre-filled). The date in the directory name is the date the backlog is written; it is not backdated.

## Worker Ownership

Execution uses delegation. The coordinator writes nothing. Engagement routing is in the [plan decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md#engagement-instructions); it is not a product default.

| Worker | Scope | Write scope | Dependencies | Deliverables |
| --- | --- | --- | --- | --- |
| PRD owner-update worker | Existing PRD updates | `docs/prd/07`, `09`, `10`, `14`, `15`, `17`, `18`, `24`, `25`, `28`, `38`, `39`, `52`, `53`, `01`, `06` | Plan review passed | Surgical updates and history entries |
| New-PRD worker | PRD 54 | `docs/prd/54-decision-authority-and-operating-modes.md` | Plan review passed | One capability PRD |
| Assembly worker | Shared PRD files | `docs/prd/00-index.md`, `03`, `04` | Both PRD workers | Index, register, glossary |
| Backlog worker | W36 R0 backlog | The new W36 R0 `docs/work/` directory | PRD review passed | `00-index.md`, P1 to P16, and the `evidence.md` entry point |
| Validation worker | Checks and fixes | Findings report; fixes only in files of the stage under check | Each stage | Validator results |
| Implementation workers (after the second owner approval) | One per backlog phase | Source, tests, `packages/docs/template/`, `packages/skills/`, then dogfood copies | Phase dependencies above | Phase evidence |

## MCP Strategy

- Preferred: the Make Docs MCP server (`work_status`, `work_next`, `project_checkpoint`, validators), jdocmunch and jcodemunch for reading.
- Fallback: the installed `make-docs` CLI. Without the CLI or Store, the `docs/work/` files are the authority and each Store-backed step reports its exact failed operation.

## Validation

The plan stage closes when an independent cross-provider plan review returns ready. Each later stage has its own review. Implementation acceptance is in [07](07-coverage-maintenance-and-acceptance.md) and [08](08-validation-traceability.md).

Validation of this plan file set (documentation only):

- generated-document metadata validator on `00-overview.md` with zero findings;
- `make-docs project paths validate --scope content` and `make-docs project markdown validate` on every new file;
- a relative link and anchor check on every new file;
- `make-docs check performance-evidence` to confirm the plan adds no invalid profile.

These checks prove document shape only. They prove no runtime behavior.

## Intended Follow-On

This handoff is advisory-default-but-overridable: it is authoritative unless the user explicitly overrides it, and it is not a gate or precondition. Next step: after an independent plan review, update the PRD set from this plan, then write the backlog.

- Route: `prd-generation`
- Next Prompt: [plan-to-prd-change.prompt.md](../../../.make-docs/system/prompts/plan-to-prd-change.prompt.md)
- Why: The eight accepted designs change product behavior that current PRDs own, and MD-5 with MD-8 needs one new capability PRD. The PRDs must state the current contract before the backlog cites them.
- Coordinate Handoff: Carry W36 R0 into the requirement-history entries, the new PRD 54 source links, and the new docs/work/ backlog with the slug w36-r0-setup-upgrade-and-durable-work-records, dated on the day it is written.
