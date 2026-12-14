---
title: "Track A acceptance and candidate readiness"
kind: "history"
status: "completed"
date: "2026-12-13"
coordinate: "W36 R0 P14"
---

# Track A acceptance and candidate readiness

## Changes

Accepted the Track A candidate from branch `w36/track-a` (P1 to P5, Store schema 9, no schema 10 code): tarball SHA-256 `47f4ec721f3fe16ff99872a975c8b00a09e3837ba8edddf0364ff43d45e637c1`. Fixes found on the way: the bundled `smol-toml` runtime (decision #38), canonical path comparison in the installed proofs, the Windows path-claim lookup by file identity, the hidden W36 evidence folder upload, and installed MD10-S1 and S4 cases. No version or release digest changed.

## Documentation

Recorded the final acceptance and the review corrections in the [P14 evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-final-acceptance-2026-12-13), with the [platform matrix](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a14/p14-platform-matrix.json) and the [final-package reruns](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a14/p14-final-package-reruns.json). Decision #40 (owner answer) records that no published version can make the Claude `permission-rules` baseline.

## Verification and remaining work

Platform safety run 49091584634 passed 28 of 28 installed records on Windows, Linux and macOS. On the final package, the P14 acceptance harness passed 18 of 18 results (including W36-I9 and U42), and the published 2.1.0 and 2.1.1 transport and boundary tests passed 49 of 49 with no skips (including MD12-R31). Cross-provider review by GPT-6.3 Astra failed once with three evidence gaps and passed on re-review after the corrections. Optional native-harness and live Codex runs did not run and are not claimed.
