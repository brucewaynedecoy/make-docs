---
title: "Portable Factory Patterns and Model Routing"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 53 owns factory setup, plans, assignments, and correction rounds; PRD 38 owns Store records and access diagnostics; PRD 39 owns command names. This design changes accepted factory behavior and adds Store records."
  coordinate_handoff: "unresolved; planner must resolve before writing. This design shares the Store schema version 10 step with the MD-4 and MD-5 designs and depends on MD-4 finding IDs."
---

# Portable Factory Patterns and Model Routing

## Purpose

Let a person save a factory workflow shape once and use it again in another project or another supported installation, with the exact type and reference text it was tested with, and without carrying any permission or machine fact along. Let a plan name the exact provider, model, and effort for each role from what the person's configured tools actually offer, and record what really ran. Count correction rounds once per correction subject (one issue), so that a new role, part, workflow, takeover, or resume cannot restart the count for that issue, while unrelated issues keep their own counts. Make Store access failures say exactly what is wrong.

This is MD-3 from the approved Stage 1 proposal. It depends on the [work evidence history design](2026-12-08-work-evidence-history.md) for finding IDs, the joint request and transaction rules, and the shared Store schema step.

Review history: authoring attempt 1 was reviewed by GPT-6.1 Sol (review 1, not ready). Authoring attempt 2 was reviewed by GPT-6.1 Sol (review 2, not ready, findings B1 to B6). This is authoring attempt 3, with one line added by the final correction for review 3 finding G1 (see [Launch Boundary](#launch-boundary)). The [review resolution map](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/review-1-resolution-map.md) shows where each finding of both reviews is resolved.

## Context

Facts are kept in the [evidence and provenance record](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/evidence-and-provenance.md). All are Source (read, not run) unless marked.

- A plan binds each role to one tool ID with proof and version facts. It has no structured provider, model, or effort. An assignment records no observed model.
- A custom workflow type must be a file at `docs/assets/project/factory/workflows/<type>.md` in the destination checkout. Shipped types resolve from the installed package. So a saved workflow cannot move to a project that lacks the file.
- Correction rounds are counted per job (unit, role, and part label). A new role or part starts at 0. Parts of one unit with different part labels run at the same time, each with its own count. The contract default limit is 3 and is settable. Only a `once` grant for `reset-correction-rounds`, spent at `assignment start`, resets a count.
- Grants permit one action, with scope `once`, `run`, or `standing`, an optional expiry, and who granted it. A use row is written in the same write as the grant check. After a person answers an escalation, the foreman records the answer with a grant-only save.
- `assignment start` and `assignment save` run in a transaction with claim checks and an assignment version check.
- The machine binding already keeps "each known loss that the person accepted". A change to the binding makes a new plan revision, and a new plan revision needs a new test task to be `ready`.
- Project ownership checks are strict and correct. The friction is choosing the right project when homes are nested.
- Store locking uses a private pending file and a hard link. `EEXIST` means contention. Other errors raise `StoreUnavailableError`. A sandbox can allow reads and deny the lock and session writes. The exact cause of the Ursa incident [X] is not known and is not claimed.
- Preflight is opt-in and off by default. The Protocol runtime was retired in W19 R1 P8.
- Parser probes in the initial MD-3 research showed that model and pattern fields are rejected today (Probed; cited, not re-run by this author). No factory runtime was run for this design.

Public product boundary: patterns move between any supported installations by explicit file export and import. There is no sync, no shared-Store transport, and no authority transfer. Provider, model, and effort come from what the user's configured harnesses offer; the product adds no provider integration and no closed model list. [X] One example of the transfer is the owner's two computers; it is an optional acceptance case, not a requirement. [E] This engagement's model routing, its named models, and its 3+1 attempts are session settings of this engagement only, not product defaults.

## Human Experience Intent

Impact: `direct`

Affected humans: `user` Persona people who set up and run the factory (factory owners), and `maintainer` Persona people who review its runs.

Human goal or effect: Reuse a tested workflow without rebuilding it, know which model did each job, and see the factory stop cleanly when it cannot keep its promises.

Experience promises:

- A person can export a saved pattern to one file and import it into another installation. The import either adds the pattern exactly, does nothing because it is already there, or refuses and says why with one next step. It never half-imports and never overwrites.
- After import, the person is told plainly that tools, proofs, grants, final-attempt permission, and the test task must be set up at the destination, and which command starts that.
- A workflow that does not use a pattern behaves as before. A workflow changes pattern revision only when the person asks, and sees the change before it is saved.
- The provider, model, and effort a plan names are what ran, or the run stops and says which part differs. A part that the tool cannot confirm is shown as `unknown` only when the person accepted that limit for that workflow, role, and plan revision.
- Each issue that a reviewer sends back has its own round count. A new role, part, or resume never restarts it. Two unrelated issues never use up each other's rounds. When an issue reaches its limit, the person gets one clear message, and an optional final attempt happens only when it is configured and permitted at this installation.
- A lost reply or a crash never makes the factory start the same job twice by itself. When it cannot tell whether a job started, it says so once and waits for the person.
- A Store access failure says whether the cause is a write permission, an unsafe path, another process holding the lock, or an unknown owner, and gives one safe next step.

Complexity kept out of the human path:

- Manifest digests, blob storage, and the canonical JSON form.
- Correction subject IDs and aliases. People see the finding summary and "round 2 of 3 for this issue".
- Plan revision and binding digest mechanics. People see "this change needs a new test task".
- Catalog storage. People pick from a list of what their tools offer.

Evidence required:

- The planned validation matrix below, through the CLI and the shared MCP path, with isolated temporary homes.
- Export from one isolated installation and import into another with a different home and install prefix, no shared files, and no source checkout, on the D-041 Windows, macOS, and Linux installed-package matrix.
- Human Experience Review of the import results, the plan selection refusals, the round-limit and final-attempt messages, and the Store access diagnostics on the real CLI output.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None | Pattern files are small and imports are rare; no current decision depends on speed. | None |

## Decision

### Patterns

A pattern is a named, immutable, reusable workflow shape in the Store.

- `pattern_id`: generated once (`fp-` plus a UUID), never changes, travels with exports.
- `display_name`: unique per Store, compared case-insensitively after Unicode NFC (DR-7). It can be renamed in one Store; a rename never travels.
- Revisions: each revision has a number and a manifest digest and never changes. New content makes a new revision.

A revision manifest (canonical JSON) holds only these fields:

- `format`: `make-docs.factory-pattern`, `formatVersion`: 1;
- the pattern ID, revision, display name at creation, and a one-line description;
- the workflow type: name, `Type version`, origin (`shipped` or `custom`), and the digest of its full text;
- the portable definition parts: roles with job, capability IDs, returns, and context kinds; the round limit; the final escalation preference `{enabled, selection}` (see [Final Escalation](#final-escalation)); optional steps such as preflight; gates and added escalation events; other limits; the integration owner role; the human channel kind;
- optional routing preferences per role: `{provider, model, effort}` as text that the destination validates against its own catalog;
- optional interaction preference text for the [operating modes design](2026-12-08-check-in-and-decision-log-modes.md) (question style and stop category definitions), with its digest;
- dependencies: every type, reference, and included pattern text, each with kind, name, version, and SHA-256 digest;
- `requires`: the minimum export format version and move table version it was saved with.

Every text that the manifest names is stored by digest (`factory_pattern_blobs`), also for shipped types (DR-9), so the closure is complete and does not depend on the installed package version or a source checkout.

What a pattern never holds, and how that is enforced:

- Never: grants, any preauthorization or authorization flag or its source, credentials, keys, environment values, tool IDs, machine bindings, accepted known losses, task handles, proofs, readiness, test task results, checkout IDs, or paths.
- `pattern save` builds the manifest from the fixed field list above. It does not copy any other field of the workflow config. A final escalation setting that is permitted at the source gives only `{enabled, selection}`; its permission stays at the source.
- Export writes the same fixed fields. Format version 1 has no field for permission, so a strict import refuses a file that contains one, with `pattern-format-invalid` naming the field.
- The existing never-log check runs on every manifest field.
- Preference text (routing, interaction, final escalation) is only a preference. It never grants, starts a scope, or counts as permission.

Store records (schema version 10, see the [joint Store Schema Step](2026-12-08-work-evidence-history.md#store-schema-step)): `factory_patterns` (patterns belong to the Store, not to one project, so every project in that Store can use them), `factory_pattern_revisions`, `factory_pattern_blobs`. Retention: a revision stays while a kept plan revision in the Store names it, plus the 10 newest revisions of each pattern. Removal uses the review-digest pattern of `factory workflow clean`. A config that pins a removed revision gets `pattern-missing` with the import command, so removal is safe but not silent.

### Using a Pattern

- `factory:` config entry gets an optional `pattern: {id, revision, digest}`. A workflow with no `pattern` field resolves exactly as today.
- With a pin, plan resolution takes the type and reference texts from the pinned blobs. It does not need `docs/assets/project/factory/workflows/<type>.md`. A pin whose digest does not match the Store refuses with `pattern-digest-mismatch`. A pin to a pattern that this Store lacks refuses with `pattern-missing` and names the import command.
- A shipped type pinned in a pattern can differ from the installed package's current type. Resolution uses the pinned text and shows one line: "This pattern pins build-then-review version 1; this Make Docs ships version 2." It is not drift.
- The status moves come from the running CLI's move table version, as today. A pattern that requires a newer move table version than the CLI has refuses with `pattern-needs-newer-make-docs`.
- Adoption is explicit: `make-docs factory workflow save <workflow> --pattern <id>@<revision>` shows a review of the portable definition before and after, field by field. With `--review <digest>` it saves. Saving a new pin changes the config digest, so it makes a new plan revision, and the workflow needs a new test task before `ready` (existing rules). Running assignments keep their revision. Adoption copies no permission: a destination that wants a final attempt to run without asking saves its own grant (see [Final Escalation](#final-escalation)).
- A new revision of a pattern changes no workflow until a person pins it.

### Transfer Between Installations

Commands (proposed names; [PRD 39](../prd/39-cli-command-model-and-operation-registry.md) confirms them; each is also an MCP tool in the `factory` profile):

| Command | What it does |
| --- | --- |
| `make-docs factory pattern save --from-workflow <workflow> --name <name>` | Saves the workflow's current portable definition and its texts as a new pattern or a new revision. |
| `make-docs factory pattern list` / `show <id-or-name>[@<revision>]` | Reads patterns and revisions, with which workflows pin them. |
| `make-docs factory pattern export <id>@<revision> --out <new-file>` | Writes one revision with its full closure to a new file. Never overwrites. |
| `make-docs factory pattern import <file> [--name <name>]` | Validates and imports, or refuses. |
| `make-docs factory pattern remove <id>[@<revision>] [--review <digest>]` | Reviewed removal of unpinned revisions. |

Export file format `make-docs.factory-pattern-export`, `formatVersion` 1: UTF-8 canonical JSON with `producer` (package name and version), the manifest, every blob by digest, and an `exportDigest`. One revision per file (DR-8). Bounds: each text at most 256 KiB, the file at most 4 MiB (DR-13). The file holds no machine or permission data.

Import checks in order, and each refusal changes nothing:

1. The file parses and is within bounds.
2. `formatVersion` is one this CLI reads. A newer version refuses with `pattern-format-newer` and says which Make Docs version reads it.
3. Strict schema: an unknown field, including any permission field, refuses with `pattern-format-invalid` and names the field.
4. Every blob digest and the manifest digest match their bytes (`pattern-digest-mismatch`).
5. The closure is complete: every named dependency is present; no cycle among included patterns; every kind is supported (`pattern-dependency-missing`, `pattern-dependency-cycle`, `pattern-dependency-unsupported`).
6. The never-log check passes (`never-log-field`, naming the field, never the value).
7. Conflict rules, checked under the import transaction:

| Destination has | Result |
| --- | --- |
| Same pattern ID, same revision, same digest | No-op: `already-present`. |
| Same pattern ID, same revision, different digest | Refused: `pattern-revision-conflict`. Both digests are shown. |
| Same pattern ID, other revisions only | The revision is added. The destination's display name is kept; a different exported name is reported, not applied. |
| A different pattern ID with the same display name | Refused: `pattern-name-clash`, with the exact retry command `--name <new-name>`. Nothing is overwritten and no suffix is invented. |
| Nothing related | Pattern and revision are added. |

8. One transaction inserts the pattern, the revision, and the blobs.

The result then says: "Imported. Patterns hold no tools, proofs, grants, final-attempt permission, or test results. To use it here, run `make-docs factory workflow save <workflow> --pattern <id>@<revision>`, then factory setup proves the tools and runs the test task." The shown command matches how the person runs Make Docs (installed binary or `npx` package).

### Model Routing

- Catalog: during setup, an agent reads each bound tool's own listing of selectable models and efforts (its help, its model list, or its MCP tool list) and records each entry with `{provider, model, efforts[], source, observedAt, toolVersion}` in the machine tool rows. This extends the existing capability catalog records. The CLI never asks a tool; it stores what the agent reported, as today. There is no shipped closed list of providers or models.
- Plan: each role can carry `selection: {provider, model, effort}`. Each part is either a value or `tool-default`. Absent means all three are `tool-default`. The selection is part of the portable definition, so it is in the plan digest. `factory workflow save` refuses a selection that the bound tool's catalog does not list (`model-not-in-catalog`) or an effort it does not list for that model (`effort-not-supported`), and names what the catalog does list. Names that the user chose are shown exactly as written.
- Run: before reservation, the foreman checks that the tool still offers the exact selection (an external observation, see [Launch Boundary](#launch-boundary)). If it does not, no assignment is started and the foreman escalates floor event 4. If the tool refuses the selection at launch, after the reservation, the foreman records the launch as not started with `selection-unavailable` and escalates floor event 4. No other provider, model, or effort is used.

Observation and acceptance. An assignment save can carry `observed: {provider, model, effort, source}`, with `source` one of `tool-reported`, `harness-metadata`, `agent-self-report`, or `none`. The CLI normalizes first: an omitted observation, an omitted part, `source: none`, and a part the harness cannot attest become `unknown` for that part. Requested and observed stay apart. Then it compares each of the three parts:

| Requested part | Observed part | Result for that part |
| --- | --- | --- |
| A value | The same value from `tool-reported` or `harness-metadata` | `match` |
| A value | A different value from any source, also `agent-self-report` | `mismatch` |
| A value | The same value from `agent-self-report` | `unattested` |
| A value | `unknown` | `unattested` |
| `tool-default` | Any value or `unknown` | `not-requested`; recorded as observed |

The CLI refuses `accepted` with `model-mismatch` when any part is `mismatch`, naming the part, and the foreman escalates floor event 4. When any part is `unattested`, `accepted` needs an accepted known loss in the machine binding for that role: `model-unattested` covers provider and model, `effort-unattested` covers effort. The person writes it at setup, so it changes the binding digest and is scoped to that workflow, role, binding, and plan revision. Without it, the CLI refuses with `model-unattested` or `effort-unattested`. With it, the record says `unknown` (or the self-reported value, marked `agent-self-report`) and never claims attestation.

### Correction Subjects

A correction subject is one issue that a reviewer sends back for correction. The round limit applies to each subject, not to the whole unit.

Identity and creation:

- A subject belongs to one project and one canonical unit (MD-4 `resolve`). Its key does not include the workflow, role, part, assignment, plan revision, or claim, so none of those changes give the issue a new budget.
- Its root is an MD-4 finding ID. The subject ID is `cs-` plus the first 24 hex characters of SHA-256 over `project_id`, the canonical unit key, and the root finding ID. The same finding always gives the same ID, so two writers that race to create it make one subject.
- It is created in the transaction of the first correction move that names its finding.
- The ID is minted once. `factory_correction_subject_findings` stores, for each link, the subject ID, the finding ID, and the unit key as it was when the link was written; it is never rewritten. Every later move first looks up the link of each named finding, comparing `resolve(stored unit key)` with `resolve(current unit key)` under the transaction, and reuses that subject. A new ID is minted only when no link exists for that finding on that resolved unit. So when the unit gains an alias (promotion to a work-store ID, a move, or an import with alias rows), the issue keeps its subject, its count, and its final allowance; the ID is never recomputed from the new key.
- `factory_correction_subject_findings` links each finding to its subject. A finding that MD-4 supersedes links its replacement to the same subject in the transaction of the `finding-resolution` event. A reviewer who sees the same problem again under a new finding records it as a supersede of the old finding, so the count goes on.
- Two separate open subjects that turn out to be one issue are joined by superseding one finding with the other. The joined subject keeps the sum of both `rounds_used` and the used final allowance of either. Nothing is capped, and both histories stay.
- A finding opened on another unit of the same project can continue an existing subject with `--continues <subject-id>` on its first correction move. Continuing never makes a new budget.
- An old finding that is not resolved or superseded stays open and blocks closeout (MD-4). Giving an issue a new finding ID therefore never escapes its count.

Fields of `factory_correction_subjects`: `subject_id`, `project_id`, `canonical_key`, `root_finding_id`, `rounds_used`, `final_allowance` (`off`, `available`, `used`), `last_failure_code`, `status` (`open`, `limit-reached`, `terminal`, `resolved`, `merged`), `merged_into`, and times. Every change also writes an MD-4 evidence event with the ID `<subject-id>:<n>`, so the full history stays and resume replays are no-ops.

Spending rounds:

- A move to `needs-correction` (with the existing exception for a move from `unknown` whose earlier status was already `needs-correction`) must name the open finding IDs that it sends back, with `--findings`. Each named finding's subject spends one round in the same transaction. A move that names no finding refuses with `correction-subject-required` and gives the exact command.
- A move that would take any named subject past the round limit of the assignment's plan revision refuses as a whole with `round-limit-reached`, names that subject's finding summary, and changes nothing. The foreman escalates floor event 3 for that subject. Other subjects of the unit keep working.
- Two independent findings in two parallel parts are two subjects, each with its own count. The same finding sent to a new role, part, workflow, or plan revision, after a takeover or a resume, spends from the same subject.
- The round limit stays per plan, default 3, settable lower or higher. A new plan revision with another limit applies to the next move. It never changes `rounds_used`.
- Early stop: each named finding can carry a short failure code. When it equals that subject's `last_failure_code`, the CLI refuses with `repeated-failure` (DR-12) for that subject, and the foreman escalates floor event 3. The existing working rule still applies without a code.

Reset:

- Only a `once` grant for `reset-correction-rounds` resets, spent at `assignment start` with `--reset-subject <subject-id>` (repeatable). In one transaction it checks and spends the grant, writes the use row with the subject IDs, sets each named subject's `rounds_used` to 0 and status `open`, and writes the subject events. It never restores a used final allowance. A start that names no subject refuses with `reset-subject-required` and lists the subjects at their limit.

Final escalation:

See [Final Escalation](#final-escalation). A final attempt is never a round.

Terminal handling:

- After a failed final attempt, or at the limit with no final allowance, the subject is `terminal` (or `limit-reached`). The CLI refuses another correction move or final attempt for it with `subject-terminal` or `round-limit-reached`. The foreman reports floor event 3 once, with the finding, the rounds used, and the attempts.
- Only the person can move on: a reset grant (above), a resolution or supersede of the finding with the person's reason (MD-4), or a stop of the unit. The unit cannot be accepted while the finding is open.

Legacy migration (DR-10):

- Each non-final assignment with a round count above 0 gets one legacy subject per job (unit, role, part label), with the ID `cs-legacy-` plus the first 24 hex characters of SHA-256 over `project_id`, the canonical unit key, role, and part label. Its `rounds_used` is that job's latest round count, with no cap, and its status is `limit-reached` when the count is at or past the limit.
- Jobs are not summed, because independent jobs were not always one issue. The migration never invents a finding.
- A correction move of that job can name the legacy subject with `--subject <id>`. When a reviewer records a finding for that issue, its first correction move uses `--continues <legacy-subject-id>`, so the count goes on.
- The migration summary names each unit with a legacy subject at or past its limit.

Atomic writes. Each correction move, start, reset, final attempt, and supersede link is one composite write under the [joint rules](2026-12-08-work-evidence-history.md#store-schema-step): it joins the existing assignment transaction, claim check, and assignment version check, and in the same `BEGIN IMMEDIATE` transaction it checks and changes the subjects, the grant and its use row, the final allowance, and the MD-4 events. Before the transaction run only pure input checks and the external observations whose snapshot the request carries; every check of Store state runs under it. No external launch runs inside it (see [Launch Boundary](#launch-boundary)). Each takes a request ID; a replay with the same request is a no-op, and a different request with that ID refuses with `request-id-conflict`. At most one grant spend and one final allowance per subject commit, also under concurrency.

### Final Escalation

The portable part and the local permission are separate.

- [C] Portable preference: a plan can set `finalEscalation: {enabled: true, selection: {provider, model, effort}}`. It is off unless set. The selection must be in the destination catalog. This part travels in a pattern.
- Local permission: a final attempt runs without asking only when this installation holds a grant for the action `final-escalation`, saved by the existing grant save, with the usual scope (`once`, `run`, or `standing`), expiry, and who granted it. The grant also names the selection it permits. A start with another selection is out of scope (`grant-out-of-scope`). A caller-supplied flag such as `preauthorized: true` proves nothing and is not an input.
- An existing explicit authorization of the person that covers the exact attempt is valid within its actual scope, and the foreman does not ask again. For example, an owner instruction that preauthorizes one stronger-model final attempt for this workflow is saved once as a `run` or `standing` grant and then used without a new question. An instruction never covers more than it says.
- Without a usable grant, the foreman asks the person once with the subject, the rounds used, and the selection. A yes is saved as a grant-only save (existing rule) and, when a decision scope is active, also as an MD-5 `owner-answer` entry in the same composite write.
- The attempt: `assignment start --attempt final-escalation --findings <ids>`. In one transaction the CLI checks that each named subject is at its limit with `final_allowance: available`, checks and uses the grant, writes the use row, sets each allowance to `used`, and records requested selection and the grant ID. This is the reservation; the launch and the observed selection follow as in [Launch Boundary](#launch-boundary). It is at most once per subject and is not a round. Role, part, resume, workflow, and plan revision changes never restore it. After a passed review the finding is resolved; after a failure the subject is `terminal`. There is no hidden extra round and no counter reset.
- Export and import of a pattern from a source with a granted final attempt give the destination only `{enabled, selection}`. The destination asks or uses its own grant.

### Launch Boundary

An agent launch is an external effect. It cannot be part of a SQLite transaction, and the design claims no exactly-once launch. The existing contract already splits the two: `assignment start` records an `offered` assignment and launches nothing, the foreman launches the agent and gets a task handle, and `assignment save` records `running` with that handle. "Make Docs records the use and never does the action." This section fixes the order and the recovery.

1. Observe, outside the writer lock. The foreman resolves the live plan and reads the tool's listing for the exact selection. The request carries the snapshot: plan revision and digest, binding digest, selection, and the catalog entry. An unavailable selection stops here: no reservation, floor event 4.
2. Reserve, in one transaction. `assignment start` (also `--attempt final-escalation` and `--reset-subject`) runs the receipt lookup first, then rechecks under the transaction: the stored ready revision and plan digest equal the snapshot, the claim is held, the grant is usable (not spent, expired, or revoked), each allowance is available, and each subject's state. It writes the `offered` assignment with the requested selection and `launch_state: reserved`, the grant use row, the allowance, the subject events, and the receipt. Its commit linearizes the claim, grant, and allowance spend. A revoke or expiry that commits before it wins: the reservation is refused and nothing is spent.
3. Mark the launch, in one transaction. Just before launching, the foreman saves `launch_state: launching` on the assignment with its version check and a launch correlation (the assignment ID, passed to the tool as the task label where the tool takes one). This write rechecks that the claim is held and that the grant was not revoked. A revoke that commits before it wins: the launch does not happen, and the assignment is recorded as not started.
4. Launch, outside any transaction. The foreman starts the agent with the exact selection.
5. Record the result, in one transaction. Launched: `assignment save` records `running`, the task handle, and later the observed selection (see [Model Routing](#model-routing)). Refused before any work began (for example `selection-unavailable` or the tool not found): the save records `failed` with `launch_state: not-started` and the reason.

Spend policy:

| Launch outcome | `final-escalation` grant use and final allowance |
| --- | --- |
| Not started, proven (step 3 refused, or the tool refused before any work began) | Released in the same transaction as the not-started record: the allowance goes back to `available`, and a release row is added beside the use row, so a `once` grant can be used again. A release never revives a grant that was revoked or has expired. |
| Started (a task handle exists) | Consumed. A failed or cancelled run after that is a normal assignment outcome. |
| Unknown (crash or lost reply after step 3, no handle recorded) | Stays consumed. The assignment is `unknown` under the existing rules. |

A `reset-correction-rounds` use is never released: its effect is the subject count in the Store, which the reservation already changed. Store additions for this section are in the joint schema step: `launch_state` and `launch_correlation` on `factory_assignments`, and a release marker on `factory_grant_uses` rows.

Lost reply and resume:

- A replay of `assignment start` with the same request ID returns the stored reservation. It is a historical receipt. It never tells the foreman to launch.
- No file import brings a factory record. An MD-4 evidence import ([Import Admission](2026-12-08-work-evidence-history.md#import-admission)) carries no assignment, reservation, launch mark, grant, grant use, allowance, or correction subject, and no receipt of a factory operation. A factory request that is replayed in a Store that has no receipt for it is a new request there and is checked against that Store's live state. An imported finding gets a correction subject only by a local correction move, with the destination's own limit and grants.
- The foreman decides from the assignment's current state only: it launches only when `launch_state` is `reserved`, after step 3. When it finds `launching` with no handle, it never launches again by itself. It checks the tool for a task with the launch correlation, following the existing rules "check its task handle before any other step" and "do not send work again after an unclear handoff". Found: record `running` with that handle. Proven absent: record not started (released). Still unclear: the assignment stays `unknown`, and the foreman reports it to the person once; a second launch for that reservation needs the person's answer.
- Revocation after step 3 cannot undo work that may have started. The Store says so plainly and records later results truthfully.

### Project Orientation and Store Access Diagnostics

- Ownership checks stay as they are. No guard is bypassed.
- When the current folder is inside nested project homes, factory and work results add one line: "This folder belongs to project <name> (checkout <short id>). A parent folder belongs to project <name>. Pass --project <name> to choose." The selection rules do not change.
- Store access failures keep their existing codes (`store-unavailable`, `store-unsafe`, `store-denied`) and add a `cause`:

| Cause | Meaning | Next step shown |
| --- | --- | --- |
| `write-permission-denied` | The Store can be read but its lock or session file cannot be written, for example in a sandbox. | Run the command where writes to the Store folder are allowed, or allow that folder. |
| `lock-held` | Another live Make Docs process holds the lock. | Wait and run again. Shows the holder's start time when known. |
| `owner-uncertain` | The lock owner cannot be confirmed alive or gone. | Run `make-docs setup store check`. Never delete the lock by hand. |
| `unsafe-path` | A path part is a link or has unsafe permissions. | The existing unsafe-path message. |

Make Docs never deletes a live lock and never falls back to a local state file.

### Unchanged on Purpose

- Preflight stays opt-in.
- The Protocol runtime stays retired. Patterns are data, not a program, like the resolved plan.
- Factory rules stay tool-neutral: shipped text describes capabilities, not product names. Real names that a user picked are shown as data.
- The five floor events stay. A workflow can add events and never remove one.

### Deterministic and Agentic Twins

| Change | Deterministic (CLI and MCP) | Agentic (upstream shipped text) |
| --- | --- | --- |
| Patterns, export, import | New `factory.pattern.*` operations; plan resolution in `live-plan.ts`; Store records | `packages/docs/template/.make-docs/system/contracts/factory-contract.md` (new Patterns section; Saved Records; Resolved Plan); `packages/skills/factory-setup/references/save-and-test.md` and `interview.md` |
| Model catalog, selection, observation | Plan schema and validation in `plan.ts`; assignment observation fields and per-part comparison in `factory-store.ts` | Factory contract Capability Catalog and Assignments; `packages/skills/factory-setup/references/find-and-read.md` and `wire-and-prove.md`; `packages/skills/factory/references/run-loop.md` |
| Correction subjects | Subject records; refusals `correction-subject-required`, `round-limit-reached`, `repeated-failure`, `subject-terminal`, `reset-subject-required` | Factory contract Correction Rounds and Limits; run loop "More Rounds After the Limit": name findings on each correction, supersede to continue an issue; `packages/skills/factory/references/messages.md` |
| Final escalation and launch boundary | `final-escalation` grant action; allowance per subject; assignment `launch_state`, launch mark, release row, and not-started record | Factory contract Grants and Escalation, and Assignments (launch order and spend policy); run loop: ask once only without a usable grant; mark before launch; on resume never launch again without a check |
| Access diagnostics | `database.ts` lock and session errors carry `cause` | Router Store-access line keeps its meaning; messages explain each cause |
| CLI-free path | None | The factory needs the CLI and a Store (existing boundary). Without them, setup stops and names what is missing. |

### Planned Validation Matrix

| ID | Case | Pass when |
| --- | --- | --- |
| P1 | Pattern saved in project A, used by unrelated project B in the same Store, no type file in B | Plan resolves from pinned texts. |
| P2 | Export from installation 1, import into installation 2 (other home, other prefix, no source checkout) | Pattern added; result names the setup steps; no tool, proof, grant, permission, or readiness in the file. |
| P3 | Same import again | `already-present`, nothing changed. |
| P4 | Same ID and revision, edited text | `pattern-revision-conflict`, nothing changed. |
| P5 | Different ID, same display name | `pattern-name-clash`, retry with `--name` works. |
| P6 | Missing, cyclic, or unsupported dependency | Matching refusal, nothing imported. |
| P7 | Newer format version | `pattern-format-newer` with the needed version. |
| P8 | A credential-like value in a manifest field | `never-log-field` naming the field. |
| P9 | Workflow without a pattern after upgrade | Same plan digest as before. |
| P10 | Pin a new revision | Review shows the field diff; save makes a new plan revision; `ready` needs a new test task. |
| P11 | Source workflow has a `final-escalation` grant; export; import into a destination with no such grant | File has only `{enabled, selection}`; at the limit the destination foreman asks once. |
| P12 | Hand-edited export file with `preauthorized: true` | `pattern-format-invalid` naming the field; nothing imported. |
| R1 | Selection not in the catalog; unsupported effort | Refused with what the catalog lists. |
| R2 | A catalog entry outside this engagement's models | Validates. |
| R3 | Selection unavailable at launch | Not started; floor event 4; no substitute. |
| R4 | Same model, different effort, `tool-reported` | `model-mismatch` naming effort. |
| R5 | Same model, different provider | `model-mismatch` naming provider. |
| R6 | No observation; partial observation (model only) | Each missing part `unattested`; accepted only with the matching known loss. |
| R7 | `agent-self-report` with the same values; with another model | First needs the known loss and is never shown as attested; second is `model-mismatch`. |
| R8 | `tool-default` requested, nothing observed | Accepted; recorded `unknown`; no loss needed. |
| R9 | Same selection through CLI, MCP, and agent path | Same plan digest and records. |
| C1 | Finding F1 corrected by builder, then by a new fixer role, then in a new part, then after a resume | One subject; count 1, 2, 3; never restarts. |
| C2 | Two unrelated findings F1 and F2 in two parallel parts at once | Two subjects; each count 1; neither limits the other. |
| C3 | F1 reaches the limit with no final escalation | `round-limit-reached` names F1; floor event 3; F2 keeps working. |
| C4 | F1 superseded by F1b, then F1b sent back | Same subject; count goes on. |
| C5 | Same failure code twice for one subject | `repeated-failure` before the limit. |
| C6 | Final escalation enabled with a usable grant | One attempt, logged with model and grant; no question; allowance used; then terminal or resolved. |
| C7 | Final escalation enabled, no grant | Foreman asks once; yes saves a grant; then one attempt. |
| C8 | Reset grant after final escalation | Named subjects reset; final allowance stays used; grant spent once. |
| C9 | Migration with two open jobs of one unit at counts 2 and 3 | Two legacy subjects at 2 and 3, not summed, not capped; summary names the unit at its limit. |
| C10 | Two foremen spend the last round or the final allowance of one subject at once | One commits; the other is refused; one use row. |
| C11 | Lost reply, then the same correction move with the same request ID | No-op; same result; count not spent twice. |
| C12 | Fault injected after the subject update, before the MD-4 event | Rollback; assignment, subject, grant, and events unchanged. |
| C13 | Move to `needs-correction` with no finding | `correction-subject-required` with the exact command. |
| C14 | F1 has a subject on coordinate key K at count 2; the work store takes charge (K to `wu-X`); F1 is sent back again; then the unit moves and F1 is sent back once more | Same subject ID; count 3, then `round-limit-reached`; no new subject minted. |
| L1 | Selection unavailable when observed before reservation | No assignment; no grant use; floor event 4. |
| L2 | Plan saved again between observation and reservation | Reservation refused with the existing plan-digest or not-ready code; nothing spent; the foreman observes again. |
| L3 | Grant revoked before reservation; revoked after reservation but before step 3; revoked after step 3 | First: reservation refused, nothing spent. Second: launch not done, assignment not started, allowance released, grant not revived. Third: work may run; nothing claims to undo it. |
| L4 | Tool refuses the selection at launch | `failed`, `not-started`, `selection-unavailable`; allowance and `once` grant released in one transaction; floor event 4. |
| L5 | Lost reply after reservation; `assignment start` replayed | Same reservation returned; no second use row; no launch ordered by the replay. |
| L6 | Crash after step 3, before the handle is recorded; resume | No second launch; the foreman checks by correlation; found gives `running`; absent gives not started and release; unclear gives `unknown` and one report to the person. |
| L7 | Two foremen reserve the last final allowance at once | One reservation commits; the other is refused; one use row. |
| L8 | Any of the above while a tool call is slow | No Store writer lock is held during the observation or the launch. |
| D1 | Store readable, lock not writable | `cause: write-permission-denied` with the next step. |
| D2 | Lock held by a live process; owner uncertain; unsafe path | Matching cause; no lock deleted. |
| D3 | Nested homes | Orientation line; selection unchanged. |
| D4 | Preflight on and off | Required only when on. |
| D5 | Installed package on Windows, macOS, and Linux with the source checkout absent | P2, R1, C1, and D1 behave the same. |

## Alternatives Considered

- Keep custom types as repo files and copy them by hand. Rejected: the destination checkout must hold the file, and nothing checks that it is the tested text.
- Patterns that pin shipped types by name only. Rejected (DR-9): a different package version would change a tested pattern silently.
- Sync or shared-Store transport between installations. Rejected: out of product scope; it would move authority and secrets.
- Carry grants, proofs, or a preauthorization flag in a pattern. Rejected: grants are one person's permission on one installation; proofs hold only for the tool version on that machine.
- A shipped list of providers and models. Rejected: not a closed list; it would age quickly and exclude what users run.
- Accept a mismatched or unconfirmed model with a warning. Rejected: the promise is the named selection or a stop.
- Count rounds per role or part, as today. Rejected: a new role or part restarts the count for the same issue and hides cost.
- One correction budget per unit (attempt 1, DR-10 old form). Rejected after review 1: unrelated findings in parallel parts used up each other's rounds, and a workflow change made a new key. The subject keeps "one issue, one count" across roles, parts, and resumes without joining independent issues.
- Infer the subject from the role, part, or failure text. Rejected: not deterministic; the reviewer's finding IDs are.
- Sum legacy job counts into one subject. Rejected: it would claim that independent jobs were one issue.
- A final attempt that resets the count. Rejected: it becomes a hidden extra round.
- Treat `assignment start` as proof of launch, with one rule that every check runs under the transaction (attempt 2). Rejected after review 2: tool availability and launch are external and cannot be locked; a lost reply could launch twice.
- Launch inside the Store transaction. Rejected: it holds the writer lock during a network call and still cannot make the database and the remote tool commit together.
- Always consume the allowance at reservation, also when the launch provably did not start. Rejected: a tool refusal before any work would use up the one final attempt for nothing.
- Recompute the subject ID from the resolved unit key (attempt 2 wording). Rejected after review 2: promotion would mint a second subject and a second budget for one issue.
- Make preflight mandatory, or revive the Protocol runtime. Rejected by accepted scope.

## Consequences

- Workflows become portable as definitions only. Every destination still sets up tools, proofs, grants, and a test task under its own authority.
- Plans become stricter: a named model that a tool cannot offer is refused at save time, not discovered at run time.
- Every correction move must name its findings. Agents on older skill text get an actionable refusal.
- The foreman makes one more Store write per launch (the launch mark), so a lost reply or crash never leads to a blind second launch. An unclear launch reaches the person instead of being retried.
- Unrelated issues keep separate budgets, so a unit can spend more total rounds than the limit when it has several issues. Each issue still stops at its limit.
- Some in-flight jobs may be at their limit at upgrade; the summary says which.
- More Store records in the shared schema version 10 step; older CLIs cannot open a migrated Store.
- Evidence limits: no factory runtime was launched; the Ursa incident was not reproduced; parser probes are cited, not re-run; import and correction semantics are designed, not tested. No fix has been built or tested.

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Factory](2026-11-21-factory.md), [Work Evidence History](2026-12-08-work-evidence-history.md)
- Reason: The factory design defined custom types as project files, role binding by tool ID, and per-job correction rounds. This design adds Store patterns, model selection, and correction subjects on top of it, without changing workflows that do not use them.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 53 owns factory setup, plans, assignments, and correction rounds; PRD 38 owns Store records and access diagnostics; PRD 39 owns command names. This design changes accepted factory behavior and adds Store records.
- Coordinate Handoff: unresolved; planner must resolve before writing. This design shares the Store schema version 10 step with the MD-4 and MD-5 designs and depends on MD-4 finding IDs.
