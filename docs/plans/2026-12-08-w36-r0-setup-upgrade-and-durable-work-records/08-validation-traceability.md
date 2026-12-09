# Validation Traceability

## Purpose

Map every design case to its backlog phase, its evidence owner, and its execution boundary. Every case below is a future test. None has run. This file proves nothing about runtime behavior; it only fixes who must prove what, and where.

Evidence owner: the implementation worker of the named phase records the evidence for that phase. The backlog has one backlog-root `evidence.md`, grouped by phase and case and linked from the backlog index and each phase file, as the coverage contract requires; no empty evidence file is made before work starts. P14 cases are owned by the Track A acceptance worker and P15 cases by the schema 10 acceptance worker. A cross-provider reviewer checks each phase's evidence before the phase closes. Stable backlog acceptance IDs stay separate from the design case IDs below, which keep their design prefixes.

Case IDs use design prefixes (MA-8): `MD12-` for MD-1/2, `MD7-`, `MD6-`, `MD4-`, `MD3-`, `MD5-`, `MD8-`, `MD10-`.

## Execution Boundaries

| ID | Boundary | What it proves | What it does not prove |
| --- | --- | --- | --- |
| EB1 | Source build, in-process and CLI fixtures, isolated temporary homes and Stores, test hooks for faults | Logic, CLI and MCP shared-path parity, atomicity under injected faults | Installed-package behavior, real harness writers |
| EB2 | Packed candidate tarball installed into an isolated npm prefix, source checkout absent | Installed runtime, shipped resources, invocation form | Published-version upgrade path |
| EB3 | Published baseline (npm 2.1.0, and 2.1.1 where named) to candidate, isolated | Real upgrade, real durable receipts, old-client refusal, byte and ownership snapshots | Other platforms |
| EB4 | D-041 installed-package matrix on Windows, macOS, Linux | Platform parity of core cases | Live harness behavior |
| EB5 | Authenticated MCP transport with a fixture key: a real MCP SDK client over stdio, started from a given command line (for MD12-R32, the exact command and arguments read from the updated native entry) | MCP surface beyond the access gate; a real client connection with a kept key | Native harness clients |
| EB6 | Real native harness binary (optional; when unavailable, reported as blocked; never required for acceptance) | Native writer forms and a native harness starting the server | Anything when blocked; it never replaces a required EB2, EB3, or EB5 case |
| EB7 | Maintainer CI fixture git repositories with stubbed npm and GitHub lookups | Release guard decisions | A real release |
| EB8 | Agent scenarios with the CLI, and with the CLI absent | Agentic twin text and cadence | Store behavior beyond what the CLI cases prove |
| EB9 | Human Experience Review recorded by the agent on real output (P14 for Track A, P15 for Tracks B to D), with an optional experience handoff to the owner | Promise fit within the recorded evidence | Automated correctness; a person's lived acceptance (no human acceptance gate is defined, see [Authority and Release Boundaries](00-overview.md#authority-and-release-boundaries)) |

## MD-1/2 (R1 to R38)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD12-R1 | P1 | EB1, EB3 |
| MD12-R2 | P1 | EB2, EB3 |
| MD12-R3 | P1 (Claude Code), P2 (Codex rerun) | EB1, EB3 |
| MD12-R4, R5, R20 | P1 | EB1 |
| MD12-R6 | P1 (P2 Codex rerun) | EB1, EB3 |
| MD12-R7 | P2 | EB1, EB3 |
| MD12-R8 | P2, P14 | Saved rewrite fixture in EB1 and EB3 (required); EB6 live writer optional |
| MD12-R9, R10, R12, R13 | P2 | EB1 |
| MD12-R11 | P2 | EB1, EB3 |
| MD12-R14, R15 | P2 | EB1 |
| MD12-R16 | P1 | EB1 |
| MD12-R17, R18 | P3 | EB2 |
| MD12-R19 | P1 | EB1 (fault hook) |
| MD12-R21, R22, R23 | P2 | EB1 (R22 fault hook) |
| MD12-R24 | P3 | EB2 (installed binary and package runner) |
| MD12-R25, R26, R27, R28 | P2 | EB1 |
| MD12-R29 | P2 | EB1, EB3 |
| MD12-R30 | P2 | EB1 |
| MD12-R31 | P2 | EB3 (older published CLI) |
| MD12-R32 | P14 | EB2 plus EB5 (required: real `npm install -g` into a new prefix, and a real MCP client started from the updated entry); EB4 for the matrix part; EB6 optional |
| MD12-R33 | P2 | EB1 |
| MD12-R34 | P2 | EB1 with real writers |
| MD12-R35 to R38 | P2 | EB1 (R35 and R37 also EB3) |
| MD12 Copilot key-rule case (plan addition) | P1 | EB1 |

