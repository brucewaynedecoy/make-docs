---
title: "W36 R0 P8 Evidence Transfer Implementation"
kind: "history"
status: "active"
date: "2026-12-09"
client: "T3 Code"
model: "gpt-6.1-sol"
coordinate: "W36 R0 P8"
repo: "make-docs"
summary: "Built evidence export and whole-file import admission; characterized paging growth and routed revise to P7. Independent review remains open."
---

# W36 R0 P8 Evidence Transfer Implementation

Implemented canonical project evidence export, whole-file strict admission, exact-copy conflicts, checkpoint closure, alias/finding checks, source-order merge, atomic insertion and projection rebuild, history-only summary and re-record commands, and the shared CLI/MCP surfaces. Decision #25 corrected the unshipped P6 source_seq constraint to preserve the original origin on import. No additional schema step or release version change.

Correctness and bounded rechecks passed; three later-phase catalog failures reproduce on base. PERF-008 retained both passes and 1,080 samples and records `revise` for growing page reads. Its runner timed out after all samples completed; that failure is retained. The original two-pass budget was spent. Decision #27 then authorized a P7 SQL-paging correction and one new characterization invocation; P7 stays closed and T13 is removed. Independent cross-provider review and phase close remain orchestrator-owned.

## Documentation

### Project

- [Phase](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-evidence-export-and-import.md)
- [Evidence and limits](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p8-evidence-export-and-import-admission)
- P6 decision #25 and P7 performance follow-up are recorded in the backlog.

### Maintainer

Tests, seeded workload, packet and raw distributions accompany the implementation. No real Store was accessed.

### User

The work-store reference explains transfer, integrity refusals and history-only values. Upstream and installed bytes match. Human experience and authenticated transport acceptance remain P15.


## Correction attempt 1

The independent code review passed with six minor findings; its tests were blocked by disk exhaustion. All six are corrected, with 927 targeted tests passing, three known base catalog failures and one external-fixture skip. The authorized characterization rerun passed in 56.82 seconds with 1,080 retained samples. Its outcome remains revise conservatively for residual growth, despite bounded SQL page reads. The remedy departs from index/page-size changes by correcting the read path, under decision #27. No further experiment, open P7 task, commit or phase-close claim is introduced. Current details and packet live in the P8 evidence section.


## Second review and integrated head

The orchestrator reported re-review PASS. Fixed repoRoot-relative files and added a real MCP-adapter fixture with normal isolated generic-client setup/adoption. Decision #29 retains PERF-008 revise and assigns current-view/open-finding and history-total growth to risk R-053; no P6/P7 change is needed. The authorized fast-forward to integrated P4 head 0aefa326 restored the P8 stash without conflicts. Build/typecheck pass; the requested test run and focused MCP fixture recheck are recorded in the P8 evidence section. No performance rerun, ordinary commit or phase-close claim.
