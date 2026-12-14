---
title: "W36 R0 P7 typed checkpoints and history implementation"
kind: "history"
status: "complete"
date: "2026-12-09"
client: "T3 Code"
model: "gpt-6.1-sol"
coordinate: "W36 R0 P7"
---

# W36 R0 P7 typed checkpoints and history implementation

Implemented the shared typed evidence checkpoint operation and CLI adapter, reserved schemas, ordered child IDs, atomic rollback and receipt-first retries, event IDs on compatibility records, history paging, findings closeout checks, and transactional promotion/move aliases on P6 schema 10. Lifecycle checkpoints delegate to the same writer. Factory acceptance checks open findings and the shipped run-loop records one checkpoint per assignment round. Upstream work-store and factory references were copied byte for byte into the dogfood instance.

Evidence and limits are in [P7 evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p7-typed-checkpoint-findings-aliases-and-history). Independent cross-provider review and phase close remain orchestrator-owned; this record does not close P7. No commit, real Store access, schema change, version change, or release digest change occurred. Authenticated transport and the live factory resume boundary remain P15.

Correction attempt 1 restored integration compatibility after the independent review failed: scalar report notes, structured closeout refusal, lifecycle result shape and legacy migration, caller path spelling, operation inventories and help, three-way factory twin parity, and value-mapped refusal hints. The 71-file run returned 2,090 passed, 57 failed, 4 skipped. One corrected inventory pin and three timing cases passed direct rechecks; the remaining 53 failures each also fail on the base. Focused P7/registry checks passed 25 tests, and inventory/help rechecks passed 449 tests. The evidence report links the complete per-case comparison. Independent review and phase close are still pending.

Before re-review, P7 was restored over integrated head `b12d921860c83705b1a2dfbb92494b5e0ad45a1a`, retaining P9's patterns and the regression sweep. Combined counts and help include both phases, and legacy migration uses the shared integrated writer. The 71-file rerun returned 2,188 passed, 15 failed, 6 skipped; all 15 also fail on the new base. Forty of the previous 53 failures pass on both sides, including three explicitly mapped renamed tests. The evidence report links the new comparison. This refresh creates no ordinary commit and does not close P7.

The final pre-review pin refresh fast-forwarded to `70391dbde158f1803e15f0a09d241b33d4dbc93f` with P10 and P16. Conflicts preserve all integrated behavior, and final operation/help/profile pins include P7/P9/P10/P16 together. The requested fourteen files ran once with the 60-second test timeout: 834 passed, five later-phase catalog failures, no skips. Build and typecheck passed. No full suite or ordinary commit was made; independent re-review and phase close remain pending.

The orchestrator reported re-review PASS. Three small followups moved the findings check after write authorization, limited it to `done` under decision #24, and added the report/close authorization regression. The three requested files ran once: 36 passed, no failures or skips. No ordinary commit or real Store action was performed; the orchestrator retains the work-store close.
