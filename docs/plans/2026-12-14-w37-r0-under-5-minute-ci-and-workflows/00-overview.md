---
title: "W37 R0 Under-5-Minute CI and Workflows Plan"
kind: "plan"
status: "accepted"
coordinate: "W37 R0"
source:
  type: "design"
  path: "docs/designs/2026-12-14-under-5-minute-ci-and-workflows.md"
follow_on:
  route: "prd-generation"
  next_prompt: "make-docs://system/prompt/plan-to-prd-change.prompt.md"
  why: "PRD 10 owns packaging validation and release checks, PRD 09 owns maintainer operations, and PRD 03 tracks active risks and performance profiles. Those owners should reflect the sharded three-platform CI architecture before work execution closes."
  coordinate_handoff: "Carry W37 R0 into the PRD requirement-history entries and the new work backlog at docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/."
---

# W37 R0 Under-5-Minute CI and Workflows Plan

## Purpose

Turn the accepted design [Under-5-Minute CI and Workflows](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) into an execution-ready, one-change-per-commit plan that reduces `Platform safety` from **52m 25s** (`v2.2.0` [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299)) and `Publish npm package` from **23m 45s** (`v2.2.0` [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398)) to **under 5 minutes** wall-clock while keeping 100% of Windows, Linux, and macOS proof in the PR lane.

This plan is review material. It authorizes no workflow, script, test, PRD, or Store edits until the owner approves it.

## Objective

This plan is complete when all of the following are true:

- `Platform safety` (`.github/workflows/platform-safety.yml`) finishes in **under 5 minutes** wall-clock on both package-change PRs and manual `workflow_dispatch` runs (including W36 Track A installed boundaries) under normal GitHub runner availability, while keeping all 205 test files on Linux, all 34 safety-matrix files on Windows and macOS, installed-package proof on all three OSes, release guards, and the `PR merge gate` job intact.
- `Publish npm package` (`.github/workflows/publish-npm.yml`) uses the same deterministic sharding architecture so its build-and-test phase completes in **under 5 minutes** while keeping every check required by [RELEASING.md](../../../RELEASING.md) (tag ancestry, version/prerelease checks, npm existence check, candidate digest match, `latest`-non-regression check, and OIDC staging).
- Every approved change lands as **one commit** on branch `ci/under-5-min-workflows`, is verified by manual `workflow_dispatch` with recorded before/after run links and per-job timings, and reverts immediately if any platform check fails or weakens.
- Store `installation-state.ts` connection reuse (Change 7a) preserves `PRAGMA synchronous = FULL`, lock checks, and per-step crash-recovery journaling, passes the full Store recovery suite across all three OSes, and reduces concurrent runner count from ~15–17 down to ~9–10 jobs when combined with verified worker tuning (Change 7b).
- Owning PRDs ([PRD 10](../../prd/10-packaging-validation-and-release-reference.md), [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md), [PRD 03](../../prd/03-open-questions-and-risk-register.md)) are updated surgically with non-normative requirement-history entries, and `PERF-009`, `PERF-010`, and `PERF-011` close with valid evidence and Human Experience Review.

## Coordinate Decision

- Coordinate: `W37 R0`
- Classification: `new-wave`
- Evidence: Outcome test under `.make-docs/system/references/wave-model.md` (`## Decision Procedure`). No prior Wave's plan promised an under-5-minute end-to-end runtime budget across `Platform safety` and `Publish npm package`. Deterministic `make-docs backlog snapshot --target-root .` confirms `highestWave: 36` (`W36 R0` is the highest existing Wave, now released in `v2.2.0` at `8f3f8efe`). Next free Wave is `W37 R0`, creating a new plan directory and a new work backlog at `docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/`.

## Maintenance Inputs