## MD-7 (U1 to U43)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD7-U1 to U4 | P4 first, P14 final | EB2 in P4; EB3 in P14 |
| MD7-U5 to U11 | P4 | EB1, EB2 |
| MD7-U12 | P4, P14 | EB1; EB5 in P14 |
| MD7-U13 to U18 | P4 | EB1, EB2 |
| MD7-U19 | P4 | EB1 (fault hook) |
| MD7-U20 to U22 | P4 | EB1 |
| MD7-U23 | P4 (synthetic newer journal; counts for Track A), P15 (real schema 10 Store and 2.1.1) | EB1 in P4; EB3 in P15 |
| MD7-U24 to U26 | P4 | EB1, EB3 for U25 |
| MD7-U27 | P4 | EB1, EB2 |
| MD7-U28, U29 | P4 first, P14 final | EB1, EB2 in P4; EB3 in P14 (scenario 9); U29 plan output EB5 in P14 |
| MD7-U30 | P4; P14 when U43 finds a route | EB1 in P4; EB3 in P14 (scenario 9) only when U43 finds a route that makes a U30 state |
| MD7-U31 | P4 first, P14 final | EB1, EB2 in P4; EB3 in P14 (scenario 9) |
| MD7-U32, U33 | P4 | EB1 |
| MD7-U34 | P4 | EB1, EB2 |
| MD7-U35, U36 | P4 first, P14 final | EB1, EB2 in P4; EB3 in P14 (scenario 10) |
| MD7-U37, U38 | P4 | EB1 |
| MD7-U39 | P4 | EB1, EB2; variant (r): EB1 only (it needs fixture builds with different package versions) |
| MD7-U40 | P4 | EB1 (fault hook) |
| MD7-U41 | P4 | EB1 |
| MD7-U42 | P4, P14 | EB1 in P4; EB5 in P14 for the two diagnostic tools |
| MD7-U43 | P14 | EB3 (finite probe; no route found is a recorded limit) |

