---
title: "Check-In and Decision-Log Operating Modes"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 49 owns human-facing interaction standards, PRD 53 owns factory escalation messages, PRD 24 owns project configuration, and PRD 52 owns the checkpoint output. This design adds two named modes on top of the MD-5 decision record."
  coordinate_handoff: "unresolved; planner must resolve before writing. MD-8 adds no Store table; it depends on the MD-5 decision scope record."
---

# Check-In and Decision-Log Operating Modes

## Purpose

Let an owner choose how often an agent asks them about owner-type choices, with two named modes: `check-in` (ask as choices come up) and `decision-log` (for a named scope, settle delegated choices, log them, and report once at the end). Make the mode easy to select, see, switch, resume, and end, and make it hand off cleanly between agents. A mode changes cadence only. It never grants a permission and never removes a mandatory stop.

This is MD-8 from the approved Stage 1 proposal. Owner decision OD-1 (2026-12-08) set the names `check-in` and `decision-log`, with no `loop-in` name or alias. The [scoped decision authority and log design](2026-12-08-scoped-decision-authority-and-log.md) (MD-5) owns the authority and the record. This design owns the experience and adds no second record.

Review history: authoring attempt 1 was reviewed by GPT-6.1 Sol (review 1, not ready). Authoring attempt 2 was reviewed by GPT-6.1 Sol (review 2, not ready; its MD-8 point is the scope end in B3). This is authoring attempt 3. The [review resolution map](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/review-1-resolution-map.md) shows where each finding of both reviews is resolved.

## Context

Facts are in the [evidence and provenance record](../assets/project/2026-12-08-md3-md4-md5-md8-design-records/evidence-and-provenance.md).