| Input | Format | Location | Confidence |
| --- | --- | --- | --- |
| Accepted design with owner's 3 recorded choices (2026-12-14) | Markdown design | [2026-12-14-under-5-minute-ci-and-workflows.md](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) | Owner-approved (all 3 choices: Yes) |
| Post-W36 `v2.2.0` workflow files on `origin/main` (`8f3f8efe`) | GitHub Actions YAML | `.github/workflows/platform-safety.yml`, `.github/workflows/publish-npm.yml` | Verified source |
| Post-W36 `v2.2.0` baseline CI runs | GitHub Actions API + logs | [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299) (52m 25s), [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398) (23m 45s), [49203055256](https://github.com/brucewaynedecoy/make-docs/actions/runs/49203055256) (47m 36s), [49081549609](https://github.com/brucewaynedecoy/make-docs/actions/runs/49081549609) (44m 45s), [48673842043](https://github.com/brucewaynedecoy/make-docs/actions/runs/48673842043) (46m 50s) | Measured production CI data |
| Proof, release-guard, and Store scripts | Source files | `scripts/w22-p6-package-proof.mjs`, `scripts/smoke-pack.mjs`, `scripts/w36-track-a-installed.mjs`, `scripts/release-guards.mjs`, `packages/cli/src/store/installation-state.ts` | Verified source |
| Release & branch-protection contract | Markdown reference + GitHub rulesets | [RELEASING.md](../../../RELEASING.md), GitHub rulesets `Protect main` and `Require PR on main` | Verified source |

## Active Authority Baseline

- Active `docs/prd/` status: current set (`00` through `54` with intentional gaps).
- Current index: `docs/prd/00-index.md`.
- Discovery pass required: `no` — owning PRDs (`09`, `10`, `38`, `03`) were inspected directly on `origin/main`.
- Known noncompliance: none affecting W37 R0 scope.

## Human Experience Propagation

Authority: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md) and [Human Experience Reference](../../../.make-docs/system/references/human-experience.md). Source intent: [Under-5-Minute CI and Workflows](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md#human-experience-intent) (`Impact: indirect`).

| Promise | Owning PRD | Human-facing surface or indirect effect | Work phase | Evidence source or selected testing type | Accepted obligation, if any |
| --- | --- | --- | --- | --- | --- |
| Package-change PRs finish complete 3-platform test and installed-package proof in under 5 minutes with the same `PR merge gate` check | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md), [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md) | GitHub Actions PR check suite and `PR merge gate` status | P1, P2, P3, P4 | `PERF-009` live `workflow_dispatch` run links + before/after timing table; HX Review in P5 | none |
| Manual `workflow_dispatch` (including W36 Track A) and `Publish npm package` finish in under 5 minutes while preserving all [RELEASING.md](../../../RELEASING.md) guards and OIDC staging | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) | GitHub Actions manual dispatch and release publish workflow | P1, P2, P3, P5 | `PERF-009` + `PERF-010` workflow run & shard validation evidence; `scripts/release-guards.test.mjs`; HX Review in P5 | none |
| Every failed platform contract, unit test, installed-package proof, or release guard stays clearly named by OS and shard in GitHub Actions logs | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md), [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md) | GitHub Actions job names and shard log headers | P2, P3, P5 | Inspect actual GitHub Actions job list and shard partition summary output; HX Review in P5 | none |
| Simultaneous PRs or GitHub macOS pool spikes degrade by clean queueing rather than false timeout failures | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md), [PRD 38](../../prd/38-global-store-and-project-state.md) | Runner concurrency and Vitest/Store timeout stability | P4, P5 | `PERF-011` characterization + concurrency count verification (≤10–12 jobs target); live Windows/macOS runs; HX Review in P5 | none |

## Performance Evidence Plan

Authority: `make-docs://system/contract/performance-evidence-governance.md`. Highest existing profile in the repo is `PERF-008`; this plan allocates append-only IDs `PERF-009`, `PERF-010`, and `PERF-011`. Full progressive `PERF-###` profile packets live in the W37 R0 work backlog before execution begins. None of these profiles are consumer `hard-product-requirement` targets; they are maintainer engineering guardrails and characterization baselines.

