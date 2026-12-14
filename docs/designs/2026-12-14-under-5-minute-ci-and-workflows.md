---
title: "Under-5-Minute CI and Workflows"
kind: "design"
status: "accepted"
follow_on:
  route: "change-plan"
  next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md"
  why: "PRD 10 owns packaging validation and release checks, PRD 09 owns maintainer operations, and PRD 38 owns Store installation state. This design accelerates existing maintainer CI workflows and test/Store execution inside those owners without introducing a new product subject."
  coordinate_handoff: "W37 R0 (new Wave via the outcome test: no prior Wave promised an under-5-minute wall-clock runtime across Platform safety and Publish npm package; W36 R0 is the highest existing Wave). Planner must confirm W37 R0 against docs/plans/ and docs/work/ before writing."
---

# Under-5-Minute CI and Workflows

## Purpose

Define the architecture to bring Make Docs GitHub Actions workflows — specifically `Platform safety` (`.github/workflows/platform-safety.yml`) and `Publish npm package` (`.github/workflows/publish-npm.yml`) — from **41–52 minutes** down to **under 5 minutes** wall-clock while keeping 100% of cross-platform proof on Windows, Linux, and macOS.

This work is **maintainer-only** for CI workflows and test execution, with one optional core-Store optimization (`packages/cli/src/store/installation-state.ts`) that preserves all durability and crash-recovery guarantees while reducing file-installation I/O overhead in both CI and real CLI installs.

## Context

### Post-W36 (`v2.2.0`) Measured Baseline

Phase 1 collected the last 30 completed runs of every active workflow in `brucewaynedecoy/make-docs` (111 runs total, public GitHub repository, `main` at `8f3f8efe` / `v2.2.0`):

