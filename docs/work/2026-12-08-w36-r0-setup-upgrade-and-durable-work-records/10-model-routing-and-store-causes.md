---
title: "Phase 10: Model Routing, Observation, and Store Access Causes"
kind: "work"
status: "complete"
coordinate: "W36 R0 P10"
source:
  type: "prd"
  path: "docs/prd/53-factory-setup-and-orchestration.md"
---

# Phase 10: Model Routing, Observation, and Store Access Causes

## Purpose

A factory plan must run the provider, model, and effort it names, or stop. A Store access failure must name its cause and one safe step. This phase builds the selection catalog from each tool's own listing, plan selection, observation, and Store access causes. No provider or model is fixed in product code, schema, or shipped text.

## Overview

P10 follows [plan 05 P10](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/05-factory-patterns-routing-and-corrections.md#p10-model-routing-observation-and-store-access-causes) and the [Model Routing](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#model-routing) and [Project Orientation and Store Access Diagnostics](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#project-orientation-and-store-access-diagnostics) sections. Its Stage 3 alone waits for P9 (pattern routing preferences).

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-3 promises: the named provider, model, and effort ran, or the run stops, with `unknown` only under an accepted loss; a Store access failure names its cause and one safe step.
- Intended human outcome: a person sees which provider, model, and effort ran for each role, or one refusal that names the mismatch; a Store access error names its cause and one safe step, and no lock is ever deleted.
- Human-facing surface or indirect effect: plan save and assignment save results; Store error output; the nested-home orientation line.
- Implementation work: catalog entries, plan selection, observation and compare, access causes, orientation line, agentic twins.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 (MD3-R9 also EB8); Human Experience Review in P15.
- Executor: P10 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 53](../../prd/53-factory-setup-and-orchestration.md) R-FACTORY-79, R-FACTORY-86 and [PRD 38](../../prd/38-global-store-and-project-state.md) R-STORE-7. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD3-R1 to R9 and MD3-D1 to D4 at EB1; MD3-R9 also EB8 (agent scenario). Executor: P10 implementation worker. Evidence: [evidence report P10](evidence.md#p10-model-routing-observation-and-store-access-causes). |
| Performance Testing | `not-needed-now` | No performance candidate: catalog reads and one compare per assignment save. |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | No material uncertainty beyond the automated cases and agent review; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P15.

## Source PRD Docs

- [PRD 53 Factory Setup and Orchestration](../../prd/53-factory-setup-and-orchestration.md): R-FACTORY-79, R-FACTORY-86, R-FACTORY-87, R-FACTORY-88
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-STORE-7

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- `none`

## Dependencies

- P6.

## Stage 1 - Catalog and plan selection

### Tasks

- [x] T1: Write catalog entries `{provider, model, efforts[], source, observedAt, toolVersion}` from each bound tool's own listing into `factory_machine_tools.selection_catalog_json`, written by the agent at setup. Ship no list of providers or models.
- [x] T2: Add plan `selection` per role, each part a value or `tool-default`, inside the plan digest. Refuse at save with `model-not-in-catalog` and `effort-not-supported`.

### Acceptance criteria

- A61: Plan save accepts any provider, model, and effort present in the machine catalog and refuses one that is not, with the code and the part named (MD3-R1 to R4); no shipped file or schema default names a provider or model.

### Dependencies

- None.

## Stage 2 - Observation and Store access causes

### Tasks

- [x] T3: Record observation on `assignment save`, normalized per part, and compare with the design's table; refuse with `model-mismatch`, `model-unattested`, `effort-unattested`; record known losses in the machine binding, so `unknown` appears only under an accepted loss.
- [x] T4: Add Store access `cause` values `write-permission-denied`, `lock-held`, `owner-uncertain`, and `unsafe-path` to the `database.ts` errors, each with the design's next step. Never delete a lock.
- [x] T5: Add the nested-home orientation line to factory and work results.

### Acceptance criteria

- A62: The named provider, model, and effort ran, or the run stops with one named mismatch (MD3-R5 to R8).
- A63: Each Store access failure names its cause and one safe step, and no lock file is removed by any case (MD3-D1 to D4).

### Dependencies

- Stage 1.

## Stage 3 - Pattern routing preferences and twins

### Tasks

- [x] T6: Carry a pattern's routing preferences into plan selection as values or `tool-default`, never as a fixed provider or model.
- [x] T7: Write the agentic twins upstream first, then copy them: the factory contract Capability Catalog and Assignments sections; `packages/skills/factory-setup/references/find-and-read.md` and `wire-and-prove.md`; `packages/skills/factory/references/run-loop.md`.

### Acceptance criteria

- A64: An agent scenario with the CLI reads a tool's own listing and records it, and the installed twin texts equal their upstream sources (MD3-R9 at EB8).

### Dependencies

- Stage 2.
- P9.

## Stage 4 - Proof and closeout

### Tasks

- [x] T8: Run every builder-owned case MD3-R1 to R9 and MD3-D1 to D4 at its boundary, with MD3-R3 waiting on P11 and MD3-R9 EB8 left open for the orchestrator as directed.
- [x] T9: Record results in the P10 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P10.

### Acceptance criteria

- A65: Every owned case passed at its boundary or is recorded as blocked; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P10 section](evidence.md#p10-model-routing-observation-and-store-access-causes).
- Phase / capability status: complete; the orchestrator closed P10 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (the nested-home orientation line threw with no Store after a committed write; three minor); correction 1 fixed all four; re-review PASS, plus a registry-level no-Store test (28 of 28). MD3-R9 at EB8 PASS (orchestrator agent run: the agent's plan digest and stored records equal the CLI reference). MD3-R3 is handed to P11 with its launch-boundary cases (decision #20). Not releasable alone (release unit P6 to P13 and P16).
