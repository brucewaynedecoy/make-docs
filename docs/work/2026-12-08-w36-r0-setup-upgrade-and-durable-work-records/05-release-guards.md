---
title: "Phase 5: Release Guards"
kind: "work"
status: "complete"
coordinate: "W36 R0 P5"
source:
  type: "prd"
  path: "docs/prd/10-packaging-validation-and-release-reference.md"
---

# Phase 5: Release Guards

## Purpose

Ordinary pull requests in this repository must never need a version bump and never fail on digest checks, while published digest evidence must never change. This phase keeps the PR #74 behavior under regression tests and adds three optional maintainer guards. It changes this repository's release workflow only and sets no rule for projects that use Make Docs. It is a Track A root phase.

## Overview

P5 builds MD-6 D1 to D6 of the [Release Digest and Version Guards design](../../designs/2026-12-08-release-digest-and-version-guards.md), as planned in [plan 02](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/02-release-guards.md). G1, G2, and G3 are separate, droppable tasks (PD-4); dropping one has no effect on the others.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `indirect`. MD-6 promises: ordinary PRs need no version bump and never fail on digest checks; published digest evidence cannot change and a failure names file and version; a release PR can replace its own unreleased candidate digest after review; an ordinary PR cannot change the version and a failure says how to declare a release; a stable release lower than `latest` stops before staging.
- Intended human outcome: a maintainer opening an ordinary pull request sees the digest reported and no failure; a maintainer who breaks a release rule sees one message that names the file, the version, and how to declare a release.
- Human-facing surface or indirect effect: the Platform safety workflow and the publish workflow output.
- Implementation work: regression checks, one guard script, G1, G2, G3, and the twin text.
- Evidence source or testing type selected under current authority: Automated Implementation Testing at EB7; Human Experience Review of each failure message in P14.
- Executor: P5 implementation worker; cross-provider phase reviewer.
- Accepted obligation or deferral route: none. A read of one real release pull request run belongs to the next real release, not to this phase's close.

Owning requirements: [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) R-RELEASE-GUARD-1 to R-RELEASE-GUARD-6. Standard: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | `required` | MD6-V1 to MD6-V18 on fixture git repositories with stubbed npm and GitHub lookups (EB7). Executor: P5 implementation worker. Evidence: [evidence report P5](evidence.md#p5-release-guards). |
| Performance Testing | `not-needed-now` | The plan rates guard lookups `not-needed`. |
| Guided Progress Review | `not-needed-now` | Maintainer-only workflow; the P14 review covers the messages. |
| Unassisted Goal Testing | `not-needed-now` | No end-user surface; no authority requires it. |

Performance candidate lifecycle fields: base maintenance action `none`; performance applicability `not-needed`; canonical profile `none`; budget `not-applicable`; packet `not-applicable`; outcome `none`; gate disposition `not-applicable`.

Human Experience Review is separate and recorded in P14 for each failure message.

## Source PRD Docs

- [PRD 10 Packaging, Validation, and Release Reference](../../prd/10-packaging-validation-and-release-reference.md): R-RELEASE-GUARD-1 to R-RELEASE-GUARD-6
- [PRD 09 Dogfood and Maintainer Operations](../../prd/09-dogfood-and-maintainer-operations.md): R-RELEASE-TWIN-1

## Source Obligations, Scenarios, And Findings

- `none`
- `none`
- Findings: [PRD 03](../../prd/03-open-questions-and-risk-register.md) optional release guards entry in D-082 to D-095

## Dependencies

- The owner gives the second implementation approval for this Wave.

## Stage 1 - PR #74 regression and guard script

### Tasks

- [x] T1: Add regression checks MD6-V1 to MD6-V4 that keep the PR #74 behavior: ordinary pull requests report the digest and do not compare; a manual run compares only with `check_release_digest` on.
- [x] T2: Add one Node script under `scripts/` (proposed `scripts/release-guards.mjs`) with no new npm dependency. Inputs: base ref, head ref, event type, branch name, manual input, all as environment values and never interpolated into shell text. Output: one JSON decision; non-zero exit on refusal. Both workflows call it, on `pull_request` with read-only permissions; nothing runs under `pull_request_target` or with write or publish credentials.

### Acceptance criteria

- A29: An ordinary pull request fixture reports the digest and never fails on it; a manual run compares only with the input on (MD6-V1 to MD6-V4). No fixture changes `packages/cli/package.json` or `.github/release-candidates/` of this repository.

### Dependencies

- None.

## Stage 2 - Optional guards

### Tasks

- [x] T3: G1, published digest immutability (D3): the published signal is npm or a non-draft GitHub Release; lookups fail closed only when needed. Droppable.
- [x] T4: G2, explicit release intent by branch `release/v<version>` (D4). Droppable. When it ships, the same pull request updates `RELEASING.md` step 2 and the repository `AGENTS.md` section "Package Version and Release Digest" (twin rule, D6).
- [x] T5: G3, `latest` never moves backward in `publish-npm.yml` (D5). Droppable.

### Acceptance criteria

- A30: Published digest evidence cannot change, and the failure names the file and the version (MD6-V6, V7, V13, V17).
- A31: A release pull request can replace its own unreleased candidate digest after review (MD6-V8, V9, V12, V15); an ordinary pull request cannot change the version, and the failure says how to declare a release (MD6-V5, V10, V11, V18).
- A32: A stable release lower than `latest` stops before staging (MD6-V14, V16). The guard is described as informing review, not as a merge block, unless branch protection requires it.

### Dependencies

- Stage 1.

## Stage 3 - Proof and closeout

### Tasks

- [x] T6: Run MD6-V1 to MD6-V18 at EB7. For a guard the owner drops at backlog review, record its cases as not built with the drop source.
- [x] T7: Record results in the P5 section of [evidence.md](evidence.md), run `make-docs project checkpoint`, get the cross-provider phase review, write the history record, and close P5.

### Acceptance criteria

- A33: Every built guard's cases passed at EB7; the twin text in `RELEASING.md` and `AGENTS.md` matches G2 when G2 ships; the phase review passed.

### Dependencies

- Stage 2.

### Closeout Notes

- Four testing decisions: Automated `required`; the other three `not-needed-now`.
- Performance evidence: none.
- Human Experience Review: recorded in P14.
- Optional experience handoff: not applicable (maintainer workflow); the P14 report names the change.
- Explicit human acceptance gate: none.
- Evidence report: [P5 section](evidence.md#p5-release-guards).
- Phase / capability status: complete. Implementation and EB7 tests complete (24 passed, 0 failed). The independent cross-provider review (Claude Opus 5.5) failed the first build with two blockers and three minor findings; correction attempt 1 fixed all five, and the re-review passed with no findings on 2026-12-09.
- Validation: `node --test scripts/release-guards.test.mjs` — 24 passed, 0 failed (MD6-V1 to V18, workflow wiring, and five correction-attempt-1 regression tests; single targeted run).
- Picks: built G1, G2, and G3 as designed; no guard dropped. Branch declaration selected over label/title/intent-file signals because it ties intent to the version without extra permissions.
- History: [W36 R0 P5 implementation](../../../.make-docs/archive/history/2026-12-09-w36-r0-p5-release-guards.md).
