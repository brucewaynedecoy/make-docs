---
title: "W36 R0 Setup, Upgrade, and Durable Work Records"
kind: "work"
status: "completed"
coordinate: "W36 R0"
follow_on:
  route: "implementation-loop"
  next_prompt: ".make-docs/system/references/execution-workflow.md"
  why: "The backlog is the implementation queue derived from the plan and PRD contract."
  coordinate_handoff: "Carry this backlog's W/R coordinate into phase history records and commits, adding the active P coordinate for each phase."
source:
  type: "plan"
  path: "docs/plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md"
---

# W36 R0 Setup, Upgrade, and Durable Work Records

## Purpose

This backlog is the implementation queue for W36 R0. It turns the [W36 R0 plan](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md) and the current PRDs into sixteen dependency-ordered phases of bounded work packets. Read this index first, then open a phase file from the [Phase Map](#phase-map).

The work has four tracks:

- Track A (P1 to P5, accepted in P14): kept MCP keys and Codex semantic ownership ([MCP Entry Ownership and Key Lifecycle](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md)), checkout wording, the upgrade classifier and recovery ([Upgrade Compatibility Classification](../../designs/2026-12-08-upgrade-compatibility-classification.md)), the maintainer release guards ([Release Digest and Version Guards](../../designs/2026-12-08-release-digest-and-version-guards.md)), and path claim diagnostics and machine Store scope ([Checkout Path Claim Release and Machine Store Scope](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md) Parts D and S). No Store schema change. Track A can ship alone. Until the schema 10 release ships, Track A reports a foreign path claim truthfully and says it has no supported release.
- Track B (P6 to P8, P16): the one Store schema 9 to 10 step and append-only work evidence ([Work Evidence History](../../designs/2026-12-08-work-evidence-history.md)), and checkout path claim release (MD-10 Part K).
- Track C (P9 to P12): portable factory patterns, model routing, correction subjects ([Portable Factory Patterns and Model Routing](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md)), and decision scopes ([Scoped Decision Authority and Decision Log](../../designs/2026-12-08-scoped-decision-authority-and-log.md)).
- Track D (P13): operating modes ([Check-In and Decision-Log Operating Modes](../../designs/2026-12-08-check-in-and-decision-log-modes.md)).

Tracks B to D and P16 are one release unit behind schema 10, accepted together in P15. The current PRDs are the product authority. The plan gives sequencing and scope provenance only. The designs keep their decisions; no phase reopens a passed contract.

Out of scope:

- The recovery cleanup work that MD-7 D3.4 defers by name (board item MD-9): a confirmation of the admitted candidate under the lock, any reorder or take-back of the dead lease cleanup, dead lock row cleanup, or writer lock, any no-change promise for refusals after admission of a recovery apply, and its Windows session cleanup. It is not fixed and stays outside W36. MD-7 U32 (g) and U32 (g2) and FV-F1 are reference IDs for that work, not W36 cases. No phase weakens PRD 38 R-DB-3.
- A live repair or migration of a real Store, a real host config, or a real project. A package version change or a release digest change. Any publication.
- Any access to the reported project or its subprojects. That case is reported material only.

## Approval State And Implementation Gate

| Item | State | Source |
| --- | --- | --- |
| Formal documents (designs, plan, PRD updates, this backlog) | Approved by the owner on 2026-12-08 for documentation only | [Plan decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md#approval-state) |
| Plan | Plan review 3 READY | Same record |
| PRD stage | Final PRD review READY for backlog authoring | [PRD stage record](../../assets/project/2026-12-08-w36-r0-prd-records/prd-stage-record.md) |
| Owner-requested MD-10 amendment (path claim release and machine Store scope) | Owner direction on record; integrated in place 2026-12-08; P16 added | [Path claim amendment record](../../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md) |
| Owner scope split (MD-9 deferral) | Approved 2026-12-08 | [Integration record](../../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md#deferred-recovery-cleanup-work) |
| This backlog | Written; the MD-10 amendment is integrated. One final cross-provider backlog and integration review is pending | [Backlog stage record](../../assets/project/2026-12-08-w36-r0-backlog-records/backlog-stage-record.md) |
| Implementation | **Not approved.** Needs one second owner approval after the reviewed documentation package | [Authority and Release Boundaries](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#authority-and-release-boundaries) |

Every task in this backlog is unchecked. Nothing is claimed, built, or run.

The second owner approval is the one implementation gate. It is a gate bullet in the phase-level `## Dependencies` of the four root phases P1, P3, P5, and P6. Every other phase depends on one of them, so the work store keeps the whole Wave waiting until the owner gives that approval. When the owner gives it, the orchestrator records the gate as met on those four phases, one report each, with `make-docs work report <unit> --expected-version <n> --met-gate "The owner gives the second implementation approval for this Wave."`, and runs `make-docs project checkpoint`. The gate text is the same in all four files. The approval covers P1 to P16 as planned. It does not cover a live repair or migration of the owner's Store, host config, or projects, a version or digest change, or publication.

Real human steps stay where their sources put them, and nowhere else:

- the second owner implementation approval above;
- the owner gates of the [Wave model](../../../.make-docs/system/references/wave-model.md#owner-gates) for a significant change to the plan or this backlog;
- the release pull request, the GitHub Release publication, and the npm approval of `RELEASING.md`.

No phase has a human acceptance gate. P14 and P15 close on their required evidence, the agent's Human Experience Review, and a cross-provider phase review. Readiness is not publication permission.

## Standing Rules

These rules hold in every phase. A phase file names only its own additions.

1. Isolation. Tests and proofs use a new temporary `HOME`, `MAKE_DOCS_HOME`, `CODEX_HOME`, Claude Code and GitHub Copilot config homes, npm prefix, and project folder at a fixed path that the run checks before use. An empty `MAKE_DOCS_HOME` means the real Store, so a run stops when the value is empty. No test reads or writes a real Store, real host config, or a real key. Fixture keys are made inside the fixture.
2. Shared core. CLI and MCP share one operation path. Each case runs through both surfaces where the surface exists. In-process parity is never reported as MCP transport coverage.
3. Twins. Each behavior has a deterministic side (CLI and MCP operations) and an agentic side (shipped text), under [Developing Deterministic and Agentic Twins](../../assets/project/developing-deterministic-agentic-twins.md). Shipped text is written upstream first in `packages/docs/template/` or `packages/skills/`, then copied byte for byte into this repository's installed instance (`.make-docs/`, `docs/`, `.agents/skills/`). A change to one side needs a review of the other.
4. Invocation. Commands shown to a person use that person's invocation: the installed binary, or the package runner form with the running version. Never a maintainer checkout path.
5. Product versus engagement. Product code, schema, config, and shipped text name no provider, model, or effort. They accept any supported provider, model, and effort through configuration and the tool's own listing. The engagement routing below is not a product default.
6. No version or digest change. Ordinary W36 pull requests change no `packages/cli/package.json` version and no file in `.github/release-candidates/`. Only a release pull request under `RELEASING.md` does.
7. Schema ownership. P6 owns every Store table, column, index, and trigger of schema 10. A later need edits P6 in this backlog before release, by an in-place backlog edit with a `## Change History` entry once this backlog is committed. No phase adds schema elsewhere.
8. Track A boundary. Track A phases read and write no schema 10 table. MD-1/2 receipt changes stay inside the existing receipt JSON.
9. Release unit. A build with the schema 10 migration but without every feature of P6 to P13 and P16 must not be released.
10. Case IDs. Design cases keep their design prefixes (MA-8): `MD12-`, `MD7-`, `MD6-`, `MD4-`, `MD3-`, `MD5-`, `MD8-`, `MD10-`; plan integration cases use `W36-I`. Backlog acceptance IDs `A1` to `A120` are separate. Boundaries `EB1` to `EB9` are those of [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#execution-boundaries). A required case keeps its full boundary. A blocked required case stays blocked; a fixture never stands in for it.
11. Evidence. Each phase records its evidence in the backlog-root [evidence report](evidence.md), grouped by phase and case, and links the section from its closeout notes. Case captures go in `evidence/a<number>/` only when needed. Candidate identity in regression evidence is the packed tarball SHA-256, never the version text (PD-14).
12. Phase close. A phase closes on its required evidence, its closeout notes, and an independent cross-provider review of the phase evidence by a reviewer who did not write the phase (the phase-close rule of [PRD 14](../../prd/14-lifecycle-workflow-and-coverage-passes.md)). The phase writes a history record under `.make-docs/archive/history/` with its W/R/P coordinate. The commit form follows the commit message convention, with `[W36 R0 P<n>]` in the subject.
13. Change capture. The work store is in charge of this project's work. After any edit of a file under this directory, and after each phase close, run `make-docs project checkpoint`. Claim, report, and close units with `make-docs work claim`, `work report`, and `work close`, never by a file search. When a Store operation fails, record its exact code and operation, stop only that operation, and continue Store-free work.
14. Scope edits. Routine edits of unfinished work that fit the plan are allowed under the [Wave model](../../../.make-docs/system/references/wave-model.md#decision-procedure). After this backlog's first commit, each scope edit gets a `## Change History` entry at the end of this index. A significant change goes to the owner first.
15. Performance. Only P8 has a performance candidate (`PERF-008`). No other phase runs a performance check, and no test is activated only because a change touches a surface.

## Engagement Routing

These are engagement instructions for this Wave only ([plan decision record](../../assets/project/2026-12-08-w36-r0-plan-records/plan-decision-record.md#engagement-instructions)). They are not product defaults, and no product schema, config, or shipped text holds them.

- The root orchestrator plans and delegates only. It writes no code and no document.
- Implementation of each phase, after the second owner approval: GPT-6.1 Sol, medium or high effort by task complexity.
- Review of completed work by the other provider: Claude Opus 5.5, medium effort, for Sol code; Sol for Opus documents.
- Per issue: at most three normal correction attempts, shared across roles, parts, and resumes; then one already-authorized final attempt with a stronger model matched to the work's lineage (Claude Fable 5.2 or GPT-6.2 Astra); then stop and report. No unlimited loops.
- No silent provider or model switch. An unavailable model stops that step and is reported.
- Existing authorizations are honored and not asked again. Only critical questions and real blockers go to the owner.

## Human Experience Trace

Authority: the [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md) and the [Human Experience Reference](../../../.make-docs/system/references/human-experience.md). Each row is one promise of the [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation). MD-6 is `indirect`; the others are `direct`. The Human Experience Review is agent work recorded on the real output in P14 for Track A and in P15 for Tracks B to D; it needs no owner response. No promise has an accepted `O-###` obligation.

| Impact or promise | Source design and plan | Owning PRD or preserved boundary | Work phase | Evidence source or selected testing type | Implementation gate | Accepted obligation, if any |
| --- | --- | --- | --- | --- | --- | --- |
| MD-1/2: a normal setup or a moved path never breaks a working MCP client (`setup`, `setup system`, MCP setup tools) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 28, 38 | [P1](01-shared-mcp-key-lifecycle.md) | MD12-R1 to MD12-R5, MD12-R29, MD12-R32; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-1/2: a key change says why in one line and says to restart (Setup review text) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 28, 07 | [P1](01-shared-mcp-key-lifecycle.md) | MD12-R4, MD12-R6, MD12-R7, MD12-R20, MD12-R25, MD12-R26; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-1/2: a harness rewrite with the same meaning says "No change is needed" (Setup plan and status) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 28 | [P2](02-codex-semantic-ownership.md) | MD12-R8, MD12-R10, MD12-R11; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-1/2: setup never edits an unowned setting or a changed command without explicit approval (Codex config, setup plan) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 28, 07 | [P2](02-codex-semantic-ownership.md) | MD12-R9, MD12-R12, MD12-R13, MD12-R21, MD12-R23, MD12-R27, MD12-R36 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-1/2: every blocked entry names file, line, problem, and one safe step; no duplicate-table paste (Blocked setup text) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 28, 07 | [P1](01-shared-mcp-key-lifecycle.md), [P2](02-codex-semantic-ownership.md) | MD12-R6, MD12-R14, MD12-R15, MD12-R16, MD12-R30, MD12-R33; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-1/2: after checkout registration, the next step completes the install (Registration and blocked setup text) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 07 | [P3](03-checkout-wording-and-invocation.md) | MD12-R17, MD12-R18, MD12-R24; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-1/2: approvals given for this run are not asked again for safe follow-on writes (Setup approvals) | [MD-1/2 design](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 28, 07 | [P1](01-shared-mcp-key-lifecycle.md), [P2](02-codex-semantic-ownership.md) | MD12-R3, MD12-R28, MD12-R29 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: same bytes after an upgrade means no step (Guarded project commands) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U5 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: different templates stop before change with versions, files, and one command (Refusal text, CLI and MCP) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18, 07 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U1, MD7-U12, MD7-U25, MD7-U26; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: the recovery command is never refused for the same reason; other work is not blocked (`setup reconfigure`, Store and machine commands) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18, 07 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U17, MD7-U20, MD7-U23 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: recovery keeps every harness method, including `none`; disagreement asks (Recovery command) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18, 07 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U2, MD7-U4, MD7-U16, MD7-U24; baseline regression | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: an edited block stays protected, also when it equals the new template (Reconfigure plan) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 15, 18 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U6, MD7-U7, MD7-U18; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: after recovery, a repeat run changes nothing (Reconfigure) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U3; baseline regression | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: CLI and MCP give the same state, message, and command (Both surfaces) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 25, 18 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U12 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: setup and guard share one ownership rule (Setup plan, guarded commands) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18 | [P4](04-upgrade-compatibility-classifier.md), [P14](14-track-a-acceptance.md) | MD7-U28, MD7-U30, MD7-U31; scenario 9 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: unproved ownership names missing proof and a supported action, also headless (Refusal text, plan output) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18, 07, 39 | [P4](04-upgrade-compatibility-classifier.md), [P14](14-track-a-acceptance.md) | MD7-U29, MD7-U30, MD7-U32; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: a kept file stays the person's until one explicit choice returns it (Plan, reconfigure review) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 15, 05 | [P4](04-upgrade-compatibility-classifier.md), [P14](14-track-a-acceptance.md) | MD7-U28, MD7-U29; scenario 9 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: recovery keeps the resource selection (Recovery command) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 17, 07, 24 | [P4](04-upgrade-compatibility-classifier.md), [P14](14-track-a-acceptance.md) | MD7-U35 to MD7-U37; scenario 10 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: an unreadable installation record is reported truthfully, with no false ready and no useless command; an admission refusal changes nothing (Status, setup, guarded commands, recovery) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18, 38 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U32, MD7-U34; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none in W36; the guarantee for refusals after admission is deferred to separate tracked work (MD-7 D3.4) |
| MD-7: a nested project is diagnosed as itself (Status and compatibility check) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18 | [P4](04-upgrade-compatibility-classifier.md), [P14](14-track-a-acceptance.md) | MD7-U42; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-7: a file's source version is named only when known (Refusal text, MCP output) | [MD-7 design](../../designs/2026-12-08-upgrade-compatibility-classification.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 18, 17, 07 | [P4](04-upgrade-compatibility-classifier.md) | MD7-U27, MD7-U39; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-6 (indirect): ordinary PRs need no version bump and never fail on digest checks (Platform safety workflow) | [MD-6 design](../../designs/2026-12-08-release-digest-and-version-guards.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 10, 09 | [P5](05-release-guards.md) | MD6-V1 to MD6-V4 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-6: published digest evidence cannot change; failure names file and version (Platform safety workflow) | [MD-6 design](../../designs/2026-12-08-release-digest-and-version-guards.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 10 | [P5](05-release-guards.md) | MD6-V6, MD6-V7, MD6-V13, MD6-V17 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-6: a release PR can replace its own unreleased candidate digest after review (Release PR checks) | [MD-6 design](../../designs/2026-12-08-release-digest-and-version-guards.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 10 | [P5](05-release-guards.md) | MD6-V8, MD6-V9, MD6-V12, MD6-V15 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-6: an ordinary PR cannot change the version; failure says how to declare a release (Platform safety workflow) | [MD-6 design](../../designs/2026-12-08-release-digest-and-version-guards.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 10, 09 | [P5](05-release-guards.md) | MD6-V5, MD6-V10, MD6-V11, MD6-V18 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-6: a stable release lower than `latest` stops before staging (Publish workflow) | [MD-6 design](../../designs/2026-12-08-release-digest-and-version-guards.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 10 | [P5](05-release-guards.md) | MD6-V14, MD6-V16 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: a record never removes or changes an earlier record; history shows all, newest first (`work evidence read --history`) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 52 | [P6](06-store-schema-10-migration.md), [P7](07-typed-checkpoint-and-history.md) | MD4-T1, MD4-T25; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: records for different tasks or stages stay separate (Evidence read) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 52 | [P7](07-typed-checkpoint-and-history.md) | MD4-T2, MD4-T15 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: a failed checkpoint saves nothing and says so truthfully; busy never shows success (Checkpoint result text) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 52 | [P7](07-typed-checkpoint-and-history.md) | MD4-T4, MD4-T20, MD4-T27; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: a retry says `already-recorded`, also after take-charge (Evidence writes) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 52 | [P7](07-typed-checkpoint-and-history.md) | MD4-T6, MD4-T17, MD4-T18, MD4-T19, MD4-T33 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: passed with open findings shows the added field; closeout names blockers and commands (Read and closeout) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 52, 53 | [P7](07-typed-checkpoint-and-history.md) | MD4-T3, MD4-T14, MD4-T35; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: an old writer of a reserved kind keeps working or gets one exact command (`work evidence record`) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 52, 39 | [P7](07-typed-checkpoint-and-history.md) | MD4-T13; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: default read shows the same values after upgrade; summary says lost history stays lost (Read and migration summary) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 52 | [P6](06-store-schema-10-migration.md) | MD4-T7, MD4-T25, MD4-T26; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: an import never replaces a current value without proof; history-only is reported (Import summary) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 52 | [P8](08-evidence-export-and-import.md) | MD4-T22, MD4-T23, MD4-T28 to MD4-T32, MD4-T44 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-4: an import checks the whole file first and refuses as a whole; brings no permission (Import refusals) | [MD-4 design](../../designs/2026-12-08-work-evidence-history.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 52 | [P8](08-evidence-export-and-import.md) | MD4-T36 to MD4-T49; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: export and import add exactly, no-op, or refuse with one step; never half-import (`factory pattern export` and `import`) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 53, 38 | [P9](09-factory-patterns-and-transfer.md) | MD3-P2 to MD3-P8, MD3-P12 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: after import, the person is told what to set up at the destination (Import result text) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 53 | [P9](09-factory-patterns-and-transfer.md) | MD3-P2, MD3-P11; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: a workflow without a pattern is unchanged; pattern changes only on request with review (`factory workflow save`) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 53 | [P9](09-factory-patterns-and-transfer.md) | MD3-P9, MD3-P10 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: the named provider, model, and effort ran, or the run stops; `unknown` only under an accepted loss (Plan save, assignment save) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 53 | [P10](10-model-routing-and-store-causes.md) | MD3-R1 to MD3-R9; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: each issue has its own round count; limit gives one clear message; final attempt only when configured and permitted (Correction moves, escalation) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 53 | [P11](11-correction-subjects-and-launch-boundary.md) | MD3-C1 to MD3-C14; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: no blind second launch; an unclear launch is reported once (Foreman run loop) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 53 | [P11](11-correction-subjects-and-launch-boundary.md) | MD3-L1 to MD3-L8 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-3: a Store access failure names its cause and one safe step (Store error output) | [MD-3 design](../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38 | [P10](10-model-routing-and-store-causes.md) | MD3-D1, MD3-D2; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: the owner states a scope in plain words; the agent repeats it once and does not ask again (Scope start line) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P12](12-decision-scopes-and-log.md) | MD5-A1, MD5-A2; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: an ended or revoked scope is never used again, also after its target reopens; other authority still works (Scope writes, resume, unit close) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54, 52 | [P12](12-decision-scopes-and-log.md) | MD5-A13, MD5-A14, MD5-A28 to MD5-A31, W36-I3, W36-I11 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: overlapping scopes never widen delegation; every stop applies (Applicability check) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P12](12-decision-scopes-and-log.md) | MD5-A16, MD5-A23 to MD5-A26 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: every entry is kept in order after cleanup (Decision log) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54, 38 | [P12](12-decision-scopes-and-log.md) | MD5-A6, MD5-A21 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: a scope never makes an action allowed that was not allowed (Gates) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54, 53, 14 | [P12](12-decision-scopes-and-log.md) | MD5-A4, MD5-A5, MD5-A11, MD5-A17 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: an overrule is kept and gates only named rework (Overrule result, closeout) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54, 52 | [P12](12-decision-scopes-and-log.md) | MD5-A7, MD5-A18, MD5-A19, MD5-A20 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-5: one end report with picks, reasons, options not taken, and reversal (End report) | [MD-5 design](../../designs/2026-12-08-scoped-decision-authority-and-log.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P12](12-decision-scopes-and-log.md) | MD5-A1, MD5-A12; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: decision-log starts from one sentence with a one-line repeat (Agent start line) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P13](13-operating-modes.md) | MD8-M2; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: with nothing set, check-in asks in the project's style (Agent questions) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54, 24 | [P13](13-operating-modes.md) | MD8-M1, MD8-M11, MD8-M22 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: mandatory stops reach the owner in either mode; independent work goes on (Agent stop message) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P13](13-operating-modes.md) | MD8-M4, MD8-M5, MD8-M6, MD8-M9 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: a current instruction holds when the Store cannot record it (Conversation-only log) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P13](13-operating-modes.md) | MD8-M3, MD8-M16, MD8-M18, MD8-M25 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: an exactly authorized action is reported, not asked again (Agent report) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P13](13-operating-modes.md) | MD8-M7, MD8-M8 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: a resumed agent shows one state line and does not ask again (`project checkpoint` line, resume read) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54, 52 | [P13](13-operating-modes.md) | MD8-M10, MD8-M19, MD8-M21, MD8-M23, MD8-M24; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-8: one end report grouped "needs your decision" and "done, reversible" (End report) | [MD-8 design](../../designs/2026-12-08-check-in-and-decision-log-modes.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 54 | [P13](13-operating-modes.md) | MD8-M12, MD8-M13, MD8-M15; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-10: status names who claims the folder, who it says it is, and one working step or "no supported step" (`project state status`, checkout and move previews, refusals) | [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 07, 39 | [P3](03-checkout-wording-and-invocation.md); HX Review in [P14](14-track-a-acceptance.md) | MD10-D1 to MD10-D4, MD10-D8; W36-I15; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-10: printed next actions never loop (every refusal surface, CLI and MCP) | [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 07, 25 | [P3](03-checkout-wording-and-invocation.md), [P16](16-checkout-path-claim-release.md) | MD10-D3, MD10-D5; W36-I15 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-10: release changes one lookup, keeps every record, and says beforehand what a later reclaim needs (release preview and apply, reclaim) | [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38 | [P16](16-checkout-path-claim-release.md); HX Review in [P15](15-schema-10-acceptance-and-wave-close.md) | MD10-K1, MD10-K2, MD10-K18 to MD10-K20, MD10-K24; W36-I14; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |
| MD-10: a retry is "already done"; an old retry never changes the current state; a committed release is reported even when the next step fails (release apply) | [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 25 | [P16](16-checkout-path-claim-release.md) | MD10-K5, MD10-K6, MD10-K10 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-10: release never sets up, adopts, renames, or merges; on a schema 9 Store, setup converts the Store first and then names the release preview (release result, follow-up, setup conversion) | [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 07 | [P6](06-store-schema-10-migration.md), [P16](16-checkout-path-claim-release.md) | MD10-K3, MD10-K4, MD10-K16 | Second owner implementation approval; phase close per PRD 14 | none |
| MD-10: Store check and clean give an admitted caller the same result from any folder (`setup store check` and `setup store clean`, MCP tools) | [MD-10 design](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md), [plan map](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#human-experience-propagation) | PRD 38, 39, 25 | [P3](03-checkout-wording-and-invocation.md); HX Review in [P14](14-track-a-acceptance.md) | MD10-S1 to MD10-S13; Human Experience Review (agent) | Second owner implementation approval; phase close per PRD 14 | none |

For `none`: no promise in this Wave uses a preserved `none` boundary. The MD-7 refusals-after-admission guarantee is a stated limit outside W36 (MD-9), not a promise of this backlog.

## Phase Map

| File | Purpose |
| --- | --- |
| [01-shared-mcp-key-lifecycle.md](01-shared-mcp-key-lifecycle.md) | P1, Track A: one key decision per Store and harness, owner check in the matcher, the `update` plan state, the manual entry offer gate, and the no-CLI agent rule. |
| [02-codex-semantic-ownership.md](02-codex-semantic-ownership.md) | P2, Track A: Codex TOML semantic ownership, exact span writes, entry states, legacy receipt proof, `--replace-mcp-entry`, and the receipt version decision. |
| [03-checkout-wording-and-invocation.md](03-checkout-wording-and-invocation.md) | P3, Track A: one shared invocation helper, the registration and blocked setup wording, path claim diagnostics, and machine Store scope. |
| [04-upgrade-compatibility-classifier.md](04-upgrade-compatibility-classifier.md) | P4, Track A: the installed-asset classifier, guarded operations, repair path, refusal codes, recovery command, ownership items, record outcomes, ledger defect boundary, resource selection, and provenance reading. |
| [05-release-guards.md](05-release-guards.md) | P5, Track A (maintainer only): the PR #74 regression and the optional guards G1, G2, and G3. |
| [06-store-schema-10-migration.md](06-store-schema-10-migration.md) | P6, Track B: the digest recipe settlement before evidence code, the one schema 9 to 10 migration, the composite-write runner, and the MD-4 event core. |
| [07-typed-checkpoint-and-history.md](07-typed-checkpoint-and-history.md) | P7, Track B: the typed checkpoint writer, findings, aliases, history read, and the factory evidence step. |
| [08-evidence-export-and-import.md](08-evidence-export-and-import.md) | P8, Track B: evidence export, whole-file import admission, and the `PERF-008` characterization. |
| [09-factory-patterns-and-transfer.md](09-factory-patterns-and-transfer.md) | P9, Track C: factory patterns, export and import with dependency closure, and adoption by pin. |
| [10-model-routing-and-store-causes.md](10-model-routing-and-store-causes.md) | P10, Track C: the selection catalog, plan selection, observation, Store access causes, and the nested-home orientation line. |
| [11-correction-subjects-and-launch-boundary.md](11-correction-subjects-and-launch-boundary.md) | P11, Track C: per-issue correction subjects, final escalation with the owner answer write, and the launch boundary. |
| [12-decision-scopes-and-log.md](12-decision-scopes-and-log.md) | P12, Track C: decision scopes, the decision log, applicability, overrules, permanent scope end, and the shared entry functions. |
| [13-operating-modes.md](13-operating-modes.md) | P13, Track D: `check-in` and `decision-log` modes, the `interaction:` config block, the resume line, and the end report. |
| [14-track-a-acceptance.md](14-track-a-acceptance.md) | P14: Track A acceptance on a candidate with no schema 10 code, the published-baseline regression, platform matrix, authenticated MCP, Track A coverage, and the readiness report. |
| [15-schema-10-acceptance-and-wave-close.md](15-schema-10-acceptance-and-wave-close.md) | P15: Tracks B to D acceptance on the integrated candidate, the schema 10 regression, coverage, and Wave close. |
| [16-checkout-path-claim-release.md](16-checkout-path-claim-release.md) | P16, Track B: the path claim release operations, released-checkout readers, conditional reclaim, and schema-aware recovery facts. |
| [evidence.md](evidence.md) | The backlog-root evidence report, grouped by phase and case. It holds no result until a phase runs. |

## Dependency Graph

The phase-level `## Dependencies` of each phase file states these edges. The work store reads them; no numeric order is assumed.

```text
Track A (no schema change; accepted alone in P14):
  gate ─► P1 ──► P2 ──┐
  gate ─► P3 ──► P4 ──┼──► P14
  gate ─► P5 ─────────┘
  P1 ──► P3 Stage 3 (the R24 reuse line only)

Tracks B, C, D (one schema 10 release unit; accepted together in P15):
  gate ─► P6 ──► P7 ──► P8
          P6 ──► P9
          P6 ──► P10   (P9 ──► P10 Stage 3, pattern routing preferences only)
          P6, P7 ──► P12 ──► P13
          P7, P10, P12 ──► P11
          P6, P3 ──► P16

  P6 to P14, P16 ──► P15
```

| Phase | Depends on | Why |
| --- | --- | --- |
| P1 | gate | Root of the key lifecycle. |
| P2 | P1 | Codex ownership uses the P1 key decision. |
| P3 | gate; P1 for its Stage 3 only | The "machine setup is reused" line reads the P1 system check (MD12-R24). |
| P4 | P3 | The recovery command uses the P3 invocation helper. |
| P5 | gate | Maintainer guards have no code dependency. |
| P6 | gate | Root of the schema step. |
| P7 | P6 | Event core, runner, and tables. |
| P8 | P7 | Import admission needs the typed writer, aliases, and findings. |
| P9 | P6 | Pattern tables. |
| P10 | P6; P9 for its Stage 3 only | Selection columns; pattern routing preferences. |
| P11 | P7, P10, P12 | Finding roots, selection catalog and observation, and the decision entry functions. P12 does not depend on P11, so there is no cycle. |
| P12 | P6, P7 | Tables, runner, findings for `rework-needed`, and alias `resolve`. |
| P13 | P12 | The mode is an attribute of the scope. |
| P14 | P1 to P5 | Track A acceptance needs no Store-track phase. |
| P16 | P6, P3 | Claim state schema, Store-only conversion order, and runner (P6); the `pathClaim` function and invocation helper (P3). |
| P15 | P6 to P14, P16 | Schema 10 acceptance re-runs P14 scenarios 1, 2, and 5 on the integrated candidate and compares them with the closed P14 evidence; it never waits for a human response. |

## Requirement Coverage

Each phase cites its owning PRDs and exact requirement IDs in `## Source PRD Docs`. The IDs come from the [PRD stage record requirement map](../../assets/project/2026-12-08-w36-r0-prd-records/prd-stage-record.md#requirement-map). Requirement history and the plan are provenance only.

| Phase | Owning PRD requirements |
| --- | --- |
| P1 | PRD 28 R-MCP-KEY-1 to 6; PRD 38 R-HARNESS-STATE-10; PRD 07 R-SETUP-CLI-27; PRD 39 R-MIG-8, R-SETUP-12; PRD 06 R-TWIN-RESOURCE-1, 6; PRD 28 R-CODEX-ENTRY-7 (twin) |
| P2 | PRD 28 R-CODEX-ENTRY-1 to 7; PRD 38 R-HARNESS-STATE-11; PRD 07 R-SETUP-CLI-27, 28; PRD 39 R-SETUP-26; PRD 25 R-MCP-PROFILE-16; PRD 06 R-TWIN-RESOURCE-1, 6 |
| P3 | PRD 07 R-SETUP-CLI-29, R-SETUP-MOVE-11, R-SETUP-CLI-38; PRD 38 R-CHECKOUT-16, R-STORE-4, R-STORE-8; PRD 39 R-CHECKOUT-14 (Track A text), R-STORE-CMD-6; PRD 25 R-ACCESS-20, R-MOVE-ACCESS-7 (pass-through); PRD 18 R-UPGRADE-CLASS-14; PRD 24 R-CONFIG-STATE-3 |
| P4 | PRD 18 R-UPGRADE-CLASS-1 to 13; PRD 15 R-ROUTER-KEEP-1 to 4; PRD 05 R-INSTALL-PLAN-1 to 6; PRD 07 R-SETUP-CLI-30 to 36, R-CLI-SETUP-7; PRD 39 R-SETUP-27, 28, R-STATE-10; PRD 25 R-MCP-PROFILE-16, 17; PRD 38 R-XFER-11, 12; PRD 17 R-RESOURCE-STATE-4 to 6; PRD 24 Validation; PRD 06 R-TWIN-RESOURCE-2, 6 |
| P5 | PRD 10 R-RELEASE-GUARD-1 to 6; PRD 09 R-RELEASE-TWIN-1 |
| P6 | PRD 38 R-DB-8 (with the claim state and the Store-only conversion order), R-MAINT-8, R-MAINT-9 (catalog), R-LIFE-8, R-MIN-2 rows (including the claim rows); PRD 07 R-SETUP-CLI-39 (order); PRD 52 R-WORK-EVIDENCE-1, 2, 9; PRD 53 R-FACTORY-41, 80 (legacy subjects); PRD 54 R-DECISION-3, 4 (end-condition table) |
| P7 | PRD 52 R-WORK-EVIDENCE-2 to 7, 10; PRD 39 R-NAME-7; PRD 25 R-MCP-PROFILE-13; PRD 53 R-FACTORY-85; PRD 06 R-TWIN-RESOURCE-5, 6 |
| P8 | PRD 52 R-WORK-EVIDENCE-8; PRD 38 R-XFER-10, R-MAINT-8 (link to `PERF-008`) |
| P9 | PRD 53 R-FACTORY-26, 76 to 78; PRD 24 R-CONFIG-WORK-3, 5; PRD 38 R-MIN-2 pattern rows; PRD 39 R-NAME-7; PRD 25 R-MCP-PROFILE-14; PRD 06 R-TWIN-RESOURCE-4, 6 |
| P10 | PRD 53 R-FACTORY-79, 86, 87, 88; PRD 38 R-STORE-7 |
| P11 | PRD 53 R-FACTORY-41, 80 to 84, 88; PRD 54 R-DECISION-15 |
| P12 | PRD 54 R-DECISION-1 to 18; PRD 14 R-GATE-SCOPE-1; PRD 52 R-WORK-EVIDENCE-9; PRD 39 R-NAME-7; PRD 25 R-MCP-PROFILE-15; PRD 06 R-TWIN-RESOURCE-3, 6 |
| P13 | PRD 54 R-OPMODE-1 to 9; PRD 24 R-CONFIG-INTERACTION-1; PRD 52 R-WORK-CHECKPOINT-17; PRD 39 R-CHECKPOINT-CMD-6; PRD 06 R-TWIN-RESOURCE-3, 6 |
| P14 | PRD 28 R-MCP-KEY-6 and Acceptance Criteria; PRD 07 R-SETUP-CLI-37; PRD 18 R-UPGRADE-CLASS-13; PRD 10 R-RELEASE-GUARD-1 to 6; PRD 25 R-MCP-PROFILE-18; PRD 39 R-TEST-18; PRD 03 D-082 to D-097 (Track A entries, D-096 Track A part); PRD 38 R-TEST-18 (Track A cases) |
| P15 | PRD 52 R-WORK-EVIDENCE-2 to 8; PRD 53 R-FACTORY-89; PRD 54 R-DECISION-17, R-OPMODE-9, Rebuild Notes; PRD 38 R-STORE-7, R-TEST-17; PRD 25 R-MCP-PROFILE-18; PRD 39 R-TEST-18; PRD 03 D-082 to D-097 (schema 10 entries, D-096 release part); PRD 38 R-TEST-18 (release cases); PRD 39 R-TEST-19 |
| P16 | PRD 38 R-CHECKOUT-17 to R-CHECKOUT-20, R-MAINT-4, R-REGISTER-3, R-MAINT-9 (readers); PRD 39 R-CHECKOUT-13, R-CHECKOUT-14, R-TEST-19; PRD 25 R-MOVE-ACCESS-7, R-MCP-PROFILE-19; PRD 07 R-SETUP-CLI-39 (end-to-end proof); PRD 18 R-MOVE-COMPAT-4 link |

## Case Coverage

All 303 numbered design cases and the 15 plan integration cases (318) have one owning phase. The full case-to-phase-to-boundary map stays canonical in [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md); each phase file lists its owned cases by ID and each boundary it must reach. "Also runs" phases repeat a case at a later boundary and do not own it.

| Owning phase | Owned cases | Count | Also runs |
| --- | --- | --- | --- |
| P1 | MD12-R1 to MD12-R6, MD12-R16, MD12-R19, MD12-R20 | 9 | P2 reruns MD12-R3 and MD12-R6 for Codex |
| P2 | MD12-R7 to MD12-R15, MD12-R21 to MD12-R23, MD12-R25 to MD12-R31, MD12-R33 to MD12-R38 | 25 | P14 reruns MD12-R8 (EB3); P1 also exercises MD12-R14, MD12-R25, MD12-R26, and the link part of MD12-R34 for the JSON harnesses |
| P3 | MD12-R17, MD12-R18, MD12-R24; MD10-D1 to MD10-D11, MD10-S1 to MD10-S13; W36-I15 | 28 | P14 reruns MD10-D1, D3, S1, S5 at EB2 and EB5, MD10-D11 and S13 at EB4, W36-I15 at EB3; P16 reruns W36-I15 in a schema 10 build |
| P4 | MD7-U1 to MD7-U42; W36-I8, W36-I9, W36-I13 | 45 | P14 reruns MD7-U1 to U4, U12, U28, U29, U31, U35, U36, U42, U30 (only when U43 finds a route), W36-I8, W36-I9, W36-I13; P15 runs MD7-U23 on a real schema 10 Store |
| P5 | MD6-V1 to MD6-V18 | 18 | none |
| P6 | MD4-T7, MD4-T8, MD4-T10, MD4-T25, MD4-T26, MD3-C9 | 6 | P15 reruns MD4-T7, MD4-T8, MD4-T25 at EB3; P6 also runs W36-I12 (f) |
| P7 | MD4-T1 to MD4-T6, MD4-T11 to MD4-T15, MD4-T17 to MD4-T21, MD4-T27, MD4-T33, MD4-T35 | 19 | P15 reruns MD4-T12 (EB5) |
| P8 | MD4-T9, MD4-T22 to MD4-T24, MD4-T28 to MD4-T32, MD4-T34, MD4-T36 to MD4-T49 | 24 | none |
| P9 | MD3-P1 to MD3-P12 | 12 | P15 reruns MD3-P2 (EB4) |
| P10 | MD3-R1 to MD3-R9, MD3-D1 to MD3-D4 | 13 | none |
| P11 | MD3-C1 to MD3-C8, MD3-C10 to MD3-C14, MD3-L1 to MD3-L8; W36-I5, W36-I6, W36-I7 | 24 | P15 reruns W36-I5 (fault form) |
| P12 | MD5-A1 to MD5-A11, MD5-A13 to MD5-A32; W36-I1 to W36-I4, W36-I11, W36-I12 | 37 | P15 reruns W36-I4 |
| P13 | MD8-M1 to MD8-M25 | 25 | none |
| P14 | MD12-R32, MD7-U43, W36-I10 | 3 | none |
| P15 | MD4-T16, MD3-D5, MD5-A12; W36-I14 | 4 | none |
| P16 | MD10-K1 to MD10-K26 | 26 | P15 reruns MD10-K5 to K10 on the integrated candidate (EB1), K14 and K25 (EB5), K17 (EB3), K23 (EB4) |
| Total | | 318 | |

Design case totals: MD-1/2 38, MD-7 43, MD-6 18, MD-4 49, MD-3 48, MD-5 32, MD-8 25, MD-10 50 (D 11, S 13, K 26) (303). Plan integration cases: 15. Not cases of this Wave: MD-7 U32 (g) and U32 (g2) (deferred, MD-9). MD7-U32 and MD7-U34 are owned for their in-scope parts only. The MD-1/2 GitHub Copilot key-rule case is a plan addition in P1 and is not counted in the 253.

## Maintenance Actions And Handoffs

| Item | Source | Owning phase and task |
| --- | --- | --- |
| H1 digest recipe | PRD review 1 and 2 nonblocking handoff | P6 Stage 1 (T1 to T3), before any P6 or P7 code. Settles the canonical event, checkpoint, and receipt serialization and the digest recipe from the accepted MD-4 Digest section, with identity fixtures. No redesign and no new approval cycle |
| MA-1 rotation only for an invalid key | Installation review 3 note 1 | P2 (MD12-R35) |
| MA-2 older caller-identity block through U1 | Installation review 3 note 2 | P2 legacy proof |
| MA-3 L6 "absent" means proven absent | Factory final verification note 1 | P11 (MD3-L6) |
| MA-4 governing-set rule for basis `scope-delegation` | Factory final verification note 2 | P12 (MD5-A17, A22, A28) |
| MA-5 T42 either refusal code | Factory final verification remark | P8 (MD4-T42) |
| MA-6 design template `next_prompt` mismatch | DR-26 | P14 bounded task, upstream first |
| MA-7 minimum version for schema 10 | Plan finding | P6 journal description and newer-schema message; release notes input in P15 |
| MA-8 design case prefixes | Plan finding | Every phase and [evidence.md](evidence.md) |
| Guide coverage | Plan affected-links table | P14 (setup guide), P15 (work and factory guides) |
| Register entries D-082 to D-097 | PRD 03 | P14 and P15 update each entry's state from evidence; D-095 (MD-9) stays open; D-096 closes in two parts (P14 and P15); D-097 in P14 |
| MD-10 reader inventory | Path claim amendment record | P16 Stage 1 (T1) |

## Performance Evidence

One candidate: MD-4 event table growth and history reads (`characterize-now`, `characterization-baseline`). The canonical profile `PERF-008` lives in [P8](08-evidence-export-and-import.md#perf-008-work-evidence-event-growth-and-history-reads), the work record that owns the inquiry (plan PD-11). PRD 38 R-MAINT-8 links to it and holds no target. Every other candidate is `not-needed` ([plan table](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#performance-evidence-plan)).

## Evidence Report

The backlog-root [evidence report](evidence.md) holds each phase's findings, grouped by phase and case. Until a phase runs, its section names the planned cases only and claims no result.

## Usage Notes

- Read phases in dependency order from the [Dependency Graph](#dependency-graph), not in file-number order.
- Every phase file includes `## Source PRD Docs` with exact requirement IDs.
- Keep each Human Experience promise traceable through its owning phase, evidence, and implementation gate.
- Deferred obligations and Unassisted Goal Testing: no `O-###` and no `NUAT-###` is in scope. Each phase records `not-needed-now` for Unassisted Goal Testing with its reason.
- Find ready work with `make-docs work next`. Until the second owner approval, every unit waits.

## Intended Follow-On

This handoff is advisory-default-but-overridable: it is authoritative unless the user explicitly overrides it, and it is not a gate or precondition. After an independent backlog review and the second owner approval, start with the root phases P1, P3, P5, and P6, and continue in dependency order.

- Route: `implementation-loop`
- Next step: `.make-docs/system/references/execution-workflow.md`
- Why: The backlog is the implementation queue derived from the plan and PRD contract.
- Coordinate Handoff: Carry this backlog's W/R coordinate into phase history records and commits, adding the active P coordinate for each phase.

## Change History

### 2026-12-09 — P16 schema prerequisite returned to P6

P16's isolated release test found that P6 declares `installation_checkout_releases.evidence_digest` non-null, while design K.1 permits release without saved evidence. Added P6 T16 to correct that schema prerequisite and rerun its proof under Standing Rule 7. Superseded by decision #18 below: P16 retained only its independent reader work and records the blocked release/reclaim integration; no schema workaround or release-unit boundary change was made.


### 2026-12-09 — Decision #18

P6 schema correction found in P16: `installation_checkout_releases.evidence_digest` is nullable, as the design and plan 03 define (decision #18). The orchestrator authorizes this P6 correction in the P16 worktree, without another migration step, followed by completion of P16.

### 2026-12-09 — Decision #25

P6 schema correction found in P8: `work_evidence_events.source_seq` no longer requires `origin = import`, because an import keeps the original origin (design line 226; decision #25).

### 2026-12-09 — Decision #27 P7 correction

The orchestrator authorized SQL paging as a P7 correction in P8, removal of the open T13, and one additional PERF-008 invocation with a 600-second timeout. P7 remains closed. P8 retains the new characterization and its residual-growth disposition; no schema/index or product-target change is introduced.
