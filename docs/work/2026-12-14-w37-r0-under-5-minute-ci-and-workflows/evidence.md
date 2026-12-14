---
title: "W37 R0 — CI timing evidence"
kind: "work"
status: "active"
coordinate: "W37 R0"
---

# W37 R0 CI timing evidence

The [design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) identifies duplicated Windows work and serial dependencies as the initial bottlenecks. The [plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md) calls for separate measurements. Platform safety failed its time target. The 2026-12-14 [owner waiver](#waiver-record) covered dispatches at `58d24a01` and `6e466381`. It expired at `ffd57de0`. PR #82 awaits owner renewal before merge. CodeQL, Dependabot and prose checks remain outside scope (none, not-needed).

## Baselines

| Workflow or reference | Run | Wall time |
| --- | --- | --- |
| Platform safety • v2.2.0 dispatch | [49225172299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299) | 52m 25s |
| Publish npm package • v2.2.0 | [49301592398](https://github.com/brucewaynedecoy/make-docs/actions/runs/49301592398) | 23m 45s |
| Platform safety • PR | [48673842043](https://github.com/brucewaynedecoy/make-docs/actions/runs/48673842043) | 46m 51s |
| Platform safety • Windows contract reference | [49081549609](https://github.com/brucewaynedecoy/make-docs/actions/runs/49081549609) | 44m 45s |
| Platform safety • Linux file reference | [49203055256](https://github.com/brucewaynedecoy/make-docs/actions/runs/49203055256) | 47m 36s |
| Publish npm package • v2.1.1 | [47983644718](https://github.com/brucewaynedecoy/make-docs/actions/runs/47983644718) | 15m 05s |

## Timing log

Branch `ci/under-5-min-workflows` starts at `origin/main` (`8f3f8efe`, v2.2.0). Plan commit `167a0e62` precedes the twelve dispatches below. Wall seconds include waits and reruns. Deltas use the preceding successful dispatch, starting with [49225172299](#baselines). Failed runs have no comparable wall delta. Capacity makes even green rerun deltas descriptive only.

| Change | Commit | Dispatch | Attempts | Result | Wall (s) | Previous green (s) | Delta (s) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C1-dedup | `af9352a4` | [49316123299](https://github.com/brucewaynedecoy/make-docs/actions/runs/49316123299) | 2 | success | 2633 | 3145 | -512 |
| C2-parallel | `71eb90d4` | [49326524159](https://github.com/brucewaynedecoy/make-docs/actions/runs/49326524159) | 3 | success | 2424 | 2633 | -209 |
| C3-linux-shards | `b5678593` | [49336204474](https://github.com/brucewaynedecoy/make-docs/actions/runs/49336204474) | 2 | failure | 2503 | 2424 | — |
| C4-contract-shards | `ab54501f` | [49342558166](https://github.com/brucewaynedecoy/make-docs/actions/runs/49342558166) | 2 | failure | 2232 | 2424 | — |
| C5-warm-cache | `71112f76` | [49347215781](https://github.com/brucewaynedecoy/make-docs/actions/runs/49347215781) | 1 | failure | 1056 | 2424 | — |
| C6-split-tests | `fca08f2f` | [49355991562](https://github.com/brucewaynedecoy/make-docs/actions/runs/49355991562) | 1 | failure | 948 | 2424 | — |
| C7a-store-conn | `a8686559` | [49362026623](https://github.com/brucewaynedecoy/make-docs/actions/runs/49362026623) | 1 | failure | 940 | 2424 | — |
| C7b-tune-weights | `0a32ff26` | [49366325721](https://github.com/brucewaynedecoy/make-docs/actions/runs/49366325721) | 1 | failure | 948 | 2424 | — |
| C7c-cap-macos-2 | `edb11970` | [49370592662](https://github.com/brucewaynedecoy/make-docs/actions/runs/49370592662) | 2 | success | 1185 | 2424 | -1239 |
| C7d-run1 | `58d24a01` | [49376186986](https://github.com/brucewaynedecoy/make-docs/actions/runs/49376186986) | 2 | success | 1534 | 1185 | +349 |
| C7d-run2 | `58d24a01` | [49381454103](https://github.com/brucewaynedecoy/make-docs/actions/runs/49381454103) | 1 | success | 380 | 1534 | -1154 |
| C9-documentation | `6e466381` | [49386174280](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280) | 2 | success | 1066 | 380 | +686 |

Change 9 took 17m 46s from creation (20:33:18 UTC) through the final gate (20:51:04 UTC). GitHub timed out acquiring an arm64 runner for `macos-latest installed package`. Its combined W22 and dispatch W36 Track A proof ran in 65 s on retry. All 18 jobs succeeded with zero test flakes.

PR #82 run [49397222713](https://github.com/brucewaynedecoy/make-docs/actions/runs/49397222713) on `ffd57de0` completed with `success` on [attempt 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49397222713/attempts/2). All 16 PR jobs passed. On [attempt 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49397222713/attempts/1), 13 jobs passed, but GitHub cancelled the macOS installed-package job after 15 minutes in the external arm64 queue. Comparison and the merge gate then failed. The PR omitted dispatch-only Track A. Its successful retry does not requalify [PERF-009](#perf-009) or renew the [expired waiver](#waiver-record).

Detect took 8 s and Build took 29 s. The four Linux shards took 180–254 s, the four Windows contract shards took 193–241 s and the macOS contract took 306 s. Installed-package jobs took 58 s on Ubuntu, 217 s on Windows and 66 s on macOS after the retry. `Compare installed-package evidence` verified the deferred `--source-matrix` certification in 13 s. `PR merge gate` took 3 s.

### Job timings by attempt

Each cell shows **queue / duration in seconds**. Commas separate shards in numeric order. Installed and Track A columns use Ubuntu, Windows, macOS order. A dash means no job in that attempt. `C` denotes an external arm64 capacity cancellation. GitHub can report zero queue and charge the entire wait to duration without executing tests. `F` marks failed comparison or gate jobs. Rerun rows omit inherited results. The totals sum successful contract or full-suite jobs by OS (Linux / Windows / macOS), excluding duplicate Ubuntu contracts, installed proofs and waits. Partial sums give no gate credit.

| Run • attempt | Detect | Build | Linux full | Ubuntu contract | Windows contract | macOS contract | Installed | Track A | Compare | PR merge gate | Source totals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [49225172299 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49225172299/attempts/1) | 2/12 | 2/931 | — | 2/224 | 2/1251 | 2/401 | 2/315, 2/1852, 2/529 | —, —, — | 2/16 | 1/2 | 0 / 1251 / 401 |
| [49316123299 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49316123299/attempts/1) | 3/9 | 3/965 | — | 2/268 | 2/1224 | 4/365 | 2/94, 2/495, 0/901 C | —, —, — | 3/11 F | 2/3 F | 0 / 1224 / 365 |
| [49316123299 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49316123299/attempts/2) | — | — | — | — | — | — | —, —, 304/121 | —, —, — | 2/10 | 3/4 | 0 / 0 / 0 |
| [49326524159 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49326524159/attempts/1) | 2/10 | 3/18 | 3/1318 | 3/341 | 3/1241 | 0/902 C | 2/63, 2/202, 0/901 C | 2/57, 2/274, 0/901 C | 2/4 F | 2/2 F | 1318 / 1241 / 0 |
| [49326524159 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49326524159/attempts/2) | — | — | — | — | — | 303/414 | —, —, 0/901 C | —, —, 303/70 | 3/3 F | 2/3 F | 0 / 0 / 414 |
| [49326524159 • 3](https://github.com/brucewaynedecoy/make-docs/actions/runs/49326524159/attempts/3) | — | — | — | — | — | — | —, —, 3/68 | —, —, — | 3/9 | 2/3 | 0 / 0 / 0 |
| [49336204474 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49336204474/attempts/1) | 2/10 | 3/19 | 2/238, 3/174, 3/277, 3/192, 3/252, 3/244 | 3/310 | 3/1456 | 0/902 C | 3/60, 2/340, 0/901 C | 2/55, 3/330, 4/96 | 2/3 F | 2/3 F | 1377 / 1456 / 0 |
| [49336204474 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49336204474/attempts/2) | — | — | — | — | — | 4/472 | —, —, 0/981 C | —, —, — | 2/4 F | 2/3 F | 0 / 0 / 472 |
| [49342558166 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49342558166/attempts/1) | 2/12 | 2/12 | 2/238, 2/268, 2/236, 2/233, 2/238, 2/259 | — | 3/234, 2/148, 2/256, 2/284, 2/271, 2/260 | 0/901 C, 0/901 C | 2/66, 2/252, 0/969 C | 1/73, 2/261, 19/78 | 2/4 F | 2/4 F | 1472 / 1453 / 0 |
| [49342558166 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49342558166/attempts/2) | — | — | — | — | — | 0/990 C, 0/1164 C | —, —, 924/81 | —, —, — | 3/3 F | 2/2 F | 0 / 0 / 0 |
| [49347215781 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49347215781/attempts/1) | 3/11 | 2/23 | 2/185, 3/257, 2/208, 3/173, 3/245, 3/247 | — | 3/217, 2/182, 3/227, 3/234, 3/232, 3/231 | 0/1028 C, 604/253 | 2/56, 2/222, 0/915 C | 60/71, 2/347, 20/83 | 2/3 F | 2/4 F | 1315 / 1323 / 253 |
| [49355991562 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49355991562/attempts/1) | 3/10 | 3/17 | 3/190, 3/182, 3/211, 3/266, 2/176, 3/195 | — | 2/399, 3/209, 3/250, 2/253, 3/243, 3/237 | 309/210, 604/209 | 2/55, 3/250, 0/901 C | 3/75, 3/344, 4/120 | 2/4 F | 2/4 F | 1220 / 1591 / 419 |
| [49362026623 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49362026623/attempts/1) | 3/19 | 3/14 | 2/208, 2/186, 3/227, 2/151, 3/192, 2/194 | — | 2/197, 2/167, 2/203, 2/256, 3/248, 2/208 | 0/901 C, 304/209 | 2/56, 2/311, 303/90 | 2/59, 2/316, 303/125 | 2/4 F | 2/4 F | 1158 / 1279 / 209 |
| [49366325721 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49366325721/attempts/1) | 1/9 | 2/18 | 3/263, 2/207, 2/162, 2/244 | — | 2/233, 3/255, 2/188, 2/243 | 604/196, 5/191 | 3/62, 2/227, 0/901 C | 2/75, 3/299, 0/901 C | 3/3 F | 2/5 F | 876 / 919 / 387 |
| [49370592662 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49370592662/attempts/1) | 2/12 | 4/25 | 3/190, 3/245, 3/164, 3/199 | — | 5/244, 3/213, 3/242, 4/235 | 0/901 C | 2/56, 2/219, 2/164 | 2/73, 2/297, — | 2/6 F | 2/5 F | 798 / 934 / 0 |
| [49370592662 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49370592662/attempts/2) | — | — | — | — | — | 3/206 | —, —, — | —, —, — | 2/9 | 2/2 | 0 / 0 / 206 |
| [49376186986 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49376186986/attempts/1) | 2/9 | 2/23 | 3/193, 2/208, 2/199, 2/175 | — | 2/226, 2/232, 3/263, 2/240 | 0/901 C | 2/55, 2/190, 0/901 C | 2/53, 2/282, — | 2/5 F | 3/3 F | 775 / 961 / 0 |
| [49376186986 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49376186986/attempts/2) | — | — | — | — | — | 303/231 | —, —, 304/149 | —, —, — | 2/14 | 2/3 | 0 / 0 / 231 |
| [49381454103 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49381454103/attempts/1) | 3/14 | 2/16 | 2/195, 2/199, 2/193, 2/270 | — | 2/219, 2/261, 2/227, 3/236 | 3/328 | 2/60, 2/274, 3/112 | 2/59, 2/250, — | 3/22 | 2/3 | 857 / 943 / 328 |
| [49386174280 • 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280/attempts/1) | 2/11 | 3/22 | 2/245, 3/259, 2/212, 2/191 | — | 2/183, 2/250, 2/220, 2/270 | 3/174 | 2/51, 2/209, 0/900 C | 2/95, 2/258, — | 2/3 F | 2/3 F | 907 / 923 / 174 |
| [49386174280 • 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280/attempts/2) | — | — | — | — | — | — | —, —, 3/65 | — | 2/18 | 3/3 | 0 / 0 / 0 |

### Coverage and decisions

- **A1–A2.** Windows installed fell from 1,852 to 495 s after deduplication, saving 1,357 s. Change 2 ran installed and three Track A proofs from the common candidate alongside source tests. Failed comparisons blocked the gate during capacity losses.
- **A3–A4.** Six Linux shards ran in 174–277 s at Change 3. Six Windows shards ran in 148–284 s at Change 4. Change 5 shared npm downloads across isolated prefixes. Windows installed went from 252 to 222 s while Track A rose from 261 to 347 s. No uniform cache gain follows. Release YAML and guard tests preserve tag, version, ancestry, registry, digest, provenance and OIDC boundaries.
- **A5–A6.** Six originals became 14 files and six fixture helpers with 184/184 cases and 754 assertions. CLI files rose from 205 to 213 and safety files from 34 to 38. The [7c inventory](https://github.com/brucewaynedecoy/make-docs/actions/runs/49370592662) agrees with [7d logs](https://github.com/brucewaynedecoy/make-docs/actions/runs/49381454103). Linux passed 211 files with two platform skips and 5,200 tests with 22 skipped (5,222 collected). Windows passed 953 with 52 skipped including POSIX cases. macOS passed 1,001 with five skipped. Both covered 38 files. Separate local checks passed 27/27 smoke-harness tests, 34/34 shard tests and 24/24 release guards. After the PRD 03 heading fix, `npm run validate:defaults` passed 54/54 tests (exit 0). These local results are excluded from the workflow counts. The path check used one `--path` per file and returned 0 findings across all 10 content documents. All 10 relative links in the [original history record](../../../.make-docs/archive/history/2026-12-14-w37-r0-p5-prd-maintenance-and-acceptance.md) resolved separately.
- **A7.** [Store characterization](#perf-011) supports reuse. Change 7b refreshed weights from 7a. Windows smoke-pack fell from 189.9 to 134.4 s. Two of four Macs still cancelled with the macos-15 experiment. Change 7c restored macos-latest and limited demand to two. Its approximate 277 s PR path is a model only.
- **A8.** Change 7d parallelized Track A children after serial installs, added seven orchestration tests and extended best-effort Defender exclusions to the Windows npm cache. Both dispatches eventually passed. Neither met the timing criterion. The first needed a capacity rerun. The second ran all 18 jobs with 2–3 s queues. Peak overlap was 14 jobs including two Macs. The PR graph can request 12, above the 9–11 goal.
- **A9–A10.** Change 9 completed on attempt 2. The [owner waiver](#waiver-record) covered the P5 elapsed-time miss until `ffd57de0`. [Review](#human-experience-review) records queue and projection limits. No PR, merge or live staging during P5.

### Execution identities

Final runs use Node.js 24.23.0 and lockfile Vitest 5.0.5. Setup logs show npm 11.19.1 on Ubuntu and 11.21.3 on Windows and macOS. Staging pins npm 11.17.0. Source jobs restored `node-cache-<OS>-<arch>-npm-<hash>` on the clean dispatch. Linux and macOS used `8e30983e46cf8d34a30c0bd2333e7d204241ea153833d86c66038053afdd890b` and Windows used `d4f77b4a706e5c3b2da713ede805e18138da2bc10921497b11efb17bf47da156`. Proof cache reuse starts at Change 5. Earlier per-job hits and candidate digests remain in linked runs. Do not infer hits from configuration.

| Host | Image | Architecture | Final shards × workers |
| --- | --- | --- | --- |
| Ubuntu | ubuntu-26.04 20261129.15.1 | x64 | 4 × 3 |
| Windows | windows-2025-vs2026 20261207.335.1 | x64 | 4 × 2 |
| macOS | macos-26-arm64 20261207.0551.1 | arm64 | 1 × 3 |

| Input | P3 and 7a | 7d |
| --- | --- | --- |
| `package-lock.json` | `sha256:0ef8321a980ab70c8b4c348affbadf06517a532a9bc33a301480181941dd7e49` | `sha256:0ef8321a980ab70c8b4c348affbadf06517a532a9bc33a301480181941dd7e49` |
| `.github/workflows/platform-safety.yml` | `sha256:4e8aed60d521408dcdb720eb35447978263b9fe6e9979901fcb813278a67bf61` | `sha256:630623eebe9bb56b1c7d01d4dffb3a0c907d9bd84e114cabef921296d6692064` |
| `.github/workflows/publish-npm.yml` | `sha256:a732fd65c56beb70ab7859255271332388890e30bf10b9375dcccec11d6349f7` | `sha256:fc55dbe1b16723dc56ef48ec1984be1f99dcbe3514a13053bcc2f08b21ffa954` |
| `scripts/ci-shard-weights.json` | `sha256:ec368fa82d1973e415c6314d21da700ca4870b3e272f5d84b09cec606f1f7d8d` | `sha256:231ef88f623bad07fab47adcafaac0c0fda755a3a89d0a24d6edeedcedeaa6a0` |

The waiver expired when `ffd57de0` deferred `--source-matrix` certification from `installed-package` to `compare-installed-package`. Runner topology, shard counts, workers and the CLI test file inventory stayed unchanged. At `ffd57de0`, `.github/workflows/platform-safety.yml` has digest `sha256:86e46973013a955b2313a02d469fa4d25a206ae34210b08367a70f86455a7d7b`. The other three inputs match 7d. The same commit hardened zero-weight sharding, SQLite transaction handling and installed-package proof scripts and added regression cases. The dispatch timings describe the earlier builds.

## Measurement records

For [PERF-009](#perf-009), [PERF-010](#perf-010) and [PERF-011](#perf-011), each source digest covers the UTF-8 bytes of the linked accepted phase plan. Version the profile separately when protocol or scope changes. Compare only matching runner class, architecture, dependency lock, workload and instrument, allowing the named change under test. Log differences and reject confounded comparisons. Keep the predeclared two-run worker check together. Capacity retries reran failed jobs only. No further unchanged reruns are authorized.

## Performance Applicability


| Field | Value |
| --- | --- |
| Candidate ID | `W37-9` |
| Title | Platform safety feedback |
| Testing Type | Performance Testing |
| Base Maintenance Action | `update-existing` |
| Protected Outcome | Return trustworthy three-platform results promptly |
| Decision Informed | Accept the tuned configuration |
| Failure Cost | A false pass hides broken platforms. A false fail delays merging. Revert the affected commit. |
| Risk And Reversibility | A false pass hides broken platforms. A false fail delays merging. Revert the affected commit. |
| Supported Scope | Package PR graph and live Platform safety dispatch including Track A. No live PR timing claim from dispatch alone. |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Source Authority | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Source Evidence | [Baselines](#baselines) |
| Baseline Availability | [49225172299 dispatch and 48673842043 PR](#baselines) |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Owner | Make Docs maintainer |
| Lifecycle Coordinate | W37 R0 P1–P5 |
| Gate Effect | Blocks W37 acceptance for this scope |
| Reason | Historical elapsed time exceeds the accepted budget |
| Next Record | [PERF-009](#perf-009) |

### PERF-009

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-009` |
| Profile Version | `1` |
| Source Digest | `sha256:b94dd643b268cd82ccede837752f4b43b271432c1ac36c1c46bb29ee33083935` |
| Title | Platform safety feedback |
| Protected Outcome | Return trustworthy three-platform results promptly |
| Source Requirements | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) |
| Canonical Owner | docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Risk And Failure Cost | A false pass hides broken platforms. A false fail delays merging. Revert the affected commit. |
| Owner | Make Docs maintainer |
| Approver | Make Docs repository owner |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | Platform safety feedback |
| Platform Or Runtime | ubuntu-latest, windows-latest and macos-latest |
| Deployment Or Device Class | Standard GitHub-hosted runners, record image and architecture |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Account And Network State | Repository Actions access and normal npm registry connectivity |
| Resource Envelope | Standard public runners, 20 concurrent jobs including at most 5 macOS |
| Exclusions | Release staging and confirmed external outage cancellations |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | [49225172299 dispatch and 48673842043 PR](#baselines) |
| Target | < 300 |
| Unit | seconds |
| Direction | lower |
| Tolerance | 0 seconds |
| Target Source | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Target Approval | [Accepted W37 design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) and [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | [Commit per dispatch](#timing-log) |
| Dependency State | [Lock and runtime versions](#execution-identities) |
| Configuration | [Workflow, weights and cache](#execution-identities) |
| Qualified Environment | ubuntu-latest, windows-latest and macos-latest |
| Dataset Or Fixture | Tracked test inventory and candidate tarball digest per SHA |
| Workload | Build, test and verify installed artifacts |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Concurrency | [Run matrices](#execution-identities) |
| Operation Mix | Build, test and verify installed artifacts |
| Workload Exclusions | No synthetic retries or local extrapolation |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | Run creation through last required job completion including queue and setup |
| Instrument And Version | GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings |
| Cold Or Warm State | Fresh runner, record cache hits and misses separately |
| Warmup Rule | No warmup or discarded first run |
| Repetitions Or Observation Window | 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check |
| Statistic | Maximum wall time across the final paired runs and final documentation check |
| Variance Reporting | Show all observations and range by OS, no variance estimate for singletons |
| Uncertainty Reporting | Report queue and image variation and timestamp resolution. Revise if the margin is unresolved. |
| Outlier Treatment | Keep all observations. Label confirmed external outage cancellations separately and exclude only those. |
| Comparison Method | Workflow elapsed seconds under the equivalence rule above |
| Raw Evidence Retention | Retain sanitized job JSON, logs and run links with the timing log through review and expiry |
| Observer Effects | Read completed runs offline to avoid timing instrumentation overhead |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Check disjoint file unions, assertions and counts |
| Durability | Verify FULL synchronous writes and recovery tests |
| Safety | Require all applicable gates and installed proofs |
| Security | Inspect pinned actions, digest, OIDC and guard results |
| Privacy | Redact tokens and local paths before retaining logs |
| Accessibility | Check readable OS and shard labels in text logs |
| Portability | Confirm Linux, Windows and macOS proof parity |
| Cost | Check ledger against zero external spend |
| Maintainability | Test automatic discovery and canonical membership |
| Fixture And Measurement Seam | Reconcile known run timestamps and counts before changing code |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) • W37 R0 P1–P5 |
| Budget Event ID | W37-R0-PERF-009-01 |
| Characterization Pass Limit | 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check |
| Materially Distinct Correction Attempt Limit | 3 per issue |
| Review Cycle Limit | 2 |
| Elapsed Investigation Time Limit | 8 hours |
| Compute Limit | 13 standard public-repo runs total |
| External Resource Spend Limit | $0 |
| Unchanged Fingerprint Action | Reuse valid evidence |
| Material Change Action | Repeat only affected checks within remaining budget |
| Diminishing Return Rule | Stop when further gains are below 10 s or the decision is settled |
| Budget Exhaustion Disposition | Stop and escalate to owner as blocked unless a scoped failure is established |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Both tuned runs and final dispatch green below 300 s and every constraint proven |
| `fail` | Reproduced guardrail miss where applicable or proven constraint violation |
| `revise` | Protocol, equivalence or resolution cannot support the decision |
| `blocked` | Required access, comparable logs, environment or budget missing |
| `waived` | Only documented owner acceptance of a scoped miss with expiry and intact constraints, never success |

| Field | Value |
| --- | --- |
| Severity Treatment | `critical for safety loss, major for missed guardrail, moderate for variance, minor for reporting` |
| Reproducibility Treatment | `not-attempted initially, reproduced on matching repeats, intermittent for mixed results, otherwise not-reproduced` |
| Finding Route | [PRD 03](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision) and [P5](05-prd-maintenance-and-acceptance.md) before acceptance |
| Escalation Route | Repository owner decides scope, remediation or bounded waiver |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | Build, dependency, image, profile, fixture, workflow, instrument or analysis changes |
| Time Or Release Boundary | W37 R0 closeout or material change |
| Current-Use Invalidation Rule | Invalidate affected evidence immediately on drift or expiry |
| Next Review Condition | Review before reuse and on any trigger |
| Requalification Authority | Separate owner authorization required |
| Requalification Budget | New finite event required, no automatic renewal |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [P5](05-prd-maintenance-and-acceptance.md) |
| Result Links | [PERF-009-R1](#result-record) |
| Finding Links | [PERF-009-F1](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision) |
| Obligation Links | none |
| History Links | [P5 history](../../../.make-docs/archive/history/2026-12-14-w37-r0-p5-prd-maintenance-and-acceptance.md) and [closeout](../../../.make-docs/archive/history/2026-12-14-w37-r0-p5-waiver-and-closeout.md) |
| Support Links | [Baselines](#baselines) |

#### Evidence Fingerprint

- Profile ID, version, and digest: PERF-009 v1 sha256:b94dd643b268cd82ccede837752f4b43b271432c1ac36c1c46bb29ee33083935
- Product build and relevant code state: `58d24a01` paired dispatches and `6e466381` documentation check
- Dependency and configuration state: Platform safety `sha256:630623eebe9bb56b1c7d01d4dffb3a0c907d9bd84e114cabef921296d6692064` for both builds. The [workflow change](#execution-identities) at `ffd57de0` produced `sha256:86e46973013a955b2313a02d469fa4d25a206ae34210b08367a70f86455a7d7b`. The prior waiver expired with that change.
- Qualified environment: ubuntu-latest, windows-latest and macos-latest, [execution identities](#execution-identities)
- Workload and fixture or dataset: One full Linux suite, two contract suites and three installed proofs per dispatch, Linux 4 × 3, Windows 4 × 2, macOS 1 × 3 per [paired dispatches](#timing-log)
- Instrument version: GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings
- Analysis method: Workflow elapsed seconds v1
- Comparability result and reasons: match — same SHA for the pair, unchanged dispatch graph for Change 9, separate pool waits. Exclude PR #82 from dispatch comparisons because it omits Track A and runs revised code

#### Budget Ledger

- Authorizing scope and budget event: [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) W37-R0-PERF-009-01
- Requalification authorization: none
- Declared limits: 12 dispatches across P1–P4 including retries, plus 1 P5 documentation check, 3 per issue corrections, 2 reviews, 8 hours, 13 standard public-repo runs total, $0
- Materially distinct attempts: Changes 1–6 and 7a–7d. Two dispatches qualified 7d together. Change 9 verified documentation.
- Affected checks: All three platforms, installed proofs, Track A, comparison and gate
- Time, compute, and external spend: 15:01–20:51 UTC hosted window, 11 of 12 P1–P4 dispatches plus 1 of 1 reserved P5 documentation check, 12 of 13 total, $0. Capacity reruns share run IDs.
- Review cycles used: 1 P5 review
- Remaining budget: 1 unused P1–P4 dispatch, 0 P5 dispatches, 1 review. No automatic requalification.
- Unchanged evidence reused: Shard counts and guards
- Stop reason and escalation: P5 verification ended with the 2026-12-14 waiver. It expired at `ffd57de0`. Owner renewal is pending.

#### Result Record

- Result ID: PERF-009-R1
- Exact profile binding: PERF-009 v1 sha256:b94dd643b268cd82ccede837752f4b43b271432c1ac36c1c46bb29ee33083935
- Build and evidence fingerprint: `58d24a01` paired dispatches and `6e466381` documentation check, [execution identities](#execution-identities)
- Environment and workload: Linux 4 × 3, Windows 4 × 2, macOS 1 × 3, [paired dispatches](#timing-log)
- Raw and analyzed evidence: [Actions job timings](#job-timings-by-attempt) and [coverage](#coverage-and-decisions)
- Observed distribution: [49376186986](https://github.com/brucewaynedecoy/make-docs/actions/runs/49376186986) took 1,534 s including rerun. Windows Track A alone finished at t+320 s. Mac contract and installed queued 303 and 304 s on retry and ran 231 and 149 s. [49381454103](https://github.com/brucewaynedecoy/make-docs/actions/runs/49381454103) took 380 s (6m 20s) first try, down 2,765 s (46m 05s, 87.9%) from 3,145 s. Linux ended at t+291 s, Windows contract at +282, Mac installed at +153, Windows Track A at +290, Windows installed at +314 and Mac contract at +350. Comparison and gate ran 22 and 3 s. Change 9 [49386174280](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280) took 1,066 s including the capacity retry.
- Uncertainty and exclusions: One-second timestamps. Exclude external cancellations from execution comparisons. The unqueued miss alone defeats the upper bound.
- Budget ledger: [W37-R0-PERF-009-01](#budget-ledger)
- Outcome: `waived`
- Findings: [PERF-009-F1](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision)
- Owner or reviewer disposition: The repository owner granted the [bounded timing waiver](#waiver-record) on 2026-12-14 for the two builds above. Renewal for PR #82 is pending before merge.
- Supported-scope limit: Dispatch elapsed time at `58d24a01` and `6e466381` only. The [PR retry](#timing-log) supplies separate correctness evidence.
- Expiry: Expired at `ffd57de0` when the workflow deferred `--source-matrix` certification. See the [original boundary](#waiver-record).
- Later result: none

#### Finding Record

- Finding ID: PERF-009-F1
- Observed behavior and expected protected outcome: 380 s clean against <300 s. Windows Track A alone exceeded 300 s in the other dispatch.
- Target class: `engineering-guardrail`
- Severity: `major`
- Reproducibility and attempts: `reproduced` on [both 7d dispatches](#timing-log)
- Affected support scope: Platform safety dispatch elapsed time
- Source requirement and evidence: [PRD 10](../../prd/10-packaging-validation-and-release-reference.md#ci-and-release-jobs) and [result](#result-record)
- Owner and disposition: Repository owner approved a bounded elapsed-time waiver on 2026-12-14 in [PRD 03](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision).
- Expiry: Expired at `ffd57de0` when the workflow deferred `--source-matrix` certification. See the [original boundary](#waiver-record).
- Remediation work: [P5](05-prd-maintenance-and-acceptance.md)
- Rerun or result links: [PERF-009-R1](#result-record)

#### Waiver Record

- Requirement and profile: [PRD 10](../../prd/10-packaging-validation-and-release-reference.md#ci-and-release-jobs), [PERF-009 v1](#perf-009), [PERF-009-R1](#result-record), [PERF-009-F1](#finding-record)
- Exact miss and affected scope: Platform safety dispatch elapsed time only at `58d24a01` and `6e466381`. All required checks remained in force. Clean first attempt [49381454103](https://github.com/brucewaynedecoy/make-docs/actions/runs/49381454103) took 380 s (6m 20s) against <300 s, down 87.9% from [49225172299](#baselines) (52m 25s).
- Rationale and accepted risk: The owner accepted approximately 4.5–6.3 minutes for full three-OS Platform safety with 100% of the test inventory retained (213 Linux files, 38 safety files each on Windows and macOS, installed-package proofs and dispatch W36 Track A on all three). The cap of two simultaneous macOS runners reduces exposure to GitHub arm64 pool timeouts. Capacity waits can still extend feedback beyond that range.
- Non-sacrificable constraint status: All intact. Correctness, durability, safety, security, privacy, accessibility, portability, cost, maintainability and the fixture seam remain intact. See [coverage](#coverage-and-decisions) and [Store checks](#perf-011).
- Owner and approver: Make Docs repository owner, explicitly approved 2026-12-14.
- Expiry or release boundary: The original waiver was set to expire on the next material change to `.github/workflows/platform-safety.yml`, runner images or test inventory, or when the owner authorized requalification. The waiver expired when `ffd57de0` deferred `--source-matrix` certification from `installed-package` to `compare-installed-package`.
- Reevaluation or remediation trigger: Reassess at expiry before reuse. New qualification requires owner authorization.
- Owed work: none
- Renewal or terminal disposition: Expired. The repository owner must renew the bounded waiver for `ffd57de0` and the current PR #82 head before merge. That decision is pending.

## Performance Applicability


| Field | Value |
| --- | --- |
| Candidate ID | `W37-10` |
| Title | Publish npm package projection |
| Testing Type | Performance Testing |
| Base Maintenance Action | `update-existing` |
| Protected Outcome | Stage the reviewed package promptly with provenance |
| Decision Informed | Accept the projected release path |
| Failure Cost | A false pass risks an unsafe release. A false fail delays staging. Revert workflow changes before release. |
| Risk And Reversibility | A false pass risks an unsafe release. A false fail delays staging. Revert workflow changes before release. |
| Supported Scope | Projected Linux release path only, live confirmation at next real release |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Source Authority | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Source Evidence | [Baselines](#baselines) |
| Baseline Availability | [49301592398 and 47983644718](#baselines) |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Owner | Make Docs maintainer |
| Lifecycle Coordinate | W37 R0 P2–P5 |
| Gate Effect | Blocks W37 acceptance for this scope |
| Reason | Historical elapsed time exceeds the accepted budget |
| Next Record | [PERF-010](#perf-010) |

### PERF-010

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-010` |
| Profile Version | `2` |
| Source Digest | `sha256:b94dd643b268cd82ccede837752f4b43b271432c1ac36c1c46bb29ee33083935` |
| Title | Publish npm package projection |
| Protected Outcome | Stage the reviewed package promptly with provenance |
| Source Requirements | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) |
| Canonical Owner | docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Applicability | `required-now` |
| Target Class | `engineering-guardrail` |
| Risk And Failure Cost | A false pass risks an unsafe release. A false fail delays staging. Revert workflow changes before release. |
| Owner | Make Docs maintainer |
| Approver | Make Docs repository owner |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | Publish npm package projection |
| Platform Or Runtime | ubuntu-latest |
| Deployment Or Device Class | Standard GitHub-hosted runners, record image and architecture |
| Scale | One Linux full suite plus serial release steps |
| Account And Network State | Repository Actions access and normal npm registry connectivity |
| Resource Envelope | Standard public runners, 20 concurrent jobs including at most 5 macOS |
| Exclusions | Real release and registry writes |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | [49301592398 and 47983644718](#baselines) |
| Target | < 300 |
| Unit | seconds |
| Direction | lower |
| Tolerance | 0 seconds |
| Target Source | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |
| Target Approval | [Accepted W37 design](../../designs/2026-12-14-under-5-minute-ci-and-workflows.md) and [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | [Commit per dispatch](#timing-log) |
| Dependency State | [Lock and runtime versions](#execution-identities) |
| Configuration | [Workflow, weights and cache](#execution-identities) |
| Qualified Environment | ubuntu-latest |
| Dataset Or Fixture | Tracked test inventory and candidate tarball digest per SHA |
| Workload | Build, test and model verified staging |
| Scale | One Linux full suite plus serial release steps |
| Concurrency | Match Linux full-suite shards and workers |
| Operation Mix | Build, test and model verified staging |
| Workload Exclusions | No publish or OIDC invocation |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | Verification start through modeled staging completion |
| Instrument And Version | GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings |
| Cold Or Warm State | Fresh runner, record cache hits and misses separately |
| Warmup Rule | No warmup or discarded first run |
| Repetitions Or Observation Window | 2 local YAML and script validation passes, reuse PERF-009 Linux runs |
| Statistic | Maximum Linux shard elapsed plus the estimated uncached install delta on the slowest shard and serial verify-tag and publish costs (~75–100 s total) |
| Variance Reporting | Show all observations and range by OS, no variance estimate for singletons |
| Uncertainty Reporting | Report queue and image variation and timestamp resolution. Revise if the margin is unresolved. |
| Outlier Treatment | Keep all observations. Label confirmed external outage cancellations separately and exclude only those. |
| Comparison Method | Critical path estimate under the equivalence rule above |
| Raw Evidence Retention | Retain sanitized job JSON, logs and run links with the timing log through review and expiry |
| Observer Effects | Read completed runs offline to avoid timing instrumentation overhead |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Check disjoint file unions, assertions and counts |
| Durability | Verify FULL synchronous writes and recovery tests |
| Safety | Require all applicable gates and installed proofs |
| Security | Inspect pinned actions, digest, OIDC and guard results |
| Privacy | Redact tokens and local paths before retaining logs |
| Accessibility | Check readable OS and shard labels in text logs |
| Portability | Confirm Linux, Windows and macOS proof parity |
| Cost | Check ledger against zero external spend |
| Maintainability | Test automatic discovery and canonical membership |
| Fixture And Measurement Seam | Reconcile known run timestamps and counts before changing code |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) • W37 R0 P2–P5 |
| Budget Event ID | W37-R0-PERF-010-01 |
| Characterization Pass Limit | 2 local YAML and script validation passes, reuse PERF-009 Linux runs |
| Materially Distinct Correction Attempt Limit | 2 within local pass limit |
| Review Cycle Limit | 2 |
| Elapsed Investigation Time Limit | 2 hours within the shared investigation |
| Compute Limit | 2 local passes, zero extra hosted jobs |
| External Resource Spend Limit | $0 |
| Unchanged Fingerprint Action | Reuse valid evidence |
| Material Change Action | Repeat only affected checks within remaining budget |
| Diminishing Return Rule | Stop when further gains are below 10 s or the decision is settled |
| Budget Exhaustion Disposition | Stop and escalate to owner as blocked unless a scoped failure is established |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Equivalent Linux projection below 300 s with valid release YAML and every constraint proven |
| `fail` | Reproduced guardrail miss where applicable or proven constraint violation |
| `revise` | Protocol, equivalence or resolution cannot support the decision |
| `blocked` | Required access, comparable logs, environment or budget missing |
| `waived` | Only documented owner acceptance of a scoped miss with expiry and intact constraints, never success |

| Field | Value |
| --- | --- |
| Severity Treatment | `critical for safety loss, major for missed guardrail, moderate for variance, minor for reporting` |
| Reproducibility Treatment | `not-attempted initially, reproduced on matching repeats, intermittent for mixed results, otherwise not-reproduced` |
| Finding Route | [PRD 03](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision) and [P5](05-prd-maintenance-and-acceptance.md) before acceptance |
| Escalation Route | Repository owner decides scope, remediation or bounded waiver |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | Build, dependency, image, profile, fixture, workflow, instrument or analysis changes |
| Time Or Release Boundary | Next real release or material change |
| Current-Use Invalidation Rule | Invalidate affected evidence immediately on drift or expiry |
| Next Review Condition | Review before reuse and on any trigger |
| Requalification Authority | Separate owner authorization required |
| Requalification Budget | New finite event required, no automatic renewal |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) and [P5](05-prd-maintenance-and-acceptance.md) |
| Result Links | [PERF-010-R1](#result-record-1) |
| Finding Links | [PERF-010-F1](#finding-record-1) |
| Obligation Links | none |
| History Links | [P5 history](../../../.make-docs/archive/history/2026-12-14-w37-r0-p5-prd-maintenance-and-acceptance.md) |
| Support Links | [Baselines](#baselines) |

#### Evidence Fingerprint

- Profile ID, version, and digest: PERF-010 v2 sha256:b94dd643b268cd82ccede837752f4b43b271432c1ac36c1c46bb29ee33083935
- Product build and relevant code state: `edb11970`, `58d24a01` and `6e466381` Linux matrices
- Dependency and configuration state: [execution identities](#execution-identities)
- Qualified environment: ubuntu-latest, [execution identities](#execution-identities)
- Workload and fixture or dataset: One Linux full suite plus serial release steps, Linux 4 × 3 per [four Linux runs and release baseline](#timing-log)
- Instrument version: GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings
- Analysis method: Critical path estimate v2 accounts for separate release jobs and cold installs. It corrects the earlier 20 s assumption using the same observations.
- Comparability result and reasons: equivalent for Linux test work only. The split release jobs lack live timings.

#### Budget Ledger

- Authorizing scope and budget event: [P5 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/05-prd-maintenance-and-acceptance.md) W37-R0-PERF-010-01
- Requalification authorization: none
- Declared limits: 2 local YAML and script validation passes, reuse PERF-009 Linux runs, 2 within local pass limit corrections, 2 reviews, 2 hours within the shared investigation, 2 local passes, zero extra hosted jobs, $0
- Materially distinct attempts: P2 workflow validation and P5 offline review
- Affected checks: Release YAML, shard parity and release guards
- Time, compute, and external spend: Two local checks in the shared window, no additional hosted runs, $0. Separate analyst time unavailable.
- Review cycles used: 1 P5 review
- Remaining budget: No further local passes, 1 review
- Unchanged evidence reused: Linux 7c and both 7d runs, plus Change 9
- Stop reason and escalation: The estimate spans 300 s. The maintainer needs live verification through staging on the next published release after v2.2.0.

#### Result Record

- Result ID: PERF-010-R1
- Exact profile binding: PERF-010 v2 sha256:b94dd643b268cd82ccede837752f4b43b271432c1ac36c1c46bb29ee33083935
- Build and evidence fingerprint: `edb11970`, `58d24a01` and `6e466381` Linux matrices, [execution identities](#execution-identities)
- Environment and workload: Linux 4 × 3, [four Linux runs and release baseline](#timing-log)
- Raw and analyzed evidence: [Actions job timings](#job-timings-by-attempt) and [coverage](#coverage-and-decisions)
- Observed distribution: The slowest of four Linux shards took 245, 208, 270 and 259 s in runs 49370592662, 49376186986, 49381454103 and 49386174280 respectively. The [split release workflow](../../../.github/workflows/publish-npm.yml) adds an estimated 15–20 s for serial `verify-tag`, 15–20 s for uncached `npm ci` relative to cached Platform safety on the critical shard, and 45–60 s for serial `publish` setup, checkout, npm 11.17.0 verification, uncached `npm ci`, packing and staging. Count the parallel install delta once. Adding 75–100 s gives 320–345, 283–308, 345–370 and 334–359 s respectively. Rounded to five seconds, the projection is about 285–370 s (4m 45s–6m 10s), 74–80% below the [v2.2.0 baseline](#baselines) of 1,425 s (23m 45s).
- Uncertainty and exclusions: The estimate crosses the strict <300 s guardrail. One-second timestamps cannot resolve the unknown setup, queue and registry costs.
- Budget ledger: [W37-R0-PERF-010-01](#budget-ledger-1)
- Outcome: `revise`
- Findings: [PERF-010-F1](#finding-record-1)
- Owner or reviewer disposition: Retain release guards and measure verification through staging on the next published release after v2.2.0.
- Supported-scope limit: Projection only. No live staging, publish or OIDC invocation.
- Expiry: Next published release after v2.2.0 or material change
- Later result: none

#### Finding Record

- Finding ID: PERF-010-F1
- Observed behavior and expected protected outcome: Split job setup and uncached installs leave the margin below 300 s unresolved.
- Target class: `engineering-guardrail`
- Severity: `moderate`
- Reproducibility and attempts: `not-attempted` on a live release. Four Linux runs inform the projection.
- Affected support scope: Published release verification through staging
- Source requirement and evidence: [PRD 10](../../prd/10-packaging-validation-and-release-reference.md#ci-and-release-jobs) and [result](#result-record-1)
- Owner and disposition: Make Docs maintainer to review the next real release per [PRD 03](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision).
- Expiry: Next published release after v2.2.0 or material change
- Remediation work: [P5](05-prd-maintenance-and-acceptance.md)
- Rerun or result links: [PERF-010-R1](#result-record-1)

#### Waiver Record

None requested or granted.

## Performance Applicability


| Field | Value |
| --- | --- |
| Candidate ID | `W37-11` |
| Title | Store connection reuse |
| Testing Type | Performance Testing |
| Base Maintenance Action | `link-only` |
| Protected Outcome | Recover every installation step with less database overhead |
| Decision Informed | Keep or revert 7a |
| Failure Cost | Recovery loss is critical. A false pass risks corrupt state. A false fail retains extra I/O. Revert 7a. |
| Risk And Reversibility | Recovery loss is critical. A false pass risks corrupt state. A false fail retains extra I/O. Revert 7a. |
| Supported Scope | P3 versus 7a installation-heavy CI jobs only |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Source Authority | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) |
| Source Evidence | [Baselines](#baselines) |
| Baseline Availability | [P3 control 49355991562](#timing-log), matched split inventory |
| Applicability | `characterize-now` |
| Target Class | `characterization-baseline` |
| Owner | Make Docs maintainer |
| Lifecycle Coordinate | W37 R0 P4 |
| Gate Effect | Informational, safety failures block retention |
| Reason | Connection churn may limit worker reductions |
| Next Record | [PERF-011](#perf-011) |

### PERF-011

#### Identity And Authority

| Field | Value |
| --- | --- |
| Profile ID | `PERF-011` |
| Profile Version | `1` |
| Source Digest | `sha256:7cc214268eeab3e91de68706887da56689e62c41bb7221eccc5f16971d80f389` |
| Title | Store connection reuse |
| Protected Outcome | Recover every installation step with less database overhead |
| Source Requirements | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) and [PRD 38](../../prd/38-global-store-and-project-state.md) |
| Canonical Owner | docs/work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md |
| Product Maturity | Released CLI v2.2.0, maintainer workflow |
| Applicability | `characterize-now` |
| Target Class | `characterization-baseline` |
| Risk And Failure Cost | Recovery loss is critical. A false pass risks corrupt state. A false fail retains extra I/O. Revert 7a. |
| Owner | Make Docs maintainer |
| Approver | Make Docs repository owner |

#### Supported Scope

| Field | Value |
| --- | --- |
| Surface | Store connection reuse |
| Platform Or Runtime | ubuntu-latest, windows-latest and macos-latest |
| Deployment Or Device Class | Standard GitHub-hosted runners, record image and architecture |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Account And Network State | Repository Actions access and normal npm registry connectivity |
| Resource Envelope | Standard public runners, 20 concurrent jobs including at most 5 macOS |
| Exclusions | End-user device speed claims |

#### Baseline And Target

| Field | Value |
| --- | --- |
| Comparable Baseline | [P3 control 49355991562](#timing-log), matched split inventory |
| Target | none |
| Unit | seconds |
| Direction | none |
| Tolerance | none |
| Target Source | none |
| Target Approval | none |

#### Environment And Workload

| Field | Value |
| --- | --- |
| Product Build | [Commit per dispatch](#timing-log) |
| Dependency State | [Lock and runtime versions](#execution-identities) |
| Configuration | [Workflow, weights and cache](#execution-identities) |
| Qualified Environment | ubuntu-latest, windows-latest and macos-latest |
| Dataset Or Fixture | Tracked test inventory and candidate tarball digest per SHA |
| Workload | Compare projection, reinstall, installed assets, smoke and Track A |
| Scale | One full Linux suite, two contract suites and three installed proofs per dispatch |
| Concurrency | [Run matrices](#execution-identities) |
| Operation Mix | Compare projection, reinstall, installed assets, smoke and Track A |
| Workload Exclusions | No synthetic retries or local extrapolation |

#### Measurement Protocol

| Field | Value |
| --- | --- |
| Measurement Boundary | Job start to completion and nested test durations |
| Instrument And Version | GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings |
| Cold Or Warm State | Fresh runner, record cache hits and misses separately |
| Warmup Rule | No warmup or discarded first run |
| Repetitions Or Observation Window | 2 matched observations, P3 and 7a |
| Statistic | Sum the Windows and Linux reductions in longest installation-heavy job duration, report macOS separately |
| Variance Reporting | Show all observations and range by OS, no variance estimate for singletons |
| Uncertainty Reporting | Report queue and image variation and timestamp resolution. Revise if the margin is unresolved. |
| Outlier Treatment | Keep all observations. Label confirmed external outage cancellations separately and exclude only those. |
| Comparison Method | Matched before and after job deltas under the equivalence rule above |
| Raw Evidence Retention | Retain sanitized job JSON, logs and run links with the timing log through review and expiry |
| Observer Effects | Read completed runs offline to avoid timing instrumentation overhead |

#### Non-Sacrificable Constraints

| Constraint | Required Condition And Evidence |
| --- | --- |
| Correctness | Check disjoint file unions, assertions and counts |
| Durability | Verify FULL synchronous writes and recovery tests |
| Safety | Require all applicable gates and installed proofs |
| Security | Inspect pinned actions, digest, OIDC and guard results |
| Privacy | Redact tokens and local paths before retaining logs |
| Accessibility | Check readable OS and shard labels in text logs |
| Portability | Confirm Linux, Windows and macOS proof parity |
| Cost | Check ledger against zero external spend |
| Maintainability | Test automatic discovery and canonical membership |
| Fixture And Measurement Seam | Reconcile known run timestamps and counts before changing code |

#### Evidence Budget And Stop Rules

| Field | Value |
| --- | --- |
| Authorizing Plan Or Work Scope | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) • W37 R0 P4 |
| Budget Event ID | W37-R0-PERF-011-01 |
| Characterization Pass Limit | 2 matched observations, P3 and 7a |
| Materially Distinct Correction Attempt Limit | 3 per issue |
| Review Cycle Limit | 2 |
| Elapsed Investigation Time Limit | 2 hours |
| Compute Limit | 2 shared standard hosted runs only |
| External Resource Spend Limit | $0 |
| Unchanged Fingerprint Action | Reuse valid evidence |
| Material Change Action | Repeat only affected checks within remaining budget |
| Diminishing Return Rule | Stop and revert below 10 s combined savings or any durability, recovery or contention failure |
| Budget Exhaustion Disposition | Stop and escalate to owner as blocked unless a scoped failure is established |

#### Outcome Rules

| Outcome | Exact Condition |
| --- | --- |
| `pass` | Comparable paired characterization recorded without a speed threshold and every constraint proven |
| `fail` | Reproduced guardrail miss where applicable or proven constraint violation |
| `revise` | Protocol, equivalence or resolution cannot support the decision |
| `blocked` | Required access, comparable logs, environment or budget missing |
| `waived` | Only documented owner acceptance of a scoped miss with expiry and intact constraints, never success |

| Field | Value |
| --- | --- |
| Severity Treatment | `critical for safety loss, major for missed guardrail, moderate for variance, minor for reporting` |
| Reproducibility Treatment | `not-attempted initially, reproduced on matching repeats, intermittent for mixed results, otherwise not-reproduced` |
| Finding Route | [PRD 03](../../prd/03-open-questions-and-risk-register.md#w37-ci-timing-risk-and-owner-decision) and [P4](04-store-connection-reuse-and-worker-tuning.md) before acceptance |
| Escalation Route | Repository owner decides scope, remediation or bounded waiver |

#### Expiry And Reevaluation

| Field | Value |
| --- | --- |
| Material Change Triggers | Build, dependency, image, profile, fixture, workflow, instrument or analysis changes |
| Time Or Release Boundary | W37 R0 closeout or material change |
| Current-Use Invalidation Rule | Invalidate affected evidence immediately on drift or expiry |
| Next Review Condition | Review before reuse and on any trigger |
| Requalification Authority | Separate owner authorization required |
| Requalification Budget | New finite event required, no automatic renewal |
| Unchanged-Fingerprint Qualification Limit | One bounded execution |

#### Lineage And Traceability

| Field | Value |
| --- | --- |
| Predecessor | none |
| Successor | none |
| Promotion Source | none |
| Promotion Approval | none |
| Supersession Reason | none |
| Plan And Work Links | [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) and [P4](04-store-connection-reuse-and-worker-tuning.md) |
| Result Links | [PERF-011-R1](#result-record-2) |
| Finding Links | none |
| Obligation Links | none |
| History Links | [P5 history](../../../.make-docs/archive/history/2026-12-14-w37-r0-p5-prd-maintenance-and-acceptance.md) |
| Support Links | [Baselines](#baselines) |

#### Evidence Fingerprint

- Profile ID, version, and digest: PERF-011 v1 sha256:7cc214268eeab3e91de68706887da56689e62c41bb7221eccc5f16971d80f389
- Product build and relevant code state: `fca08f2f` and `a8686559`
- Dependency and configuration state: [execution identities](#execution-identities)
- Qualified environment: ubuntu-latest, windows-latest and macos-latest, [execution identities](#execution-identities)
- Workload and fixture or dataset: One full Linux suite, two contract suites and three installed proofs per dispatch, Linux 6 shards, Windows 6, macOS 2 per [P3 and 7a](#timing-log)
- Instrument version: GitHub Actions REST API 2022-11-28 timestamps and lockfile Vitest timings
- Analysis method: Matched before and after job deltas v1
- Comparability result and reasons: equivalent — same split files, matching workflow, weights and lock, Store change under test

#### Budget Ledger

- Authorizing scope and budget event: [P4 plan](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/04-store-connection-reuse-and-worker-tuning.md) W37-R0-PERF-011-01
- Requalification authorization: none
- Declared limits: 2 matched observations, P3 and 7a, 3 per issue corrections, 2 reviews, 2 hours, 2 shared standard hosted runs only, $0
- Materially distinct attempts: P3 control and 7a intervention
- Affected checks: Contract, full suite, durability and recovery
- Time, compute, and external spend: 948 s and 940 s wall time on two shared dispatches, $0
- Review cycles used: 1 P5 review
- Remaining budget: No additional matched runs, 1 review
- Unchanged evidence reused: P3 inventory and weights
- Stop reason and escalation: Retain reuse. Characterization complete.

#### Result Record

- Result ID: PERF-011-R1
- Exact profile binding: PERF-011 v1 sha256:7cc214268eeab3e91de68706887da56689e62c41bb7221eccc5f16971d80f389
- Build and evidence fingerprint: `fca08f2f` and `a8686559`, [execution identities](#execution-identities)
- Environment and workload: Linux 6 shards, Windows 6, macOS 2, [P3 and 7a](#timing-log)
- Raw and analyzed evidence: [Actions job timings](#job-timings-by-attempt) and [coverage](#coverage-and-decisions)
- Observed distribution: [49355991562](https://github.com/brucewaynedecoy/make-docs/actions/runs/49355991562) to [49362026623](https://github.com/brucewaynedecoy/make-docs/actions/runs/49362026623). Summed file times fell from 2,608.0 to 1,877.3 s on Linux (−28.0%) and 1,234.6 to 1,055.4 s on Windows (−14.5%). `install.test.ts` fell from 128.6 to 53.9 s (−58.1%). Linux maximum fell from 266 to 227 s (39 s). Windows shard 1 fell from 399 to 197 s (202 s), yielding the reported 241 s combined figure. Windows shard 4 took 256 s after reuse, so the true Windows maximum fell by 143 s and the combined maxima fell by 182 s. Both exceed the 10 s keep rule. Mac shard 2 held at 209 s.
- Uncertainty and exclusions: One observation per build. Exclude cancelled Mac jobs from comparison. File sums overlap and do not measure workflow wall time.
- Budget ledger: [W37-R0-PERF-011-01](#budget-ledger-2)
- Outcome: `pass`
- Findings: none
- Owner or reviewer disposition: Keep operation-scoped reuse. FULL synchronization, foreign keys, busy timeout, per-step journal commits, live claim and lock checks, recovery and backup verification remain intact. Two regression tests cover identity and WAL growth. Windows uses `matchesFileIdentity` and closes per call without positive birth time under the metadata guard.
- Supported-scope limit: Characterization only. No speed target or end-user latency claim.
- Expiry: W37 R0 closeout or material change
- Later result: none

#### Finding Record

None recorded.

#### Waiver Record

None requested or granted.

## Human Experience Review

Implementation agent review • 2026-12-14 • [Four indirect promises](../../plans/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/00-overview.md#human-experience-propagation)

| Promise | Observation and conclusion | Limit and next action |
| --- | --- | --- |
| PR feedback | [All 18 jobs](https://github.com/brucewaynedecoy/make-docs/actions/runs/49381454103) passed, including the unchanged PR merge gate and three installed proofs. Complete coverage, missed time target. | A dispatch cannot establish live PR latency. The [dispatch waiver](#waiver-record) expired at `ffd57de0`. All 16 [PR jobs](#timing-log) passed after retry. [49386174280](https://github.com/brucewaynedecoy/make-docs/actions/runs/49386174280) confirmed all 18 jobs after a macOS capacity retry. |
| Manual and release feedback | [Track A](#job-timings-by-attempt) passed on all hosts. Manual feedback took 380 s. [Release projection](#perf-010) spans roughly 285–370 s with all guards retained. | Owner renewal of the expired dispatch waiver is pending. Release timing remains unresolved (`revise`). Capture actual verification through staging on the next published release. |
| Failure diagnosis | [Attempt 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49376186986/attempts/1) identifies macOS contract 1/1 and installed cancellations followed by comparison and gate failures. OS and shard labels distinguish pool failure from assertion failure. | No failing test observed on the final pair. Check the shard header and first failed assertion on the next code failure. |
| Queue stability | [Retry](https://github.com/brucewaynedecoy/make-docs/actions/runs/49376186986/attempts/2) waited over five minutes for both Macs despite the two-runner cap. The clean run queued only 2–3 s. Stable queueing remains unproven. | Two PRs could request 24 jobs including four Macs against 20 and five available slots. Observe actual overlap before claiming stability. |
