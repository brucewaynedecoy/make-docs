---
title: "W36 R0 Evidence Report"
kind: "work"
status: "active"
coordinate: "W36 R0"
---

# W36 R0 Evidence Report

This report explains the acceptance evidence for the [W36 R0 backlog](00-index.md), grouped by phase and case. It follows the Acceptance-Case Evidence Retention section of the [coverage pass contract](../../../.make-docs/system/contracts/coverage-pass-contract.md).

Status on 2026-12-08: no phase has started. Implementation is not approved. No case has run, so this report holds no result, no receipt, no digest of a candidate, and no review verdict. Each section below names only the planned cases and boundaries that its phase must record. A phase fills its section when it runs: what was run, on which candidate (tarball SHA-256 and commit), at which boundary, what it showed, what was blocked, and its limits. Case captures go in `evidence/a<number>/` only when needed.

Case IDs use design prefixes (`MD12-`, `MD7-`, `MD6-`, `MD4-`, `MD3-`, `MD5-`, `MD8-`) and `W36-I` for plan integration cases. Boundaries `EB1` to `EB9` are those of [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#execution-boundaries).

## P1 Shared MCP Key Lifecycle and Manual-Offer Gate

Planned: A1 to A6 in [P1](01-shared-mcp-key-lifecycle.md). Owned cases MD12-R1 to MD12-R6, MD12-R16, MD12-R19, MD12-R20, and the GitHub Copilot key-rule case (EB1; EB3 where named). Inventory results and the release notes input for the `update` state. No result yet.

## P2 Codex Semantic Ownership and Legacy Receipts

Planned: A7 to A13 in [P2](02-codex-semantic-ownership.md). Owned cases MD12-R7 to MD12-R15, MD12-R21 to MD12-R23, MD12-R25 to MD12-R31, MD12-R33 to MD12-R38 (EB1, EB3; MD12-R8 from the saved rewrite fixture, live Codex optional EB6). Parser checks and the receipt `schemaVersion` result of MD12-R31. No result yet.

## P3 Separate Checkout Wording and Shared Invocation

Planned: A14 to A16 and A105 to A109 in [P3](03-checkout-wording-and-invocation.md). Owned cases MD12-R17, MD12-R18, MD12-R24 (EB2); MD10-D1 to MD10-D11, MD10-S1 to MD10-S13, W36-I15 (EB1). No result yet.

## P4 Upgrade Compatibility Classifier and Recovery

Planned: A17 to A28 in [P4](04-upgrade-compatibility-classifier.md). Owned cases MD7-U1 to MD7-U42 and W36-I8, W36-I9, W36-I13 (EB1, EB2). The drift search against the branch head. MD7-U32 and MD7-U34 for their in-scope parts only; MD7-U32 (g) and (g2) are not W36 cases (MD-9). No result yet.

## P5 Release Guards

Implementation evidence, 2026-12-09: `node --test scripts/release-guards.test.mjs` — **24 passed, 0 failed**, including all 18 EB7 design cases, workflow wiring, and five correction-attempt-1 regression tests. The targeted command ran once for this correction. No live npm/GitHub lookups, workflows, publication, or repository version/digest changes. Tests create temporary git projects and separate nonempty HOME, MAKE_DOCS_HOME, CODEX_HOME, Claude/Copilot/XDG config homes and npm prefix; git subprocesses use the isolated environment. Lookup responses are injected stubs.

| Cases | Evidence and result |
| --- | --- |
| MD6-V1 to V4 (A29) | Ordinary digest report with zero lookups; manual off; manual matching and mismatching digest: pass. |
| MD6-V5, V10, V11, V18 (A31) | Ordinary version change refused; published release refused; branch/version mismatch refused; fork declaration receives same checks, label ignored, hostile version handled as data: pass. |
| MD6-V6, V7, V13, V17 (A30) | npm-published modification, GitHub-published deletion, required lookup failures, rename source immutability: pass; messages identify the published version and file. |
| MD6-V8, V9, V12, V15 (A31) | New candidate and draft-release candidate replacement accepted; other version digest refused; release declaration lookup failure refused even without digest changes: pass. |
| MD6-V14, V16 (A32) | Lower stable refused, higher stable and absent latest accepted, prerelease skips lookup and uses next; failed and unknown latest stop before staging: pass. |
| Workflow wiring | PR workflow read-only, branch and manual decision passed through environment, publish guard precedes npm stage: pass. |

G1/G2/G3 all built. Deterministic twins reviewed against updated RELEASING.md step 2 and repository AGENTS.md and matching CLAUDE.md; no shipped template changes. A33 remains pending independent cross-provider review by the coordinating agent; phase not closed. Human Experience Review remains owned by P14; next real release run remains outside phase closure. No CLI/MCP surface exists for this maintainer script, so no CLI/MCP parity claim is made.

Correction attempt 1 addressed all five review findings: version comparisons now read the merge-base package version (including the release >= check); checkout retains full history; CLAUDE.md matches the AGENTS.md release paragraph; the workflow passes a token that is sent only to api.github.com; declared releases force package proof; invalid release branches name the recovery action. Added passing cases for main advancing to 1.1.0 while an ordinary branch remains at 1.0.0, candidate comparison against that merge base, token scope, invalid branch guidance, and twin/workflow wiring. Independent cross-provider re-review remains pending.

Checkpoint: `make-docs project checkpoint` exited 0 and reported: "The docs/work/ files are the authority, because this checkout is not bound to the Store. The checkpoint synced nothing." No Store claim/report/close was attempted.

Independent cross-provider phase review (A33): Claude Opus 5.5, medium effort. Review 1 FAIL (merge-base version check; CLAUDE.md and AGENTS.md mismatch; plus three minor findings). Correction attempt 1 of 3 fixed all five. Re-review PASS with no findings; the reviewer re-ran `node --test scripts/release-guards.test.mjs`: 24 passed, 0 failed, and confirmed no change to the package version or `.github/release-candidates/`. The orchestrator closed P5 on 2026-12-09.

## P6 Store Schema 10 Migration and Evidence Event Core

Planned: A34 to A41 and A110 in [P6](06-store-schema-10-migration.md). The digest recipe fixtures (handoff H1) and the PRD clauses that carry or link them. Owned cases MD4-T7, MD4-T8, MD4-T10, MD4-T25, MD4-T26, MD3-C9, W36-I12 (f), and the runner cases (EB1). The MA-7 minimum version note. The MD-10 claim state and the Store-only conversion order. No result yet.

## P7 Typed Checkpoint, Findings, Aliases, and History

Planned: A42 to A48 in [P7](07-typed-checkpoint-and-history.md). Owned cases MD4-T1 to MD4-T6, MD4-T11 to MD4-T15, MD4-T17 to MD4-T21, MD4-T27, MD4-T33, MD4-T35 (EB1). No result yet.

## P8 Evidence Export and Import Admission

Planned: A49 to A55 in [P8](08-evidence-export-and-import.md). Owned cases MD4-T9, MD4-T22 to MD4-T24, MD4-T28 to MD4-T32, MD4-T34, MD4-T36 to MD4-T49 (EB1; MD4-T9 also EB2). The `PERF-008` execution packet, budget ledger, and result. No result yet.

## P9 Factory Patterns and Transfer

Planned: A56 to A60 in [P9](09-factory-patterns-and-transfer.md). Owned cases MD3-P1 to MD3-P12 (EB1; MD3-P2 at EB2). No result yet.

## P10 Model Routing, Observation, and Store Access Causes

Planned: A61 to A65 in [P10](10-model-routing-and-store-causes.md). Owned cases MD3-R1 to MD3-R9 and MD3-D1 to MD3-D4 (EB1; MD3-R9 also EB8). No result yet.

## P11 Correction Subjects, Final Escalation, and Launch Boundary

Planned: A66 to A72 in [P11](11-correction-subjects-and-launch-boundary.md). Owned cases MD3-C1 to MD3-C8, MD3-C10 to MD3-C14, MD3-L1 to MD3-L8, and W36-I5 to W36-I7 (EB1; W36-I6 and W36-I7 also EB8). No result yet.

## P12 Decision Scopes and Decision Log

Planned: A73 to A81 in [P12](12-decision-scopes-and-log.md). Owned cases MD5-A1 to MD5-A11, MD5-A13 to MD5-A32, W36-I1 to W36-I4, W36-I11, and W36-I12 (a) to (e) (EB1; MD5-A10 at EB8). No result yet.

## P13 Operating Modes

Planned: A82 to A87 in [P13](13-operating-modes.md). Owned cases MD8-M1 to MD8-M25 (EB8 with the CLI, without the CLI, and with a denied Store fixture). The router line decision. No result yet.

## P14 Track A Acceptance and Candidate Readiness

Planned: A88 to A96 and A119 in [P14](14-track-a-acceptance.md). Owned cases MD12-R32, MD7-U43, W36-I10. Final-boundary reruns at EB2, EB3, EB4, EB5 as P14 lists. The Track A Human Experience Review, the advisory Guided Progress Review result, and the readiness report with its optional experience handoff. No result yet.

## P15 Schema 10 Acceptance and Wave Close

Planned: A97 to A104 and A120 in [P15](15-schema-10-acceptance-and-wave-close.md). Owned cases MD4-T16, MD3-D5, MD5-A12, W36-I14. Final-boundary reruns at EB3, EB4, EB5, EB1 as P15 lists. The Tracks B to D Human Experience Review, the advisory Guided Progress Review result, and the readiness report with its optional experience handoff. No result yet.

## P16 Checkout Path Claim Release and Reclaim

Planned: A111 to A118 in [P16](16-checkout-path-claim-release.md). Owned cases MD10-K1 to MD10-K26 (EB1, EB8). The reader inventory at the branch head. No result yet.