Not mapped, and not W36 acceptance: the deferred variants U32 (g) and (g2) of MD-7 D3.4 "Deferred, by name". Their IDs are references for separate tracked work (see the [integration record](../../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md#deferred-recovery-cleanup-work)). U32 and U34 are mapped for their in-scope parts only.

## MD-6 (V1 to V18)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD6-V1 to V18 | P5 | EB7 |

## MD-4 (T1 to T49)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD4-T1 to T6 | P7 | EB1 |
| MD4-T7 | P6 | EB1 with a schema 9 Store made by the published package |
| MD4-T8 | P6, P15 | EB1, EB3 |
| MD4-T9 | P8 | EB1, EB2 |
| MD4-T10 | P6 | EB1 |
| MD4-T11 | P7 | EB1 |
| MD4-T12 | P7, P15 | EB1, EB5 |
| MD4-T13 to T15 | P7 | EB1 |
| MD4-T16 | P15 | EB4 |
| MD4-T17 to T21 | P7 | EB1 (T20, T21 fault and concurrency hooks) |
| MD4-T22 to T24 | P8 | EB1 |
| MD4-T25, T26 | P6 | EB1 (T26 fault hook) |
| MD4-T27 | P7 | EB1 |
| MD4-T28 to T32 | P8 | EB1 |
| MD4-T33 | P7 | EB1 |
| MD4-T34 | P8 | EB1 |
| MD4-T35 | P7 | EB1 |
| MD4-T36 to T49 | P8 | EB1 (T46 fault hook; T42 per MA-5) |

## MD-3 (P1 to P12, R1 to R9, C1 to C14, L1 to L8, D1 to D5)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD3-P1, P3 to P12 | P9 | EB1 |
| MD3-P2 | P9, P15 | EB2 (two installations, different homes and prefixes), EB4 |
| MD3-R1 to R8 | P10 | EB1 |
| MD3-R9 | P10 | EB1, EB8 |
| MD3-C1 to C8, C10 to C14 | P11 | EB1 (C10, C11, C12 concurrency and fault hooks; C7 also in its active-scope form, W36-I5 to W36-I7) |
| MD3-C9 | P6 | EB1 |
| MD3-L1 to L8 | P11 | EB1 (L8 with a slow fake tool) |
| MD3-D1 to D4 | P10 | EB1 |
| MD3-D5 | P15 | EB4 |

## MD-5 (A1 to A32)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD5-A1 to A9, A11, A13 to A32 | P12 | EB1 (A8, A19, A20, A21, A29 to A31 concurrency and fault hooks) |
| MD5-A10 | P12 | EB8 (CLI absent) |
| MD5-A12 | P15 | EB4 |

## MD-8 (M1 to M25)

| Cases | Phase | Boundary |
| --- | --- | --- |
| MD8-M1 to M15, M17, M19 to M21, M23, M24 | P13 | EB8 with the CLI |
| MD8-M16, M22 | P13 | EB8 with the CLI absent |
| MD8-M18, M25 | P13 | EB8 with a denied Store fixture |

## MD-10 (D1 to D11, S1 to S13, K1 to K26)

Source: the [Checkout Path Claim Release and Machine Store Scope design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md). All cases use two independent synthetic project IDs, generic names, isolated homes and Stores (never an empty `MAKE_DOCS_HOME`), and a local bare Git repository as the shared remote. No personal project, ID, path, Store, or moved backup. None has run.

| Case | Scenario | Expected | Phase | Boundary |
| --- | --- | --- | --- | --- |
| MD10-D1 | A bound at P; A moved to X; B (made in a second isolated home) cloned at P; Track A build; status | `ownership-unverified`, `storeAvailable: true`, `pathClaim` (A, B, checkout, P, `release-unavailable-in-this-version`), plain next action; nothing written | P3 | EB1, EB2 |
| MD10-D2 | Same; checkout and move previews | `blocked`, same `pathClaim`; no "Resolve that claim" text | P3 | EB1 |
| MD10-D3 | Same; setup, each guarded command, a Store-backed project operation; CLI, native-rule, MCP | Each refusal keeps its code and `priorCode`, carries `pathClaim` and the same next action; no route names status for this cause | P3, P14 | EB1, EB5 |
| MD10-D4 | Status precedence: schema 6, 7, 8 legacy Stores; pending tool operation; an execution context with a selected Store | Legacy and tool results keep their next action and add `pathClaim`; status and previews name the same Store database | P3 | EB1 |
| MD10-D5 | Printed next action chain from status in each D3 surface | Ends in a terminal state of D.6; no repeat | P3 | EB1 |
| MD10-D6 | `setup remove` at X (declares A); at P before the move | X: refused before change, X unchanged. P: binding kept. Neither releases | P3 | EB1 |
| MD10-D7 | `setup store check` and `clean` (dry run and apply) with a foreign claim | Claim row unchanged; not a missing-folder item | P3 | EB1 |
| MD10-D8 | B declares A's `projectName` | `pathClaim.nameNotice` set | P3 | EB1 |
| MD10-D9 | Claims on a parent or nested kit path | Unaffected; only the exact platform key matches | P3 | EB1 |
| MD10-D10 | Agent with the CLI and with the CLI absent | Reports the claim; never edits Store, folders, or `projectId`; never infers identity from remote | P3 | EB8 |
| MD10-D11 | Windows drive, UNC, case-insensitive; macOS case-insensitive; Linux case-sensitive; symlink and junction aliases of P; recreated P | Same claim selection by platform key | P3, P14 | EB4 |
| MD10-S1 | `setup store check`, cwd = home, default Store in the isolated home | Same report as from a neutral folder | P3 | EB1, EB2 |
| MD10-S2 | cwd = project folder, non-project folder, file system root, folder with an invalid config | Same report on direct CLI | P3 | EB1 |
| MD10-S3 | `MAKE_DOCS_HOME` points to a Store inside cwd | Same report; no containment refusal | P3 | EB1 |
| MD10-S4 | MCP `setup_store_check` with explicit `targetRoot` containing the Store; and outside it | Refused as today; outside: admitted by that target's grant | P3, P14 | EB1, EB5 |
| MD10-S5 | MCP with no `targetRoot`, session cwd = home with no harness grant | Existing denial naming `make-docs setup store check` in a terminal; no containment refusal | P3, P14 | EB1, EB5 |
| MD10-S6 | MCP with no `targetRoot`, cwd = a granted project | Admitted; same Store report as CLI; no project containment | P3, P14 | EB1, EB5 |
| MD10-S7 | Native-rule route as S5 and S6 | The existing native-rule outcome: refusal or denial with the direct CLI route; no new native maintenance route; no containment refusal for the implicit cwd | P3 | EB1 |
| MD10-S8 | Symlinked Store file, changed-outside (check reads; clean refuses), newer schema, corrupt, Store inside a bound checkout | Same code from every folder | P3 | EB1 |
| MD10-S9 | `setup store clean` from home | Works; backup; no checkout row changed | P3 | EB1 |
| MD10-S10 | A project operation from home with no project | Containment refusal; next action never aims at the same folder | P3 | EB1 |
| MD10-S11 | A machine call then a project call in the same process and the same MCP server, with a target that fails containment or grant | The project call applies its own checks and refuses | P3 | EB1 |
| MD10-S12 | CLI flags and help | Unchanged; `--target-root` refused | P3 | EB1 |
| MD10-S13 | User data roots on Windows, macOS, Linux; cwd = profile and parent of the data root | Same result | P3, P14 | EB4 |
| MD10-K1 | Schema 10 build and Store; release preview at P | Read-only (rows, lock files, project bytes and times, config, host config equal); all K.4 fields; reclaim prerequisites reported, never guaranteed; digest | P16 | EB1 |
| MD10-K2 | Direct CLI apply | One row released (NULL path, generation + 1), one release record, one receipt; all else equal; follow-up `portable-unregistered` naming `setup --adopt` | P16 | EB1 |
| MD10-K3 | Then `setup --adopt` for B (distinct names) | New B checkout at P; A rows unchanged since K2; guarded commands work | P16 | EB1 |
| MD10-K4 | B declares A's `projectName` | Preview name notice; apply releases only; follow-up names the file and field; adopt refused on the name; nothing renamed or merged; after B's name changes, adopt works | P16 | EB1 |
| MD10-K5 | Fault after commit before reply; retry | `already-recorded`, `receiptIsCurrent: true`, one receipt | P16, P15 | EB1 |
| MD10-K6 | R1, reclaim, R2, replay R1 | `already-recorded` for R1, `receiptIsCurrent: false`, current state of R2 reported; nothing written | P16, P15 | EB1 |
| MD10-K7 | Each reviewed fact changes (occupant config, generation, path key, lock, operation, tool operation, assignment, Store selection, schema) | `release-review-stale`; nothing changed | P16, P15 | EB1 |
| MD10-K8 | Two applies at once; apply against reclaim; apply against B adopt | Per K.6 rows 5, 6, 9; never two releases of one generation | P16, P15 | EB1 |
| MD10-K9 | Fault between the row update and commit | Rollback to bound; no record or receipt; rerun works | P16, P15 | EB1 |
| MD10-K10 | Follow-up read error, denial, another writer binds P first | `release: completed` with receipt and a separate follow-up status | P16, P15 | EB1 |
| MD10-K11 | Holder pending or failed operation; live lock; dead lock; owner-uncertain lock; pending tool op; open factory assignment | Each blocker, code, and text of K.3; dead lock clears with Store clean; uncertain names Store check; nothing changed | P16 | EB1 |
| MD10-K12 | Holder has an active work claim and open units | Release admitted; work rows byte-equal; preview count shown | P16 | EB1 |
| MD10-K13 | Missing P; no config; malformed config; no `projectId`; same ID; two rows on one key; parent or nested path | Not admissible with K.3 outcomes | P16 | EB1 |
| MD10-K14 | MCP apply with `allowWrite` and digest under B's grant; native-rule apply; MCP preview | Apply `store-denied` naming A and the CLI command, nothing written; preview admitted | P16, P15 | EB1, EB5 |
| MD10-K15 | New build; release preview and apply on schema 6, 7, 8, 9; schema 9 without `factory_assignments`; schema 10 with a forged released row | Read-only facts and `store-conversion-needed`; apply writes nothing; missing table and forged state `store-unsafe` | P16 | EB1 |
| MD10-K16 | Schema 9 Store, foreign claim at P; `make-docs setup` at P; also dry run and decline | Store-only conversion reviewed and committed first, with its Store-scoped receipt; no checkout bound for A or B, no register, quiescence, or project receipt row, no project file change; then the unchanged claim stops setup and names the release preview; no loop. Dry run and decline change nothing | P6, P16 | EB1 |
| MD10-K17 | Published 2.1.0 and 2.1.1 clients against a schema 10 Store with a released row: status, setup, a guarded command, `project list`, Store check, Store clean, MCP status | Refusal or failure; no Store row or file change; no access derived from a released row |  P16, P15 | EB1, EB3 |
| MD10-K18 | X declares A with saved ledger, evidence, and ownership facts; move preview and apply with the released source | Candidate shown without path calls; apply binds X, ends the release once, writes the move receipt; retry `already-completed` | P16 | EB1 |
| MD10-K19 | Reclaim without ledger (after removal), with unreadable evidence, zero facts, claimed X | Blocked with reason and the registration route; registration makes a new checkout and inherits nothing | P16 | EB1 |
| MD10-K20 | Setup at X when every checkout of A is released | `checkout-released` naming move preview and registration; no rebind | P16 | EB1 |
| MD10-K21 | Every inventory reader with a released row present | Bound-row rule holds; listing and name texts show "released"; source test passes | P16 | EB1 |
| MD10-K22 | Store check, clean, backup, and restore with released rows | Rows kept (`keep`); not a missing-folder or backup-folder item; restore keeps the release table | P16 | EB1 |
| MD10-K23 | Platform path forms of D11 for release and reclaim | Same selection; no file call with a released row | P16, P15 | EB1, EB4 |
| MD10-K24 | The moved folder X across K1 to K17 | Bytes and times equal; never read unless X is the explicit target (K18 to K20) | P16 | EB1 |
| MD10-K25 | MCP profiles `setup`, `all`, `core`, `backlog` | Listed in `setup` and `all`; refused outside | P16, P15 | EB1, EB5 |
| MD10-K26 | Agent twin with release, through CLI and MCP | Applies only in a terminal under an instruction that covers the exact claim; through MCP gives the command and stops | P16 | EB8 |

## Plan Integration Cases

These cases are added by the plan for the review 1 and review 2 corrections, and for the MD-10 amendment (W36-I14, W36-I15). They test the joins between phases that no single design case names. Prefix `W36-I` keeps them apart from design case IDs. None has run.

| Case | Finding | Scenario | Expected | Phase | Boundary |
| --- | --- | --- | --- | --- | --- |
| W36-I1 | F1 | A `named-work` scope S1 whose `expires-at` has passed is still stored `active`. `scope start` names the same stage and the same paths, spelled differently. | S2 starts. The S1 row and its end-condition rows are byte-equal before and after. No `scope-end` entry for S1. Reads before and after write nothing. Only S2 is applicable. S1 stays not applicable for good. | P12 | EB1 |
| W36-I2 | F1 | A coordinate scope S1 is effectively `active`. The work store takes charge, so the coordinate gets a `wu-` alias. `scope start` names the `wu-` key. | `scope-exists` naming S1. Nothing written. | P12 | EB1 |
| W36-I3 | F1, R2-F1 | S1 on a coordinate unit is stored and effectively `active`. The unit closes through `work close`. No read, resume, or agent runs while it is closed, and no scope starts or ends. A person then changes the unit's recorded status in its work file, and a checkpoint sync imports the reopen through `putWorkUnit`. | The close transaction wrote one `target-closed` row for S1. After the reopen, S1 is effectively `ended` with reason `end-condition` and is in no applicable or governing set; a `scope-delegation` write that names it is refused `scope-ended` and saves nothing; the MD-8 resume line does not show it. The S1 row is byte-equal, with no `scope-end` entry. Every read writes nothing (row bytes and counts equal). An explicit `scope end` of S1 then records reason `end-condition` with the row's condition. A new `scope start` on the reopened target succeeds with no `scope-exists`. | P12 | EB1 |
| W36-I4 | F1 | Two `scope start` calls for the same exact target run at once. | One commits; the other gets `scope-exists` naming the winner. | P12, P15 | EB1 (concurrency hook) |
| W36-I5 | F3 | MD-3 C7 with an active scope: the owner says yes. | One write saves the `final-escalation` grant with its permitted selection and one `owner-answer` `DL-n`; the result names both. Replay with the same request returns both as `already-recorded`. A fault after the grant insert saves neither. The same request ID with another digest gets `request-id-conflict`. | P11 | EB1 (fault hook) |
| W36-I6 | F3 | Same as W36-I5, but the entry check refuses (`scope-target-mismatch`). | Nothing saved by that write. The foreman saves the grant alone with a new request ID, reports once that capture was unavailable, and the owner is asked once in total. | P11 | EB1, EB8 |
| W36-I7 | F3 | An existing owner instruction already authorizes one final attempt for this workflow, and a scope is active. | Saved once as a `run` grant with its `owner-answer`; the attempt then runs with no question (C6). A pattern import from another installation brings no grant. | P11 | EB1, EB8 |
| W36-I8 | F4 | A stale project, through CLI and MCP, for each row of the P4 inventory. | Each guarded operation refuses before any write with the D4 code and recovery. Each unguarded operation runs with its existing guards only. A newer-schema, access, or safety refusal keeps its own message. Another project in the same Store is not refused. | P4, P14 | EB1, EB2; EB5 in P14 |
| W36-I9 | F4 | A stale project: a guarded command refuses; the person runs the printed recovery; then runs the command again. Also a prepared `project layout apply` across the repair. | The recovery is never refused for the same reason; the original command then works. The prepared layout stops at its byte proof and works after a new prepare. | P4, P14 | EB1, EB3 |
| W36-I10 | F2, R2-F2 | P14 on a candidate packed from a commit that holds closed P1 to P5 and no schema 10 code. | Every Track A case runs at its required boundary. P14 closes on its evidence, its recorded Human Experience Review, and its cross-provider review, with no Store-track phase and no wait for an owner response. The readiness report carries an optional experience handoff; silence or no feedback does not block the close. | P14 | EB2, EB3, EB4, EB5, EB9 |
| W36-I11 | R2-F1 | The target unit of a `coordinate` scope is closed. `scope start` names it. Later the unit is reopened by an imported file status change, with no read while closed. | The start succeeds and writes the scope, its `scope-start` entry, and its `target-closed` row in one transaction. The start result and the one-line repeat say it ended at start and delegates nothing. After the reopen it stays effectively `ended`. A new `scope start` after the reopen succeeds and is the only applicable scope. | P12 | EB1 |
| W36-I12 | R2-F1 | Close forms: (a) a close refused by `factory-assignment-open` or by another holder's live claim; (b) a fault injected after the row insert and before commit; (c) a scope started with the coordinate key, then the work store takes charge and the close is written under the `wu-` key; (d) close, reopen, and close again; (e) project delete; (f) the schema 9 to 10 migration. | (a) and (b): no row and no unit change. (c): the row is written, because both keys resolve to the same unit. (d): one row only, the first close's. (e): the rows go with the project. (f): the table exists empty with its triggers, and the catalog, backup list, and delete list name it. | P12 (a to e), P6 (f) | EB1 (fault hook) |
| W36-I13 | R2-F4 | A trusted project with one asset of each `other-managed` kind of the [P4 trust table](01-track-a-setup-and-upgrade.md#p4-trust-prerequisites-source): an edited `file:` system asset; a stale `file:` system asset (intact, running body differs); a `file:` system asset whose record fails its system-asset predicate (untrusted); a missing selected Skill output; an edited selected Skill payload file; a selected Skill path under a symlinked parent folder; a selected Skill output with no file record; an exposure link in its recorded `symlink` form. Each through CLI and MCP, one asset at a time. | `setup_compatibility_check` and `project state status` show the same D1 item. Each guarded operation of the P4 inventory refuses before any write: `managed-asset-conflict` for edited, missing, untracked, or untrusted; `upgrade-required` for stale `file:`; `managed-asset-unsafe` with no command for the symlinked parent. The recorded exposure link alone is not `unsafe` and is never followed. A Skill file's freshness is `not-checked` and changes nothing. Unguarded operations (work, checkpoint, Store maintenance, machine commands, another project) are not refused. The printed recovery runs, and the original command then works (unsafe: after the person removes the link). | P4, P14 | EB1, EB2; EB5 in P14 |
| W36-I14 | MD-10 | Published 2.1.1 sets up A at P in home H1. B is set up in H2, committed, pushed to a local bare repository. A moved to X. B cloned at P. The integrated candidate in H1: status, setup (Store conversion), release preview, apply, follow-up, `setup --adopt --yes`, a guarded command, a repeat | Each step as MD10-D1, K16 (Store-only conversion before any checkout identity check), K1 to K3, K5; A's rows equal except the claim state and one release record; X equal; A and B IDs never joined | P15 | EB3 |
| W36-I15 | MD-10 | For each refusal surface at P (CLI, native-rule, MCP), follow the printed next action up to four steps, in a Track A build and in a schema 10 build | A terminal state of D.6; no repeated command without a state change | P3, P16, P14 | EB1, EB3, EB5 |

## Human Experience Review (EB9)

P14 reviews every Track A promise and P15 every Tracks B to D and P16 promise of the [overview map](00-overview.md#human-experience-propagation) on real output.

## Limits Kept Apart

- Source proof: facts read from code at base `4aabf926`. Not behavior.
- Tested baseline: the research fixtures in the two evidence folders. They show the defects, not the fixes.
- Future acceptance: every case in this file. Until it runs, the related promise is a target, not a fact.
- Document checks on this plan prove structure only.
- Reported: the owner-reported ownership case. No author reproduced it. H1 is a conditional source-derived hypothesis for the ownership refusal and no-op only, not a diagnosis.
- Reported: the owner's path replacement and Store check cases (MD-10). No author reproduced them. Source-derived hypotheses stay hypotheses.
- Deferred: a guarantee for refusals after admission of a recovery apply, and its Windows session cleanup behavior (MD-7 D3.4). No W36 case claims it.
