---
title: "Upgrade compatibility classifier and repair"
kind: "history"
status: "complete"
date: "2026-12-09"
client: "T3 Code"
model: "GPT-6"
coordinate: "W36 R0 P4"
---

# Upgrade compatibility classifier and repair

## Changes

Implemented installed-baseline integrity before package freshness, shared ownership classification and diagnostics, the four scoped guards, structured refusals and recovery commands, per-path ownership choices, explicit adoption with exports, carried records, coherent planned-ledger validation, read-only recovery admission, resource selection, nested-checkout diagnostics, and conservative provenance reading. Updated the agentic twin upstream first and copied it into the installed instance.

The implementation moved to Track A base `5f17c7d4` after the initial branch incorrectly included P6. No schema-10 code or table access was added. Actual published v2.1.0 and v2.1.1 packages reproduce the original router-evidence bug. The candidate uses the unchanged schema-9 Store and completes the refusal/recovery/retry proof.

Final replacement candidate SHA-256: `01000f0b677b8bbc1218c44f8de1087a9176b99226afb74bd72e94f4dbd76e4f`. Its 49 owned cases and 22 packed scenarios pass. Final full CLI suite: 4,671 passed, 13 failed, 14 skipped; all 13 failures reproduce on Track A base `5f17c7d4`, with zero new failing tests. Seven prior-sweep regression rechecks pass. Typecheck, upstream/dogfood equality, diff checks, and isolated content-path validation (1,194 checked; zero findings or I/O errors) pass. The isolated checkpoint exits 0 and syncs nothing because no Store is configured.

No complete independent record-repair evidence class was established; no record-repair command is offered. Source versions remain unknown unless the accepted existing-field reading rule proves them. MD-9 post-admission cleanup/replay guarantees, EB3/EB5 and Human Experience Review remain outside this implementation boundary. The phase owner retains cross-provider review and phase close. No commit or work claim/report/close was run.

Automated testing remains required; performance, guided progress, and unassisted goal testing remain not-needed-now. No deferred obligation identifier was added.

## Documentation

### Project

| Path | Description |
| --- | --- |
| [P4](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/04-upgrade-compatibility-classifier.md) | Task state and closeout boundaries. |
| [Evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p4-upgrade-compatibility-classifier-and-recovery) | Classifier, recovery, case matrix, package identity and validation. |
| [Packed proof](../../../docs/assets/project/2026-12-09-w36-r0-p4-upgrade-proof/packed-proof.json) | Relative-path snapshots and Store table hashes. |
| [Agent router](../../../AGENTS.md) and [Claude router](../../../CLAUDE.md) | Installed managed-block guidance copied from upstream. |
| [Lifecycle reference](../../system/references/lifecycle.md) | Upstream/dogfood out-of-date-instruction guidance. |

### Maintainer

None this session.

### User

None this session.
