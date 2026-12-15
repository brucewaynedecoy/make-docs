# Decision Authority and Log

### What a Decision Scope Is

A decision scope is a record of the owner's delegation for a bounded piece of work. It holds:

| Field | Rule |
| --- | --- |
| `scope_id` | Generated (`ds-` plus a UUID). |
| `name` | Short label from the owner's words. |
| `project_id` | One project. A scope never spans projects. |
| `target` | One of: `run` (a lifecycle run ID); `coordinate` (a Wave, revision, phase, stage, or task, kept as its canonical MD-4 key); `named-work` (a lifecycle stage name and repo-relative document paths, for example "design for MD-3"). |
| `delegation` | The choice categories that the agent may settle: any of `design`, `architecture`, `routing`, `naming`, `security`, `wording`, `other`, as the owner said them. Empty means none. |
| `also_stop` | Extra items that still go to the owner in this scope, as short lines. |
| `mode` | `check-in` or `decision-log` (MD-8). |
| `end` | One or more of: `target-closed`; `run-ended`; `named-event` (text, for example "the PR is reviewed"); `expires-at` (a time). Every scope also ends when its target closes. |
| `source` | Where the instruction came from: a short reference (message link or label), the time, and a one-line summary of at most 240 characters. Never the full prompt. |
| `owner_label` | Who gave it, as a label. Not verified. |
| `status` | `active`, `ended`, or `revoked`, with the time, reason, and actor. |
| `version` | Starts at 1. Each change, end, or revoke adds 1. |
| `next_number` | The next `DL-n` number. |

A scope grants nothing beyond the categories it lists. It is not a grant and is never read as one.

A scope must be able to end. The Store can see when a `run` or `coordinate` target closes. It cannot see when `named-work` is done or when a `named-event` happens. So a scope whose only ends are `named-event` or the close of a `named-work` target must also have `expires-at`, taken from the owner's words or inferred by the agent and stated in the one-line repeat (MD-8). The product sets no fixed default length. `scope start` refuses a scope with no target, or with no end the Store can check, with `scope-end-missing`.

### Scope States and Transitions

