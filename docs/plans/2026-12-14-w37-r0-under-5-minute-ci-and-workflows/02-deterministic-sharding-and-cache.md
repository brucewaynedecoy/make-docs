---
title: "W37 R0 P2 — Deterministic Sharding and Proof Cache"
kind: "plan"
status: "accepted"
coordinate: "W37 R0 P2"
source:
  type: "design"
  path: "docs/designs/2026-12-14-under-5-minute-ci-and-workflows.md"
---

# Phase 2: Deterministic Sharding and Proof Cache

## Purpose

Break the two ~21–23 minute single-runner test bottlenecks (`full-suite` on Linux in both `Platform safety` and `Publish npm package`, and `platform-contract` on Windows/macOS) using deterministic duration-balanced sharding, consolidate redundant Linux contract + `tsc` runs (per owner choice #2), and eliminate the cold npm cache download inside installed-package proofs.

## Commit 3 (Change 3): Deterministic Shard Helper + Shard Linux `full-suite` (`platform-safety.yml` and `publish-npm.yml`)

### Scope

- `scripts/ci-shard.mjs` (new zero-dependency helper)
- `scripts/ci-shard-weights.json` (checked-in duration hints + canonical safety-matrix list)
- `scripts/tests/ci-shard.test.mjs` (new unit tests added to `npm run test:smoke-harness` or run in `full-suite`)
- `.github/workflows/platform-safety.yml`
- `.github/workflows/publish-npm.yml`

### Design Details

1. **`scripts/ci-shard.mjs`**:
   - Supports two suite modes:
     - `--suite full`: recursively discovers every `*.test.ts` file under `packages/cli/tests/` (so new tests are **always** automatically covered and never silently dropped).
     - `--suite platform-safety`: reads the canonical safety-matrix file list from `scripts/ci-shard-weights.json` (single source of truth for Windows/macOS contract runs; verifies every listed file exists on disk so typos or stale paths fail immediately!).
   - Accepts `--platform linux|macos|windows`, `--shard <1..N>`, `--total <N>`.
   - Assigns files to buckets `1..N` using deterministic Longest-Processing-Time-First (LPT) bin packing with per-platform duration hints from `scripts/ci-shard-weights.json` (unknown/new files get a conservative default weight, sorted alphabetically on ties).
   - Prints a concise stderr summary (`shard i/N: K files, est Xs`) and either outputs the exact file paths (`--print`) or invokes `npm test -w packages/cli -- ... <files>` directly so Windows/Linux/macOS shells never hit command-line quoting differences.
2. **`scripts/tests/ci-shard.test.mjs`**:
   - Proves that for both `full` and `platform-safety` across `N = 1, 2, 4, 6`:
     - Union of shards `1..N` equals the exact discovered/canonical file set (zero missing files, zero duplicates).
     - Every file in the canonical safety-matrix list exists under `packages/cli/tests/`.
     - Partitioning is deterministic and handles unknown new files cleanly.
3. **`platform-safety.yml` Linux `full-suite`**:
   - Run `full-suite` as a 6-shard Linux matrix (`shard: [1, 2, 3, 4, 5, 6]`, `fail-fast: false`), with shard 1 also running `tsc --noEmit`, `npm run test:smoke-harness`, `node --test scripts/tests/ci-shard.test.mjs`, and `npm run validate:defaults` (all fast: ~13s combined).
4. **`publish-npm.yml` sharded test phase**:
   - Split `Publish CLI to npm` into:
     - `verify-tag-and-version` (Linux, ~15s): verifies tag ancestry on `main`, tag/package/prerelease match, npm non-existence, and `latest`-non-regression guard.
     - `test-cli` (Linux, 6 balanced shards using `scripts/ci-shard.mjs --suite full`, `needs: verify-tag-and-version`): runs `prepack`, all 205 test files across 6 shards, plus `test:smoke-harness` and `validate:defaults` on shard 1.
     - `publish` (`Publish CLI to npm`, Linux, `needs: [verify-tag-and-version, test-cli]`, `permissions: { contents: read, id-token: write }`): installs verified npm 11.17.0, runs `prepack`, packs the tarball, matches `.github/release-candidates/v<version>.sha256`, re-checks `latest`-non-regression (`scripts/release-guards.mjs`), and stages with npm OIDC (`npm stage publish ... --provenance`). Preserves every single security/supply-chain property (no `cache: npm` on the OIDC staging job, pinned actions, immutable digest match).

### Verification & Expected Gain

- Run `node --test scripts/tests/ci-shard.test.mjs` and `npm run test:smoke-harness` locally.
- Commit, push, dispatch `Platform safety`, verify all 6 Linux shards complete in **~4m 25s** (floored by `w36-p11-factory.test.ts` until P3) and verify total passed tests across shards = full baseline (~5,216 tests).
- Expected drop for Linux full suite: **15–23m → ~4m 25s** (and `publish-npm.yml` projected **23m 45s → ~4m 45s**).

## Commit 4 (Change 4): Shard Windows & macOS `platform-contract` + Consolidate Ubuntu Contract & `tsc`

### Scope

- `.github/workflows/platform-safety.yml`
- `scripts/ci-shard-weights.json` (Windows and macOS per-file weights from Phase 1 logs)

### Design Details

1. Replace the 3-OS single-runner `platform-contract` matrix with balanced sharded entries:
   - `windows-latest`: **6 balanced shards** (`shard: 1..6`, `total: 6`, keeping `--no-file-parallelism --maxWorkers=1` for stability).
   - `macos-latest`: **2 balanced shards** (`shard: 1..2`, `total: 2`).
   - Per owner choice #2 (approved 2026-12-14), remove the redundant `ubuntu-latest` entries from `platform-contract` because Linux `full-suite` runs the exact same 34 files (plus all 171 other files) on `ubuntu-latest` in every PR and `workflow_dispatch`.
2. Remove redundant `tsc --noEmit` from Windows and macOS `platform-contract` jobs (it runs once on Linux in `full-suite` shard 1, saving 14–20s per Windows/macOS shard).
3. Ensure `compare-installed-package` and `PR merge gate` still require `full-suite` (covering Linux) AND `platform-contract` (covering Windows + macOS) AND `installed-package` (all 3 OSes).

### Verification & Expected Gain

- Commit, push, dispatch `Platform safety`, verify all 6 Windows shards and 2 macOS shards pass and their test counts sum to the exact 34-file safety matrix total.
- Expected drop: `Platform safety` total wall-clock drops from **~21m → ~4m 40s – 5m 15s** (now bounded by single-file floors `w36-p11-factory.test.ts` 4m 00s on Linux, `p4-projection-lifecycle.test.ts` 3m 18s on Windows, and `w36-track-a-installed` ~4m 30s on Windows!).

## Commit 5 (Change 5): Reuse Warmed npm Cache in Installed-Package Proof & W36 Installed Helper

### Scope

- `scripts/w22-p6-package-proof.mjs`
- `scripts/tests/w22-p6-package-proof.test.mjs`
- `scripts/lib/w36-acceptance.mjs` (inspect how `install()` invokes `npm install` on Windows and whether it also uses a cold temp cache — remember `w36-track-a-installed` took **4m 29s** on Windows in `v2.2.0` run [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299)!)
- `.github/workflows/platform-safety.yml` (pass `npm_config_cache` / warmed cache path only if not automatically inherited)

### Design Details

1. In `scripts/w22-p6-package-proof.mjs`, allow `verify` to reuse an existing runner npm cache directory (e.g., via `--npm-cache <dir>` or `process.env.npm_config_cache`, falling back to `<installRoot>/.npm-cache` when unset) while keeping `--prefix <installRoot>` completely isolated and `--ignore-scripts --no-audit --no-fund` unchanged.
2. Inspect `scripts/lib/w36-acceptance.mjs` for the same cold-cache pattern when installing both `candidate` and `published210` (`@brucewaynedecoy/make-docs@2.1.0`) — on Windows, two cold 104-package installs cost ~60–80s alone! Reusing the warmed runner cache (with `--prefer-offline` or normal cache lookup, keeping isolated prefixes) cuts both `installed-package` and `w36-track-a-installed` significantly without changing any assertion.
3. Add/update unit test in `scripts/tests/w22-p6-package-proof.test.mjs` verifying isolated prefix + cache-path selection.

### Verification & Expected Gain

- Run `npm run test:smoke-harness` locally.
- Commit, push, dispatch `Platform safety`, and record run URL and before/after Windows `installed-package` and `w36-track-a-installed` times.
- Expected win: **~25–35s** on Windows `installed-package` (3m 06s → ~2m 30s) and **~45–90s** on Windows `w36-track-a-installed` (4m 29s → ~3m 00s–3m 30s).
