---
title: "Scoped Decision Authority and Decision Log"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 38 owns Store records, PRD 14 owns lifecycle and stage gates, PRD 53 owns factory escalation, and PRD 39 owns command names. This design adds a Store-backed decision record that those owners must reference."
  coordinate_handoff: "unresolved; planner must resolve before writing. This design shares the Store schema version 10 step with the MD-3 and MD-4 designs and uses MD-4 finding IDs for overrules."
---

# Scoped Decision Authority and Decision Log

## Purpose

Give the owner of a scope a durable, bounded way to say "for this scope, you may settle these kinds of choices yourself", and keep an append-only record of every owner answer, agent decision, and overrule in that scope. The record must survive workflow cleanup, work inside and outside the factory, never let an ended or revoked delegation be used, and add no new permission layer or approval ceremony.

This is MD-5 from the approved Stage 1 proposal. The [check-in and decision-log operating modes design](2026-12-08-check-in-and-decision-log-modes.md) (MD-8) builds its mode selection, cadence, and resume on this record. This design owns authority and the log; MD-8 owns how it feels to use.

Review history: authoring attempt 1 was reviewed by GPT-6.1 Sol (review 1, not ready). Authoring attempt 2 was reviewed by GPT-6.1 Sol (review 2, not ready, findings B1 to B6). This is authoring attempt 3. The [review resolution map](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/review-1-resolution-map.md) shows where each finding of both reviews is resolved.

## Context

Facts are in the [evidence and provenance record](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/evidence-and-provenance.md).

- Factory grants permit actions (merge, deploy, publish, spend, reset rounds). They are bound to a workflow, a machine, and a person, and they are removed with the workflow. They are not a way to delegate choices.
- The factory floor has five events that always reach the person. A workflow can add events. "The factory cannot authorize implementation by itself."
- The preflight skill keeps routine engineering choices with the agent, asks one coherent decision at a time, and forbids a parallel state file, tally, or gate system.
- The wave revision design's owner gate table says which backlog actions the agent decides alone and which need the owner first.
- [X] In one project, agents ran decision-log scopes and kept about 40 logged picks only in a scratch path. An owner correction later forbade convenience picks. These show a need for durable, reviewable records. They do not prove loss.
- The MD-5 origin message was agent-written; its proposals are not owner requirements. The MD-5 technical report thread was not re-read by this author.
- Path hygiene forbids local operational state in project folders. A local status copy is a view, not authority.

Public product boundary: "owner" means the person or authority entitled to decide for that scope. It is not always the current operator and not a fixed person. The product records who gave an instruction as a label; it does not verify identities and adds no roles, RBAC, team service, or policy engine.

## Human Experience Intent

Impact: `direct`

Affected humans: owners of a project, run, or stage (`user` or `maintainer` Persona), and agents that act for them; reviewers who audit decisions later.

Human goal or effect: Delegate routine choices for a bounded piece of work, keep the final say, and find every decision later with its reason.

Experience promises:

- The owner can state a scope, what the agent may settle, what still stops, and when it ends, in plain words; the agent repeats it back in one line and does not ask again for what was said.
- When a scope ends or the owner revokes it, no agent can use its delegation again, also after a resume. The agent says so in one line. It asks the owner only for choices that no other authority covers; work that is already authorized goes on.
- When scopes overlap, a broader scope never lets an agent skip a narrower scope's limits, and every applicable stop still applies.
- Every owner answer, agent decision, and overrule in a scope is kept in order, after the workflow or run is cleaned up, until the owner removes the project's records on purpose.
- A decision scope never makes an action allowed that was not allowed before. Merge, deploy, publish, deletion, and other gated actions keep their own permissions. Logging a choice the agent was already allowed to make adds no new permission.
- An overrule is always kept. It blocks closeout only of work it names as needing rework, and only until that rework is resolved or accepted. A change of preference that needs no rework adds no gate. Nothing is undone by itself.
- At scope end, the owner gets one report: what was decided, why, the option not taken, and how to reverse each item.