| Workflow | File / Source | Current wall-clock | Bottleneck / Critical Path |
| --- | --- | --- | --- |
| **Platform safety (PR, package changes)** | `.github/workflows/platform-safety.yml` | **41m 26s median** (**46m 50s** latest full PR [48673842043](https://github.com/brucewaynedecoy/make-docs/actions/runs/48673842043); **13s** docs-only PR [48680673779](https://github.com/brucewaynedecoy/make-docs/actions/runs/48680673779)) | Serial 2-stage Windows & Linux chain |
| **Platform safety (`workflow_dispatch`, post-W36)** | `.github/workflows/platform-safety.yml` | **47m 45s median** (**44m 45s** ref [49081549609](https://github.com/brucewaynedecoy/make-docs/actions/runs/49081549609); **52m 25s** `v2.2.0` [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299)) | Stage 2 Windows/Linux (`20–23m`) → Stage 3 Windows (`23–31m`) |
| **Publish npm package** | `.github/workflows/publish-npm.yml` | **15m 05s** (`v2.1.1` [47983644718](https://github.com/brucewaynedecoy/make-docs/actions/runs/47983644718)); **23m 45s** (`v2.2.0` [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398)) | Single Linux job running all 205 test files (`maxWorkers: 2`) |
| **CodeQL** | GitHub default | **2m 06s median** | Already under 5 minutes |
| **Dependabot Updates** | GitHub managed | **1m 00s median** | Already under 5 minutes |
| **Documentation prose** | `.github/workflows/vale.yml` | **12s median** | Already under 5 minutes |

### Root Causes Proved by Logs and Source

1. **Exact duplicate 34-file safety matrix**: Both `platform-contract` and `installed-package` execute the exact same 34 test files on `ubuntu-latest`, `macos-latest`, and `windows-latest`. In `v2.2.0` run [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299), Windows ran those 34 files for **20m 02s** in `platform-contract` and then ran the exact same 34 files again for **22m 40s** in `installed-package`. `scripts/w22-p6-package-proof.mjs verify` does not consume test output from `installed-package`; it only records the boolean `--source-matrix passed` flag. Meanwhile `Build one installed-package candidate` runs all **205 test files / 5,216 tests** on Linux, which already includes the same 34 files (so Linux runs them three times).
2. **Serial Stage 2 → Stage 3 gating**: `installed-package` waits on `needs: [changes, platform-contract, package-candidate]` (**20–23 minutes**), even though building and packing the `.tgz` tarball takes only **~25 seconds**. On `workflow_dispatch`, `Run W36 Track A installed boundaries` (**2m 13s median**, **4m 29s** on `v2.2.0` [49225172299]) also runs serially after `Run installed-package proof` (**3m 06s** on Windows) on the same runner.
3. **Unsharded test jobs and skewed single-file floors**:
   - The full Linux suite grew to **205 files / 5,216 tests** (`sum = 2,608s`, wall **22m 39s** on [49203055256](https://github.com/brucewaynedecoy/make-docs/actions/runs/49203055256) at `maxWorkers: 2`). Top 10 files account for **42.3%** of total CPU time; `packages/cli/tests/w36-p11-factory.test.ts` alone takes **238.2s (4m 00s)**.
   - Windows `platform-contract` runs 34 files serially (`--no-file-parallelism --maxWorkers=1`, added in commit `a3878dd9` to stop disk contention timeouts), taking **20m 37s median** (`sum = 1,235s` in [49081549609](https://github.com/brucewaynedecoy/make-docs/actions/runs/49081549609); `packages/cli/tests/p4-projection-lifecycle.test.ts` alone takes **197.9s / 3m 18s**).
   - Naive alphabetical `vitest --shard` is severely imbalanced on both suites (e.g., 6 alphabetical Windows shards take **9m 27s** vs **4m 11s** duration-balanced, because the 19 `w35-*` files cluster together).
4. **Cold npm cache during installed-package proof**: `scripts/w22-p6-package-proof.mjs` passes `--cache <installRoot>/.npm-cache` (an empty temp directory) to `npm install <tarball>`, costing **39s on Windows** (vs **4s** for cached `npm ci`).
5. **SQLite open/close and `fsyncSync` churn in `installation-state.ts`**: `preparePlannedFileChange()` in `packages/cli/src/store/installation-state.ts` opens and closes **5 separate SQLite connections** (3 in write mode with `PRAGMA synchronous = FULL`) plus writes and `fsyncSync()`s a backup payload **for every single file** in `applyInstallPlan` (~60–80 files per install). This drives the heaviest non-timer test files across both Linux (`w22-r0-p8-router-reinstall.test.ts` 152s, `w36-r0-p4-installed-assets.test.ts` 134s, `install.test.ts` 129s) and Windows (`p4-projection-lifecycle.test.ts` 198s / **8.1x** Linux, `smoke-pack.mjs` 130s / **5.4x** Linux).
6. **External platform bounds**: This is a public GitHub repo (**$0** runner cost on standard runners), with GitHub Free concurrency limits of **20 concurrent jobs total (max 5 macOS)**. Queue times are 2–3s median across all OSes, except rare GitHub-side macOS runner pool spikes (5 jobs cancelled at 15m 01s on 2026-12-10).

### Non-Negotiable Guardrails

- Keep every check that runs on Windows, Linux, and macOS. Make them faster; do not delete them.
- Moving any check out of the PR lane requires explicit owner approval.
- Never weaken a test or safety assertion to save time.
- Never change `packages/cli/package.json` version or any file under `.github/release-candidates/`.
- Preserve release-digest, release-guard, OIDC staging, `latest`-non-regression, and branch-protection behavior described in [RELEASING.md](../../RELEASING.md).
- Make one change per commit, measure each change via `workflow_dispatch`, and revert if any platform check fails or weakens.
- Do not chase changes that save under 10 seconds.

## Human Experience Intent

Impact: `indirect`

Affected humans: `maintainer` Persona — people who author, review, verify, and release Make Docs changes via pull requests, manual workflow dispatches, and GitHub Releases. Indirectly, `user` Persona — people who run `make-docs setup` and `make-docs setup skills` if the Store installation connection-reuse optimization is included.

Human goal or effect: Get trustworthy three-platform CI verification and npm release staging back in under 5 minutes instead of waiting 45–52 minutes, without losing confidence that Windows, Linux, and macOS work identically or changing how pull requests and releases are reviewed.

Experience promises:

- A maintainer opening or updating a package-change pull request sees complete three-platform test and installed-package proof finish in **under 5 minutes** under normal GitHub runner availability, with the same `PR merge gate` status check and zero manual workarounds.
- A maintainer running a manual `workflow_dispatch` (including W36 Track A installed boundaries and optional release-digest verification) or publishing a GitHub Release sees the run complete in **under 5 minutes** under normal runner availability while preserving every release guard and OIDC approval handoff in [RELEASING.md](../../RELEASING.md).
- Every failed platform contract, unit test, installed-package proof, or release guard remains clearly named by platform and shard in GitHub Actions logs so a maintainer can pinpoint and rerun or fix failures without guessing which shard ran which tests.
- When two pull requests run concurrently or GitHub's macOS pool queues, the workflow degrades cleanly by queueing rather than producing false timeout failures.

Complexity kept out of the human path:

- Maintainers do not manually pick test shards, maintain per-OS test subsets by hand when adding normal tests, or trigger separate workflows for PR validation vs. three-platform coverage.
- Normal `make-docs` user commands, Store durability guarantees, and release steps in [RELEASING.md](../../RELEASING.md) remain unchanged.

Evidence required:

- Before-and-after GitHub Actions `workflow_dispatch` run links and per-job/per-step wall-clock tables for every implemented commit, proving monotonic progress from the post-W36 baseline ([49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299), **52m 25s**) to under 5 minutes.
- Proof that every test file (all 205 files on Linux, all 34 safety-matrix files on Windows and macOS, installed-package proof on all 3 OSes, W36 Track A on `workflow_dispatch`, and release guards) executes and passes with zero dropped or weakened assertions.
- If the `installation-state.ts` optimization is included, full Store durability, crash-recovery, and cross-platform installation-state test passes plus before/after CI wall-clock proof.

## Performance Evidence Candidates

Per `make-docs://system/contract/performance-evidence-governance.md`, this table inventories performance candidates at the design stage without creating live profiles yet. Target classes, canonical owners, finite evidence budgets, and append-only `PERF-###` IDs (starting from `PERF-009`, since `PERF-001` through `PERF-008` already exist) will be formalized in the W37 R0 plan.

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| `Platform safety` end-to-end wall-clock (PR and `workflow_dispatch` across Linux, macOS, Windows) | `create` | `required-now` | Maintainer CI feedback finishes in under 5 minutes without losing 3-platform proof | Whether each sequential workflow/test optimization meets the owner's <5m budget without regressions or flakes | `engineering-guardrail` — W37 R0 plan (`PERF-009` to be assigned in planning) |
| `Publish npm package` end-to-end wall-clock (GitHub Release staging) | `create` | `required-now` | Release build-and-test completes in under 5 minutes while preserving all [RELEASING.md](../../RELEASING.md) checks | Whether sharding `publish-npm.yml` tests brings release turnaround under 5m with identical digest and staging guarantees | `engineering-guardrail` — W37 R0 plan (`PERF-010` to be assigned in planning) |
| Store `installation-state.ts` connection reuse during `withInstallationOperation` | `create` | `characterize-now` | Lower per-install SQLite open/close churn while keeping `PRAGMA synchronous = FULL` and step recovery intact | Whether Store connection reuse meaningfully reduces Windows/Linux test time and allows fewer concurrent CI runners | `characterization-baseline` — W37 R0 plan (`PERF-011` to be assigned in planning; optional per owner choice) |
| `CodeQL`, `Dependabot Updates`, `Documentation prose` (`vale.yml`) | `none` | `not-needed` | Already measured at 12s–2m 06s median (well below 5m) | No optimization needed; keep untouched | None |

## Decision

Keep **100% of existing checks in the PR lane** on Windows, Linux, and macOS. Achieve **~3m 30s – 4m 30s** typical wall-clock time on both `Platform safety` and `Publish npm package` (at **$0** runner cost on this public repo) through **seven incremental, independently measured changes**, committed one at a time and verified by `workflow_dispatch` after each commit.

### Architecture & Ordered Change Sequence

```text
Target Platform safety DAG (~3m 30s – 4m 15s total wall-clock):

Stage 1: Detect package changes + release guards (Linux, ~10s)
   │
   ├──► Stage 2a: build-candidate (Linux, ~25s: prepack, npm pack, candidate.json, release digest guard, upload tarball)
   │       │
   │       ├──► Stage 3a: installed-package (Linux / macOS / Windows, NO duplicate 34-file matrix, cached npm install)
   │       │       └── Windows ~2m 45s – 3m 00s (finishes ~T+3m 20s – 3m 35s)
   │       │
   │       └──► Stage 3b: w36-track-a-installed (workflow_dispatch only; Linux / macOS / Windows, parallel with 3a)
   │               └── Windows ~2m 30s – 3m 15s (finishes ~T+3m 05s – 3m 50s)
   │
   ├──► Stage 2b: full-suite (Linux, 205 files across N balanced shards + test:smoke-harness + tsc --noEmit once)
   │       └── ~2m 45s – 3m 30s (finishes ~T+2m 55s – 3m 40s)
   │
   └──► Stage 2c: platform-contract (Windows & macOS, 34 safety-matrix files across balanced shards)
           └── Windows ~2m 45s – 3m 30s | macOS ~2m 15s – 3m 20s (finishes ~T+2m 55s – 3m 40s)
   │
   ▼
Stage 4: compare-installed-package (needs: [platform-contract, installed-package], verifies all 3 OSes passed, ~13s)
   │
   ▼
Stage 5: PR merge gate (needs: [changes, build-candidate, full-suite, platform-contract, installed-package, w36-track-a-installed, compare-installed-package], ~5s)
```

Each change below is one atomic commit, tested via `workflow_dispatch` before proceeding to the next:

1. **Change 1 — Remove duplicate 34-file source safety matrix from `installed-package`**:
   - Keep the exact 34-file source safety matrix in `platform-contract`.
   - Remove the duplicate `Run required source safety matrix` step (and unnecessary `npm run prepack` / `npm ci` steps if `smoke-pack.mjs` only needs repo scripts + root deps — verify exact deps of `w22-p6-package-proof.mjs` and `smoke-pack.mjs` before trimming anything) from `installed-package`.
   - Update `compare-installed-package` to depend on `[platform-contract, installed-package]` and verify `platform-contract` passed before certifying `sourceMatrixPassed` in comparison evidence (keeping `scripts/w22-p6-package-proof.mjs` and its unit tests in `scripts/tests/w22-p6-package-proof.test.mjs` fully honest and strict).
   - *Expected win*: **~20–23 minutes** immediately off `Platform safety` critical path.

2. **Change 2 — Decouple `build-candidate` (~25s) from `full-suite` and parallelize `installed-package` + `w36-track-a-installed`**:
   - Split `package-candidate` into:
     - `build-candidate`: checkout, `npm ci`, `prepack`, `npm pack`, `candidate.json`, `scripts/release-guards.mjs` digest report/compare, upload `w22-p6-package-candidate` (~25s).
     - `full-suite`: runs `test:smoke-harness`, all 205 `packages/cli` test files, `validate:defaults`, and `tsc --noEmit`.
   - Change `installed-package` to `needs: [changes, build-candidate]` so it starts at ~T+35s in parallel with `platform-contract` and `full-suite`.
   - Extract `Run W36 Track A installed boundaries` (`if: github.event_name == 'workflow_dispatch'`) into its own sibling matrix job `w36-track-a-installed` (`needs: [changes, build-candidate]`) so it runs in parallel with `installed-package` rather than serially after it.
   - Keep `compare-installed-package` and `PR merge gate` gating on ALL required jobs (`changes`, `build-candidate`, `full-suite`, `platform-contract`, `installed-package`, `compare-installed-package`, plus `w36-track-a-installed` when triggered).
   - *Expected win*: **~3m 30s** on PRs and **~6–7m** on `workflow_dispatch` (overlaps Windows `installed-package` + `w36-track-a-installed` behind Stage 2).

3. **Change 3 — Deterministic duration-balanced shard helper (`scripts/ci-shard.mjs`) + shard Linux `full-suite` in `Platform safety` and `Publish npm package`**:
   - Add a small, zero-dependency, unit-tested script `scripts/ci-shard.mjs` (plus `scripts/tests/ci-shard.test.mjs`) that:
     - Discovers every test file in a suite (either all `packages/cli/tests/**/*.test.ts` or an explicit file list such as the 34-file safety matrix) so newly added test files are **automatically included** and never silently dropped.
     - Assigns files to shard `i/N` using deterministic Longest-Processing-Time-First (LPT) bin packing guided by a checked-in duration hint table (`scripts/ci-shard-weights.json`, with a safe default weight for any new unlisted file) and alphabetical tie-breaking.
     - Includes a unit test asserting that the union of shards `1..N` is an exact partition (no missing files, no duplicates) of the full discovered suite.
   - Shard `full-suite` in `Platform safety` across 4–6 Linux runners (and share the exact same sharded test pattern in `publish-npm.yml`, with `Publish CLI to npm` depending on the sharded test jobs before building, verifying the candidate digest, checking `latest`, and staging via npm OIDC).
   - *Expected win*: Linux full suite **22m 39s → ~4m 25s** (before file splits); `publish-npm.yml` **~23m → ~4m 45s**.

4. **Change 4 — Shard Windows and macOS `platform-contract` across balanced runners (and consolidate duplicate Linux run + `tsc`)**:
   - Shard Windows `platform-contract` across 4–6 balanced runners using `scripts/ci-shard.mjs` while keeping `--no-file-parallelism --maxWorkers=1` for stability.
   - Shard macOS `platform-contract` across 2 balanced runners.
   - Run `tsc --noEmit` once on Linux (saving 14–20s on Windows and macOS).
   - Consolidate `ubuntu-latest platform contract` into Linux `full-suite` (which already runs the exact same 34 files on `ubuntu-latest` on every PR) — *subject to owner confirmation at the Design Gate below*; if the owner prefers a separate named Ubuntu job, keep it as a single 3m 44s job (already under 5m).
   - *Expected win*: Windows `platform-contract` **20m 37s → ~4m 11s** (6 shards); macOS **6m 11s → ~3m 20s** (2 shards).

5. **Change 5 — Reuse warmed runner npm cache in `scripts/w22-p6-package-proof.mjs`**:
   - Allow `w22-p6-package-proof.mjs verify` (and `scripts/lib/w36-acceptance.mjs` if it uses an empty npm cache) to reuse the runner's warmed npm cache via an opt-in environment/flag or `npm_config_cache` while keeping `--prefix <installRoot>` completely isolated and `--ignore-scripts` intact.
   - *Expected win*: **~25–35s** on Windows `installed-package` (39s cold install → ~5–10s), plus potential speedup on Windows `w36-track-a-installed` (4m 29s on `v2.2.0`).

6. **Change 6 — Split the 4–6 slowest monolithic test files to remove single-file floors**:
   - Split without weakening or removing a single test or assertion:
     - `packages/cli/tests/w36-p11-factory.test.ts` (238s / 4m 00s Linux) → split by test group (e.g. CLI vs MCP or domain slices) into 2–3 files.
     - `packages/cli/tests/p4-projection-lifecycle.test.ts` (198s / 3m 18s Windows) → split into 2–3 files (and update the 34-file safety matrix list so all split files stay in the matrix!).
     - `packages/cli/tests/w22-r0-p8-router-reinstall.test.ts` (152s Linux) → split into 2 files.
     - `packages/cli/tests/w35-r0-p5-hook-wait-limit.test.ts` (149s macOS / 140s Windows) and `packages/cli/tests/w35-r0-p5-hook-background.test.ts` (147s Windows) → split into 2 files each (updating the safety matrix list so every test remains covered on all 3 OSes).
     - `packages/cli/tests/w36-r0-p4-installed-assets.test.ts` (134s Linux) → split into 2 files.
   - *Expected win*: Drops single-file floor from **4m 00s → ~1m 30s–2m 00s**, bringing sharded `Platform safety` and `Publish npm package` from ~4m 40s down to **~3m 30s – 4m 00s** (comfortable ~1-minute safety margin under 5m).

7. **Change 7 — Benchmark-gated efficiency pass (Store connection reuse + runner worker tuning)**:
   - **7a. Store `installation-state.ts` connection reuse** *(optional — confirm at Design Gate)*: During an active `withInstallationOperation` (which already holds the installation lock), reuse one open read-write SQLite connection with `PRAGMA synchronous = FULL` and `PRAGMA foreign_keys = ON` instead of opening/closing 5 connections per file in `preparePlannedFileChange()`. Keep every lock assertion, `savePayload` durability check, and per-step `INSERT`/`UPDATE` crash-recovery record unchanged.
   - **7b. Worker & Windows runner tuning**: Benchmark `maxWorkers=3–4` on 4-vCPU Linux shards and (after 7a) `maxWorkers=2` on sharded Windows and/or Defender temp-dir exclusions. Use any verified speedup to **reduce concurrent shard count from ~15–17 jobs down to ~9–10 jobs** so two simultaneous PRs do not queue against GitHub Free's 20-job / 5-macOS concurrency cap. Revert immediately if any flake or platform failure occurs.

### Owner Decisions Recorded (2026-12-14)

The owner reviewed and approved this design on 2026-12-14, approving all three choices:

1. **PR-lane policy**: **Approved (`Yes`)** — keep 100% of existing checks on every package-change PR across Windows, Linux, and macOS (no fast-lane / slow-lane split).
2. **Linux `platform-contract` job consolidation**: **Approved (`Yes`)** — consolidate `ubuntu-latest platform contract` into Linux `full-suite` (which already runs all 205 files including the 34 safety-matrix files on `ubuntu-latest`), keeping `windows-latest` and `macos-latest` in `platform-contract` and verifying all three OSes in `compare-installed-package` and `PR merge gate`.
3. **Include Change 7a (`installation-state.ts` SQLite connection reuse) in this Wave**: **Approved (`Yes`)** — include the internal connection-reuse optimization (preserving `PRAGMA synchronous = FULL`, lock checks, and per-step recovery journaling) and verify against the full Store recovery suite before keeping it.

## Alternatives Considered

1. **Fast PR lane + Full release/dispatch lane (move `installed-package` or full 205-file suite out of ordinary PRs)**:
   - *Pros*: Could reach ~2–3 minutes with only 6–8 concurrent runners.
   - *Cons*: Requires explicit owner approval under guardrails and delays catching tarball/smoke-pack or cross-module regressions until release or manual dispatch. Because we can beat 5 minutes without dropping PR coverage, this is not selected unless the owner asks for it.
2. **Paid larger GitHub-hosted runners (8-core / 16-core Linux and Windows)**:
   - *Pros*: Simpler YAML with fewer shards.
   - *Cons*: Adds recurring dollar cost ($0.032–$0.064/min) on a public repo where standard runners are free, and still leaves the 4m 00s single-file floor and 20m duplicate matrix unfixed.
3. **Naive Vitest `--shard=i/n` without duration balancing**:
   - *Pros*: Zero helper script.
   - *Cons*: Measured simulation proved alphabetical sharding is severely skewed (6 alphabetical Windows shards = **9m 27s** vs **4m 11s** balanced; 4 alphabetical Linux shards = **9m 25s** vs **5m 51s** balanced), failing the 5-minute goal.
4. **Weakening test timeouts, mocking `fsync`, or dropping `synchronous = FULL` in tests**:
   - *Rejected*: Violates the guardrail ("Never weaken a test or safety assertion to save time") and would hide real Windows/Store durability bugs.
5. **Skipping tests in `publish-npm.yml` because the release PR already ran them**:
   - *Rejected*: Violates [RELEASING.md](../../RELEASING.md) ("It builds and tests before it stages the inspected tarball"). Sharding `publish-npm.yml` keeps full proof while meeting the 5-minute target.

## Consequences

### Positive

- `Platform safety` targets **under 5 minutes** while retaining three-platform and installed-package proof. The clean dispatch took **6m 20s**, down from 52m 25s. The owner’s 2026-12-14 `PERF-009` waiver covered dispatches at `58d24a01` and `6e466381`. It expired when `ffd57de0` deferred `--source-matrix` certification. PR #82 awaits owner renewal before merge.
- `Publish npm package` also targets **under 5 minutes**. Its **285–370s projection** crosses 300s, so `PERF-010` remains `revise` pending live confirmation at the next release.
- The [timing evidence](../work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md) and [PRD 03](../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision) document the measurements, limits and owner decision.
- If Change 7a is included, real `make-docs setup` and `make-docs setup skills` runs also become noticeably faster on Windows, macOS, and Linux.

### Trade-Offs and Risks

- **Concurrency pressure before Change 7**: Sharding alone uses ~15–17 concurrent jobs per PR (including 3 macOS jobs). Under GitHub Free's 20-job / 5-macOS cap, two PRs pushed simultaneously will queue the second PR by +3–5 minutes until Change 7 trims shard counts to ~9–10 jobs.
- **GitHub macOS pool variance**: External macOS runner outages or queue spikes (observed on 2026-12-10) remain outside repository control.
- **Shard weight drift**: `scripts/ci-shard-weights.json` may drift as future waves add slow tests. Mitigated by automatic file discovery (no test is ever silently skipped) and periodic weight refreshes when a shard exceeds ~3m 30s.
- **Safety-matrix file list maintenance on splits**: Splitting a safety-matrix file in Change 6 must update the canonical safety-matrix file list in one shared place (used by `scripts/ci-shard.mjs`) so no split file is omitted from Windows or macOS.
- **Failing-PR runner usage**: Running `installed-package` in parallel with `full-suite` means a PR with a unit-test failure also runs `installed-package` (~3m). Acceptable because public-repo standard runners are free and passing PRs save ~3m 30s.

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [CLI Publishing](2026-04-15-cli-publishing.md), [Store Architecture Recovery and Platform-Neutral Foundation](2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md), [Release Digest and Version Guards](2026-12-08-release-digest-and-version-guards.md)
- Reason: Those designs established the three-platform safety matrix, installed-package proof, and release digest/version guards. This design preserves every invariant they established while redesigning workflow topology, sharding, caching, and test/Store execution to finish in under 5 minutes.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](make-docs://system/prompt/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 10 owns packaging validation and release checks, PRD 09 owns maintainer operations, and PRD 38 owns Store installation state. This design accelerates existing maintainer CI workflows and test/Store execution inside those owners without introducing a new product subject.
- Coordinate Handoff: W37 R0 (new Wave via the outcome test: no prior Wave promised an under-5-minute wall-clock runtime across Platform safety and Publish npm package; W36 R0 is the highest existing Wave). Planner must confirm W37 R0 against docs/plans/ and docs/work/ before writing.