| Candidate | Base maintenance action | Performance applicability | Target class | Canonical `PERF-###` or next record | Finite budget and stop reference | Lifecycle point |
| --- | --- | --- | --- | --- | --- | --- |
| `Platform safety` wall-clock (PR & `workflow_dispatch` across Linux, macOS, Windows) | `update-existing` | `required-now` | `engineering-guardrail` | `PERF-009` (canonical owner: W37 R0 plan / work backlog `evidence.md`; linked from [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) and [PRD 03](../../prd/03-open-questions-and-risk-register.md)) | [05 PRD Maintenance and Acceptance](05-prd-maintenance-and-acceptance.md#performance-evidence-budgets-and-stop-rules) | P1–P4 per-commit dispatch; P5 closeout |
| `Publish npm package` wall-clock (sharded Linux build & test before staging) | `update-existing` | `required-now` | `engineering-guardrail` | `PERF-010` (canonical owner: W37 R0 plan / work backlog `evidence.md`; linked from [PRD 10](../../prd/10-packaging-validation-and-release-reference.md)) | [05 PRD Maintenance and Acceptance](05-prd-maintenance-and-acceptance.md#performance-evidence-budgets-and-stop-rules) | P2 shard validation; P5 closeout |
| Store `installation-state.ts` connection reuse during `withInstallationOperation` | `link-only` | `characterize-now` | `characterization-baseline` | `PERF-011` (canonical owner: W37 R0 plan / work backlog `04` & `evidence.md`; linked from [PRD 03](../../prd/03-open-questions-and-risk-register.md)) | [04 Store Connection Reuse and Worker Tuning](04-store-connection-reuse-and-worker-tuning.md#performance-characterization-budget-perf-011) | P4 characterization + live CI comparison |
| `CodeQL`, `Dependabot Updates`, `Documentation prose` (`vale.yml`) | `none` | `not-needed` | `none` | None (already measured at 12s–2m 06s median) | Not applicable | None |

## PRD Change Obligations

### Candidate Decision Matrix

| Candidate | Decision | Owning PRD or new product subject | Reason | Evidence |
| --- | --- | --- | --- | --- |
| Sharded three-platform `Platform safety` architecture, parallel `installed-package` / `w36-track-a-installed`, and warmed npm cache in `w22-p6-package-proof.mjs` | `update-existing` | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) | PRD 10 owns packaging validation, `w22-p6-package-proof.mjs`, and release workflows; update its current validation flow inline | Accepted design + P1–P4 CI runs |
| Sharded build-and-test phase in `publish-npm.yml` preserving all [RELEASING.md](../../../RELEASING.md) checks | `update-existing` | [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) | PRD 10 owns the release workflow reference | Accepted design + P2 validation |
| Deterministic CI shard helper (`scripts/ci-shard.mjs`) and maintainer CI engineering guardrail | `update-existing` | [PRD 09](../../prd/09-dogfood-and-maintainer-operations.md) | PRD 09 owns maintainer operations and repo-local CI tooling | Accepted design + `scripts/tests/ci-shard.test.mjs` |
| Store `installation-state.ts` internal SQLite connection reuse during `withInstallationOperation` | `link-only` | [PRD 38](../../prd/38-global-store-and-project-state.md) | External durability (`PRAGMA synchronous = FULL`), schema, locks, and recovery contracts do not change; no normative PRD 38 change needed | P4 Store recovery tests + `PERF-011` |
| Active risk/profile register entries (`PERF-009`, `PERF-010`, `PERF-011`, GitHub Free 20-job / 5-macOS concurrency cap) | `update-existing` | [PRD 03](../../prd/03-open-questions-and-risk-register.md) | PRD 03 tracks repo-wide `PERF-###` IDs and operational risks | Phase 1 findings + W37 R0 plan |

### Existing PRDs To Update

| Existing PRD | Owning sections | Current normative update | Preserved surrounding authority |
| --- | --- | --- | --- |
| `docs/prd/10-packaging-validation-and-release-reference.md` | Platform safety workflow reference, installed-package proof cache behavior, `publish-npm.yml` sharded test gate | Document the decoupled `build-candidate`, deduplicated 3-OS safety matrix, sharded full-suite/platform-contract execution, parallel `w36-track-a-installed`, warmed npm cache option in `w22-p6-package-proof.mjs`, and link to `PERF-009` / `PERF-010` | Preserve package allowlist, prepack, smoke-pack modes, release-digest rules, `latest`-non-regression, and OIDC staging |
| `docs/prd/09-dogfood-and-maintainer-operations.md` | Maintainer CI tooling and validation operations | Document `scripts/ci-shard.mjs` and `scripts/ci-shard-weights.json` (automatic test discovery + deterministic LPT partitioning) and how safety-matrix splits stay synchronized | Preserve dogfood source-of-truth boundary and skill adoption proof rules |
| `docs/prd/03-open-questions-and-risk-register.md` | Performance profiles and operational risks | Register `PERF-009`, `PERF-010`, `PERF-011` and note the GitHub Free 20-job / 5-macOS concurrency limit and external macOS pool variance | Preserve all existing `PERF-001`–`PERF-008` entries and unrelated risks |

### Genuinely New Product PRDs

`none` — all changes live inside existing maintainer/packaging/risk PRD owners (`09`, `10`, `03`) and internal Store implementation (`38` unchanged).

### Requirement History Entries

| Owning PRD | Date / coordinate | Affected requirement or section | Previous contract | Replacement contract | Rationale | Source |
| --- | --- | --- | --- | --- | --- | --- |
| `docs/prd/10-packaging-validation-and-release-reference.md` | 2026-12-14 / W37 R0 | Platform safety & publish-npm CI execution topology | Serial 2-stage workflow running the 34-file safety matrix twice per OS (41–52m) and single-runner 205-file test jobs (23m) | Decoupled `build-candidate`, deduplicated single-run 34-file matrix per OS (Linux covered by `full-suite`), duration-balanced sharded Linux/Windows/macOS jobs, parallel `installed-package` and `w36-track-a-installed`, and warmed npm cache reuse (<5m target) | Eliminates 40+ minutes of duplicate and serial CI wait without weakening or moving any platform check out of PRs | [Under-5-Minute CI and Workflows](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) |

### Affected Links, Risks, Plans, And Work

| Surface | Artifact | Required maintenance | Authority role |
| --- | --- | --- | --- |
| Links and index | `docs/prd/00-index.md` | Confirm no new PRD rows needed; verify existing links intact | Navigation only |
| Risks and decisions | `docs/prd/03-open-questions-and-risk-register.md` | Add `PERF-009`, `PERF-010`, `PERF-011` and concurrency/macOS-pool risk notes | Living risk register |
| Plans | `docs/plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/` | Authoritative W37 R0 sequencing and budgets | Sequencing and rationale |
| Work | `docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/` | New backlog created after plan approval, synced via `make-docs project checkpoint` | Implementation queue |
| History | `.make-docs/archive/history/2026-12-14-w37-r0-p*-*.md` | Breadcrumbs created on phase closeout | Execution provenance |

## Phase Map

| File | Commits (1 change / commit) | Purpose |
| --- | --- | --- |
| [01-workflow-dedup-and-parallelism.md](01-workflow-dedup-and-parallelism.md) | 2 commits (Changes 1 & 2) | Remove duplicate 34-file safety matrix from `installed-package`; decouple `build-candidate` (~25s) from `full-suite` and parallelize `installed-package` + `w36-track-a-installed` |
| [02-deterministic-sharding-and-cache.md](02-deterministic-sharding-and-cache.md) | 3 commits (Changes 3, 4, 5) | Add `scripts/ci-shard.mjs` + shard Linux `full-suite` in `platform-safety.yml` & `publish-npm.yml`; shard Windows & macOS `platform-contract` (consolidate Ubuntu contract + single `tsc`); reuse warmed npm cache in `w22-p6-package-proof.mjs` & W36 helper |
| [03-monolithic-test-file-splits.md](03-monolithic-test-file-splits.md) | 1–2 commits (Change 6) | Split the 4–6 slowest monolithic test files (removing 3–4m single-file floors) with zero dropped/weakened assertions and synchronized canonical safety-matrix list |
| [04-store-connection-reuse-and-worker-tuning.md](04-store-connection-reuse-and-worker-tuning.md) | 2 commits (Changes 7a & 7b) | Reuse one open SQLite connection per active `withInstallationOperation` in `installation-state.ts` (keeping `synchronous = FULL` & recovery); benchmark higher `maxWorkers` / Defender temp exclusions to trim concurrent runners to ~9–10 |
| [05-prd-maintenance-and-acceptance.md](05-prd-maintenance-and-acceptance.md) | 1 commit (docs/acceptance) | Surgical PRD updates (`09`, `10`, `03`), `PERF-009`/`010`/`011` closeout, Human Experience Review, final before/after run proof table, stop before PR/merge |

## Execution Protocol

1. **Branch**: All commits land on `ci/under-5-min-workflows` (branched from `origin/main` `8f3f8efe`). Never touch `packages/cli/package.json` version or `.github/release-candidates/`. Never stage the unrelated pre-existing unstaged edit in `docs/work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/05-git-hooks-in-setup.md`.
2. **One change per commit**: Each numbered change lands as its own commit formatted under `.make-docs/system/contracts/commit-message-convention.md`, pushed to `origin/ci/under-5-min-workflows`, and immediately verified by `gh workflow run "Platform safety" --ref ci/under-5-min-workflows`.
3. **Record every run**: Log exact run URL, total wall-clock, per-job queue & run times, and pass/fail status across Linux, macOS, and Windows in the work backlog's `evidence.md` before starting the next change.
4. **Revert on regression**: If any change causes a platform check to fail, flake, or weaken proof, revert that commit immediately and report it before retrying.
5. **3-attempt repair stop rule**: An attempt counts when a fix for one specific issue fails review/CI verification. After 3 failed attempts on the same issue, stop and bring options to the owner.
6. **10-second floor**: Do not spend commits chasing optimizations that save under 10 seconds.
7. **No unsolicited PR or merge**: Stop after P5 closeout and ask the owner before opening a PR or merging.

## Output Contract

- Plan directory: `docs/plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/` (`00-overview.md`, `01`–`05`)
- Work backlog (created after plan approval): `docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/` (`00-index.md`, `01`–`05`, `evidence.md`)
- Existing PRD updates: `docs/prd/10-packaging-validation-and-release-reference.md`, `docs/prd/09-dogfood-and-maintainer-operations.md`, `docs/prd/03-open-questions-and-risk-register.md`
- Implementation files: `.github/workflows/platform-safety.yml`, `.github/workflows/publish-npm.yml`, `scripts/ci-shard.mjs`, `scripts/ci-shard-weights.json`, `scripts/tests/ci-shard.test.mjs`, `scripts/w22-p6-package-proof.mjs`, `scripts/tests/w22-p6-package-proof.test.mjs`, `scripts/lib/w36-acceptance.mjs` (if cold cache applies), split test files under `packages/cli/tests/`, and `packages/cli/src/store/installation-state.ts` (plus Store tests).
- Worker ownership: Single-agent execution by default on the single branch `ci/under-5-min-workflows` because each commit must be pushed and measured sequentially via `workflow_dispatch`; parallel read-only subagents may be used for independent code review or log parsing without overlapping write scopes.
- MCP strategy: Direct CLI (`make-docs`, `gh`, `git`, `npm`) is available locally; no external MCP server is required.

## Dependencies

- `origin/main` includes W36 (`v2.2.0`, `8f3f8efe`) — satisfied.
- `gh` CLI authenticated with `actions:write` / `contents:write` to push branch `ci/under-5-min-workflows` and trigger `workflow_dispatch` — verify before first push in P1.
- Owner approval of this plan before creating the work backlog and starting P1.

## Validation

Overall plan completion requires:

- Passing `workflow_dispatch` run on `ci/under-5-min-workflows` finishing in **under 5 minutes** wall-clock (with `check_release_digest=false`, plus verification that `scripts/release-guards.test.mjs` and release-digest wiring remain intact).
- Local unit tests passing: `npm run test:smoke-harness`, `node --test scripts/tests/ci-shard.test.mjs`, `node --test scripts/release-guards.test.mjs`, and `npm run validate:defaults`.
- Full test count audit confirming **zero tests lost** (post-split total test count ≥ baseline 5,216 tests across Linux `full-suite`, and ≥ baseline 946 safety-matrix tests across Windows/macOS `platform-contract`).
- `make-docs project paths validate`, `make-docs check performance-evidence`, and Human Experience Review for every promise in [Human Experience Propagation](#human-experience-propagation).
- Confirmation that `packages/cli/package.json` version and `.github/release-candidates/` have zero diff against `origin/main`.

## Intended Follow-On

This handoff is advisory-default-but-overridable: it is authoritative unless the user explicitly overrides it, and it is not a gate or precondition.

- Route: `prd-generation`
- Next step: [plan-to-prd-change.prompt.md](make-docs://system/prompt/plan-to-prd-change.prompt.md). Read `make-docs://system/prompt/plan-to-prd-change.prompt.md` with `make-docs resource read`. Generate the W37 R0 work backlog and prepare surgical PRD updates for PRD 10, PRD 09, and PRD 03 before executing P1–P5.
- Why: PRD 10 owns packaging validation and release checks, PRD 09 owns maintainer operations, and PRD 03 tracks active risks and performance profiles. Those owners should reflect the sharded three-platform CI architecture before work execution closes.
- Coordinate Handoff: Carry W37 R0 into the PRD requirement-history entries and the new work backlog at docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/.