Complexity kept out of the human path:

- Scope IDs, versions, entry IDs, request IDs, Store tables, and finding IDs. People see scope names, item numbers like `DL-3`, and plain summaries.
- Precedence and overlap rules, unless a conflict actually happens.

Evidence required:

- The planned validation matrix below through the CLI and the shared MCP path, with isolated temporary homes.
- Human Experience Review of the scope start line, the resume line, the stale-scope refusal, the overrule result, and the end report on the real output.
- CLI-free twin check: an agent without the CLI follows the shipped text and reports that durable capture is unavailable.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None | Decision logs are small and appended by people and agents at human pace. | None |

## Decision

### Brainstorm and Choice

Six shapes were compared. The full table is in the [decision record](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/decision-record.md) (DR-14).

- A: a `decide` action on factory grants. Rejected: it mixes "may do" with "may choose", needs the factory, and is removed with the workflow.
- B: repository documents only. Rejected as the only home: many routine picks per scope would flood design and register files, and parallel agents would edit the same files. Accepted decisions still go into documents through the normal process.
- C: a policy engine or roles. Rejected: out of scope.
- D: lifecycle runs and `run_evidence` only. Used in part: a run can be a scope's target, but documents, preflight, and stages do not always have a run.
- E (picked): decision scopes and an append-only decision log in the Store, linked to a run, a coordinate, or a stage.
- F: a local file per scope. Rejected: local operational state is not allowed, and scratch files are fragile.

Why E: it is the smallest shape that is durable, bounded, usable outside the factory, and separate from permissions. It reuses existing pieces: lifecycle runs and coordinates as targets, MD-4 findings for overrules, and existing gates for what still stops.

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
| `request-id-conflict` | The request ID was used for another request. Use a new request ID only when this is truly a new request. Never ask the owner about it. |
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

No entry is ever changed or deleted. Removal happens only with the whole project's records under the existing scoped cleanup after export (PRD 38 R-MIN-4). Entries survive `factory workflow clean`, assignment cleanup, and lifecycle run end. The never-log rules apply: no prompts, transcripts, file contents, environment values, or credentials.

