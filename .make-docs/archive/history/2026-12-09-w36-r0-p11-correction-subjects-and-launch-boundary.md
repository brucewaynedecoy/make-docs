---
title: "Correction subjects, final escalation and launch boundary"
kind: "history"
status: "completed"
date: "2026-12-09"
coordinate: "W36 R0 P11"
---

# Correction subjects, final escalation and launch boundary

## Changes

Implemented per-issue correction subjects, alias-preserved identity, joined counts and events, named once resets, exact local final permission, the grant/owner-answer composite write, and receipt-safe launch reservation and recovery. Proven no-start releases a final use and allowance together; unknown or started work remains consumed. A joined release preserves another consumed final use. No schema, version, release digest or commit change occurred.

## Documentation

Updated the factory contract and run-loop, message and working-rule twins upstream and copied them byte for byte downstream. Updated the phase tasks and [P11 evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p11-correction-subjects-final-escalation-and-launch-boundary). Guided Progress, Unassisted Goal and Performance Testing remain not-needed-now; Human Experience Review remains in P15.

## Verification and remaining work

The full selected run before the joined-release correction passed 565 tests; the stronger two-assignment race passed on both surfaces, and six joined/release cases passed after the final edge correction. All 47 current phase tests are covered across those runs, including built CLI and authenticated MCP stdio transport. The earlier factory regression run passed all 45 existing factory tests. Seven broader catalog/concurrency failures were reproduced on the starting commit; the two other surface failures cleared on the fresh candidate. Build, typecheck, byte parity, path validation and the isolated files-authority checkpoint are recorded in the evidence. Tests never used the real Store.

Implementation and EB1 proof are complete. EB8 W36-I6/I7, independent cross-provider review and phase close remain orchestrator-owned. No work lifecycle command or phase close was performed. This is not a standalone release unit.

## Passing-review followup

Applied decision 34: reserved final cancellation/failure is a proven no-start release before the final assignment status is saved. A merged subject reaching its stored plan limit now appears as limit-reached in the reset list. Updated twins upstream and byte-copied downstream. Fast-forwarded to integrated head 2553483c, preserving P8's import boundary and P13's mode guidance through stash conflicts. The backup stash is retained; no ordinary commit was made.

The once-only integrated selection returned 1,031 passed and three reported failures; all 98 P11/factory tests passed. Build and typecheck pass. The remaining failures are the two known checkout-dependent surface checks and the base-flaky decision concurrency check. Prepared isolated I6/I7 EB8 Stores, owner requests, candidate-prefix environments, reset scripts and report checkers outside the repository; initial-state/reset/CLI checks pass, and no agent was run. The P11 evidence records the fixture contract and candidate digest. EB8 and phase close remain orchestrator-owned.

## Decision 36 followup

The orchestrator reports W36-I7 PASS; I6 needs a rerun because its grant-only save reused the refused combined ID. The operation now rolls back the refused combined write to a savepoint and saves the authorized grant under a distinct minted ID, with no receipt under the refused ID. Retries replay the fallback; changed payloads and grant-only reuse of the refused ID refuse. Updated upstream twins and byte copies, refreshed the isolated candidate, and reset only I6 with all initial checks passing. No agent, commit or work lifecycle command ran in this followup.

Verification: the once-only P11 run passed 51 tests and reported two new assertion-field mistakes; after correcting the assertion, both W36-I6 transport cases pass. All 53 P11 cases are covered across those runs. Build/typecheck, four twin pairs, 1,264-file paths validation and the isolated files-authority checkpoint pass. See the decision 36 evidence for the exact run counts.

## I6 rerun and quick-item correction

The three fallback checks were checker false negatives: operation-null help/read output was counted as extra refusals. The actual combined save had one scope-target-mismatch capture and a distinct fallback receipt, with no original-ID receipt. Corrected the observer/checker and verified trace deletion on an isolated reset fixture; preserved the completed I6 run. Independently reproduced and fixed numeric/store-ID quick-item finding resolution in the shared checkpoint path. The phase change history records this P7/P11 correction. Full P11 run: 54 passed, one new MCP helper failure; after correcting its extra factory argument, both new CLI/MCP cases pass. All 55 cases covered; build, typecheck and paths pass. No schema, commit or work lifecycle commands.

## Phase close

On 2026-12-13 the phase was integrated (`7932d112`) and closed after partner review rounds 3 and 4 fixed correction-link transfer, launch permission rechecks and the older factory tests (decision #39), with a full `packages/cli` run at zero failures.
