---
title: "{{TITLE}}"
kind: "design"
status: "draft"
follow_on:
  route: "{{FOLLOW_ON_ROUTE}}"
  next_prompt: "make-docs://system/prompt/{{PROMPT_FILE}}"
  why: "{{FOLLOW_ON_WHY}}"
  coordinate_handoff: "{{COORDINATE_HANDOFF}}"
# coordinate: "W{{W}} R{{R}}"
# source:
#   type: "manual-request"
#   path: "{{SOURCE_PATH}}"
# lifecycle:
#   default_arc: "design -> plan -> PRD -> work -> implementation"
#   departure: "source-to-design-straddle"
#   reason: "{{LIFECYCLE_REASON}}"
---

# {{TITLE}}

> Filename: `YYYY-MM-DD-<slug>.md`. See `.make-docs/system/contracts/design-contract.md` for naming and structural rules.

## Purpose

Explain what decision this document captures and why it exists.

## Context

Describe the problem, constraints, forces, and existing conditions that shape the decision.

## Human Experience Intent

<!-- Follow make-docs://system/contract/human-experience-contract.md. Choose direct or indirect for the full form below. For none, REPLACE these fields with Impact, Reason, Preserved experience, and Evidence required from the contract. Keep one section. Remove these instructions and resolve all placeholders. -->

Impact: `{{IMPACT}}`

Affected humans: {{AFFECTED_HUMANS}}

Human goal or effect: {{HUMAN_GOAL_OR_EFFECT}}

Experience promises:

- {{OBSERVABLE_EXPERIENCE_PROMISE}}

Complexity kept out of the human path:

- {{COMPLEXITY_NOT_REQUIRED_FOR_THE_GOAL}}

Evidence required:

- {{PLANNED_EVIDENCE}}

## Performance Evidence Candidates

When the design contains a performance candidate, read `make-docs://system/contract/performance-evidence-governance.md` with `make-docs resource read`. Keep this inventory short and do not invent a target.

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| {{PERFORMANCE_CANDIDATE_OR_NONE}} | `{{BASE_MAINTENANCE_ACTION}}` | `{{REQUIRED_NOW_CHARACTERIZE_NOW_DEFER_REQUIRED_NOT_NEEDED_OR_REJECT_UNSUPPORTED}}` | {{PROTECTED_OUTCOME_OR_NONE}} | {{DECISION_INFORMED_OR_NONE}} | {{OWNER_PERF_O_OR_NONE}} |

## Decision

Describe the chosen approach clearly enough that planning can proceed from it.

## Alternatives Considered

List the meaningful alternatives and why they were not chosen.

## Consequences

Describe outcomes, trade-offs, risks, and follow-on implications.

## Intended Follow-On

<!-- Replace NEXT_PROMPT_LINK with one complete Markdown link whose target equals follow_on.next_prompt. Use the same PROMPT_FILE value in both places. -->

- Route: `baseline-plan` or `change-plan`
- Next Prompt: {{NEXT_PROMPT_LINK}}. Read `make-docs://system/prompt/{{PROMPT_FILE}}` with `make-docs resource read`.
- Why: Explain why this design should flow into that planning path.
- Coordinate Handoff: For `change-plan`, identify the related completed coordinate and recommended downstream W/R coordinate when known; otherwise state `unresolved; planner must resolve before writing.`
