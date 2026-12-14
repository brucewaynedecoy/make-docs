---
title: "W36 R0 P3 Checkout Wording and Diagnostics"
kind: "history"
status: "complete"
date: "2026-12-09"
client: "T3 Code"
model: "gpt-6.1-sol"
coordinate: "W36 R0 P3"
repo: "make-docs"
summary: "Implemented checkout wording, foreign-claim diagnostics and machine Store scope; integrated P1 and proved reuse through installed/npx candidates. Passed the cross-provider review after three corrections and one final attempt; MD10-D10 ran at EB8; Windows and Linux S13 go to the P14 platform matrix."
---

# W36 R0 P3 Checkout Wording and Diagnostics

## Changes

Implemented the [P3 scope](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-checkout-wording-and-invocation.md), including shared invocation text, truthful registered/unregistered setup wording, foreign path-claim reporting, containment next actions, machine Store admission, and upstream/dogfood guidance. Corrected the six phase-review findings. Fast-forwarded P1 at `86834416` without adding its changes to the P3 diff; registration now says machine setup is reused only when P1's read-only planner reports every selected harness current. Packed installed/npx proofs passed R17/R18/R24, including native bytes/timestamps and MCP stdio machine-state reads. Latest affected testing: 61 passed, one fixture error, then that corrected fixture passed alone; all 62 selected cases have passing results. Build/typecheck passed. D10 EB8 and final independent review/close remain with the orchestrator; unavailable EB4 platforms remain documented. No phase close, commit or work claim/report/close was performed. Automated testing remains required; performance, guided progress and unassisted goal testing remain not-needed-now. Human Experience Review remains P14.

## Documentation

### Project

| Path | Description |
| --- | --- |
| [P3](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/03-checkout-wording-and-invocation.md) | Task state, remaining boundaries and closeout notes. |
| [Evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p3-separate-checkout-wording-and-shared-invocation) | Case results, review correction and P1-integrated candidate identity. |

### Maintainer

| Path | Description |
| --- | --- |
| [Lifecycle reference](../../system/references/lifecycle.md#foreign-checkout-path-claims) | Upstream/dogfood agent guidance for foreign claims and the CLI-absent boundary. |

### User

None this session.
