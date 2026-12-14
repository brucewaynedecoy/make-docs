---
title: "W37 R0 P4 — Store Connection Reuse and Worker Tuning"
kind: "plan"
status: "accepted"
coordinate: "W37 R0 P4"
source:
  type: "design"
  path: "docs/designs/2026-12-14-under-5-minute-ci-and-workflows.md"
---

# Phase 4: Store Connection Reuse and Worker Tuning

## Purpose

Reduce the underlying per-file I/O cost in `packages/cli/src/store/installation-state.ts` (approved by owner choice #3 on 2026-12-14) and benchmark worker/runner tuning so that total concurrent CI jobs per PR shrink from **~15–17 jobs down to ~9–10 jobs** (avoiding GitHub Free's 20-job / 5-macOS cap when two PRs run at once) while keeping 100% of durability, crash-recovery, and cross-platform guarantees intact.

## Performance Characterization Budget (`PERF-011`)

- Candidate: Store `installation-state.ts` SQLite connection reuse during an active `withInstallationOperation` (`characterize-now`, `characterization-baseline`).
- Canonical owner: W37 R0 plan / work backlog (`04` and `evidence.md`); linked from `docs/prd/03-open-questions-and-risk-register.md`.
- Finite budget declared here (cannot self-renew):
  - At most **2** characterization passes (baseline from P3 `workflow_dispatch` + post-7a `workflow_dispatch` on the exact same GitHub runner classes);
  - At most **3** materially distinct correction attempts (matching the owner's 3-attempt repair stop rule);
  - At most **2** review cycles;
  - At most **2 hours** elapsed investigation time, standard public-repo CI compute only, **$0** external spend;
  - Diminishing-return stop rule: stop and revert if Windows + Linux savings are under 10 seconds, or if any Store durability/recovery/contention test fails on any OS.

## Commit 7 (Change 7a): Reuse One Open SQLite Connection Per Active `withInstallationOperation`

### Scope

- `packages/cli/src/store/installation-state.ts`
- Targeted unit/regression tests under `packages/cli/tests/installation-state.test.ts` (verifying durability, crash-recovery, lock release, and error cleanup remain identical)

### Design Details & Invariants

Today, `preparePlannedFileChange()` opens and closes **5 separate SQLite connections** per installed file (`assertNoOtherPendingPathClaims`, `SELECT after_json`, `SELECT MAX(ordinal)`, `INSERT INTO installation_steps`, `UPDATE installation_steps SET applied=1`), even though `withInstallationOperation()` already holds the exclusive installation lock for that project root.

Optimization while preserving **every durability and safety invariant**:

1. Keep `PRAGMA synchronous = FULL`, `PRAGMA foreign_keys = ON`, and `PRAGMA busy_timeout` **100% unchanged**.
2. Keep `savePayload()` backup writes, `fsyncSync(fd)`, SHA verification, `assertInstallationLockActive()`, `assertGlobalAssetLockActive()`, `matches()` snapshot-drift checks, and every per-step `INSERT INTO installation_steps` / `UPDATE installation_steps SET applied=1` commit **100% unchanged** (each step commits immediately so crash recovery sees the exact same durable journal on disk at every point).
3. Inside an active `withInstallationOperation` context (`active.get(root)`):
   - Open **one** read-write SQLite connection (after holding the lock and Store access lease) and reuse it across `withInstallationDatabase()` calls targeting that same `root` + `storeRoot` during the operation, closing it unconditionally in `withInstallationOperation`'s `finally` block (including on error/throw/nested depth unwind!).
   - Track the monotonic next `ordinal` in memory on the active operation (seeded once from `SELECT COALESCE(MAX(ordinal),0)` on operation start) and maintain an in-operation `priorByPath` map (updated on each step insert) so `preparePlannedFileChange()` avoids 2 redundant read queries + 5 connection open/close/pragma cycles per file while writing the exact same rows to SQLite!
   - Keep `assertNoOtherPendingPathClaims()` checking the live DB via the reused connection (or once per distinct unverified path inside the operation while no external process can acquire the active checkout lock — verify exact multi-checkout path-claim semantics in `installation-state.test.ts` and `w22-r1-ownership.test.ts` first!).
   - Ensure nested read-only calls, fault-injection tests, or calls that explicitly close/reopen/delete the Store file during recovery tests still behave identically (verify every single test in `installation-state.test.ts`, `store.test.ts`, `p4-projection-lifecycle*.test.ts`, `w22-r0-p5-compatibility-bridge.test.ts`, `w22-r1-ownership.test.ts`, `w19-r3-lease-recovery.test.ts`, `w35-r0-p4-sync-race.test.ts`!).

### Verification & Expected Gain

- Run all Store, installation-state, recovery, ownership, projection, and smoke-pack tests locally + `tsc --noEmit` + `npm run build -w packages/cli`.
- Commit, push, dispatch `Platform safety`, and compare exact per-job & per-file durations on Windows, macOS, and Linux (`PERF-011` characterization).
- Expected win: significant drop in `p4-projection-lifecycle`, `install.test.ts`, `w22-r0-p8-router-reinstall`, `w36-r0-p4-installed-assets`, `smoke-pack.mjs`, and `w36-track-a-installed` on Windows and Linux — AND noticeably faster real `make-docs setup` for users!

## Commit 8 (Change 7b): Worker & Concurrency Tuning (Shrink Runner Footprint to ~9–10 Jobs)

### Scope

- `.github/workflows/platform-safety.yml`
- `.github/workflows/publish-npm.yml`
- `scripts/ci-shard-weights.json` (refresh measured weights from P3/P4 runs!)

### Design Details

1. Refresh `scripts/ci-shard-weights.json` using the real P4 `workflow_dispatch` per-file timings.
2. Benchmark raising Linux shard workers (`--maxWorkers=3` or `--maxWorkers=4` on 4-vCPU `ubuntu-latest`) via CLI flag in the workflow (leaving `packages/cli/vitest.config.ts` safe default `maxWorkers: 2` untouched for local developer machines!).
3. Using the real P4 Windows timings (post-7a), trim shard counts while keeping every job comfortably under ~3m 30s – 4m 00s:
   - Target Linux `full-suite`: **3–4 shards** (instead of 6) at `--maxWorkers=3` or `4`.
   - Target Windows `platform-contract`: **3–4 shards** (testing whether post-7a `maxWorkers=1` at 3–4 shards already finishes under 3m 30s, or testing `maxWorkers=2` / Defender temp-dir exclusion if needed — revert immediately if any flake occurs!).
   - Target macOS `platform-contract`: **1–2 shards** (if post-7a single-runner macOS drops under 3m 30s, 1 shard frees a macOS slot; otherwise keep 2 shards).
   - Goal total concurrent jobs per PR: **~9–11 jobs** (including at most 2–3 macOS jobs), allowing two simultaneous PRs to run concurrently under GitHub Free's 20-job / 5-macOS cap!
4. Sync the matching Linux shard count and `--maxWorkers` setting into `.github/workflows/publish-npm.yml`.

### Verification & Expected Gain

- Commit, push, dispatch `Platform safety` **twice** (2 consecutive clean green runs to verify zero flakiness under tuned workers).
- If any flake or timeout occurs, revert immediately, record the observation in `evidence.md`, and keep the stable P3/7a worker settings.
