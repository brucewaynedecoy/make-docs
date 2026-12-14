---
title: "W37 R0 P1 — Workflow Deduplication and Parallelism"
kind: "plan"
status: "accepted"
coordinate: "W37 R0 P1"
source:
  type: "design"
  path: "docs/designs/2026-12-14-under-5-minute-ci-and-workflows.md"
---

# Phase 1: Workflow Deduplication and Parallelism

## Purpose

Eliminate the two largest structural time wastes in `.github/workflows/platform-safety.yml` — the duplicate 34-file safety matrix inside `installed-package` (20–23m on Windows) and the serial gating of `installed-package` and `w36-track-a-installed` behind Stage 2 (20–23m wait) — in two separate, independently measured commits.

## Commit 1 (Change 1): Remove Duplicate 34-File Safety Matrix From `installed-package`

### Scope

- `.github/workflows/platform-safety.yml`
- `scripts/w22-p6-package-proof.mjs` (only if `compare` needs explicit source-matrix input or job-level verification; inspect `scripts/lib/w22-p6-package-proof.mjs` and `scripts/tests/w22-p6-package-proof.test.mjs` first)

### Design Details

1. Keep the exact 34-file safety matrix in `platform-contract` across all platforms.
2. Remove the duplicate `Run required source safety matrix` step from `installed-package`. Also remove `Prepare the CLI test package` (`npm run prepack`) from `installed-package` ONLY after verifying that neither `w22-p6-package-proof.mjs` nor `smoke-pack.mjs` nor `w36-track-a-installed.mjs` reads `packages/cli/dist` or `packages/cli/template` from the checkout (they test the downloaded `.p6-candidate/*.tgz` tarball). Keep `npm ci` if proof scripts import workspace/root dependencies (`yaml`, `@modelcontextprotocol/sdk`).
3. Keep `--source-matrix passed` honest:
   - In Commit 1, `installed-package` still has `needs: [changes, platform-contract, package-candidate]`, so `installed-package` runs only when `platform-contract` already succeeded on all three OSes.
   - In Commit 2, once `installed-package` runs in parallel with `platform-contract`, wire `compare-installed-package` (`needs: [platform-contract, full-suite, installed-package]`) to verify `needs.platform-contract.result == 'success'` and `needs.full-suite.result == 'success'` explicitly so `--source-matrix` cannot falsely pass if any OS safety matrix failed.

### Verification & Expected Gain

- Run `npm run test:smoke-harness` locally.
- Commit, push to `ci/under-5-min-workflows`, dispatch `Platform safety`, and record run URL and per-job times.
- Expected drop: **52m 25s → ~29–31m** (saves ~20–23m immediately on Windows).

## Commit 2 (Change 2): Decouple `build-candidate` From `full-suite` and Parallelize `installed-package` + `w36-track-a-installed`

### Scope

- `.github/workflows/platform-safety.yml`
- `scripts/w22-p6-package-proof.mjs` / `scripts/tests/w22-p6-package-proof.test.mjs` (if `compare` flag is updated to record verified source-matrix status cleanly)

### Design Details

1. Split `package-candidate` into two jobs:
   - `build-candidate` (`Build one installed-package candidate`, Linux, ~25s): checkout, `setup-node` (`cache: npm`), `npm ci`, `npm run prepack -w packages/cli`, `npm pack`, `w22-p6-package-proof.mjs candidate`, `scripts/release-guards.mjs` report/compare candidate digest, upload `w22-p6-package-candidate`. Outputs `tarball_name`.
   - `full-suite` (`Linux full test suite`, Linux): `needs: changes`, runs `npm ci`, `npm run prepack -w packages/cli`, `npm run test:smoke-harness`, `npm test -w packages/cli -- --testTimeout=120000`, `npm run validate:defaults`.
2. Change `installed-package` to `needs: [changes, build-candidate]` so Linux, macOS, and Windows installed-package proofs start at ~T+35s in parallel with `platform-contract` and `full-suite`.
3. Extract `Run W36 Track A installed boundaries` (`if: github.event_name == 'workflow_dispatch'`) out of `installed-package` into its own parallel matrix job `w36-track-a-installed` (`needs: [changes, build-candidate]`, `if: github.event_name == 'workflow_dispatch' && needs.changes.outputs.package == 'true'`, matrix `ubuntu-latest`, `macos-latest`, `windows-latest`), uploading `w36-track-a-evidence-${{ matrix.platform }}`.
4. Update `compare-installed-package` (`needs: [platform-contract, full-suite, installed-package]`) and `PR merge gate` (`needs: [changes, build-candidate, full-suite, platform-contract, installed-package, w36-track-a-installed, compare-installed-package]`) so:
   - `PR merge gate` keeps its exact job name (`PR merge gate`) and requires every job to succeed (allowing `w36-track-a-installed` to be `skipped` on `pull_request` events and requiring `success` on `workflow_dispatch`).
   - `compare-installed-package` verifies both `platform-contract` and `full-suite` passed alongside all three installed-package evidence files.

### Verification & Expected Gain

- Run `npm run test:smoke-harness` and `node --test scripts/release-guards.test.mjs` locally.
- Commit, push, dispatch `Platform safety`, and record run URL and per-job times.
- Expected drop: **~30m → ~21–23m** (critical path is now `max(windows platform-contract [~21m], Linux full-suite [~16–23m])`, while `installed-package` [~4m] and `w36-track-a-installed` [~5m] finish completely in the background!).
