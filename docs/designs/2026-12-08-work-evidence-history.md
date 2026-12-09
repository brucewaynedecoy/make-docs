---
title: "Work Evidence History"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 38 owns the work_evidence record class and Store schema, PRD 52 owns work evidence commands and the work queue, PRD 53 owns the factory run loop that records evidence, and PRD 39 owns command names. This design changes accepted behavior in those owners."
  coordinate_handoff: "unresolved; planner must resolve before writing. The planner applies the wave-model decision procedure to this design together with the MD-3 and MD-5 designs, because the three share one Store schema step (schema version 10)."
---

# Work Evidence History

## Purpose

Make recorded work evidence append-only and honest. Today a second record of the same kind replaces the first, task records collapse into their phase, a structured checkpoint and a raw record overwrite each other, a failed checkpoint claims that nothing was saved after it saved part, and two parallel checkpoints lose a note. This design replaces the one-row-per-kind record with immutable evidence events and a separate current view, and it defines the identity, retry, transaction, finding, migration, import, and compatibility rules.

This is MD-4 from the approved Stage 1 proposal. It is the record foundation that MD-3 correction loops and MD-5 decision logs build on. It also holds the joint rules of the shared Store schema version 10 step (see [Store Schema Step](#store-schema-step)).

Review history: authoring attempt 1 was reviewed by GPT-6.1 Sol (review 1, not ready). Authoring attempt 2 was reviewed by GPT-6.1 Sol (review 2, not ready, findings B1 to B6). Authoring attempt 3 was reviewed by GPT-6.1 Sol (review 3, not ready): every earlier finding was resolved and one blocker stayed, G1, the check of an imported file before it has an effect. One final correction that the owner authorized (Claude Fable 5.2, medium effort) resolves G1 in [Import Admission](#import-admission) and changes no other accepted rule. The [review resolution map](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/review-1-resolution-map.md) shows where each finding of the three reviews is resolved.

## Context

The facts below are kept in the [evidence and provenance record](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/evidence-and-provenance.md). Status words: Proven means reproduced in an isolated fixture; Source means read in code, not run.

- Store schema version is 9. Table `work_evidence` has primary key `(project_id, wave_slug, phase_path, evidence_kind)` and is written with `ON CONFLICT DO UPDATE` (Source).
- A second `review` record for one phase replaced the first (Proven, E2). Records for tasks T1 and T2 of one phase both resolved to the phase, and only T2 stayed (Proven, E3).
- The internal phase checkpoint writer `buildCheckpoint` merges each kind with a read-then-write and has no transaction. A `defects-found` review followed by `passed` kept only `passed` (Proven, E4). A raw record and the checkpoint overwrite each other's fields (Proven, E5). An oversized note made the checkpoint fail with "Nothing was recorded" after the review part was saved (Proven, E6). Two parallel checkpoints each exited 0, and one note was lost (Proven, E7).
- `buildCheckpoint` keeps notes as one array of `{at, text}` items in one `notes` row (Source).
- The public `make-docs lifecycle checkpoint` command is run-based. It records one step of one lifecycle run. It is not `buildCheckpoint`, and this design does not change it.
- `run_evidence` already keys each record by `(project_id, run_id, evidence_id)` with an optional `sha256:` digest (Source). This design reuses that identity idea.
- [PRD 38](../prd/38-global-store-and-project-state.md) classifies `work_evidence` as historical evidence that maintenance never removes. The overwrite breaks that promise.
- The factory run loop records evidence per accepted unit with `make-docs work evidence record <unit> --kind <kind>`. Two units of one phase with one kind overwrite each other today (Source).
- The MCP adapter uses the same `invokeOperation` path as the CLI (Proven at the access gate only; the authenticated MCP transport is not verified).
- Ordinary Store open refuses a supported older schema, and a separate migration route takes a verified backup and writes a migration receipt and the new version in its transaction (Source). A newer Store schema makes older CLIs refuse to open the whole Store (`StoreSchemaNewerError`, Source).
- Factory `assignment start` and `assignment save` already run in a transaction with claim checks and an assignment version check (Source).

Public product boundary: this is Store behavior of the npm package for every supported installation. It adds no platform, provider, cloud, or sync. The macOS `/var` and `/private/var` alias in the fixture is one example [X]; the rule that identity excludes paths is platform-neutral.

## Human Experience Intent

Impact: `direct`

Affected humans: `maintainer` and `user` Personas who record or read work evidence, review results, close phases, or resume a factory run; owners who accept work on that evidence.

Human goal or effect: People can trust that evidence they or their agents recorded is still there, in order, with its original time, and that every message about a save tells the truth. The public surfaces that change are the new typed checkpoint command, the `--history` read, added output fields, new refusal codes, and the checkpoint failure and recovery messages.

Experience promises:

- A record never removes or changes an earlier record. A reader can see every event for a unit, newest first, with its original time.
- Records for different tasks or stages of one phase stay separate and are shown separately.
- When a checkpoint fails, nothing from it is saved, and the message says so and names the part that failed and why. A busy Store never shows success.
- A retry of the same write, also after the work store takes charge of the unit, says `already-recorded` and changes nothing.
- A review that passed while tracked findings are still open shows `passed-with-open-findings` in an added field, and closeout says which findings block it and the command that resolves each one.
- A caller that uses an old way to write a reserved kind either keeps working with no loss or gets one exact command to use instead.
- After the upgrade, the default read shows the same values in the same fields as before. Only added fields are new. The migration summary says plainly that history lost before the upgrade cannot be restored.
- An import never replaces a current value that the destination already has, unless the imported file proves it came after that value. Otherwise the imported record goes to history, and the summary names the unit, both values, and the command to record the imported value again if the person wants it current. No clock decides it.
- An import checks the whole file before it changes anything. A damaged, incomplete, or contradictory file is refused as a whole, with one reason and the first record that failed, and nothing from it is saved. An import never makes this Store say `already-recorded` for records that are not in this Store, and it never brings a permission, a grant, or a claim.

Complexity kept out of the human path:

- Event IDs, digests, unit aliases, the projection tables, and the transaction model. The normal read shows the current view in today's shape; history is one flag away.
- The schema version number. People see only "this Make Docs needs a newer version to open this Store" when it applies.

Evidence required:

- The planned regression matrix below (T1 to T49), run through both the CLI and the shared operation path, with isolated temporary homes.
- Human Experience Review of the typed command help, the refusal texts (`reserved-evidence-kind`, `open-findings`, `evidence-id-conflict`, `checkpoint-id-conflict`, `unit-alias-conflict`, `evidence-import-invalid` with each reason), the import summary, the E6-type failure text, and the migration summary against real CLI output.
- Migration evidence from a schema-9 fixture Store: default reads before and after are equal field by field; the summary says no lost history is restored.
- The existing Windows, macOS, and Linux installed-package matrix (D-041) for the migration and the new commands, with the source checkout absent.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| Event table growth and history reads for long-running projects | `update-existing` | `characterize-now` | Evidence reads and checkpoints stay usable as events grow, since maintenance never removes them | Whether the history page size and the projection indexes are enough | [PRD 38](../prd/38-global-store-and-project-state.md) |

## Decision

### Records

The schema version 10 step adds these tables for MD-4:

`work_evidence_events` (record class: historical evidence; maintenance never removes it):

| Column | Rule |
| --- | --- |
| `project_id` | Project. |
| `seq` | Local Store-wide increasing integer, set at insert in this Store. It is the projection order and the history order (see [Ordering](#ordering)). It is never copied between Stores as `seq`. |
| `event_id` | 1 to 160 characters from `[A-Za-z0-9._:-]`. Primary key with `project_id`. |
| `unit_key` | The unit key at first write, see [Identity](#identity). Never changes. |
| `wave_slug`, `phase_path` | Kept for phase reads and for compatibility. Never the unit identity alone. |
| `target_coordinate` | The full coordinate that the caller named, for example `W1 R0 P1 T2`. Display only. |
| `evidence_kind` | Kind name, 1 to 64 characters. |
| `schema` | `typed` for a reserved kind that passed its typed schema, `free-form` for other kinds, `legacy-untyped` for a baseline row of a reserved kind that is not checked. |
| `payload` | JSON. At most 64 KiB, as today (R-MAINT-6). |
| `payload_digest` | `sha256:` and 64 lower-case hex characters, see [Digest](#digest). |
| `origin` | `recorded`, `checkpoint`, `compat`, `import`, or `legacy-baseline`. |
| `checkpoint_id` | The checkpoint that wrote this event, or null. |
| `checkout_id` | The bound checkout that wrote it, or null. Never a path. |
| `legacy_repo_root` | Only on `legacy-baseline` events: the old `repo_root` value. Excluded from IDs and digests. Redacted on export. |
| `recorded_at` | The original time from the writing Store's clock, for display. An import keeps it. It never decides order. |
| `source_seq` | Only on imported events: the `seq` the event had in the exporting Store. Used only to order events within one import from that file (see [Ordering](#ordering)). |
| `merge` | `applied` (the event takes part in the current view) or `history-only` (kept and shown in history, never current). Local writes are `applied`. Set once at insert; never changed. |

`work_evidence_unit_aliases` (historical evidence; it is needed to read the events): `project_id`, `alias_key`, `canonical_key`, `reason` (`promoted` or `moved`), `recorded_at`. Primary key `(project_id, alias_key)`. An insert that would make a cycle refuses.

`work_evidence_current` (Store-cached and rebuildable): `project_id`, `canonical_key`, `evidence_kind`, `projection` (JSON), `last_event_id`. The current view.

`work_evidence_findings` (Store-cached and rebuildable): `project_id`, `canonical_key`, `finding_id`, `severity`, `summary`, `state` (`open`, `resolved`, `superseded`), `opened_event_id`, `closed_event_id`, `superseded_by`.

The checkpoint receipt uses the joint `store_request_receipts` table (see [Store Schema Step](#store-schema-step)) with operation `work.evidence.checkpoint`.

The two projection tables are rebuilt from events and aliases. A rebuild command is not needed for normal use; the migration and import rebuild them, and a Store check compares them with the events.

### Identity

- The canonical key of a unit is the work-store unit ID (`wu-…`) when the work store holds the unit. Otherwise it is the full coordinate with its Wave slug, for example `2042-06-01-w1-r0-aurora#W1 R0 P1 T2`. A task, stage, or quick item target never collapses to its phase. A phase-level record uses the phase coordinate.
- An event keeps the `unit_key` it was written with. Events are never rewritten.
- When the work store takes charge of a unit that has coordinate-keyed events, the same transaction that takes charge writes an alias row `coordinate key -> wu-…` with reason `promoted`. When a work-store operation moves or renames a unit's coordinate, the same transaction writes an alias row with reason `moved`. A coordinate change made before schema version 10 gets no alias; the design never invents one.
- `resolve(key)` follows alias rows to the current canonical key. Reads, projections, findings, retries, and closeout all use `resolve(unit_key)`.
- `repo_root` and any other path are never part of an ID, a digest, or a key. A target given as a path is resolved to its unit first, by the existing project and checkout rules, on every supported path spelling. The path is then dropped.

### Event ID and Retry

- The caller can pass an event ID (`--event-id`, MCP `eventId`). Otherwise the CLI makes a random ID (`ev-` plus a UUID), and that write has no retry safety.
- A retry compares three things with the stored event: the same `event_id`, the same `payload_digest`, and the same kind with `resolve(stored unit_key) == resolve(request unit key)`.
- All three equal: no-op. The result returns the first event with its original time and says `already-recorded`. This holds before and after promotion and after a move, because both sides are resolved.
- Same `event_id` and any difference: refused with `evidence-id-conflict`. The refusal names the part that differs (payload, kind, or unit). Nothing changes.
- A payload digest alone never deduplicates. Two real identical notes are two events.

Deterministic child event IDs. A write that makes more than one event derives each child ID from its request ID:

| Request | Child event IDs |
| --- | --- |
| Checkpoint `<cp>` | `<cp>:<kind>` for each status kind; `<cp>:note:<n>` for the n-th note in the request (1-based); `<cp>:resolve:<finding-id>` for each resolution. |
| Factory assignment round | Checkpoint ID `<assignment-id>:r<round>`, so its children are `<assignment-id>:r<round>:<kind>`, `<assignment-id>:r<round>:note:<n>`, and so on. |

A child ID that would pass 160 characters refuses the request before any write, with the limit named.

### Digest

`payload_digest` is SHA-256 over canonical JSON (sorted keys, no extra spaces, UTF-8) of `{kind, payload}`. It never includes the unit key, the time, the event ID, the checkout, or a path. The unit is compared through `resolve`, not through the digest, so promotion and moves do not change a digest.

The checkpoint request digest is SHA-256 over canonical JSON of `{components}`, where `components` lists, in request order, the `{kind, payload}` pair of each component exactly as its event stores it: each status kind with its payload, each note (kind `notes`, payload `{text}`), and each resolution (kind `finding-resolution`). A component holds only request values. A time that the Store sets is in `recorded_at` and never in a payload; the `at` of a new note in the current view is the `recorded_at` of its event. The receipt's `result` lists the child event IDs in that same component order, so a reader that holds the events can compute the request digest again from them. The digest never includes a unit key, resolved or not. The checkpoint's subject is kept apart: the receipt stores the unit key of the first write in `subject_key`, and a replay compares subjects through `resolve`, like single events. Times, paths, and the checkout are excluded.

General rule for every request digest in schema version 10: an identity that an alias can change (a unit key, a canonical key) is never hashed into a stored digest or a derived ID after first write. The first-write value is stored as is and compared through `resolve` under the transaction. A previously stored hash is never resolved or recomputed.

What each digest binds. A digest proves only that bytes equal the bytes that were hashed. It does not prove who wrote them, when, or for which unit.

| Digest | Bound by it | Not bound by it, so checked another way |
| --- | --- | --- |
| `payload_digest` of an event | The kind and the payload | Event ID, unit key, coordinate fields, schema, origin, checkpoint ID, time, `seq`, and `merge`. A local retry compares the ID, the kind, and the resolved unit. An import compares every logical immutable field with the stored copy (see [Import Admission](#import-admission)). |
| `request_digest` of a checkpoint receipt | The ordered components | The subject (compared through `resolve`), the request ID, the child event IDs (derived from the request ID and checked against the events), and the time. |
| `fileDigest` of an export file | The whole canonical file content | Nothing more. It finds damage and a partial edit. Anyone can compute it again after a full edit, so it is not proof of the author. |

### Reserved Kinds and the Typed Writer

The kinds `review`, `validation`, `closeout`, `commit`, `push`, `commit-policy`, `notes`, and `finding-resolution` are reserved. Each has a fixed typed schema. Each typed schema accepts exactly the fields that today's `buildCheckpoint` writes for that kind, plus the new finding fields. The plan copies the exact field lists from `buildCheckpoint`. Other kinds stay free-form.

- New typed writer: `make-docs work evidence checkpoint <unit>` (MCP `work_evidence_checkpoint`). Proposed name; [PRD 39](../prd/39-cli-command-model-and-operation-registry.md) confirms it. It takes `--checkpoint-id`, a review status with findings, a validation status with commands, closeout, commit, push, commit-policy, one or more `--note` values, and `--resolve <finding-id>` or `--supersede <finding-id>=<new-finding-id>` with a reason.
- The internal `buildCheckpoint` becomes a thin caller of the same writer, so tests and any internal caller get the same rules.
- `make-docs work evidence record` with a reserved kind (DR-5): when the payload passes the typed schema exactly, it is written as a typed event with `origin: compat`, and the result carries a one-line notice naming the typed command. When it does not pass, it is refused with `reserved-evidence-kind`. The refusal names the kind, says that nothing was saved, and gives the exact `work evidence checkpoint` command with the caller's values mapped where possible. Nothing is ever dropped silently.
- A review payload carries findings as a list: each with `findingId` (1 to 80 characters, unique within the canonical unit), `severity`, and a one-line summary. A `finding-resolution` event names one `findingId`, an outcome `resolved` or `superseded`, the new finding ID for a supersede, and a one-line reason.

### Ordering

Order never depends on a clock. `recorded_at` is shown, kept, and exported, but it decides nothing.

- Projection order and history order are the local `seq`, among events with `merge: applied` for the current view, and among all events for history. A local write is `applied` and gets the next `seq`, so on one Store the newest local write is current. A local write sets `recorded_at` to the local clock and is not clamped to any other time.
- Within one import, events get fresh local `seq` values in ascending `source_seq` order, whatever order the file lists them in. One file is one sequence namespace: it comes from one exporting Store, the export writes each event's `seq` and `merge` from that Store, and an import reads one file. A `seq` value is compared only with other `seq` values of the same file. [Import Admission](#import-admission) refuses a file whose events lack a `seq`, repeat one, or carry one that is not a positive integer; file position and time never stand in for it. So a newest-first file or a batch with equal times keeps the source's order.
- Merge rule, decided once per canonical unit and kind under the import transaction, after the file passed [Import Admission](#import-admission) and before any insert:
  - The destination has no applied event of that unit and kind: imported events keep their source `merge`, so the source's current value becomes current here. This covers a restore into a fresh Store.
  - The file continues this Store's record (fast-forward): imported events after the anchor in source order keep their source `merge`, and new imported events before it are `history-only`. The anchor is the destination's current event for that unit and kind. All of these must hold: the file has an exact copy of the anchor (every logical immutable field equal, with the digest computed again from the file's bytes); the file marks that copy `applied`; and every other applied destination event of that unit and kind is also in the file as an exact copy marked `applied`, in the same relative order by the file's `seq` as by the local `seq`. A copied event ID or digest alone never makes an anchor. These checks show that the file agrees with everything this Store holds for that unit and kind and that the file itself orders its later events after the anchor. They do not prove who wrote the file; see the trust limit in [Import Admission](#import-admission).
  - Otherwise, also when the anchor is absent, the copy of the anchor is `history-only` in the file, or an earlier applied destination event is missing from the file or in another order: every imported event of that unit and kind is inserted with `merge: history-only`. The destination's current value stays. The import summary names the unit and kind, the kept value, the imported value, and the reason the file did not continue the record, and the command that records the imported value again as a normal local write if the person wants it. This is a report, not an approval step, and the import still succeeds.
- Notes, findings, and resolutions are not single current values. Imported note events append to the notes view in import order whatever their `merge`. Findings opened by an imported review event stay open until a `finding-resolution` event names them, also when the review event is `history-only`, so an import can add a blocker but never hide one. An imported resolution closes its finding only when the file also holds the event that opened that finding on the same canonical unit; a resolution without that event refuses the whole import, so a file can never close a finding that only this Store knows. A finding ID that the destination unit already uses for another finding refuses the whole import with `evidence-id-conflict`, naming the finding.
- An exact retry of an event that is already present is a no-op and keeps its first `merge`. A repeated import of the same file is therefore a no-op.

### Projection Rules

- Status kinds (`review`, `validation`, `closeout`, `commit`, `push`, `commit-policy`): the applied event with the highest `seq` gives the current value.
- A finding stays open until a `finding-resolution` event names its exact `findingId`. A later generic `passed` never closes a finding.
- `review` with status `passed` while the unit has an open finding keeps `status: passed` (today's field and value) and adds `effectiveStatus: passed-with-open-findings` and `openFindings`.
- `notes`: each new note is its own event. The current view is today's `notes` array: the items of a legacy baseline array first, then the new note events as `{at, text}` in `seq` order.
- Free-form kinds: the current value is the payload of the applied event with the highest `seq`, as today. The full list is the history read.
- `legacy-untyped` events: the current value is the stored payload, unchanged. A later typed event of that kind becomes current by the normal order. A legacy payload has no finding IDs, so it opens no tracked finding.
- Closeout of a unit refuses with `open-findings` while the canonical unit has an open tracked finding. Closeout of a phase also counts the open findings of its tasks and stages. The refusal lists each open finding ID and its summary and names the command that resolves or supersedes it. Only actual open tracked findings block. A review with no findings does not.

### Atomic Writes

One checkpoint is one atomic unit:

1. Before the transaction, check only the shape: the typed schema, the size of each event, the length of each child ID, and that each named finding ID is well formed. On a failure, stop before any write.
2. Open one `BEGIN IMMEDIATE` transaction.
3. Check the receipt in `store_request_receipts`. Same checkpoint ID, same request digest, and `resolve(stored subject_key) == resolve(request target)`: return the stored result as `already-recorded`, change nothing. Same ID and a different digest or a different resolved subject: refuse `checkpoint-id-conflict`, naming whether the components or the unit differ. This holds before and after promotion, a move, and an import that brings alias rows.
4. Under the transaction, check all state: resolve the target; each `--resolve` or `--supersede` names a finding that exists and is open on that canonical unit; a new finding ID is not in use on that unit; each child event ID is new or is an exact retry.
5. Insert every component event, then the receipt, then update both projections. When a resolution changes an MD-3 correction subject, the MD-3 subject rows change in this same transaction (see the [Store Schema Step](#store-schema-step)).
6. Commit. Any error rolls back all of it.

The receipt never commits apart from its events, and no event commits apart from its projection. An error message is true for the whole checkpoint: "Nothing from this checkpoint was saved. The note is 66,058 bytes; the limit is 65,536 bytes (64 KiB). Save a shorter note that points to the evidence file." A success result lists each saved event ID and the checkpoint ID. A single `work evidence record` call is one event and its projection in one transaction with the same rules.

`BEGIN IMMEDIATE` serializes writers. Because notes are inserts, two parallel checkpoints keep both notes. A busy Store returns the existing busy or contention result; it never reports success for a write that did not commit, and it never says "Nothing was recorded" unless the rollback happened.

### Readers

`make-docs work evidence read <target>` keeps today's output fields and values from the current view. It only adds fields. Before and after for one unit:

| Kind | Today | After the upgrade (default read) |
| --- | --- | --- |
| Free-form `task-proof`, two records | One value: the last payload; the first is lost. | The same field with the last payload. `--history` shows both events. |
| Typed `review`, `defects-found` with F1, then `passed` | `{"status":"passed"}`; the defect is lost. | `{"status":"passed","effectiveStatus":"passed-with-open-findings","openFindings":[{"findingId":"F1",...}]}`. |
| Legacy reserved row `review` `{"status":"raw"}` | `{"status":"raw"}`. | `{"status":"raw"}`, unchanged, marked `legacy-untyped` in history. |
| Baseline `notes` array of two items, then one new note | Two items. | Three items in today's `{at, text}` form: the two baseline items, then the new note. |

- It adds `findings` (open and closed) and, for a phase, the per-unit records under it, as added fields.
- `--history` (MCP `history: true`) returns events by `seq`, newest first, each with its original `recorded_at`, its origin, and its `merge`, 50 per page, with `--before <event-id>` (MCP `before`) for the next page, and the totals. This follows the factory use-row paging pattern.
- Wave status, lifecycle views, and backlog review read the current view.

### Export, Import, Backup, and Delete

- The export of work evidence is one file per project in a strict format, proposed name `make-docs.work-evidence-export`, `formatVersion` 1 (the plan confirms the name; when evidence travels inside a larger Store export, this is its evidence part with the same rules). It is UTF-8 canonical JSON with `producer` (package name and version), `projectId`, the events with their `seq` and `merge` from the exporting Store, the unit aliases, the checkpoint receipts (operation `work.evidence.checkpoint` only), and a `fileDigest` over the canonical content. The file is complete for each unit it holds: all events of that unit, the alias rows that join its keys, and the receipt of every checkpoint that wrote one of its events. It holds no receipt of another operation, and no grant, grant use, claim, assignment, launch reservation, decision scope, credential, or path. Projections are not exported; they are rebuilt. The obsolete v9 `work_evidence` table is not exported after migration, because its rows are in the baseline events.
- Import first passes [Import Admission](#import-admission), then writes in that same one transaction, and is all or nothing:
  - Event with the same `event_id` as a stored event: an exact copy (every logical immutable field equal) is a no-op that keeps its first `seq` and `merge`; any difference refuses the whole import with `evidence-id-conflict`, naming the field.
  - Receipt with the same request ID as a stored receipt: the same request digest, the same subject through `resolve`, and the same result event IDs is a no-op; any difference refuses the whole import with `checkpoint-id-conflict`, naming whether the components, the unit, or the events differ. This is the same comparison as a local replay ([Atomic Writes](#atomic-writes), step 3). Equal components for another unit are a conflict, never a no-op.
  - Alias with the same alias key and another canonical key, an alias that would make a cycle, or an alias that contradicts this Store's work store: refuses the whole import with `unit-alias-conflict`.
  - New events keep `recorded_at`, get a fresh local `seq` in source order, keep the source `seq` as `source_seq`, keep their origin (an event with no origin gets `import`), and get their `merge` by the [Ordering](#ordering) merge rule.
  - New receipts are stored only together with all of their events, in this transaction. They keep their first-write `subject_key`; their aliases come with them, so a later replay compares subjects through `resolve`.
  - Projections are rebuilt for the units the import touched. The import never writes a synthetic event and never changes a time.
  - The summary lists the units whose current view changed and why ("restored into an empty Store" or "the file states that it continues this Store's current record; this Store checked its copies and its order"), and, separately, the units whose imported value was kept as history only, each with its reason.
- `deleteProjectRows` removes events, aliases, receipts, both projections, and any remaining obsolete v9 `work_evidence` rows of that project in its one transaction. The Store table catalog, the compatibility list, and backup lists name the new tables and keep the obsolete table while it exists, so an obsolete copy never escapes project cleanup.
- Retention: events, aliases, and receipts are historical evidence and stay until an explicit scoped project cleanup after export (PRD 38 R-MIN-4). Projections are rebuildable.

### Import Admission

An evidence file is untrusted input. It gets no effect until every check below passes. The checks use only facts that are in the file or in this Store and that this Store can compute again.

Trust limit. The checks prove that the file is whole, that it agrees with itself, and that it agrees with every record this Store already holds. They do not prove who wrote the file or that its events happened as written; a hash proves that bytes match, not that an author told the truth. This design adds no signature, key service, account, or remote trust check. Import is a local act: a person or agent that may already write evidence for this project runs it, and the file gets no more authority than that caller has. A continuation (fast-forward) therefore rests on one stated source-history assumption: the file is an unchanged export of a Store that held the anchor as its own current value before it wrote the later events. Admission checks every part of that claim that can be computed again. When a part cannot be checked or does not hold, the result is `history-only`, never a continuation. The summary states a continuation as what the file states, not as proven history.

A refusal uses `evidence-import-invalid` with one named reason, or one of the three conflict codes. It names the first record that failed, says that nothing was imported, and gives one next step (export the file again from the source, or record the wanted value with the normal local command). No order is taken from file position or from a time.

Stage 1, before the transaction. Pure input checks; no Store read and no write:

| Check | Refusal reason |
| --- | --- |
| The file parses as UTF-8 JSON, is inside the read bound that the plan sets, and has a format name and `formatVersion` that this CLI reads. A newer version names the Make Docs version that reads it. | `format-unsupported` |
| Strict shape: every required field is present and no unknown field is present. The format has no field for a permission, a grant, a grant use, a claim, an assignment, a launch reservation, a decision scope, a credential, or a path, so a file that carries one refuses. | `shape-invalid`, naming the field |
| `fileDigest` equals the digest computed again over the canonical content. | `file-digest-mismatch` |
| Every event, alias, and receipt names the file's one `projectId`. Every receipt has operation `work.evidence.checkpoint`. | `project-mismatch`, `operation-unsupported` |
| Each event passes the same field rules as a local write: event ID form and length, kind name, payload size, `origin` and `merge` from their fixed lists, a well-formed `unit_key`, and `wave_slug`, `phase_path`, and `target_coordinate` that agree with each other and with a coordinate `unit_key` by the rule the local writer uses. | `event-invalid`, naming the field |
| `payload_digest` equals SHA-256 over the canonical `{kind, payload}` of the bytes in the file. A stated digest is never trusted. | `event-digest-mismatch` |
| The `schema` value is checked again, not trusted: `typed` only when the payload passes the typed schema of its reserved kind; `legacy-untyped` only on a `legacy-baseline` event of a reserved kind whose event ID equals the `legacy:` ID computed from its own fields; `free-form` only for a kind that is not reserved. | `schema-mismatch` |
| Every event has a `seq` that is a positive integer, and no two events have the same `seq`. | `sequence-invalid` |
| No event ID, receipt request ID, or alias key appears twice in the file, also not with equal content. | `duplicate-record` |
| Checkpoint closure, both ways. Each receipt's `result` lists child event IDs that are derived from its request ID (`<cp>:<kind>`, `<cp>:note:<n>` with n from 1 with no gap, `<cp>:resolve:<finding-id>`), and each listed event is in the file with that `checkpoint_id`, with the kind that its child ID names. Each event in the file that has a `checkpoint_id` is listed in the `result` of that checkpoint's receipt in the file. | `receipt-closure` |
| `request_digest` of each receipt equals the digest computed again from the listed events' `{kind, payload}` in `result` order. | `receipt-digest-mismatch` |

Stage 2, under the one `BEGIN IMMEDIATE` transaction, against current Store state, in this order:

1. Project. The file's `projectId` is the project of this import. Otherwise `project-mismatch`.
2. Aliases, before any other record. An alias equal to a stored one is a no-op. `unit-alias-conflict` refuses the import when the alias key is stored with another canonical key, when the stored and file aliases together make a cycle, or when this Store's work store holds a unit at the alias coordinate and its unit ID is not the alias's canonical key. From this step on, `resolve` uses the stored aliases and the file's aliases together. An alias is a carried statement that two keys are one unit; these checks stop a contradiction with this Store, and the trust limit covers the rest.
3. Events against stored events. A file event whose `event_id` is stored must be an exact copy: the logical immutable content is equal field by field, namely `event_id`, `unit_key`, `wave_slug`, `phase_path`, `target_coordinate`, `evidence_kind`, `schema`, `payload` (through the digest computed again), `payload_digest`, `origin`, `checkpoint_id`, and `recorded_at`. Any difference refuses with `evidence-id-conflict`, naming the field. `seq`, `source_seq`, and `merge` are local to each Store and are not compared. `checkout_id` and `legacy_repo_root` are not compared.
4. Receipts. For each receipt, every listed event has `resolve(unit_key) == resolve(subject_key)`; otherwise `receipt-closure`. A stored event that has this checkpoint ID must be in the receipt's `result`; otherwise `checkpoint-id-conflict`. A receipt whose request ID is stored is compared by the rule in [Export, Import, Backup, and Delete](#export-import-backup-and-delete).
5. Findings. Each `finding-resolution` event names a finding that an event in the file opens on the same canonical unit; otherwise `finding-closure`. A finding ID that the destination unit uses for another finding refuses with `evidence-id-conflict`, as before.
6. Lineage. For each canonical unit and kind, the merge rule in [Ordering](#ordering) gives one of three results from facts only: adopt (no applied destination event), continue (verified anchor and agreeing earlier events), or `history-only` (every other case, with its reason). A missing or disagreeing lineage is not an error and not a continuation; it is `history-only` and is reported.
7. Insert the aliases, the new events, and the new receipts, rebuild the touched projections, and commit.

Any failed check or error in either stage leaves this Store as it was: no alias, event, receipt, projection, `seq` value, or partial summary is kept, and no receipt is written for the import itself. A repeated import of an admitted file is a no-op by the exact-copy rules.

What an imported record means here:

| Carried record | It is | Its effect after admission | It never does this |
| --- | --- | --- | --- |
| Event | A statement from another Store of what was recorded there, with its original `origin`, `checkpoint_id`, `checkout_id`, and time, kept for display. `source_seq` is set, so a reader can always tell an imported event from a local write. | History here; current only by the merge rule. A local retry with the same event ID is `already-recorded` by the normal three-part comparison. | Show that this Store's caller held a claim, a checkout, or an authorization when it was written. The `checkout_id` is never bound, created, or checked here. |
| Checkpoint receipt | Carried provenance that becomes a local idempotency receipt only because all of its events are stored in this same transaction and its digest and subject were checked. | A later replay of that checkpoint ID with the same components and unit returns `already-recorded`. That result means only "these exact events are in this Store"; it lists them, and their `source_seq` shows that an import stored them. | Stand without its events; report a record that is not here; complete, close, or accept a unit; or answer a replay for another unit or other components. |
| Any other request receipt, grant, grant use, allowance, claim, assignment, launch reservation, correction subject, decision scope, or log entry | Not part of the format. | None. The file refuses in stage 1. | Arrive by import. A request of another operation that is replayed at the destination has no receipt there, so it is a new request that is checked against the destination's live authority (joint rule "Receipt first"). The event rules still stop a second copy of an event. |

An imported finding has no MD-3 correction subject until a local correction move links it, and that move spends the destination's own limits and grants.

### Migration from Schema 9

Inside the schema version 10 migration transaction:

- Each `work_evidence` row becomes one `legacy-baseline` event with its original `recorded_at`, its phase coordinate as `unit_key` (the old row did not record a task), and its old `repo_root` in `legacy_repo_root`. A reserved kind gets `schema: legacy-untyped`; it is not checked against the typed schema. The event ID is `legacy:` plus the first 32 hex characters of SHA-256 over `project_id`, `wave_slug`, `phase_path`, and `evidence_kind`, so a repeated migration is a no-op. A notes array stays one baseline event with its items as they are; the migration does not invent per-note events or times. Baseline events are `applied` and get local `seq` values in the old rows' table order; there was only one row per kind and unit, so that order decides nothing.
- Projections are built. A default read of each unit before and after the migration gives the same fields and values.
- The old table stays as "obsolete and removable after migration" (DR-4) and is removed only by a later reviewed removal.
- The migration summary says how many rows became baseline events and says: "Records that were overwritten before this upgrade cannot be recovered."

### Factory and Skill Changes

- The factory run loop records each assignment round's evidence as one checkpoint with the checkpoint ID `<assignment-id>:r<round>`. A resume after a crash replays the same calls, and they are no-ops.
- The foreman uses `work evidence checkpoint` for reserved kinds and records findings with IDs. Unit acceptance in the factory and closeout follow the open-findings rule.

### Store Schema Step

This section is the joint authority for schema version 10. The MD-3 and MD-5 designs refer to it.

[M] One schema version 10 holds:

| Owner design | Tables | Record class |
| --- | --- | --- |
| MD-4 (this design) | `work_evidence_events`, `work_evidence_unit_aliases`, `work_evidence_current`, `work_evidence_findings` | Historical evidence; the last two are rebuildable |
| [MD-3](2026-12-08-portable-factory-patterns-and-model-routing.md) | `factory_patterns`, `factory_pattern_revisions`, `factory_pattern_blobs`, `factory_correction_subjects`, `factory_correction_subject_findings`; added columns `launch_state` and `launch_correlation` on `factory_assignments` and a release marker on `factory_grant_uses` (existing rows get `launch_state` null, which reads as today's behavior) | Pattern records per the MD-3 retention rule; correction subjects are historical evidence; added columns follow their table's existing class |
| [MD-5](2026-12-08-scoped-decision-authority-and-log.md) | `decision_scopes`, `decision_log_entries` | Historical evidence |
| Joint (owned here) | `store_request_receipts`: `project_id`, `operation`, `request_id`, `request_digest`, `subject_key` (the unit key or other subject at first write, as stored then, or null; never rewritten), `result` (JSON summary with the IDs that the request wrote, in component order), `recorded_at`; primary key `(project_id, operation, request_id)` | Historical evidence, kept with the records it describes |

No other design allocates schema version 10 space. The parallel installation designs (MD-1, MD-2, MD-6, MD-7) add nothing to it: MD-7 reuses the existing router `sourceVersion` and computes freshness. MD-8 adds no table.

Joint rules:

- Composite writes. A request that changes records of more than one design runs in one `BEGIN IMMEDIATE` transaction. Existing factory `assignment start` and `assignment save` keep their transaction, claim checks, and assignment version check; the new records join that same transaction, never a later call.
- Three kinds of checks. (1) Pure input checks (shape, size, child ID length) run before the transaction and read no state. (2) External observations run before the transaction and outside the writer lock: reading the checkout config and type files, resolving the live plan, reading a tool's own listing, and any tool, provider, or network call. Each gives a snapshot that the request carries, for example the plan digest, the binding digest, the selection, and the catalog entry it relied on. (3) Authoritative local checks run under the transaction against current Store state: the stored ready revision and plan digest equal the snapshot, the claim is held, the assignment version, findings, scope status and version, grants, allowances, counters, and numbers. A snapshot that no longer matches refuses with the existing code (for example `not-ready` or `plan-digest-mismatch`) and changes nothing; the caller observes again and retries.
- Receipt first. Under the transaction, the receipt lookup comes before every check of mutable state. A request with a stored receipt and an equal digest and subject returns its stored result and changes nothing, also when a grant, scope, or claim has changed since. A request without a receipt is checked against current state. The commit of the transaction is the linearization point: a revoke, expiry, or spend that commits first is seen by every later request.
- No external effect inside a transaction. No tool launch, provider call, or network call runs while the writer lock is held, and no design claims that a Store record and an external effect commit together. Make Docs records reservations, uses, and results; the foreman does the external action between transactions. MD-3 [Launch Boundary](2026-12-08-portable-factory-patterns-and-model-routing.md#launch-boundary) applies this to agent launches.
- Request IDs. Each composite operation takes a caller request ID (`--request-id`, MCP `requestId`). Same request ID and same request digest: return the stored result, change nothing. Same request ID and a different digest: refuse `request-id-conflict`. Without a request ID, the CLI makes a random one, and the result says the write has no retry safety.
- Imported records. Only MD-4 evidence travels by file: events, unit aliases, and `work.evidence.checkpoint` receipts, under MD-4 [Import Admission](#import-admission). A receipt of any other operation is never imported, and an imported record never grants, spends, reserves, launches, or authorizes anything. `already-recorded` always means that the records are in this Store. This rule adds no table and no column to schema version 10: the receipt comparison uses the existing `request_digest`, `subject_key`, and `result`, and an imported event is known by its existing `source_seq`.
- Migration. The migration runs only through the existing explicit migration route: verified backup, guarded table catalog and expected-object checks, rollback detection, and the migration receipt with the `store_schema_journal` row and the new version in the one migration transaction. It never runs at ordinary open. A failed migration leaves the Store at version 9 and the backup usable. It preserves every existing record, including router ownership records and harness receipts, and they stay readable by the version 10 reader.
- Older CLIs. After migration, an older CLI refuses to open the Store with the existing newer-schema message, which must name the minimum package version. That refusal stays distinct from the router `upgrade-required` result of the installation designs; neither is downgraded to or reclassified as the other.
- One release. The plan ships the three designs' tables behind this one schema version in one release (DR-2). Independent Stores do not migrate together.

### Deterministic and Agentic Twins

| Change | Deterministic (CLI and MCP) | Agentic (shipped text, upstream in `packages/docs/template/` or `packages/skills/`) |
| --- | --- | --- |
| Event records, identity, aliases, retry | `packages/cli/src/store/database.ts` (migration), `state-rows.ts`, `operations/work/`; work-store take-charge and move operations write aliases | `packages/docs/template/.make-docs/system/references/work-store.md`: evidence is append-only; pass an event or checkpoint ID on retries. |
| Typed writer and reserved kinds | New `work.evidence.checkpoint` operation; `work.evidence.record` compatibility route; `buildCheckpoint` delegates | `packages/skills/factory/references/run-loop.md` evidence step; `packages/skills/preflight/references/store.md` if it records evidence. |
| Findings and closeout | Projection and closeout refusal | Factory working rules and messages: resolve or supersede a finding by ID; never pass over an open finding. |
| CLI-free path | None | Without the CLI, agents keep evidence in the work files and report that Store capture was unavailable; no local operational fallback. |

A change to either side triggers a review of the other, as `docs/assets/project/developing-deterministic-agentic-twins.md` requires.

### Planned Validation Matrix

| ID | Case | Pass when |
| --- | --- | --- |
| T1 | Two records, same unit and kind, two event IDs | Two events; current view shows the newest. |
| T2 | T1 and T2 of one phase | Two unit-scoped events; a phase read lists both. |
| T3 | `defects-found` with finding F1, then `passed` | Both events kept with times; `effectiveStatus` is `passed-with-open-findings` until F1 is resolved; `status` stays `passed`. |
| T4 | Oversized component in a multi-kind checkpoint | Zero events, receipt absent, projection unchanged; error names the component and says nothing was saved. |
| T5 | Two parallel checkpoints with one note each | Both notes kept. |
| T6 | Retry same event ID and digest; then same ID with a different payload | First is a no-op with the original time; second is refused and changes nothing. |
| T7 | Schema-9 fixture Store with rows | One `legacy-baseline` event each, original times; default reads before and after equal; summary says no lost history is restored. |
| T8 | Old CLI on a migrated Store | Refused with the newer-schema message naming the minimum version; no write; not shown as `upgrade-required`. |
| T9 | Export, import into a fresh isolated Store, export again | The logical immutable content of every event (the field list in [Import Admission](#import-admission) stage 2, step 3) is byte-equal; aliases and receipts are equal; destination-local `seq`, `source_seq`, and `merge` are compared apart and are not required to match; import repeated is a no-op; projections rebuilt and equal to the source's current view. |
| T10 | Project delete | Events, aliases, receipts, projections, and obsolete v9 rows removed; catalog and backup lists include the tables. |
| T11 | Factory correction round, accept, crash, resume | Replayed checkpoints are no-ops; no duplicate events. |
| T12 | Same cases through CLI and the shared MCP operation path | Same events and results. Authenticated MCP transport stays a separate live check. |
| T13 | Generic record of `review` with a valid typed shape; with `{"status":"raw"}` | First is saved as `compat` with a notice; second is refused with the exact typed command; nothing lost. |
| T14 | Closeout with an open finding; after resolve | Refused with the finding list; then allowed. |
| T15 | Same fixture under two path spellings of one folder [X] | Same event IDs, digests, and canonical keys. |
| T16 | Installed package on Windows, macOS, and Linux with the source checkout absent | Migration, typed writer, history read, and refusals behave the same. |
| T17 | Record with event ID E on a coordinate key; work store takes charge; retry E with the same payload | `already-recorded`; no conflict; one event. |
| T18 | Retry E after promotion with a different payload; with another unit | `evidence-id-conflict` naming payload, then unit; nothing changes. |
| T19 | Checkpoint with three notes; replay it; replay with the notes in another order | First replay is a no-op; second is `checkpoint-id-conflict`. |
| T20 | Fault injected after the second of three component inserts | Rollback; no event, receipt, or projection change; message says nothing was saved. |
| T21 | Two checkpoints resolve the same open finding at once | One commits; the other is refused because the finding is no longer open; no partial write. |
| T22 | Import into a nonempty Store whose `seq` values collide with the source, for units the destination does not have | Import succeeds; local `seq` is fresh and follows source order; `source_seq` kept; no collision; imported values are current. |
| T23 | Import a `review` status for a unit that already has a local current status, from a file that does not contain that local event | Current view keeps the local status; the imported event is `history-only`; the summary names both values and the re-record command; the import succeeds. |
| T24 | Import with a receipt ID that exists here with other components (the file itself is consistent) | Whole import refused with `checkpoint-id-conflict` naming the components; nothing added. |
| T25 | Default read of a free-form kind, a typed review, a legacy reserved row, and a baseline notes array before and after migration | Matches the reader table above. |
| T26 | Migration fault before commit | Store stays at version 9; backup usable; router ownership records and harness receipts unchanged. |
| T27 | Busy Store during a checkpoint | Existing busy result; no success claim; no "Nothing was recorded" unless rolled back. |
| T28 | Import an event whose `recorded_at` is a year in the future into a unit with a local current status | Same result as T23; the future time is shown and decides nothing; later local writes keep their own clock time. |
| T29 | Import two events of one unit and kind with equal `recorded_at` into an empty unit | The one with the higher `source_seq` is current. |
| T30 | Import a file that lists events newest first into an empty unit | Fresh `seq` follows `source_seq`; the source's current value is current here. |
| T31 | Export Store A, import into B, record a newer review in B, export B, import into A | Fast-forward: A's current view shows B's newer review; A's own events are exact retries. |
| T32 | Import the same file twice into a nonempty Store | Second import is a no-op; `merge` values unchanged. |
| T33 | Checkpoint `cp1` on coordinate key K; work store takes charge (K to `wu-X`); replay `cp1` with the same components | `already-recorded`; one receipt; no conflict. Replay with other components or for another unit: `checkpoint-id-conflict` naming what differs. |
| T34 | Checkpoint `cp1` on K; export; import into a fresh Store with the alias rows; replay `cp1` there after a move of the unit | `already-recorded`; subject compared through the imported and new alias rows. |
| T35 | Imported history-only review opens finding F7 | F7 is open and blocks closeout until resolved; the current review status is unchanged. |
| T36 | File has the destination's current event ID and its stored digest, with a changed payload, and later events | Refused `evidence-import-invalid` (`event-digest-mismatch`) in stage 1; nothing added; no fast-forward; current view unchanged. |
| T37 | As T36, but the digest is computed again for the changed payload and the file digest is fixed | Refused `evidence-id-conflict` naming the payload; nothing added. |
| T38 | An event with no `seq`; with `seq` 0 or text; two events with one `seq`; the same file listed newest first with valid `seq` | First three refused (`sequence-invalid`); the last imports in `seq` order. File position and `recorded_at` decide nothing. |
| T39 | One event ID twice in the file, with equal content and with other content | Both refused (`duplicate-record`); nothing added. |
| T40 | A receipt whose events were removed from the file (file digest fixed), into a Store that lacks them | Refused (`receipt-closure`); no receipt stored. A later local checkpoint with that ID is a new request and never `already-recorded`. |
| T41 | Checkpoint events with their receipt removed from the file | Refused (`receipt-closure`); nothing added. |
| T42 | A file receipt with the ID and components of a stored receipt, whose subject and events are for an unrelated unit | Refused `checkpoint-id-conflict` naming the unit; the stored receipt and events unchanged. |
| T43 | A receipt whose `request_digest` does not match its events, or whose `result` order was changed | Refused (`receipt-digest-mismatch`); nothing added. |
| T44 | A file with an exact copy of the destination's current event that the file marks `history-only`; a file that lacks an earlier applied destination event; a file that orders two applied destination events the other way | Import succeeds; every imported event of that unit and kind is `history-only`; the summary gives the reason; current view unchanged. |
| T45 | A file for another project; a file with a receipt of a factory or decision operation; a file with a grant or permission field | Refused (`project-mismatch`, `operation-unsupported`, `shape-invalid`); no grant, grant use, allowance, scope, assignment, or reservation row changes. |
| T46 | Fault injected after the aliases and some events are inserted | Rollback; no alias, event, receipt, or projection change; the message says nothing was imported. |
| T47 | A file with a `finding-resolution` for a finding that only the destination opened; the same with an exact copy of the opening event in the file | First refused (`finding-closure`), the finding stays open. Second imports and closes the finding. |
| T48 | A file alias from a coordinate to `wu-X` where this Store's work store holds `wu-Y` at that coordinate; a file alias that closes a cycle with a stored alias | Refused `unit-alias-conflict`; nothing added. |
| T49 | Valid import of checkpoint `cp1` with all its events; then replay `cp1` here with the same components and unit, and with a revoked claim or grant in between | `already-recorded`, listing the stored events with their `source_seq`; no claim, grant, or scope is checked or used; no launch or completion follows from it. |

## Alternatives Considered

- Keep the current upsert and add a history table beside it. Rejected: two writers of one truth, and the current row could still be erased by a raw write.
- Deduplicate events by payload digest. Rejected: real identical events would collapse.
- Keep the unit key in the digest (attempt 1). Rejected after review 1: promotion to a work-store ID changed the digest, so a true retry was refused.
- Rewrite event unit keys at promotion. Rejected: events are immutable; an alias row keeps history and retry both true.
- Keep notes as one array with a lock. Rejected: the array still hits the 64 KiB limit (E6), and a lock does not fix the read-merge-write pattern.
- Refuse every generic write of a reserved kind. Rejected for valid shapes (DR-5), because it would break callers that already send correct data, with no gain.
- Show `passed-with-open-findings` in the `status` field. Rejected: it changes an existing field value for current readers. An added field keeps the old shape.
- Order the current view by `seq` only with no merge rule. Rejected: an import gets fresh `seq` values, so any imported status would replace a local one.
- Order the current view by `(recorded_at, seq)` and clamp local times (attempt 2). Rejected after review 2: it trusts another machine's clock, an equal time made a late import win, a future time spread to local writes, and batch order inside equal times was undefined.
- Last-writer-wins import with a warning. Rejected: it can replace newer local status without proof.
- Ask the person to approve each import conflict. Rejected: a routine import would gain an approval ceremony. The history-only merge keeps both values and reports one command.
- Treat an import receipt with an equal ID and digest as a no-op without its subject and events (attempt 3). Rejected after review 3: the component digest leaves out the unit on purpose, so equal digests do not show equal subjects, and a receipt without its events would later say `already-recorded` for records that are not here.
- Take the file's stated digests and order as given. Rejected after review 3: a copied ID and digest with other bytes, or free `seq` values, would count as lineage. The import computes each digest again and checks the order facts it can check.
- Sign export files, or add a key service or an authenticated sync. Rejected: out of the product scope, and the review asked for none. The design states the trust limit and uses `history-only` when a continuation cannot be checked.
- Refuse an import whose lineage is missing or disagrees. Rejected: such a file is still valid history. Only a damaged, incomplete, or contradictory file refuses; an unproven continuation goes to history and is reported.
- Hash the resolved unit key into the checkpoint request digest (attempt 2). Rejected after review 2: a replay after promotion hashed another key and was refused.
- Rewrite legacy rows into per-task events. Rejected: the old rows do not record the task; that would invent history.
- Drop the v9 table in the migration. Rejected for safety (DR-4).

## Consequences

- Evidence becomes durable and ordered. The PRD 38 promise holds again for every new record.
- More rows. Each stays under the 64 KiB event limit. History growth is a characterized performance candidate.
- After an import into a Store that already has a current value, the imported value is history until the file proves it is later or the person records it again. History shows both, with their original times.
- Callers that wrote reserved kinds with wrong shapes must switch to the typed writer; the refusal tells them how.
- Work-store take-charge and move operations gain one alias write each.
- Older CLIs cannot open a migrated Store. This is the same effect as every earlier schema bump, and one shared bump limits it to once for MD-3, MD-4, and MD-5.
- History that was overwritten before the upgrade stays lost.
- MD-3 correction subjects and MD-5 overrules can rely on finding IDs, append-only records, and one transaction for composite writes.
- An import refuses a damaged, incomplete, or contradictory file as a whole, so a hand-edited or partly copied file must be exported again. The checks give integrity and agreement with this Store, not proof of the author; a continuation is accepted on the stated source-history assumption, and the summary says so.
- Evidence limits: the import admission rules and cases T36 to T49 are designed, not tested.
- Evidence limits: the defects are Proven through the public CLI and the shared operation path. The authenticated MCP transport, export and import, and full factory resume are planned acceptance, not tested facts. No fix has been built or tested.

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Work Store](2026-11-21-work-store.md), [Factory](2026-11-21-factory.md), [Agent Checkpoints and Triggers](2026-11-27-agent-checkpoints-and-triggers.md)
- Reason: The work store design defined work evidence as one record per kind. This design changes that record to append-only events. The run-based lifecycle checkpoint and the project checkpoint from the agent checkpoints design do not change.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 38 owns the work_evidence record class and Store schema, PRD 52 owns work evidence commands and the work queue, PRD 53 owns the factory run loop that records evidence, and PRD 39 owns command names. This design changes accepted behavior in those owners.
- Coordinate Handoff: unresolved; planner must resolve before writing. The planner applies the wave-model decision procedure to this design together with the MD-3 and MD-5 designs, because the three share one Store schema step (schema version 10).
