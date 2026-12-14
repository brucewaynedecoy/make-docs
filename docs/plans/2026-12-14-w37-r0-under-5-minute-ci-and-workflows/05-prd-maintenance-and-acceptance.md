---
title: "W37 R0 P5 — PRD Maintenance, Performance Evidence Closeout, and Acceptance"
kind: "plan"
status: "accepted"
coordinate: "W37 R0 P5"
source:
  type: "design"
  path: "docs/designs/2026-12-14-under-5-minute-ci-and-workflows.md"
---

# Phase 5: PRD Maintenance, Performance Evidence Closeout, and Acceptance

## Purpose

Reconcile owning PRDs (`PRD 10`, `PRD 09`, `PRD 03`), close `PERF-009`, `PERF-010`, and `PERF-011` with final before/after GitHub Actions proof links, complete the Human Experience Review, run full documentation and package-safety validation, and stop cleanly before opening a PR or merging.

## Performance Evidence Budgets and Stop Rules

Full progressive `PERF-###` profiles for `PERF-009` (`Platform safety` wall-clock guardrail), `PERF-010` (`Publish npm package` wall-clock guardrail), and `PERF-011` (Store `installation-state.ts` connection-reuse baseline) are allocated in the W37 R0 work backlog before execution starts.

### `PERF-009` — `Platform safety` End-to-End Wall-Clock (`engineering-guardrail`, `required-now`)

- **Comparable baseline**: Post-W36 `v2.2.0` `workflow_dispatch` [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299) (**52m 25s**) and PR baseline [48673842043](https://github.com/brucewaynedecoy/make-docs/actions/runs/48673842043) (**46m 50s**).
- **Engineering guardrail target**: `< 300s` (**under 5 minutes**) end-to-end wall-clock on normal GitHub-hosted runners (`ubuntu-latest`, `macos-latest`, `windows-latest`) excluding external GitHub runner-outage cancellations, with zero tests dropped and all 3 OS checks green.
- **Finite budget**:
  - Characterization / per-commit dispatch passes: at most **12** manual `workflow_dispatch` runs across P1–P4 (1 per commit + up to 4 retries/verification runs).
  - Materially distinct correction attempts per specific issue: at most **3** (owner stop rule).
  - Review cycles: at most **2**.
  - Elapsed investigation time: at most **8 hours**; compute: standard public-repo GitHub Actions runners (**$0** external spend).
- **Stop / diminishing-return rules**: Do not chase gains under 10s. Stop and escalate to the owner after 3 failed attempts on the same issue or upon budget exhaustion.

### `PERF-010` — `Publish npm package` End-to-End Wall-Clock (`engineering-guardrail`, `required-now`)

- **Comparable baseline**: `v2.2.0` release run [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398) (**23m 45s**) and `v2.1.1` [47983644718](https://github.com/brucewaynedecoy/make-docs/actions/runs/47983644718) (**15m 05s**).
- **Engineering guardrail target**: `< 300s` (**under 5 minutes**) projected and validated via identical sharded `scripts/ci-shard.mjs --suite full` execution in `Platform safety` (plus YAML/dry-run validation of `publish-npm.yml`, since `publish-npm.yml` triggers only on `release: [published]` and cannot be dispatched without publishing a real GitHub Release!).
- **Honest evidence limit**: Exact live wall-clock of `publish-npm.yml` is verified by the identical sharded Linux test stage in `Platform safety` + measured non-test publish steps (`~20s` in [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398)); live end-to-end confirmation occurs on the next real release (`v2.2.1` or later). Keep this limit explicit in `PERF-010` closeout.
- **Finite budget**: Reuses `PERF-009` Linux shard runs (at most **2** local YAML/script validation passes, **$0** spend).

## PRD Maintenance & Documentation Closeout (Commit 9)

1. Surgically update:
   - `docs/prd/10-packaging-validation-and-release-reference.md`: reflect current sharded three-platform `Platform safety` topology, warmed npm cache option in `w22-p6-package-proof.mjs`, sharded `publish-npm.yml` test phase, links to `PERF-009` and `PERF-010`, and add the non-normative `## Requirement History` entry for W37 R0.
   - `docs/prd/09-dogfood-and-maintainer-operations.md`: document `scripts/ci-shard.mjs` and `scripts/ci-shard-weights.json` maintenance rules.
   - `docs/prd/03-open-questions-and-risk-register.md`: register `PERF-009`, `PERF-010`, `PERF-011` and note the GitHub Free 20-job / 5-macOS concurrency cap and external macOS pool variance.
2. Record complete before-and-after job timings with clickable GitHub Actions run links in `docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md`.
3. Record per-promise Human Experience Review in `evidence.md` covering all four promises from [00-overview.md](00-overview.md#human-experience-propagation), including explicit evidence limits (`publish-npm.yml` live trigger, external macOS pool spikes).
4. Run full validation:
   - `make-docs project paths validate --format text`
   - `make-docs check performance-evidence --target-root .`
   - `npm run test:smoke-harness`
   - `node --test scripts/tests/ci-shard.test.mjs`
   - `node --test scripts/release-guards.test.mjs`
   - `git diff origin/main -- packages/cli/package.json .github/release-candidates/` (must be empty!)
   - `make-docs project checkpoint` after closing phases in `docs/work/`.
5. Final `workflow_dispatch` check on `ci/under-5-min-workflows` (confirming docs commit leaves CI green and < 5m).
6. **Stop and report to the owner** with the complete before/after table, run links, and commit list. Do **not** open a PR or merge until the owner explicitly asks.