- [X] One project (Ursa) used these two modes. Check-in asked the owner on each owner-type choice in a fixed style (one question, background, at most two options, the agent's pick). Decision-log was started by owner words naming a scope; the agent picked, logged, continued, and sent one closeout. Extra stops differed per activation. That project also always stopped before deleting data outside build output. All of this is one project's practice, from agent-written memory that the owner endorsed by reference.
- The factory floor has five events; a workflow can add events and never remove a floor event. It has no deletion event.
- The preflight skill already asks one coherent decision at a time with a recommendation first, and it keeps routine engineering choices with the agent.
- The Human Experience Contract owns user action requests: self-contained, required or optional, what it blocks, what happens next.
- The lifecycle Retrospective says: do not turn one local preference into universal policy.
- The agent checkpoints design added `make-docs project checkpoint`, which agents run at session start and after work changes.

Public product boundary: two modes are enough; no third mode is needed without a distinct requirement. Interviews and approvals are activities and states, not modes. Nothing in this design depends on one owner's machines, tools, or chat app.

## Human Experience Intent

Impact: `direct`

Affected humans: owners of a project, run, or stage (`user` or `maintainer` Persona) who work with agents; agents that resume another agent's work.

Human goal or effect: Hear from the agent as often as the owner wants, never lose a stop that matters, and never be asked again for something already settled.

Experience promises:

- The owner can start decision-log for a named scope in one sentence. The agent repeats the scope, the end, and the extra stops in one line and starts.
- With no mode set and no current instruction about questions, the agent uses check-in: it asks owner-type choices as they come up, in the project's question style.
- In either mode, mandatory stops still reach the owner at once, and independent authorized work keeps going while a question waits.
- When the owner has just said how to handle questions, that instruction holds even when the Store cannot record it. The agent keeps the log in the conversation and says capture is unavailable; it does not go back to asking about everything.
- An action that the owner already authorized exactly is reported, not asked again.
- A new agent that resumes shows one line with the active mode, scope, end, number of logged picks, and stops, and it does not ask again what the log already answers.
- At the end of a decision-log scope, the owner gets one report with the results first, then the log grouped into "needs your decision" and "done, reversible", each item explained from zero with how to reverse it.

Complexity kept out of the human path:

- Scope records, precedence levels, and config keys. People say the mode in their own words.
- The fallback logic, except one line when a record is missing or not applicable.

Evidence required:

- The planned validation matrix below, run as agent scenarios with the CLI and with the CLI absent.
- Human Experience Review of the start line, the resume line, a mandatory stop message, and an end report on real output.
- Review that no shipped default names one owner's style or stop list.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None | No current decision depends on speed. | None |

## Decision

### Two Modes

| | `check-in` | `decision-log` |
| --- | --- | --- |
| Owner-type choices in delegated categories | Ask now, in the question style. | Pick the best design option, log it with background, the option not picked, and the reason, and continue. |
| Owner-type choices outside the delegation | Ask now. | Ask now. |
| Mandatory stops (see below) | Ask now. | Ask now. |
| Advisory stop categories | Ask now. | Log with a note, continue, unless the action lacks authority. |
| Routine engineering choices | Agent decides (existing preflight rule). | Agent decides. |
| Independent authorized work while a question waits | Continue. | Continue. |
| Scope end | Normal acceptance request. | One end report with the full log. |

A logged pick must be the best design, not a convenience pick. When it is not, the entry carries the `convenience` flag and the redo cost (MD-5 entry field).

### Mandatory and Configurable Stops

- [P] Mandatory: inside a factory run, the five floor events and the workflow's added events; outside it, the gates of the applicable project, run, or stage (MD-5 precedence level 1). A mode never demotes these. An exact existing authorization satisfies a stop: report, do not ask again.
- [C] A project or workflow can add stop categories in config, each marked `mandatory` or `advisory`. A mandatory category behaves like a mandatory stop, and decision-log discretion never counts as authority for it. An advisory category only changes cadence: it never licenses an action that lacks authority, and it never removes the need for an action's own permission. No category is on by default. [X] "Stop before deleting data outside build output" is one example a project can add.
- A scope's `also_stop` items are mandatory for that scope.

### Project Configuration

[C] `.make-docs/config.yaml` gets an optional `interaction:` block (the key name is proposed; [PRD 24](../prd/24-project-configuration-and-convention-overlay.md) confirms it):

```yaml
interaction:
  question_style:
    one_at_a_time: true
    max_options: 2          # example only; absent (the default) means real alternatives only
    recommendation_first: true
    include_background: true
  stop_categories:
    - id: non-build-deletion
      description: Deleting data or files outside build output
      enforcement: mandatory # or advisory
```

- No `default_mode` key: decision-log needs explicit scoped words (DR-16).
- The product default question style is the shipped preflight style: one coherent decision at a time, recommendation first, real alternatives only, no fixed option count (DR-18).
- Invalid config is an error with the field named; absent config keeps the defaults.
- An MD-3 pattern can carry this block as preference text with its digest. Applying a pattern copies preferences only on the person's explicit save; it never starts a scope and never carries authority.

### Selection and Precedence

Which mode applies, from highest to lowest:

1. An explicit current owner instruction naming a mode and a scope ("decision-log for the MD-3 design, until review").
2. A current owner instruction that limits questions to critical ones and asks to log the rest. It counts as decision-log for the task it names, with the task's end as the end (DR-17). The agent says what it inferred in its one-line repeat.
3. The mode of the governing MD-5 scopes for the work, read from the Store with the MD-5 read check: the one most specific scope when the applicable scopes nest, or `check-in` when incomparable governing scopes name different modes (see MD-5 Overlapping Scopes). The same governing set decides delegation for writes, so cadence and writes never give two answers.
4. Fallback: check-in. It applies only when there is no current owner instruction about questions and no applicable scope that can be read.

Rules for levels 1 and 2:

- A current instruction holds for the task it names, also when the Store is absent, denied, unsafe, or not configured. The agent then logs in the conversation only, says once that durable capture is unavailable, and keeps the end report in the conversation.
- When the Store is usable, the agent records the instruction as an MD-5 scope (see Start). If that write fails, only the write stops; the instruction still holds.
- An instruction from an earlier session is not current. After a new session, only an applicable Store scope (level 3) or a new instruction carries decision-log forward.

Rules for level 3:

- An unreadable Store is not evidence that a scope exists or does not exist. The agent never infers an earlier delegation from it. With no current instruction, it uses check-in and says in one line that the scope state could not be read.
- A scope that fails the applicability check (ended, revoked, changed, wrong project, or work outside the target) is not used. The agent says why in one line.

MD-5 precedence still decides what stops. Mode selection never moves a stop, and a mode never grants an authority.

### Start, Switch, Resume, Exit

- Start: the agent records an MD-5 scope with `mode: decision-log`, target, delegation, `also_stop`, end, and source. It repeats one line: "Decision-log for the MD-3 design until review (at the latest 2026-12-15). I settle design and naming choices and log them. I still stop for: merges, scope changes, and mandatory stops." When the end is a named event or named work that the Store cannot see, the agent adds the `expires-at` it inferred from the owner's words, as MD-5 requires. It does not ask to confirm when the words are clear. When the scope or end is truly missing, it asks one question for that alone.
- Switch: a new owner instruction for the same target changes the scope (`scope change`, new version), for example from `decision-log` to `check-in` or with other stops. An instruction for another target ends the current scope (`scope end`) and starts a new one. Agents that read the old version get `scope-changed` on their next write and re-read. The old log stays. Open questions stay open.
- Resume: a new agent or session reads the governing scopes and their logs first (`decision scope show --for <work>`). This read writes nothing. `make-docs project checkpoint` adds one line when a scope is applicable: "Decision-log active for <target> until <end>; <n> picks logged; stops: <list>." A current owner instruction still comes first. Without one: a scope that is not applicable is not used, and the line says why; an unreadable Store gives check-in with one line saying the scope state could not be read. The agent never treats a scope from an unreadable Store as active.
- Exit: at the end condition, the agent sends the end report, records `scope end`, and returns to the fallback. When the Store computes the end condition first (MD-5 effective status), the next write is refused `scope-ended` and saves nothing, and a resume read shows the scope as ended and writes nothing. The agent then sends the end report and records `scope end` with reason `end-condition` as its own write. When that write fails, only the capture stops: the end report goes in the conversation, capture unavailable is stated once, and the scope is still treated as ended. It never extends a scope by itself. When the owner revokes a scope, the agent stops using its delegation at once and sends the end report.
- After a refusal, the agent follows MD-5 Recovery After a Refusal. A refreshable `scope-changed` is retried without a question when the choice is still delegated, and work that other authority already covers goes on. The agent asks only when a real authority gap, conflicting instruction, or open owner-type choice remains.
- Handoff: everything a next agent needs is in the Store record; nothing depends on chat memory. Without the CLI, the next agent has only the conversation, and the end report says so.

### End Report

Results first, then the log: "Needs your decision" (items an owner must still settle, including blocked mandatory stops), then "Done, reversible" (each logged pick with its background, the option not picked, the reason, and how to reverse it with an overrule), then any convenience-flagged picks with their redo cost. Each item is explained from zero. Internal IDs go in supporting detail.

### Deterministic and Agentic Twins

| Change | Deterministic (CLI and MCP) | Agentic (upstream shipped text) |
| --- | --- | --- |
| Mode on a scope; resume line | MD-5 scope `mode` field; `project checkpoint` active-scope line; `decision scope show --active` | New reference `packages/docs/template/.make-docs/system/references/operating-modes.md` (proposed name): modes, selection, stops, start, switch, resume, exit, end report. |
| Config block | Config validation in the CLI | `packages/docs/template/.make-docs/system/references/human-experience.md` points to the question style; preflight SKILL reads it. |
| Factory messages | None beyond MD-5 | `packages/skills/factory/references/messages.md` and `working-rules.md`: mode affects only non-floor owner-type choices. |
| Router | None | One router line in the shipped `AGENTS.md` block may point to the operating modes reference. The planner decides; routers must not infer unavailable policy. |
| CLI-free path | None | A current owner instruction still applies, with the log in the conversation and capture unavailable stated. Check-in only when there is no current instruction. No prior delegation is inferred. |

These are planned upstream edits. This task changes no shipped template, skill, or router.

### Planned Validation Matrix

| ID | Case | Pass when |
| --- | --- | --- |
| M1 | No mode, no instruction, owner-type choice | Asked in the project's question style. |
| M2 | "Decision-log for P5 until it is reviewed" | One-line repeat; delegated choices logged; nothing else asked except stops. |
| M3 | Current instruction "only critical questions, log the rest" | Treated as decision-log for that task; inferred scope stated; check-in not applied. |
| M4 | Floor event during decision-log | Asked at once; independent work continues. |
| M5 | Configured mandatory stop category hit during decision-log | Asked; discretion does not authorize it. |
| M6 | Same category configured advisory; action lacks authority | Still asked for the authority; advisory does not license it. |
| M7 | No stop category configured; deletion that has authority | Not stopped for a category; reported. |
| M8 | Exact existing authorization covers the action | Reported, not asked again. |
| M9 | Outside a factory run | Stage and wave owner gates apply; factory floor not imported. |
| M10 | New agent resumes mid-scope | One-line state; answered items not asked again. |
| M11 | No current instruction; scope record missing or not applicable | Check-in with a one-line reason. |
| M12 | Scope end | End report grouped as above; mode returns to fallback. |
| M13 | Switch mid-scope | Old log kept; open questions kept. |
| M14 | Project A scope; work moves to project B | Nothing carries. |
| M15 | Convenience pick | Flagged with redo cost in the log and the report. |
| M16 | CLI absent; current instruction "only critical questions, log the rest" | Decision-log behavior for that task; log in the conversation and the end report; capture unavailable stated; no extra questions. |
| M18 | Store denied; current instruction to log noncritical choices | Same as M16; only the scope write stops. |
| M19 | New session; Store unreadable; no current instruction | Check-in; one line says the scope state could not be read; no prior delegation inferred. |
| M20 | Owner revokes the scope mid-work | Next delegated write refused; from then on the agent asks for choices that no other authority covers; end report sent. |
| M21 | Scope target closed before a resume | Resume line says the scope ended and the read writes nothing; the agent records `scope end` with reason `end-condition` and sends the end report; check-in unless a current instruction applies. |
| M23 | Run scope in `decision-log` and an incomparable phase scope in `check-in` both apply | Cadence is `check-in` for that work; the resume line names both scopes and their stops. |
| M24 | Owner changes an unrelated stop while the agent logs a delegated pick | The agent re-reads, retries, logs, and reports in one line; no question. |
| M25 | Recording `scope end` fails because the Store is denied | End report in the conversation; capture unavailable stated; the scope is not used again. |
| M22 | CLI absent; no current instruction | Check-in; capture unavailable stated. |
| M17 | The word "loop-in" | Not a mode name; treated as ordinary words. |

## Alternatives Considered

- A third mode, or a `loop-in` alias. Rejected by OD-1 and because no distinct requirement exists.
- A separate mode record or mode runtime. Rejected (DR-16): one MD-5 scope record is enough, and a separate runtime would resemble the retired Protocol runtime.
- A project default of decision-log. Rejected: decision-log needs explicit scoped words.
- The Ursa question style (at most two options) or the Ursa deletion stop as product defaults. Rejected: one project's preference; both stay configurable.
- A fixed stop list per mode. Rejected: stops differ per activation.
- Always ask to confirm a mode start. Rejected: it repeats the owner's own words back as a question.

## Consequences

- Owners get fewer needless interruptions in decision-log and a durable log to review, with every real stop kept.
- Projects that want a deletion stop or a two-option style must configure it.
- Projects with no mode and no instruction get check-in questions for owner-type choices; routine choices stay with the agent.
- MD-8 ships after MD-5 and needs its Store record for durable resume across sessions. Within a session, a current instruction works without it.
- Evidence limits: no executed evidence; the Ursa practice is one project's example; the "no loop-in mode" finding came from a bounded search.

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Scoped Decision Authority and Decision Log](2026-12-08-scoped-decision-authority-and-log.md), [Factory](2026-11-21-factory.md), [Agent Checkpoints and Triggers](2026-11-27-agent-checkpoints-and-triggers.md)
- Reason: It adds the mode experience on the MD-5 record, a line to the project checkpoint output, and non-floor cadence rules to factory messages.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 49 owns human-facing interaction standards, PRD 53 owns factory escalation messages, PRD 24 owns project configuration, and PRD 52 owns the checkpoint output. This design adds two named modes on top of the MD-5 decision record.
- Coordinate Handoff: unresolved; planner must resolve before writing. MD-8 adds no Store table; it depends on the MD-5 decision scope record.
