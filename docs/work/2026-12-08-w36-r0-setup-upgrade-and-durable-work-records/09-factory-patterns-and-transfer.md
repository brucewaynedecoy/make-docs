---
title: "Phase 9: Factory Patterns and Transfer"
kind: "work"
status: "complete"
coordinate: "W36 R0 P9"
source:
  type: "prd"
  path: "docs/prd/53-factory-setup-and-orchestration.md"
---

# Phase 9: Factory Patterns and Transfer

## Purpose

A person who builds a good factory workflow on one installation must be able to reuse it on another, exactly, with no permission carried along. This phase builds immutable factory patterns in the Store, export and import with full dependency closure, and adoption by an explicit pin.

## Overview

P9 follows [plan 05 P9](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/05-factory-patterns-routing-and-corrections.md#p9-factory-patterns-and-transfer) and the [Patterns](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#patterns), [Using a Pattern](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#using-a-pattern), and [Transfer Between Installations](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#transfer-between-installations) sections. Tables come from P6 only.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. MD-3 promises: export and import add exactly, no-op, or refuse with one step, and never half-import; after import the person is told what to set up at the destination; a workflow without a pattern is unchanged, and a pattern changes only on request with review.
- Intended human outcome: a person exports a pattern, imports it elsewhere, and reads exactly what was added and what to set up next (tools, grants); a workflow that does not pin a pattern behaves as before.
- Human-facing surface or indirect effect: `factory pattern save`, `list`, `show`, `export`, `import`, `remove`; `factory workflow save --pattern`; the import result text.
- Implementation work: operations and MCP tools, manifest building, export format, import checks, dependency closure, plan resolution, adoption, retention, config pin, agentic twins.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB1 (MD3-P2 at EB2 with two installations; EB4 in P15); Human Experience Review in P15.
- Executor: P9 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none.

Owning requirements: [PRD 53](../../prd/53-factory-setup-and-orchestration.md) R-FACTORY-76 to R-FACTORY-78. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | Owned cases MD3-P1 to MD3-P12 at EB1; MD3-P2 at EB2 with two installations in different homes and prefixes. Executor: P9 implementation worker. Evidence: [evidence report P9](evidence.md#p9-factory-patterns-and-transfer). |
| Performance Testing | `not-needed-now` | The plan rates pattern files and imports `not-needed`: bounded files (256 KiB per text, 4 MiB per file). |
| Guided Progress Review | `not-needed-now` | Offered once on the integrated candidate in P15. |
| Unassisted Goal Testing | `not-needed-now` | No material uncertainty beyond the automated cases and agent review; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P15.

## Source PRD Docs

- [PRD 53 Factory Setup and Orchestration](../../prd/53-factory-setup-and-orchestration.md): R-FACTORY-26 (bounded pattern text exception), R-FACTORY-76 to R-FACTORY-78
- [PRD 24 Project Configuration and Convention Overlay](../../prd/24-project-configuration-and-convention-overlay.md): R-CONFIG-WORK-3, R-CONFIG-WORK-5
- [PRD 38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-MIN-2 pattern rows
- [PRD 39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-NAME-7
- [PRD 25 TypeScript Runtime, CLI, and MCP Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-MCP-PROFILE-14
- [PRD 06 Template Contracts and Generated Assets](../../prd/06-template-contracts-and-generated-assets.md): R-TWIN-RESOURCE-4, R-TWIN-RESOURCE-6

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- `none`

## Dependencies

- P6.

## Stage 1 - Pattern records and save

### Tasks

- [x] T1: Add operations `factory.pattern.save`, `list`, `show`, `export`, `import`, and `remove` with the names PRD 39 R-NAME-7 confirms, each also an MCP tool in the `factory` profile (PRD 25 R-MCP-PROFILE-14).
- [x] T2: Make `pattern save` build the manifest from the fixed field list only, copy no other config field, and store every named text by digest, shipped types too (DR-9). Apply the PRD 53 R-FACTORY-26 bounded exception and its credential and environment check on every field and text.

### Acceptance criteria

- A56: A saved pattern revision holds only the fixed manifest fields and texts by digest; a credential or environment value in any field or text is refused (MD3-P1, P3).

### Dependencies

- None.

## Stage 2 - Export, import, and dependency closure

### Tasks

- [x] T3: Export file `make-docs.factory-pattern-export`, `formatVersion` 1, one revision per file, bounds 256 KiB per text and 4 MiB per file. Export never overwrites a file.
- [x] T4: Import with checks 1 to 8 of the design in order, the conflict rules under the transaction, and one insert transaction. Any permission field refuses with `pattern-format-invalid`.
- [x] T5: Export and import the dependency closure: every type, reference, and included pattern text with kind, name, version, and digest; refusals `pattern-dependency-missing`, `pattern-dependency-cycle`, and `pattern-dependency-unsupported`.
- [x] T6: Write the import result text: what was added, what was a no-op, and what to set up at the destination (tools, grants), with one step for each refusal.

### Acceptance criteria

- A57: Export and import add exactly, no-op, or refuse with one step, and never half-import; an import between two installations in different homes and prefixes works from the installed package (MD3-P2 at EB2, P4 to P8, P12).
- A58: After import the result names what to set up at the destination, and no grant or permission field is imported (MD3-P11).

### Dependencies

- Stage 1.

## Stage 3 - Adoption, resolution, retention, and config

### Tasks

- [x] T7: Take pinned texts in plan resolution (`live-plan.ts`), with `pattern-digest-mismatch`, `pattern-missing`, `pattern-needs-newer-make-docs`, and the one-line shipped-type version note.
- [x] T8: Adopt through `factory workflow save --pattern <id>@<revision>` with a field-by-field review and `--review <digest>`. A new pin makes a new plan revision and needs a new test task. A workflow without a pattern is unchanged.
- [x] T9: Retain revisions named by a kept plan revision plus the 10 newest per pattern; reviewed removal with the `factory workflow clean` digest pattern.
- [x] T10: Accept the optional `pattern: {id, revision, digest}` in the `factory:` config entry (PRD 24 R-CONFIG-WORK-5); a digest anywhere else stays refused (R-CONFIG-WORK-3).
- [x] T11: Write the agentic twins upstream first, then copy them: the factory contract Patterns, Saved Records, and Resolved Plan sections; `packages/skills/factory-setup/references/save-and-test.md` and `interview.md`.

### Acceptance criteria

- A59: A workflow without a pattern is unchanged; a pattern changes a workflow only on request with a field-by-field review (MD3-P9, P10); the installed twin texts equal their upstream sources.

### Dependencies

- Stage 2.

## Stage 4 - Proof and closeout

### Tasks

- [x] T12: Run every owned case MD3-P1 to MD3-P12 at its boundary.
- [x] T13: Record results in the P9 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P9.

### Acceptance criteria

- A60: Every owned case passed at its boundary or is recorded as blocked; the phase review passed.

### Dependencies

- Stage 3.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P15.
- Optional experience handoff: given in the P15 readiness report.
- Explicit human acceptance gate: none.
- Evidence report: [P9 section](evidence.md#p9-factory-patterns-and-transfer).
- Phase / capability status: complete; the orchestrator closed P9 on 2026-12-09. Cross-provider review (Claude Opus 5.5): review 1 FAIL (four blockers: silent newest revision, a weakened native-rule guard, command and pin mismatches, one missing pin hiding every workflow; five minor); correction 1 fixed all nine; re-review PASS with one minor finding (MCP export without a revision), fixed and validated on the integrated head (834 passed, only the 5 known `name-catalog` failures). Not releasable alone (release unit P6 to P13 and P16).
- Validation: targeted factory and transfer tests pass; five pre-existing later-phase catalog failures remain. See the evidence report for exact counts, installed-package identity, and limits.
- No schema, package version, release digest, work claim/report/close, or commit changed.
- T13 remains unchecked because independent cross-provider review and phase close are excluded from this builder task.

### Correction Attempt 1

The nine review findings were corrected. Named-file latest results: 925 passed, 5 baseline catalog failures; the affected-file recheck passed 709/709. Base comparison: 844 passed, 7 catalog failures, with no new failures in the corrected tree. Typecheck passed. Independent re-review and phase close remain orchestrator-owned; T13 is unchecked. See the P9 evidence correction section.

### Passed Re-review and Integration

The explicit MCP export revision guard and regression passed after fast-forwarding to integrated head b79a5cf3 (P2/P3 included), with no conflicts. Requested validation: 834 passed, 5 known catalog failures; build and typecheck passed. The working diff contains only P9 work. No commit or work claim/report/close was made; T13 remains orchestrator-owned.