Store records (schema version 10, record class: historical evidence, see the [joint Store Schema Step](2026-12-08-work-evidence-history.md#store-schema-step)): `decision_scopes`, `decision_log_entries`. The Store table catalog, backup lists, export, and project delete include them.

### What Still Stops (Precedence)

From highest to lowest:

1. Actual authority boundaries: inside a factory run, the five floor events and the workflow's added events; outside it, the gates of the applicable project, run, or stage, including the wave owner-gate rows that need the owner first and the lifecycle stage approvals. The factory floor is not silently imported outside the factory.
2. Mandatory stop categories that the project or workflow configured (MD-8) and the applicable scopes' `also_stop` items.
3. The owner's current explicit instruction in the session.
4. The governing scopes' delegation and mode (see [Overlapping Scopes](#overlapping-scopes)).
5. The fallback in MD-8.

An existing explicit authorization that covers the exact action satisfies a stop within its actual scope: the agent reports the action and does not ask again. A scope cannot cover a level-1 item unless the owner's words name that exact action, and even then the action still needs its own permission (for example a merge grant). A conflict between levels is shown to the owner in one self-contained message.

### Overrules

`make-docs decision overrule <scope> DL-<n> --pick <text> --reason <text> --effect <effect> [--affects <unit> ...] [--documents <path> ...]` appends an `overrule` entry that supersedes DL-n.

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

Each command is one composite write under the [joint rules](2026-12-08-work-evidence-history.md#store-schema-step) and takes a request ID. Order inside each write:

1. Before the transaction: shape and size checks only.
2. Open one `BEGIN IMMEDIATE` transaction.
3. Receipt lookup in `store_request_receipts` for the operation and request ID. Same request digest: return the stored result, marked `already-recorded`, and change nothing. Different digest: refuse `request-id-conflict`. This lookup comes before every check of mutable state, so a committed request stays replayable after the scope ends, changes, or is revoked.
4. No receipt: run the applicability check for the entry's basis and every other state check against current state.
5. Write the entry, the number, any MD-4 finding events, any grant use, the receipt, and the scope change, then commit.

The commit of that transaction is the linearization point. A revoke, change, or end that commits first is seen by every later write; a write that commits first stays valid history. So the two retries after a revoke differ: a request that committed before the revoke returns its stored entry as `already-recorded`; a request that never committed is refused `scope-revoked` and saves nothing. A replayed result is a historical receipt. It names what was saved then and adds one line when the scope has since ended, changed, or been revoked. It never authorizes a new choice or a new action.

The request digest is SHA-256 over canonical JSON of the request content: the scope ID, the expected version, the basis, the entry fields, and the overrule effect and units. It excludes the request ID, times, and the actor's session reference.

- Numbers. `DL-n` comes from the scope's `next_number`, read and increased in the entry's transaction. `(scope_id, number)` is unique. Two parallel writers get two numbers; neither is lost.
- Entry IDs. `entry_id` is `de-` plus the first 24 hex characters of SHA-256 over the scope ID and the request ID. A replay returns the first entry and its number. Without a request ID, the CLI makes one and says the write has no retry safety.
- Overrule. The overrule entry, every MD-4 finding event for every `--affects` unit, and the projection updates commit together or not at all. A fault in the middle leaves no entry and no finding. Two owners overruling one entry at once: one commits; the other gets `already-overruled` with the winning entry, and can overrule that entry instead.
- Scope change, end, and revoke. The stored status and version change and its lifecycle entry commit together, under the version check. Two writers: one wins; the other gets `scope-changed`. An end condition never ends a scope inside another write; `scope end` records it (see [Scope States and Transitions](#scope-states-and-transitions)).
- With a grant. When one request both records a grant use (for example the MD-3 final attempt) and a decision entry, the grant check, the use row, and the entry commit together. Make Docs records the use; it never does the action, and no external tool runs inside this transaction (MD-4 joint rules).
- Truthful results. A refused or rolled-back write says nothing was saved, and that is true because a refusal writes nothing. A busy Store never reports success.

### Existing Gates and Preflight

- Preflight keeps its rules. When a scope is active, preflight answers are recorded as `owner-answer` entries, and routine engineering choices stay with the agent without a log entry unless the owner asked to log that category.
- Wave owner gates keep their table. "Agent decides alone" rows may be logged with basis `existing-authority`. "Ask the owner first" rows are level-1 stops.
- No new mandatory ceremony: starting a scope, logging, and ending a scope never need an approval step beyond the owner's own words.

### Commands and Surfaces

Proposed names; [PRD 39](../prd/39-cli-command-model-and-operation-registry.md) confirms them. Each is also an MCP tool. Every write takes `--request-id` and, except `scope start`, the expected scope version.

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

### Deterministic and Agentic Twins

| Change | Deterministic (CLI and MCP) | Agentic (upstream shipped text) |
| --- | --- | --- |
| Scope and log records, states, applicability | New `decision.*` operations; Store records; refusals `scope-end-missing`, `scope-exists`, `scope-ended`, `scope-revoked`, `scope-changed`, `scope-target-mismatch`, `scope-not-governing`, `scope-project-mismatch`, `not-delegated`, `already-overruled`, `request-id-conflict` | New reference `packages/docs/template/.make-docs/system/references/decision-authority.md` (proposed name): scope, states, containment, applicability, overlap, recovery by cause, replay, log, basis, precedence, overrule effects. |
| Precedence and stops | Applicability check; overrule findings via MD-4 | `packages/skills/preflight/SKILL.md` and `references/store.md`; `packages/skills/factory/references/working-rules.md` and `messages.md`; factory contract Escalation (outside the floor list, which does not change). |
| CLI-free path | None | The same reference states the conversation-only fallback. |

### Planned Validation Matrix

| ID | Case | Pass when |
| --- | --- | --- |
| A1 | Start a scope with target, delegation, stops, and end | Record saved; one-line repeat; no confirm question. |
| A2 | Start a scope with no end; with only a named event and no `expires-at` | Both refused `scope-end-missing` with what is missing. |
| A3 | Agent decision in a delegated category; in another category | First logged; second refused `not-delegated` and asked. |
| A4 | Delegated choice needs a merge | Stops; scope does not authorize it. |
| A5 | Existing grant covers the exact action | Reported, not asked again. |
| A6 | Workflow cleaned | Scope and log still readable. |
| A7 | Overrule with `rework-needed` and one `--affects` unit | Entry; one finding; closeout refuses until that finding is resolved by ID; nothing rolled back. |
| A8 | Two agents end one scope at once | One wins; the other gets `scope-changed`. |
| A9 | Scope in project A; work in project B | `scope-project-mismatch`; nothing carries. |
| A10 | No CLI | Log in the end report; capture unavailable stated. |
| A11 | Outside a factory run | Stage and wave owner gates apply; factory floor not imported. |
| A12 | Installed package on Windows, macOS, and Linux with the source checkout absent | Same results. |
| A13 | Owner revokes while an agent prepares a delegated entry | Agent's write refused `scope-revoked`; nothing saved; the agent asks only when no other authority covers the choice. |
| A14 | Target closes, then a new agent resumes and tries a delegated entry | Resume read shows the scope ended and writes nothing; the write is refused `scope-ended` with reason `end-condition`, saves nothing, and the stored status stays `active` until `scope end` records it. |
| A15 | Agent read version 2; owner changed the scope to version 3 | Write refused `scope-changed` with the change summary. |
| A16 | Wave scope and a phase scope inside it both active; entry in the phase | The phase scope governs; its delegation applies; stops of both apply; the write names the phase scope. |
| A17 | Log a wave owner-gate "agent decides alone" choice with no matching delegation | Saved with basis `existing-authority`; no new permission. |
| A18 | Overrule a preference that no work used; one already satisfied; one with document-only rework | `no-work-change` and `already-applied` add no finding; document-only rework is listed, no gate. |
| A19 | Fault injected after the entry, before the second unit's finding | Rollback; no entry; no finding. |
| A20 | Lost reply; overrule retried with the same request ID | Same entry and number; no second finding. |
| A21 | Two parallel `log add` writes | Two entries with two numbers; none lost. |
| A22 | Owner answer appended to an ended scope | Saved; agent decisions on it still refused. |
| A23 | Wave scope delegates `architecture`; a phase scope inside it does not; the agent names the Wave scope for phase work | `scope-not-governing` naming the phase scope; naming the phase scope gives `not-delegated`; nothing saved. |
| A24 | Agent reads the phase scope; then the owner adds an `also_stop` item to the run scope that covers the choice; the agent writes | Refused `not-delegated` naming the run scope's stop, although the phase scope version did not change. |
| A25 | Run scope delegates `design` and `naming` in `decision-log`; an incomparable phase scope delegates `design` in `check-in`; entry in both | `design` is delegated, `naming` is not; cadence is `check-in`; stops of both apply. |
| A26 | Two named-work scopes list the same path; a new scope start overlaps an active run scope | Only categories that both delegate pass; the start repeat adds the overlap sentence; no question and no refusal. |
| A27 | Agent read version 2; the owner adds an unrelated stop (version 3); the choice is still delegated | `scope-changed`; the agent re-reads and retries with version 3 and the same request ID; saved; one-line report; no owner question. |
| A28 | Scope ended; the choice is a wave owner-gate "agent decides alone" row | The agent continues; its `existing-authority` entry is refused on the ended scope; the entry goes in the conversation with capture unavailable stated; no owner question. |
| A29 | Entry committed, reply lost, owner revokes, agent retries with the same request ID | `already-recorded` with the original entry and number and a line that the scope is now revoked; no new entry; nothing authorized anew. |
| A30 | Request never committed, owner revokes, agent retries with the same request ID | Refused `scope-revoked`; nothing saved; distinct from A29. |
| A31 | `expires-at` passes; a delegated write; then `scope end` twice | The write is refused `scope-ended` (`end-condition`) and saves nothing; the first `scope end` records reason `end-condition`; the second is refused `scope-ended`. |
| A32 | Work given with a path spelled two ways, and with its run left out while an open assignment names the run | Same containment result; the run scope applies. |

## Alternatives Considered

See [Brainstorm and Choice](#brainstorm-and-choice). Also rejected:

- Automatic rollback on overrule: could destroy unrelated work.
- A finding for every reference of an overrule (attempt 1, DR-15 old form): rejected after review 1, because harmless preference changes made a closeout gate. Only named rework units get a finding now.
- Implicit scope choice when scopes overlap: two agents could choose differently. Every write names its scope.
- Most specific scope for reads only, any named scope for writes (attempt 2): rejected after review 2, because a caller could name a broad scope to bypass a narrower one. Writes now must name a governing scope, recomputed under the transaction.
- Refuse at `scope start` every target that could overlap another: rejected, because the Store cannot know whether a phase belongs to a run, and a refusal would add a step to plain owner words. Incomparable scopes govern together by intersection instead.
- Ending a scope inside the write or read that finds the end condition (attempt 2): rejected after review 2, because the refusal then saved a change while saying nothing was saved, and a resume read wrote. The end is computed on read and recorded by `scope end`.
- One recovery for every refusal, "re-read and ask" (attempt 2): rejected after review 2, because a refreshable version change or a capture failure would make needless owner questions.
- Merging delegation across overlapping scopes: a broad scope could widen a narrow one by accident.
- Reopening an ended scope: it would make stale delegation usable again; a new scope is clear.
- A fixed default scope length: one project's habit; the owner states the end, or the agent states its inference.
- A fixed list of delegable categories per mode: one project's activations kept different stops, so stops belong to each scope.
- Logging every routine engineering choice: noise; preflight keeps those with the agent.

## Consequences

- Decisions become durable and auditable without a new permission system.
- Owners must state an end that the Store can check, or the agent states an `expires-at`; scopes never run on forever.
- Every write names a governing scope and its version, and the Store recomputes overlap and stops under the transaction, so stale, revoked, or broader delegation cannot be used after a resume or by a parallel agent.
- An end condition is seen at once on every read and write, but the stored status changes only with `scope end`. Readers must use the effective status.
- Where incomparable scopes overlap, delegation is the intersection, so an owner who wants wider delegation there changes one of the scopes.
- Overrules gate closeout only for named rework.
- Overrules depend on MD-4 findings, so MD-5 ships with or after MD-4 in the shared schema step.
- More commands and Store records; older CLIs cannot open a migrated Store.
- The product records owner labels without verifying identity; that is a stated limit, not a security feature.
- Evidence limits: no executed evidence exists for MD-5. The technical report thread was not re-read by this author. All scenarios are planned acceptance.

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Factory](2026-11-21-factory.md), [Wave Revision and Backlog Amendment Rules](2026-11-18-wave-revision-and-backlog-amendment-rules.md), [Work Evidence History](2026-12-08-work-evidence-history.md)
- Reason: It adds a decision record beside factory grants and wave owner gates, and it reuses MD-4 findings. It changes no existing gate.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 38 owns Store records, PRD 14 owns lifecycle and stage gates, PRD 53 owns factory escalation, and PRD 39 owns command names. This design adds a Store-backed decision record that those owners must reference.
- Coordinate Handoff: unresolved; planner must resolve before writing. This design shares the Store schema version 10 step with the MD-3 and MD-4 designs and uses MD-4 finding IDs for overrules.
