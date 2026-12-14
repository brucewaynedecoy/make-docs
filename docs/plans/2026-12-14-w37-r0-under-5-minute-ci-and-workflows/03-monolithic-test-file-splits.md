---
title: "W37 R0 P3 — Monolithic Test File Splits"
kind: "plan"
status: "accepted"
coordinate: "W37 R0 P3"
source:
  type: "design"
  path: "docs/designs/2026-12-14-under-5-minute-ci-and-workflows.md"
---

# Phase 3: Monolithic Test File Splits

## Purpose

Remove the 2.5–4.0 minute single-file wall-clock floors in both the Linux 205-file suite and the Windows/macOS 34-file safety matrix so sharded jobs finish in **~2m 30s – 3m 30s** with a solid margin under 5 minutes — without deleting, skipping, or weakening a single test or assertion.

## Commit 6 (Change 6): Split the Slowest Monolithic Test Files

### Target Files (Measured in Phase 1 Logs)

| Current file | Measured worst-OS duration | Suite(s) | Split strategy |
| --- | --- | --- | --- |
| `packages/cli/tests/w36-p11-factory.test.ts` | **238.2s (4m 00s)** on Linux (58 tests) | Linux `full-suite` | Extract shared fixture helpers into a non-test helper module (`w36-p11-factory-fixture.ts`) and split into 2–3 balanced `.test.ts` files (e.g., CLI surface vs. MCP surface / correction rounds vs. escalation & transfer) |
| `packages/cli/tests/p4-projection-lifecycle.test.ts` | **197.9s (3m 18s)** on Windows (23 tests) | Safety matrix (Win/macOS) + Linux `full-suite` | Extract shared fixture helpers and split into 2–3 balanced `.test.ts` files; add all split files to the canonical safety-matrix list in `scripts/ci-shard-weights.json` |
| `packages/cli/tests/w22-r0-p8-router-reinstall.test.ts` | **151.5s (2m 32s)** on Linux (14 tests) | Linux `full-suite` | Split into 2 balanced `.test.ts` files sharing one fixture helper |
| `packages/cli/tests/w35-r0-p5-hook-wait-limit.test.ts` | **148.7s (2m 29s)** on macOS, **140.1s (2m 20s)** on Windows (21 tests) | Safety matrix (Win/macOS) + Linux `full-suite` | Split into 2 balanced `.test.ts` files (each keeping real-timer wait-limit assertions intact); add both to the canonical safety-matrix list in `scripts/ci-shard-weights.json` |
| `packages/cli/tests/w35-r0-p5-hook-background.test.ts` | **147.2s (2m 27s)** on Windows, **78.7s** on macOS (20 tests) | Safety matrix (Win/macOS) + Linux `full-suite` | Split into 2 balanced `.test.ts` files; add both to the canonical safety-matrix list in `scripts/ci-shard-weights.json` |
| `packages/cli/tests/w36-r0-p4-installed-assets.test.ts` | **133.8s (2m 14s)** on Linux (48 tests) | Linux `full-suite` | Split into 2 balanced `.test.ts` files sharing one fixture helper |

*(If post-P2 live `workflow_dispatch` logs reveal any other file exceeding ~110s on any OS, split it using the same mechanical rule; do not split files that save under 10s.)*

### Guardrails for Splitting

1. **Exact test-count conservation**: Before and after each split, verify the sum of `Tests` across the replacement files equals the exact original test count (`0` dropped, `0` skipped, `0` assertions weakened or relaxed).
2. **Safety-matrix parity**: Every split file derived from a safety-matrix test MUST be registered in `scripts/ci-shard-weights.json` so Windows and macOS continue executing 100% of those tests.
3. **No shared mutable state**: Helper modules (not named `*.test.ts`) hold only pure fixture builders; each `.test.ts` file remains independently runnable in any order and any shard.
4. **Update shard weights**: Update `scripts/ci-shard-weights.json` with split weights and run `node --test scripts/tests/ci-shard.test.mjs`.

### Verification & Expected Gain

- Run the newly split test files locally via `npx vitest run <split files>` and verify exact test counts match the original files.
- Run `npm exec -- tsc --noEmit -p packages/cli/tsconfig.json` and `node --test scripts/tests/ci-shard.test.mjs`.
- Commit, push, dispatch `Platform safety`, and record before/after shard durations and total test counts across all OSes.
- Expected drop: Linux `full-suite` **~4m 25s → ~2m 45s – 3m 15s**; Windows `platform-contract` **~4m 11s → ~2m 45s – 3m 15s**; macOS `platform-contract` **~3m 20s → ~2m 15s – 2m 45s**; total `Platform safety` wall-clock drops firmly **under 4 minutes** (comfortably under the 5-minute ceiling!).
