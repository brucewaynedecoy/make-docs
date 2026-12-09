---
date: "2026-12-09"
coordinate: "W36 R0 P2"
status: "complete"
summary: "Implemented semantic Codex ownership and legacy receipts; passed the cross-provider phase review; receipt schema stays 2 because published 2.1.1 never overwrites."
---
# Codex Semantic Ownership Implementation

## Changes

Completed P2 implementation tasks T1–T14: pinned TOML validation, bounded source spans, separate receipt identity/integrity/permission, exact owned-field edits and removal, legacy reconstruction and migration, per-harness CLI/MCP/interactive replacement, diagnostics, and the writable-parent manual-offer fix. Captured a real Codex 0.172 rewrite. Published 2.1.1 never overwrote a semantic-receipt entry, including the changed-launch probe; kept receipt schema 2 under decision 12 and recorded its unchanged wording gap. Targeted tests and typecheck passed apart from the seven known name-catalog failures. The orchestrator subsequently reported independent review PASS with no blockers. Updated the semantic-receipt CLI loop and R31 receipt/config immutability assertions, recorded the false verified report from 2.1.1, and moved the uncommitted work onto Track A at decision 16. P2 invocation rendering delegates to P3’s shared helper. The requested five-file run passed 225 tests and failed three CLI checks; the corrected semantic fixture and properly isolated skill fixture then passed their two focused checks. The remaining unrelated skill-reconfigure failure retains its explicit 15-second timeout. Build and typecheck passed. No commit, work claim/report/close, or phase close ran. Automated testing remains required; the other three testing decisions remain not-needed-now. Human Experience Review remains in P14.

## Documentation

### Project

| Path | Description |
| --- | --- |
| [P2](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/02-codex-semantic-ownership.md) | Completed implementation task accounting; phase stays open for review. |
| [Evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p2-codex-semantic-ownership-and-legacy-receipts) | Parser sources, input inventory, per-case boundaries, tests, and receipt decision. |
| [Evidence packet](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a7/p2-implementation-evidence.json) | Portable candidate hashes, fixture identity, and verification summary. |
| [Harness reference](../../system/references/harness-capability-matrix.md) | Upstream-first prohibition on duplicate Make Docs tables. |
| [Preflight guidance](../../../.agents/skills/preflight/references/store.md) | Matching installed agentic boundary. |

### Maintainer

None this session.

### User

None this session.