A scope has a stored status and an effective status. The stored status changes only by an explicit write. The effective status is computed on every read and write: it is the stored status, except that an `active` scope whose end condition holds (the target closed, the run ended, or `expires-at` passed) is effectively `ended` with reason `end-condition`. Reads and refused writes never change the stored status (see [Applicability Check](#applicability-check)).

| From (effective) | Event | To | Rule |
| --- | --- | --- | --- |
| none | `scope start` | `active` | Writes `scope-start` (DL-1). Refuses `scope-exists` when an active scope has the same exact target; the owner changes that scope instead. |
| `active` | `scope change` with the expected version | `active` (version + 1) | Changes delegation, `also_stop`, mode, or end. Writes `scope-change` with the old and new values. A changed target is not allowed; end this scope and start another. |
| `active` | `scope end` with the expected version | `ended` | Owner end or end condition that the agent observed (for example the named event). Writes `scope-end` and returns the end report. |
| `ended` by end condition, stored `active` | `scope end` with the expected version | `ended` (stored) | The agent or owner records the end that the Store already computes. Writes `scope-end` with reason `end-condition` and the condition that holds. This is the only way an end condition reaches the stored status. |
| `active` | `scope revoke` with the expected version | `revoked` | Owner withdraws the delegation at once. Writes `scope-end` with reason `revoked`. |
| `ended` (stored or effective) | `scope revoke` | `revoked` | Allowed, so the owner can say plainly that the delegation is withdrawn. |
| `ended` or `revoked` | `scope change`, `scope end` of a stored `ended` or `revoked` scope, or `scope revoke` of a `revoked` scope | unchanged | Refused with `scope-ended` or `scope-revoked`. A scope never reopens; the owner starts a new one. |

A committed coordinate target close is a permanent end fact. Reopening that target never revives the delegation, even if nobody read the scope while it was closed. Starting on an already closed target records the same permanent fact in the start transaction, reports that the scope delegates nothing, and leaves stored status active until an explicit scope end. Reads and refusals never record that end themselves. A new start on the reopened target can succeed without rewriting the previous scope or its log.

Ended and revoked scopes stay readable. Owner answers and overrules can still be appended to them, so the owner can correct past picks. Agent decisions cannot (see the authority basis table).

### Target Containment

The work of an entry is what the entry is about. The caller names it with any of: a lifecycle run ID, a coordinate, a lifecycle stage name, and repo-relative paths. Under the transaction the Store adds the lifecycle runs of the unit's open factory assignments, so an agent cannot leave out a run to avoid a run scope. A coordinate is compared as its canonical MD-4 key after `resolve`; a work-store unit ID is compared through its current coordinate. Paths are compared after the existing path normalization, never by spelling.

A scope target contains work when:

| Target kind | Contains the work when |
| --- | --- |
| `run` | The work names that run, or the Store added it as above. |
| `coordinate` | The work's coordinate equals the target or lies under it (Wave, then revision, then phase, then task or stage). |
| `named-work` | The work names the same stage, and every path of the work equals a listed path or lies under a listed folder. Work with no path is not contained. |

One target is inside another only when they have the same kind and the first is contained by the second by the rule above (a coordinate under a coordinate; a named-work target with the same stage whose every path is covered). Targets of different kinds, or of one kind where neither is inside the other, are incomparable. The design does not guess whether a phase belongs to a run.

### Applicability Check

Every write that relies on a scope runs this check under the write transaction (MD-4 joint rules), after the request receipt lookup (see [Atomic and Idempotent Writes](#atomic-and-idempotent-writes)). The caller names one scope and the scope version it read. The check never writes anything except the requested entry; a refused write saves nothing.

1. The scope's project is the caller's project. Else `scope-project-mismatch`.
2. The effective status is `active`. Else `scope-ended` (with reason `end-condition` and the condition that holds, or the stored end) or `scope-revoked`. An end condition that holds does not change the stored status here.
3. The scope version equals the version the caller read. Else `scope-changed`, with the current version and a one-line summary of the change.
4. The named scope's target contains the entry's work. Else `scope-target-mismatch`.
5. The Store recomputes the governing set for the work from current state (see [Overlapping Scopes](#overlapping-scopes)). The named scope must be in the governing set. Else `scope-not-governing`, naming the governing scope or scopes.
6. For basis `scope-delegation`, the category is delegated by every scope in the governing set, and it is not covered by an `also_stop` item of any applicable scope, a configured mandatory stop category, or a level-1 stop. Else `not-delegated`, naming the scope or stop that blocks it.

A read (resume, `scope show --for`, MD-8 cadence) runs steps 1, 2, 4, and 5 without a write and without changing the stored status. A scope that fails them is shown as not applicable, with the reason, and is never used.

### Recovery After a Refusal

A refused write saves nothing and leaves no receipt, so the agent can retry with the same request ID when the request is otherwise the same. Recovery depends on the cause. The agent never asks the owner only because a write was refused.

| Refusal | Recovery |
| --- | --- |
| `scope-changed` | Re-read the scope. When the new version still lets the same choice pass steps 4 to 6 (for example the change added an unrelated stop or moved `expires-at`), retry with the new version and report the change in one line. No question. When it does not, recover by the cause that the new version gives. |
| `scope-not-governing` | Retry naming the governing scope when the choice passes there. Otherwise recover as `not-delegated`. |
| `not-delegated`, `scope-ended`, `scope-revoked`, `scope-target-mismatch`, `scope-project-mismatch` | The agent does not rely on that delegation for the choice. It then checks other authority on its own merits: a current explicit owner instruction, an earlier owner answer, a preflight routine choice, a wave owner-gate row where the agent decides alone, or an existing grant. When one covers the exact choice, the agent proceeds, logs the choice with basis `existing-authority` in a scope where that basis is allowed, and reports in one line. When no authority covers it, or two current owner instructions conflict, or the choice is an owner-type choice that is still open, the agent asks the owner once (check-in). An ended or revoked scope removes only its own delegation; it never removes authority from another source. |
| A capture refusal for a choice that is already authorized (the Store is unavailable, denied, or unsafe, or the only applicable scope does not accept that entry basis) | Continue the authorized work. Keep the entry in the conversation and the end report, and say once that durable capture was unavailable for it. Capture failure never makes a new owner question. |
| `request-id-conflict` | The request ID was used for another request: the same command with other content, or another decision command in the same scope. Use a new request ID only when this is truly a new request. Never ask the owner about it. |
| `already-overruled` | Show the winning overrule. Only the owner can overrule that entry in turn. |

### Overlapping Scopes

- Several active scopes can cover one piece of work. Two active scopes with the same exact target are not allowed.
- The applicable set of a piece of work is every scope of the project with effective status `active` whose target contains the work.
- The governing set is the applicable scopes that have no other applicable scope inside them. When the applicable scopes nest (for example a Wave scope and a phase scope inside it), the governing set is the one most specific scope, and its delegation applies. When they are incomparable (for example a run scope and a phase scope, or two named-work scopes that both list the path), the governing set holds each of them, and a category is delegated only when every scope in the governing set delegates it. This intersection can only narrow delegation; it never merges or widens it.
- Stops are added up: the `also_stop` items of every applicable scope, nested or not, apply.
- Mode for MD-8 cadence: the mode of the governing set when all its scopes agree; otherwise `check-in`.
- Every write names one scope from the governing set explicitly. The Store recomputes both sets under the write transaction, so a caller cannot pick a broader scope to bypass a narrower one, and a stop or change in a second scope that was written after the caller's read still applies.
- `scope start` of a scope whose target is incomparable with an active scope that can cover the same work adds one sentence to the agent's one-line repeat, for example "Where this overlaps the run scope, I settle only choices that both scopes delegate." It asks nothing and refuses nothing.
- An owner's current explicit instruction stays above every scope (see [What Still Stops](#what-still-stops-precedence)). When it names the delegation for this work, the agent records it as a scope change or a new scope; it does not resolve the conflict silently in the agent's favor.

### The Decision Log

An append-only list of entries for each scope. Entry kinds:

- `owner-answer`: the owner settled a question (preflight answers belong here when a scope is active or capture was asked).
- `agent-decision`: the agent settled a choice.
- `overrule`: the owner replaced an earlier entry.
- `scope-start`, `scope-change`, `scope-end`: lifecycle of the scope itself.

Each entry holds: the per-scope number (`DL-1`, `DL-2`, …), the `entry_id`, the request ID, the subject (one line), background (at most 600 characters), the pick, the option not picked, the reason, the authority basis (below), the work it is about (run, coordinate, stage, or paths, see [Target Containment](#target-containment)), affected references, a `convenience` flag with the redo cost when the pick was not the best design, `supersedes` for an overrule, the overrule effect, the actor (`kind`: `owner` or `agent`, a label, and an optional session reference), the scope version it was written against, and the time.

Authority basis:

| Basis | Meaning | Check |
| --- | --- | --- |
| `scope-delegation` | A new choice that only the scope's delegation allows. | The full applicability check (steps 1 to 6). |
| `existing-authority` | A choice the agent could already make: the preflight routine-choice rule, a wave owner-gate row that lets the agent decide alone, an existing grant, or an earlier owner answer. It names that source. | Steps 1, 2, and 4. No version, governing, or category check, because it does not rely on the delegation. On an ended or revoked scope it is refused as a capture refusal (see [Recovery After a Refusal](#recovery-after-a-refusal)); the authorized work goes on. It records; it grants nothing. |
| `owner` | The owner's own answer or overrule, recorded by the owner or by an agent from the owner's words with a `source` reference. | Steps 1 and 4. Allowed on ended or revoked scopes. |

The product does not verify actors. An `owner` entry written by an agent must carry the `source` of the owner's words.

Public log entry kinds and authority bases are linked: `agent-decision` accepts only `scope-delegation` or `existing-authority`; `owner-answer` and `overrule` accept `owner`. An overrule always names its actor; there is no implied owner actor. A mismatched kind and basis refuses `not-delegated` and records nothing. Scope lifecycle entries are written only by their scope operations.

The shared `checkDecisionEntry(tx, request)` requires an explicit `stopSet` with `mandatory` and `levelOne` arrays, including explicit empty arrays when neither applies. Omitting that set refuses `not-delegated`. The operating-mode caller supplies the configured and applicable stops; the Store also recomputes and adds every applicable scope's `also_stop` inside the transaction. `exactAuthorization` requires a nonempty `basisSource`; both assertions are retained together in the entry's authority provenance. It may satisfy a matching mandatory choice stop, but it never clears a level-1 stop by itself. A decision scope records choices and cannot supply an action's separate permission. An independently authorized action is captured with `existing-authority` and its actual source, rather than treating scope delegation as that permission.

No entry is ever changed or deleted. Removal happens only with the whole project's records under the existing scoped cleanup after export (PRD 38 R-MIN-4). Entries survive `factory workflow clean`, assignment cleanup, and lifecycle run end. The never-log rules apply: no prompts, transcripts, file contents, environment values, or credentials.

Store records (schema version 10, record class: historical evidence, see the joint Store schema rules): `decision_scopes`, `decision_log_entries`. The Store table catalog, backup lists, export, and project delete include them.

### What Still Stops (Precedence)

From highest to lowest:

1. Actual authority boundaries: inside a factory run, the five floor events and the workflow's added events; outside it, the gates of the applicable project, run, or stage, including the wave owner-gate rows that need the owner first and the lifecycle stage approvals. The factory floor is not silently imported outside the factory.
2. Mandatory stop categories that the project or workflow configured (MD-8) and the applicable scopes' `also_stop` items.
3. The owner's current explicit instruction in the session.
4. The governing scopes' delegation and mode (see [Overlapping Scopes](#overlapping-scopes)).
5. The fallback in MD-8.

An existing explicit authorization that covers the exact action satisfies a stop within its actual scope: the agent reports the action and does not ask again. A scope cannot cover a level-1 item unless the owner's words name that exact action, and even then the action still needs its own permission (for example a merge grant). A conflict between levels is shown to the owner in one self-contained message.

### Overrules

`make-docs decision overrule` appends an `overrule` entry that supersedes DL-n. The command needs the actor and an explicit stop set, and only `--request-json` can give these two fields. This command runs as written when the placeholders are replaced:

```sh
make-docs decision overrule <scope> DL-<n> --pick "<text>" --reason "<text>" --effect <effect> --expected-version <version> --request-id <id> --request-json '{"actor":{"kind":"owner","label":"<owner>"},"stopSet":{"mandatory":[],"levelOne":[]}}'
```

- `<version>` is the current version of the scope, from `make-docs decision scope show`. `<id>` is a new request ID.
- `stopSet` lists the stops that apply to the choice. Give the two empty arrays when no stop applies.
- `--source <reference>` names where the owner's words came from. Give it once. It is required when the actor kind is `agent`.
- `--affects <unit>` and `--documents <path>` name the work that must change. Each can be given more than once.
- A flag wins over the same field in `--request-json`.

The effect is required and states what the overrule means for work:

| Effect | Use when | What happens |
| --- | --- | --- |
| `no-work-change` | A preference or explanation changes and no work used the old pick. | Entry only. No finding. |
| `future-only` | Only work not yet done changes. | Entry only. The resume line and end report show the new pick. No finding. |
| `already-applied` | The work already matches the new pick. | Entry with a reference to the evidence. No finding. |
| `rework-needed` | Delivered work must change. | For each unit named with `--affects`, one open MD-4 finding `overrule-<entry-id>` with the overrule summary. Closeout of that unit refuses until the finding is resolved or superseded by an MD-4 `finding-resolution` event that names it, with a reason. A generic pass never clears it. Documents named with `--documents` that are not in a tracked unit are listed as "rework needed" in the result, the resume line, and the end report. They add no new gate. |

- Only units named with `--affects` get a finding. A reference in background or context is never treated as affected.
- The result names the affected work and proposes the repair. Nothing is rolled back by itself.
- When the effect is unclear, the agent asks the owner which one; it does not choose `rework-needed` by default.

### Atomic and Idempotent Writes

Each command is one composite write under the joint Store atomic write rules and takes a request ID. Order inside each write:

1. Before the transaction: shape and size checks only.
2. Open one `BEGIN IMMEDIATE` transaction.
3. Receipt lookup in `store_request_receipts` for the operation and request ID. Same request digest: return the stored result, marked `already-recorded`, and change nothing. Different digest: refuse `request-id-conflict`. This lookup comes before every check of mutable state, so a committed request stays replayable after the scope ends, changes, or is revoked.
4. No receipt: run the applicability check for the entry's basis and every other state check against current state. Then, before the entry is written, refuse `request-id-conflict` when another decision command already used this request ID in the same scope, because one request ID names one entry of a scope.
5. Write the entry, the number, any MD-4 finding events, any grant use, the receipt, and the scope change, then commit.

The commit of that transaction is the linearization point. A revoke, change, or end that commits first is seen by every later write; a write that commits first stays valid history. So the two retries after a revoke differ: a request that committed before the revoke returns its stored entry as `already-recorded`; a request that never committed is refused `scope-revoked` and saves nothing. A replayed result is a historical receipt. It names what was saved then and adds one line when the scope has since ended, changed, or been revoked. It never authorizes a new choice or a new action.

The request digest is SHA-256 over canonical JSON of the request content: the scope ID, the expected version, the basis, the entry fields, and the overrule effect and units. It excludes the request ID, times, and the actor's session reference.

- Numbers. `DL-n` comes from the scope's `next_number`, read and increased in the entry's transaction. `(scope_id, number)` is unique. Two parallel writers get two numbers; neither is lost.
- Entry IDs. `entry_id` is `de-` plus the first 24 hex characters of SHA-256 over the scope ID and the request ID. A replay returns the first entry and its number. Every write requires a request ID. Keep it unchanged when retrying the same request.
- Overrule. The overrule entry, every MD-4 finding event for every `--affects` unit, and the projection updates commit together or not at all. A fault in the middle leaves no entry and no finding. Two owners overruling one entry at once: one commits; the other gets `already-overruled` with the winning entry, and can overrule that entry instead.
- Scope change, end, and revoke. The stored status and version change and its lifecycle entry commit together, under the version check. Two writers: one wins; the other gets `scope-changed`. An end condition never ends a scope inside another write; `scope end` records it (see [Scope States and Transitions](#scope-states-and-transitions)).
- With a grant. When one request both records a grant use (for example the MD-3 final attempt) and a decision entry, the grant check, the use row, and the entry commit together. Make Docs records the use; it never does the action, and no external tool runs inside this transaction (MD-4 joint rules).
- Truthful results. A refused or rolled-back write says nothing was saved, and that is true because a refusal writes nothing. A busy Store never reports success.

### Existing Gates and Preflight

- Preflight keeps its rules. When a scope is active, preflight answers are recorded as `owner-answer` entries, and routine engineering choices stay with the agent without a log entry unless the owner asked to log that category.
- Wave owner gates keep their table. "Agent decides alone" rows may be logged with basis `existing-authority`. "Ask the owner first" rows are level-1 stops.
- No new mandatory ceremony: starting a scope, logging, and ending a scope never need an approval step beyond the owner's own words.

### Commands and Surfaces

The command registry confirms these names. Each is also an MCP tool. Every write takes `--request-id` and, except `scope start`, the expected scope version (`--expected-version`). `scope start`, `scope change`, `log add`, and `overrule` also need `--request-json <json>`, because their flags cannot give every needed field. `scope end` and `scope revoke` run with `--expected-version`, `--reason`, and `--request-id` alone. `make-docs decision <command> --help` shows the usage line of each command.

| Command | What it does |
| --- | --- |
| `make-docs decision scope start` | Records a scope from the owner's words. Refuses `scope-end-missing` or `scope-exists`. |
| `make-docs decision scope show [--active] [--for <work>]` | One-line state and details, with the effective status; `--for` lists the applicable and governing scopes for the work, with the reason for any that is not applicable. It writes nothing. |
| `make-docs decision scope change <scope>` | Changes delegation, stops, mode, or end. |
| `make-docs decision scope end <scope>` | Ends it with a reason, also when the Store already computes an end condition; returns the end report. |
| `make-docs decision scope revoke <scope>` | Revokes it with a reason. |
| `make-docs decision log add <scope>` | Appends an entry for named work after the applicability check for its basis. |
| `make-docs decision log list <scope>` | Entries in order, 50 per page, with `--before`. |
| `make-docs decision overrule` | See [Overrules](#overrules). |

Local copies: none are required. A skill may show a status line from a live read. Any local text is a view; verification always reads the Store.

### Without the CLI or Store

Twin rule: the agent follows the same rules from the shipped text, keeps the log in the end report in the conversation, and states that durable capture was unavailable. It writes no local operational file and never claims a Store record exists. A Store-backed operation that reports `store-not-configured`, `store-unavailable`, `store-unsafe`, or `store-denied` stops only that operation. A current explicit owner instruction still applies with conversation-only logging (MD-8). An unreadable Store is never read as proof that an earlier scope exists or does not exist.
