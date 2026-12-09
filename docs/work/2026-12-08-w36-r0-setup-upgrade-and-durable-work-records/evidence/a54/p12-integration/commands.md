# P12 integration of P8

Authorized stash -u / merge --ff-only fix/upgrade-codex-factory-compatibility / stash pop fast-forwarded to 867b4e94. Resolved all seven pin conflicts keeping P12 additions and W36_R0_P12_TOOLS, with a separate W36_R0_P8_TOOLS set. The diff contains only P8 and its authorized P6/P7 corrections; no P12 source is reverted. Phase status now says implementation complete, review passed, close pending. No ordinary commit, worktree copy, or work claim/report/close.

Build and typecheck exit 0. With nonempty isolated HOME=<run>/home and MAKE_DOCS_HOME=<run>/store, from packages/cli:
vitest run tests/mcp-profile-discovery.test.ts tests/mcp-profiles.test.ts tests/name-catalog.test.ts tests/p3-operation-surfaces.test.ts tests/w33-r0-p5-leaf-help.test.ts tests/w35-r0-p2-reminder.test.ts tests/w35-r0-p7-unknown-write-option.test.ts tests/w36-evidence-transfer.test.ts tests/w36-decisions.test.ts --testTimeout=60000 --maxWorkers=2

Ran once: 846 passed, 74 failed, 5 files passed / 4 failed. The disk became full during execution: ENOSPC, disk I/O, database-or-disk-full, unable-to-open-database and resulting cleanup failures. One unrelated stale aggregate PRD52 row-count assertion still said 10 instead of the table's 15; it is now corrected as part of the combined name pins, but has no rerun claim. No repeat was made after the requested single run. Temporary fixture directories referenced by this run were removed after completion. Validation remains blocked by available disk space; this is not an all-green integrated acceptance claim.
