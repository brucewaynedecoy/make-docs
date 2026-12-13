# Store Schema 10 Migration (Backlog Phase P6)

## Purpose

Plan the one Store schema step from version 9 to version 10. It holds every new table and column of MD-4, MD-3, and MD-5, and the MD-10 checkout claim state. MD-8 adds no table. MD-1/2, MD-6, and MD-7 add nothing. The joint authority is the [Store Schema Step](../../designs/2026-12-08-work-evidence-history.md#store-schema-step) of the work evidence history design. This file makes it concrete. It adds no second schema bump for any feature (DR-2, SD-14).

P6 also builds the MD-4 event core (insert, projection, default read, compat route of `work evidence record`), because the migration must build the projections and the old writer must not write the obsolete table after migration.

P6 also owns the shared composite-write runner that every schema 10 writer uses (review 1 finding F3). It runs the joint order once: shape checks before the transaction; one `BEGIN IMMEDIATE`; receipt lookup in `store_request_receipts` by operation and request ID (same digest returns the stored result marked `already-recorded`; another digest refuses `request-id-conflict`); then the caller's state checks and writes as callbacks that receive the open transaction; then the receipt row with the written IDs in component order; then commit. A refusal or fault inside a callback rolls back everything, so no receipt is written. No external tool runs inside it. P7 (evidence), P11 (factory), and P12 (decision) writers call this runner. None of them opens its own transaction for a composite write.

## Current Facts (Source, base `4aabf926`)

- `packages/cli/src/store/database.ts`: `CURRENT_STORE_SCHEMA_VERSION = 9`. Migrations are an ordered list; version 9 is "W30 R0 P2 factory tables". Each migration installs the Store write guard triggers of the tables it creates (R-WRITE-GUARD-3) and inserts one `store_schema_journal` row.
- Ordinary open of a supported older Store throws `StoreMigrationRequiredError` ("requires the explicit checkpoint-9 migration ... Run the reviewed Make Docs update or setup migration"). A newer Store throws `StoreSchemaNewerError` with code `store-unavailable` and cause "The Store uses schema version N, but this CLI supports up to version M."
- `packages/cli/src/store/table-catalog.ts` names every table with record class and maintenance class, and states `STORE_TABLE_CATALOG_PHYSICAL_SCHEMA_VERSION = 9`. A change to any entry changes the catalog digest.
- `packages/cli/src/store/factory-store-schema.ts`: `factory_assignments` (status list, `round_count`, `history_json` of at most 20 items, open-job unique index, final-status trigger), `factory_grants` (scope, `spent_at` only for `once`), `factory_grant_uses` (no foreign key to grants, so use rows outlive a revoke), `factory_machine_tools` (`capabilities_json`).
- `deleteProjectRows` removes `run_evidence`, runs, and `work_evidence` for a project.

## Exhaustive Inventory

Every table, column, and index below is created in the one migration. The plan review 2 correction adds one table, `decision_scope_end_conditions`, and removes the attempt 2 column `predecessor_scope_id` and its index; both stay inside this one step. Column rules are the designs' rules; types follow the existing schema style (`TEXT` with `CHECK`, `INTEGER`, JSON as checked `TEXT`). Every new table gets the Store write guard triggers.

### MD-4 tables

`work_evidence_events` (historical evidence; never removed by maintenance):

| Column | Rule |
| --- | --- |
| `project_id` | Project. Part of the primary key. |
| `seq` | Integer, Store-wide, increasing, set at insert. Unique across the Store. Never copied between Stores. |
| `event_id` | 1 to 160 characters of `[A-Za-z0-9._:-]`. Primary key `(project_id, event_id)`. |
| `unit_key` | First-write unit key. Never changes. |
| `wave_slug`, `phase_path` | Phase reads and compatibility. |
| `target_coordinate` | Display only. |
| `evidence_kind` | 1 to 64 characters. |
| `schema` | `typed`, `free-form`, `legacy-untyped`. |
| `payload` | JSON, at most 64 KiB. |
| `payload_digest` | `sha256:` plus 64 lower-case hex. |
| `origin` | `recorded`, `checkpoint`, `compat`, `import`, `legacy-baseline`. |
| `checkpoint_id` | Nullable. |
| `checkout_id` | Nullable; never a path. |
| `legacy_repo_root` | Only on `legacy-baseline`; excluded from IDs and digests; redacted on export. |
| `recorded_at` | Display only; never decides order. |
| `source_seq` | Only on imported events. |
| `merge` | `applied` or `history-only`; set once. |

Indexes: unique `(seq)`; `(project_id, unit_key, evidence_kind, seq)` for current and history reads; `(project_id, checkpoint_id)` for closure checks; `(project_id, wave_slug, phase_path, seq)` for phase reads. A trigger refuses any `UPDATE` or `DELETE` except the scoped project delete (events are immutable).

`work_evidence_unit_aliases` (historical evidence): `project_id`, `alias_key`, `canonical_key`, `reason` (`promoted`, `moved`), `recorded_at`. Primary key `(project_id, alias_key)`. Index `(project_id, canonical_key)`. Cycle refusal is enforced in the insert path under the transaction.

`work_evidence_current` (Store-cached, rebuildable): `project_id`, `canonical_key`, `evidence_kind`, `projection` (JSON), `last_event_id`. Primary key `(project_id, canonical_key, evidence_kind)`.

`work_evidence_findings` (Store-cached, rebuildable): `project_id`, `canonical_key`, `finding_id` (1 to 80 characters), `severity`, `summary`, `state` (`open`, `resolved`, `superseded`), `opened_event_id`, `closed_event_id`, `superseded_by`. Primary key `(project_id, canonical_key, finding_id)`. Index `(project_id, canonical_key, state)`.

### Joint table

`store_request_receipts` (historical evidence, kept with the records it describes): `project_id`, `operation`, `request_id`, `request_digest`, `subject_key` (first-write value or null; never rewritten), `result` (JSON with written IDs in component order), `recorded_at`. Primary key `(project_id, operation, request_id)`. Index `(project_id, subject_key)`.

### MD-3 tables

`factory_patterns`: `pattern_id` (`fp-` plus UUID, primary key), `display_name`, `display_name_key` (Unicode NFC, then case-folded; unique), `created_at`, `entry_version`.

`factory_pattern_revisions`: `pattern_id`, `revision` (integer), `manifest_digest`, `manifest` (canonical JSON), `display_name_at_creation`, `description`, `created_at`. Primary key `(pattern_id, revision)`. Index `(manifest_digest)`.

`factory_pattern_blobs`: `digest` (primary key), `kind`, `name`, `version`, `size_bytes` (at most 256 KiB), `body`. Blobs are shared by digest across revisions.

`factory_correction_subjects` (historical evidence): `subject_id` (`cs-` or `cs-legacy-` plus 24 hex; primary key), `project_id`, `canonical_key`, `root_finding_id` (null for legacy subjects), `rounds_used`, `final_allowance` (`off`, `available`, `used`), `last_failure_code`, `status` (`open`, `limit-reached`, `terminal`, `resolved`, `merged`), `merged_into`, `created_at`, `updated_at`, `entry_version`. Index `(project_id, canonical_key, status)`.

`factory_correction_subject_findings` (historical evidence): `project_id`, `subject_id`, `finding_id`, `unit_key_at_link` (never rewritten), `linked_at`. Primary key `(project_id, subject_id, finding_id, unit_key_at_link)` (widened by implementation decision #39, so a finding ID reused on another unit keeps its own link). Index `(project_id, finding_id)`.

Added columns on existing factory tables (existing rows get null, which reads as today's behavior):

| Table | Column | Source in the designs |
| --- | --- | --- |
| `factory_assignments` | `launch_state` (`reserved`, `launching`, `not-started`, or null) | MD-3 Launch Boundary; joint table |
| `factory_assignments` | `launch_correlation` | MD-3 Launch Boundary; joint table |
| `factory_assignments` | `requested_selection_json` (`{provider, model, effort}` parts or `tool-default`) | MD-3 Model Routing: "records requested selection" (PD-5) |
| `factory_assignments` | `observed_selection_json` (`{provider, model, effort, source}` and per-part result) | MD-3 Model Routing: "observation fields" (PD-5) |
| `factory_assignments` | `attempt_kind` (`normal` or `final-escalation`, null reads as `normal`) | MD-3 Final Escalation (PD-5) |
| `factory_assignments` | `request_id` | Joint request IDs; links to its receipt (PD-5) |
| `factory_grant_uses` | `released_at`, `release_reason` (the release marker) | MD-3 spend policy; joint table |
| `factory_grant_uses` | `subject_ids_json` | MD-3 Reset: "writes the use row with the subject IDs" (PD-5) |
| `factory_grants` | `permitted_selection_json` (required by the writer when the action is `final-escalation`) | MD-3 Final Escalation: "The grant also names the selection it permits" (PD-5) |
| `factory_machine_tools` | `selection_catalog_json` (entries `{provider, model, efforts[], source, observedAt, toolVersion}`) | MD-3 Model Routing catalog (PD-5) |

PD-5 in the [plan decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md) explains these seven completions (the four `factory_assignments` selection, attempt, and request columns, `subject_ids_json`, `permitted_selection_json`, and `selection_catalog_json`). The designs require the behavior but the joint table did not list the column. The plan review may move any of them into an existing JSON column instead; it may not drop the behavior.

The `final-escalation` grant release also clears `factory_grants.spent_at` in the same transaction for a `once` grant that still exists and has not expired. A revoked grant row is gone, so it is never revived.

### MD-5 tables

`decision_scopes` (historical evidence): `scope_id` (`ds-` plus UUID; primary key), `project_id`, `name`, `target_kind` (`run`, `coordinate`, `named-work`), `target_json` (the target as the owner gave it: run ID, coordinate, or stage plus paths), `target_key` (the canonical target key, see below; set once at start, never rewritten), `delegation_json` (categories), `also_stop_json`, `mode` (`check-in`, `decision-log`), `end_json` (`target-closed`, `run-ended`, `named-event`, `expires-at`), `source_json` (reference, time, summary of at most 240 characters), `owner_label`, `status` (`active`, `ended`, `revoked`), `status_reason`, `status_actor`, `status_at`, `version`, `next_number`, `created_at`. Indexes: `(project_id, status, target_kind)` (not unique) for the start check, the applicable-set read, and the close hook below. There is no unique index over the target. A stored status is not the effective status, so no index can enforce the `scope-exists` rule. The rule is enforced in the start transaction below.

#### Scope start uniqueness (review 1 finding F1)

The accepted rule ([MD-5 Scope States and Transitions](../../designs/2026-12-08-scoped-decision-authority-and-log.md#scope-states-and-transitions)) refuses `scope-exists` only when an **effectively** `active` scope has the same exact target. A scope whose end condition holds can still be stored `active`, and only an explicit `scope end` changes its stored status. A partial unique index over the stored status would refuse a legitimate new start, and an index over a time-dependent predicate is not possible in SQLite. So the plan enforces the rule in the serialized write instead.

Canonical target key, computed by one P12 function before the transaction (shape only) and again under the transaction (resolution):

| `target_kind` | `target_key` |
| --- | --- |
| `run` | `run:` plus the lifecycle run ID. |
| `coordinate` | `coordinate:` plus the canonical MD-4 key after `resolve` at start time. |
| `named-work` | `named-work:` plus the stage name and the canonical JSON array of the paths after the existing path normalization, sorted and without duplicates. Spelling never decides equality. |

`target_key` is a first-write value. It is never rewritten when a later alias is added. Equality under the transaction is: same project, same `target_kind`, and `resolve(stored target_key) = resolve(new target_key)`, where `resolve` follows `work_evidence_unit_aliases` for a `coordinate` key and is the identity for the other kinds. This is the same alias comparison that MD-4 uses for `subject_key`.

`scope start` transaction (inside the P6 composite-write runner, after the receipt lookup; one `BEGIN IMMEDIATE`; the transaction time `now` is read once):

1. Read every row with this project, stored status `active`, and this `target_kind` (index above). The set is small; nothing else is scanned.
2. Keep the rows whose resolved target equals the new resolved target.
3. For each kept row, compute the effective status with the read-only function of [Permanent scope end](#permanent-scope-end-review-2-finding-r2-f1) at `now`.
4. When any kept row is effectively `active`, refuse `scope-exists` and name that scope. Nothing is written.
5. Otherwise, insert the new scope and its `scope-start` entry (DL-1). When the new scope's `coordinate` target is closed in this transaction's state, also insert its `target-closed` end-condition row (see below). No kept row is updated. Its stored status, version, entries, and end-condition rows stay as they were. No `scope-end` entry is written for it.

#### Permanent scope end (review 2 finding R2-F1)

The accepted rule: an `active` scope whose end condition holds is effectively `ended`, a scope never reopens, and only an explicit `scope end` moves the stored status ([MD-5 Scope States and Transitions](../../designs/2026-12-08-scoped-decision-authority-and-log.md#scope-states-and-transitions)). Two of the Store-checkable end conditions are final in source. One is not:

| End condition | Can it stop holding? (source at base `4aabf926`) | Durable fact the effective status reads |
| --- | --- | --- |
| `expires-at` | No. The transaction time only moves past it. | The stored `end_json` and the transaction time `now`. |
| `run-ended` | No. `lifecycle.complete`, `lifecycle.fail`, and `lifecycle.abandon` are terminal (`operations/lifecycle/registry-ops.ts:331` to `:333`); `lifecycle.resume` leaves only `paused` (`:286`). | The run record's terminal status. |
| `target-closed` for a `coordinate` target | Yes. A closed unit reopens when a person changes its recorded status in its work file (the queue's `ancestor-closed` next step, `operations/work/work-store/catalog.ts:981`) and sync imports it (`operations/work/work-store/sync.ts:1766`, `mergedStatus`) through `putWorkUnit` (`store/work-store.ts:440`). | A new insert-once row in `decision_scope_end_conditions`, written by the transaction that commits the close. |

`decision_scope_end_conditions` (historical evidence; new in schema 10): `project_id`, `scope_id`, `condition` (`target-closed`), `observed_unit_key` (the canonical MD-4 key of the closed unit at the close), `observed_operation` (the operation ID whose transaction wrote it), `observed_at` (display only). Primary key `(scope_id, condition)`. The insert is `INSERT ... ON CONFLICT DO NOTHING`, so the first close is kept and a later close adds nothing. A trigger refuses any `UPDATE` or `DELETE` except the scoped project delete. Store write guard triggers as for every new table.

Writer (the close hook). Every unit status write in the Store goes through `putWorkUnit` (`store/work-store.ts:440`; the only `UPDATE` and `INSERT` of `work_units.status` are at `:502` and `:510`; the note update at `:648` does not touch status). Its callers are `work close` (`operations/work/work-queue/queue.ts:970`), `work report` (`queue.ts:905`), and the sync import and take-charge paths (`sync.ts:1110` to `:1672`). P12 adds one call inside `putWorkUnit`, in its existing transaction, when the written status is `closed` and the stored status was not `closed` or the unit is new (the same transition test as `work-store.ts:467`). The call reads the stored `active` `coordinate` scopes of the project (the non-unique index), keeps those whose resolved `target_key` equals the resolved MD-4 key of the closing unit (the same alias rule as the start check), and inserts one `target-closed` row for each. It changes no scope row, no stored status, and no decision log entry. A close that the existing checks refuse (`factory-assignment-open`, a live claim, a version conflict) or that fails later in its transaction rolls back, so no row stays.

Effective status, one read-only P12 function, called by every read, refusal, and write. It never writes:

1. Stored `ended` or `revoked`: that status.
2. Else `ended` with reason `end-condition` when any of these holds: a `decision_scope_end_conditions` row exists for the scope; `expires-at` ≤ `now`; the `run` target's run has a terminal status; the `coordinate` target is closed now.
3. Else `active`.

Each fact in step 2 is final once it holds, so a scope that was effectively ended stays ended after its target reopens, with no successor, no read during the closed interval, and no explicit `scope end`. The explicit `scope end` stays the only stored status change; it records reason `end-condition` and names the condition, taking `observed_at` from the row when there is one.

Scope started on a closed target: `scope start` succeeds (the accepted state table has no refusal for it). Step 5 above writes the row in the start transaction, because the target is already closed. The start result and the one-line repeat say that the scope ended at start because its target is closed, and that it delegates nothing. After a reopen, the owner starts a new scope.

Limits, said plainly. The row records only closes that the Store commits. A close made and undone in a work file between two syncs never reaches the Store, so it was never a Store-checkable end condition; an agent that sees it uses the explicit `scope end`, as the accepted design already says for conditions the Store cannot see. A deleted unit (`deleteWorkUnit`, `work-store.ts:534`) is not a close; the design defines no end for it, and this plan adds none. `expires-at` uses the transaction clock, as the design says; the plan adds no clock rule.

Why this shape: the `target-closed` condition is the only Store-checkable condition that can stop holding, and its only Store writer is `putWorkUnit`. A row written by that existing write transaction is durable, needs no history the Store does not hold, and keeps reads and refused writes read-only. PD-21 in the plan decision record records the alternatives, including the predecessor link of attempt 2, which this replaces.

Migration behavior: `decision_scopes`, `decision_log_entries`, and `decision_scope_end_conditions` are new in schema 10. Schema 9 has no scope data, so the migration creates the empty tables, indexes, and triggers only. Nothing is converted, inferred, or cleaned up, and no owner action is needed after the upgrade.

`decision_log_entries` (historical evidence): `entry_id` (`de-` plus 24 hex; primary key), `scope_id`, `project_id`, `number`, `request_id`, `kind` (`owner-answer`, `agent-decision`, `overrule`, `scope-start`, `scope-change`, `scope-end`), `subject`, `background` (at most 600 characters), `pick`, `option_not_picked`, `reason`, `basis` (`scope-delegation`, `existing-authority`, `owner`), `basis_source`, `work_json`, `affected_refs_json`, `convenience` with `redo_cost`, `supersedes`, `overrule_effect`, `actor_json`, `scope_version`, `recorded_at`. Unique `(scope_id, number)`; unique `(scope_id, request_id)`; partial unique `(supersedes) WHERE kind = 'overrule'` for `already-overruled`. Immutable trigger as for events.

### MD-10 checkout claim state

Source: [MD-10 K.1](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md#part-k-path-claim-release-and-reclaim-schema-10-p6-and-p16). P16 adds behavior only.

- Rebuild `installation_checkouts` with the schema 7 rebuild form (foreign key enforcement off, copy, rename, `PRAGMA foreign_key_check` before commit). Columns: `checkout_id` (primary key), `project_id NOT NULL`, `root_path TEXT UNIQUE` (nullable), `created_at NOT NULL`, `root_path_key` (nullable), `verified_at`, `verification_json`, `claim_state` (`bound` or `released`, default `bound`), `claim_generation` (integer, at least 0, default 0). Table check: bound rows have a path and key; released rows have neither. The plain index on `root_path_key` is rebuilt; no new unique key is added on it.
- New table `installation_checkout_releases`: `release_id` (primary key), `checkout_id` (references `installation_checkouts`, no cascade), `generation`, `project_id`, `released_root_path`, `released_root_key`, `occupant_project_id`, `occupant_config_digest`, `review_digest`, `ledger_digest`, `evidence_digest`, `released_at`, `ended_at`, `ended_by` (null or `reclaim`), `end_receipt_id`; unique `(checkout_id, generation)`; a partial unique index for one open release per checkout (`WHERE ended_at IS NULL`); Store write guard triggers; an end-once trigger that allows only setting the three `ended_*` fields once from NULL.
- The release table joins `STORE_ROLLBACK_MARKER_TABLES`, the table catalog (class `keep`; release and reclaim as writers of `installation_checkouts`), the backup list, the compatibility list, and the R-MIN-2 rows.

### What does not change

`work_evidence` (v9) stays as "obsolete and removable after migration" (DR-4). Router ownership records, harness receipt JSON, and the global config `mcpConnection` records stay byte for byte. The migration never re-redacts, re-fingerprints, or normalizes them. Checkout IDs, project IDs, paths, verification, and every row that references a checkout stay.

## Migration Procedure

Route: only the existing explicit migration route (reviewed update or setup migration). Never at ordinary open.

Store-only order (PRD 38 R-DB-5 and R-DB-8; PRD 07 R-SETUP-CLI-39; MD-10 K.9). When setup offers this migration at a project folder, the migration is a Store-only prerequisite: select and admit the Store; review and, when approved, run the steps below under the existing bootstrap and exclusive Store coordination; commit the Store-scoped journal row, receipt, and version; only then evaluate the target's checkout identity and project state. The migration binds no checkout, updates no project register row, writes no project quiescence or project receipt record, and changes no project file. It needs no project config ownership at the target and no project receipt as a precondition. A foreign path claim at the target does not block it, and it never depends on a path claim release. After commit, a foreign claim is unchanged, and setup stops with the PRD 39 R-CHECKOUT-14 next action. Dry run and decline change nothing. A pending, busy, or unsafe Store keeps its existing typed outcome. This order adds no recovery cleanup, rollback, or session equality promise; PRD 38 R-DB-3 is unchanged.

1. Preconditions, outside the writer lock: Store access and safety checks pass; the Store is at version 9; the existing quiescence barrier (PRD 18) holds, with no live claim and no running factory assignment write in progress.
2. Take and verify a Store backup with the existing backup path. Record its path and digest in the migration plan output.
3. One `BEGIN IMMEDIATE` migration transaction:
   1. guarded table catalog and expected-object checks for version 9;
   2. create every table, index, and trigger of the inventory; add the factory columns;
   3. convert each `work_evidence` row to one `legacy-baseline` event (ID `legacy:` plus 32 hex of SHA-256 over project, wave slug, phase path, kind; reserved kinds `legacy-untyped`; notes array kept as one event; original `recorded_at`; `legacy_repo_root` set);
   4. build `work_evidence_current` and `work_evidence_findings` from events (legacy payloads open no finding);
   5. create one legacy correction subject per non-final job with `round_count > 0` (`cs-legacy-` ID, real count, no cap, `limit-reached` at or past the limit), with one subject event per subject (PD-7);
   6. rebuild `installation_checkouts` with foreign key enforcement off: every row `bound`, generation 0; a NULL `root_path_key` gets `root_path_key = root_path`; create `installation_checkout_releases`; `PRAGMA foreign_key_check` passes before commit;
   7. verify inside the transaction: for each unit, the default read from the new projection equals the read from the old row, field by field; row counts match; every expected object exists; checkout row count, IDs, paths, keys (except the NULL-key backfill), and verification are equal before and after, and no row is released;
   8. write the migration receipt, the `store_schema_journal` row 10, and the version.
4. Commit. Then print the summary: rows converted, legacy subjects at or past the limit by unit, and "Records that were overwritten before this upgrade cannot be recovered."

The catalog moves to physical schema 10 with every new table, its record class, its maintenance class, and the obsolete `work_evidence` entry. Backup lists, the compatibility list, and `deleteProjectRows` name every new project-scoped table in the same phase.

## Admission and Old-Writer Refusal

- A new CLI on a version 9 Store refuses ordinary open with the existing migration-required error until the migration runs.
- An older CLI on a version 10 Store refuses with the existing newer-schema error. Released older CLIs print their existing text; they cannot name a minimum version. The new CLI records the minimum package version that reads schema 10 in its journal description and release notes, and its own newer-schema message names the minimum version for any later schema (MA-7). This refusal stays distinct from the MD-7 `upgrade-required` result (MD-7 U23, MD-4 T8).
- Older writers of the v9 `work_evidence` table cannot reach the Store after migration, because the whole Store refuses to open for them.
- Older CLIs refuse the schema 10 Store on every write path and every classifying read. A non-classifying old read meets a NULL path and fails or matches nothing. No access is derived from a released row (MD10-K17; published 2.1.0 and 2.1.1 behavior is unverified until it runs at EB3).

## Failure, Rollback, and Recovery

| Failure point | Result | Recovery |
| --- | --- | --- |
| Before the transaction (access, quiescence, backup) | Nothing changes | Fix the named cause and run the migration again |
| Inside the transaction (any check, fault, or verify mismatch) | Rollback; Store stays at version 9; backup stays usable; no journal row, no receipt | Fix the cause; the run is repeatable because every derived ID is deterministic |
| After commit, a defect in the new CLI | Store at version 10 | Install a fixed CLI that reads version 10. No downgrade is promised. As a last resort, restore the verified backup through the existing PRD 38 recovery path; writes made after the migration are then lost, and the restore output says so |
| Older CLI still installed on the same machine | It refuses the whole Store | Upgrade that CLI; independent Stores are not affected |

Fault injection cases MD-4 T26 and the MD-3 and MD-5 rollback cases run against this procedure.

## Independent Fix Sequencing

- Track A never depends on this phase.
- Inside Tracks B to D, P6 lands first. Later phases may add only behavior, never schema. Any later schema need edits P6 in the backlog before release.
- The schema 10 release ships P6 to P13 and P16 together, after P15 acceptance. A build with P6 but missing any of P7 to P13 or P16 must not be released.

## Acceptance (planned, not run)

MD-4 T7, T8, T10, T25, T26; MD-3 C9; an older published CLI refusing a migrated Store (EB3, final run in P15); every R-MIN row and catalog entry present; the three empty decision tables with their indexes and triggers; the composite-write runner's receipt-first replay, `request-id-conflict`, and rollback on a callback refusal or fault (EB1, shared by P7, P11, and P12 cases); MD-10 checkout claim state equality and the Store-only conversion order (MD10-K15 schema part and MD10-K16, run end to end in P16; W36-I14 in P15); migration summary HX Review in P15. Fixtures use a schema 9 Store made by the published package in an isolated home.
