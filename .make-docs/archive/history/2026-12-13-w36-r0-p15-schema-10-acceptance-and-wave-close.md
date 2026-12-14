---
title: "Schema 10 acceptance and Wave close"
kind: "history"
status: "completed"
date: "2026-12-13"
coordinate: "W36 R0 P15"
---

# Schema 10 acceptance and Wave close

## Changes

Accepted the integrated schema 10 candidate from branch `fix/upgrade-codex-factory-compatibility`: tarball SHA-256 `cb41a4e7ff32308950ec3265977abbad2fdb6302cc9ac7d531e8374ca7719778`, built from `3713a4df`. A two-builder partner loop (Claude Opus 5.5 and GPT-6.3 Astra) integrated P11, fixed the older failing tests and the regressions that P11 brought, fixed release and Store guards, and fixed five unclear messages found by the Human Experience Review. Decision #39 widened the unreleased schema 10 correction-link key. No version or release digest changed.

## Documentation

Recorded the [P15 evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p15-schema-10-acceptance-and-wave-close), the release notes input, the readiness report, and the PRD 03 closes of D-082, D-085 and D-096. Added Part 6 of the work store and factory guide (retired; its content is now in [Recording Evidence and Checking Results](../../../docs/assets/user/workflows-recording-evidence-and-checking-results.md), [Running the Factory](../../../docs/assets/user/workflows-running-the-factory.md), and [Choosing Check-In or Decision Log](../../../docs/assets/user/workflows-choosing-check-in-or-decision-log.md)) with seven W36 scenarios. D-095 (MD-9 recovery) stays deferred outside W36.

## Verification and remaining work

Platform safety run 49203055256 passed 25 of 25 installed records on Windows, Linux and macOS. The full `packages/cli` suite at `3713a4df` passed 5,192 tests with 0 failures. Authenticated MCP covered 31 tools in 59 calls; fault and concurrency reruns passed 294 tests with no skips. An independent Claude Opus review of the P15 evidence passed with no blockers. Publishing, the release pull request, the version change and the release digest remain owner actions under `RELEASING.md`.
